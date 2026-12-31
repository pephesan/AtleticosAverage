// src/components/scorecard/LiveScoring.tsx
// Anotación en vivo: el sistema dice quién batea, cuenta outs y avanza el inning.
'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { queuedDelete, queuedInsert, queuedUpdate } from '@/lib/offline-queue';
import {
  activePlayerAt,
  currentInning,
  decodeScored,
  describeResult,
  encodeScored,
  getResultDef,
  nextBattingOrder,
  outsInInning,
  runnersOnBase,
  runsInInning,
  sortByEntry,
  totalRuns,
  type AtBat,
  type LineupEntry,
  type Substitution,
} from '@/lib/scorecard';
import { ArrowLeftRight, ChevronLeft, ChevronRight, Undo2, CheckCircle2, AlertCircle, Flag, Wrench } from 'lucide-react';
import { OutsLights } from './controls';
import { PlayForm, type PlayValues } from './PlayForm';

export interface ScoringTarget {
  inning: number;
  battingOrder: number;
}

export function LiveScoring({
  gameId,
  lineup,
  atBats,
  substitutions,
  target,
  onTargetChange,
  onChanged,
  onSubstitute,
  onSideRetired,
  halfLabel,
}: {
  gameId: number;
  lineup: LineupEntry[];
  atBats: AtBat[];
  substitutions: Substitution[];
  /** Turno elegido a mano (por ejemplo, al tocar una casilla vacía) */
  target: ScoringTarget | null;
  onTargetChange: (target: ScoringTarget | null) => void;
  onChanged: () => Promise<void>;
  onSubstitute: (battingOrder: number, inning: number) => void;
  /** Se llama al tercer out del inning en curso: le toca batear al rival */
  onSideRetired?: (inning: number) => void;
  /** "Alta" o "Baja" del inning, según quién batea primero */
  halfLabel?: string;
}) {
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const lineupSize = lineup.length;
  const inning = target?.inning ?? currentInning(atBats);
  const battingOrder = target?.battingOrder ?? nextBattingOrder(atBats, lineupSize);
  const batter = activePlayerAt(lineup, substitutions, battingOrder, inning);
  const outs = outsInInning(atBats, inning);
  const ordered = useMemo(() => sortByEntry(atBats), [atBats]);
  const lastPlay = ordered[ordered.length - 1];

  const playerName = (ab: AtBat) => {
    const p = ab.player ?? lineup.find((l) => l.player_id === ab.player_id)?.player;
    return p ? `#${p.number} ${p.name}` : 'Jugador';
  };

  const runners = runnersOnBase(atBats, inning);
  const runnerOptions = runners.map((r) => ({ atBatId: r.id, label: playerName(r) }));

  const move = (delta: number) => {
    const next = ((battingOrder - 1 + delta + lineupSize) % lineupSize) + 1;
    onTargetChange({ inning, battingOrder: next });
  };

  const changeInning = (delta: number) => {
    const next = Math.max(1, inning + delta);
    onTargetChange({ inning: next, battingOrder });
  };

  const run = async (action: () => Promise<void>, success: string) => {
    setSaving(true);
    setMessage(null);
    try {
      await action();
      await onChanged();
      setMessage({ type: 'success', text: success });
    } catch (error) {
      console.error('Error en el scorecard:', error);
      const detail = (error as { message?: string })?.message;
      setMessage({ type: 'error', text: `No se pudo guardar${detail ? `: ${detail}` : ''}. Intenta de nuevo.` });
    } finally {
      setSaving(false);
    }
  };

  const savePlay = (values: PlayValues) => {
    if (!batter) return;
    // ¿Este out cierra el inning en curso?
    const closesInning = !target && outs < 3 && outs + (getResultDef(values.code)?.outs ?? 0) >= 3;
    run(async () => {
      await queuedInsert('at_bats', {
        game_id: gameId,
        player_id: batter.id,
        inning,
        batting_order: battingOrder,
        result_type: values.code,
        runs_scored: values.batterScored ? 1 : 0,
        rbis: values.rbis,
        stolen_base: false,
        notes: encodeScored(values.runnersScored),
      });
      await Promise.all(values.runnersScored.map((id) => queuedUpdate('at_bats', id, { runs_scored: 1 })));
      // Después de anotar, vuelve al modo automático: siguiente bateador
      onTargetChange(null);
      if (closesInning) onSideRetired?.(inning);
    }, `Guardado: ${batter.name} — ${describeResult(values.code)}`);
  };

  const undoLast = () => {
    if (!lastPlay) return;
    run(async () => {
      await Promise.all(decodeScored(lastPlay.notes).map((id) => queuedUpdate('at_bats', id, { runs_scored: 0 })));
      await queuedDelete('at_bats', lastPlay.id);
      onTargetChange(null);
    }, `Se deshizo: ${playerName(lastPlay)} — ${describeResult(lastPlay.result_type)}`);
  };

  const markRunnerScored = (ab: AtBat) =>
    run(() => queuedUpdate('at_bats', ab.id, { runs_scored: 1 }), `${playerName(ab)} anotó carrera`);

  const markStolenBase = (ab: AtBat) =>
    run(() => queuedUpdate('at_bats', ab.id, { stolen_base: true }), `${playerName(ab)} robó base`);

  const inningOver = outs >= 3;
  const previousInningEnded = !target && inning > 1 && atBats.length > 0 && outsInInning(atBats, inning - 1) >= 3 && !atBats.some((ab) => ab.inning === inning);

  return (
    <Card className="overflow-hidden border-2 border-leather shadow-lg">
      {/* Marcador en vivo */}
      <div className="scoreboard-panel flex flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="text-center">
          <p className="font-display text-[11px] uppercase tracking-[0.3em] text-scoreboard-muted">
            {halfLabel ? `${halfLabel} del` : 'Inning'}
          </p>
          <p className="font-scoreboard scoreboard-glow text-4xl leading-none">{inning}º</p>
        </div>

        <div className="text-center">
          <p className="mb-1 font-display text-[11px] uppercase tracking-[0.3em] text-scoreboard-muted">Outs</p>
          <OutsLights outs={outs} />
        </div>

        <div className="flex gap-6 text-center">
          <div>
            <p className="font-display text-[11px] uppercase tracking-[0.3em] text-scoreboard-muted">Este inning</p>
            <p className="font-scoreboard scoreboard-glow text-3xl leading-none">{runsInInning(atBats, inning)}</p>
          </div>
          <div>
            <p className="font-display text-[11px] uppercase tracking-[0.3em] text-scoreboard-muted">Carreras</p>
            <p className="font-scoreboard scoreboard-glow text-3xl leading-none">{totalRuns(atBats)}</p>
          </div>
        </div>
      </div>

      <CardContent className="space-y-5 pt-5">
        {previousInningEnded && (
          <p className="flex items-center gap-2 rounded-md bg-gold/20 px-3 py-2 text-sm font-medium">
            <Flag className="h-4 w-4" />
            3 outs: terminó el inning {inning - 1}. Ahora el inning {inning}.
          </p>
        )}
        {inningOver && (
          <p className="flex items-center gap-2 rounded-md bg-loss/10 px-3 py-2 text-sm font-medium text-loss">
            <AlertCircle className="h-4 w-4" />
            Este inning ya tiene 3 outs. Si quieres corregir algo, abre &quot;Corregir bateador o inning&quot; abajo.
          </p>
        )}

        {/* Bateador */}
        {batter ? (
          <div className="flex flex-wrap items-center gap-4">
            <div className="home-plate flex h-20 w-16 shrink-0 items-start justify-center bg-leather pt-3 font-scoreboard text-3xl text-leather-foreground">
              {batter.number}
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-xs uppercase tracking-[0.3em] text-muted-foreground">
                Al bat · {battingOrder}º en el orden
              </p>
              <p className="truncate text-2xl font-bold">{batter.name}</p>
              <p className="text-sm text-muted-foreground">Posición: {batter.position}</p>
            </div>
            <Button variant="outline" className="gap-1.5" onClick={() => onSubstitute(battingOrder, inning)}>
              <ArrowLeftRight className="h-4 w-4" />
              Meter a otro jugador
            </Button>
          </div>
        ) : (
          <p className="text-muted-foreground">No hay bateador para este turno. Revisa el lineup.</p>
        )}

        {target && (
          <p className="flex flex-wrap items-center gap-2 rounded-md bg-gold/20 px-3 py-2 text-sm font-medium">
            Estás corrigiendo: inning {inning}, {battingOrder}º bate.
            <Button size="sm" variant="outline" onClick={() => onTargetChange(null)}>
              Volver al bateador que sigue
            </Button>
          </p>
        )}

        {/* Qué hizo */}
        {batter && (
          <PlayForm
            key={`${inning}-${battingOrder}-${atBats.length}`}
            mode="new"
            runnerOptions={runnerOptions}
            saving={saving}
            onSubmit={savePlay}
          />
        )}

        {/* Corredores en base */}
        {runners.length > 0 && (
          <div className="rounded-lg border-2 border-border p-3">
            <p className="mb-2 font-display text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
              Están en base ahora
            </p>
            <ul className="space-y-2">
              {runners.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm">
                    <span className="font-semibold">{playerName(r)}</span>
                    <span className="text-muted-foreground"> · {describeResult(r.result_type)}</span>
                    {r.stolen_base && <span className="ml-1 text-xs font-semibold text-leather">· robó base</span>}
                  </span>
                  <span className="flex gap-2">
                    <Button size="sm" variant="outline" disabled={saving} onClick={() => markRunnerScored(r)}>
                      Llegó a home
                    </Button>
                    {!r.stolen_base && (
                      <Button size="sm" variant="outline" disabled={saving} onClick={() => markStolenBase(r)}>
                        Robó base
                      </Button>
                    )}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-muted-foreground">
              Toca “Llegó a home” si anotó sin que nadie bateara (lanzamiento descontrolado, robo, error, etc.). Si anotó por un
              batazo, márcalo al guardar ese turno.
            </p>
          </div>
        )}

        {/* Confirmación grande y deshacer */}
        <div role="status" aria-live="polite">
          {message && (
            <div
              className={`flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3 ${
                message.type === 'success' ? 'bg-win/10 text-win' : 'bg-loss/10 text-loss'
              }`}
            >
              <span className="flex items-center gap-2 text-base font-semibold">
                {message.type === 'success' ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
                {message.text}
              </span>
              {message.type === 'success' && lastPlay && (
                <Button variant="outline" className="gap-1.5 text-foreground" onClick={undoLast} disabled={saving}>
                  <Undo2 className="h-4 w-4" />
                  Me equivoqué, deshacer
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          {!message && lastPlay ? (
            <Button variant="outline" size="sm" className="gap-1.5" onClick={undoLast} disabled={saving}>
              <Undo2 className="h-4 w-4" />
              Deshacer lo último: {playerName(lastPlay)} — {describeResult(lastPlay.result_type)}
            </Button>
          ) : (
            <span />
          )}

          {/* Correcciones: escondidas para no tocarlas por error */}
          <details className="w-full sm:w-auto">
            <summary className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-muted-foreground">
              <Wrench className="h-4 w-4" />
              Corregir bateador o inning
            </summary>
            <div className="mt-3 space-y-3 rounded-lg border-2 border-dashed p-3">
              <p className="text-xs text-muted-foreground">
                Solo si el sistema no va en el bateador o inning correcto. Normalmente no hace falta.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-16 text-sm font-medium">Bateador</span>
                <Button variant="outline" size="sm" onClick={() => move(-1)} aria-label="Bateador anterior">
                  <ChevronLeft className="h-4 w-4" />
                  Anterior
                </Button>
                <Button variant="outline" size="sm" onClick={() => move(1)} aria-label="Bateador siguiente">
                  Siguiente
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="w-16 text-sm font-medium">Inning</span>
                <Button variant="outline" size="sm" onClick={() => changeInning(-1)} disabled={inning <= 1} aria-label="Inning anterior">
                  <ChevronLeft className="h-4 w-4" />
                  Anterior
                </Button>
                <Button variant="outline" size="sm" onClick={() => changeInning(1)} aria-label="Inning siguiente">
                  Siguiente
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </details>
        </div>
      </CardContent>
    </Card>
  );
}
