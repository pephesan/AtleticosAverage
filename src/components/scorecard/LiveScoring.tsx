// src/components/scorecard/LiveScoring.tsx
// Anotación en vivo: el sistema dice quién batea, cuenta outs y avanza el inning.
'use client';

import { useMemo, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { addAtBat, deleteAtBat, updateAtBat } from '@/lib/supabase-queries';
import {
  activePlayerAt,
  currentInning,
  decodeScored,
  describeResult,
  encodeScored,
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
import { ArrowLeftRight, ChevronLeft, ChevronRight, Undo2, CheckCircle2, AlertCircle, Flag } from 'lucide-react';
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
    run(async () => {
      await addAtBat({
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
      await Promise.all(values.runnersScored.map((id) => updateAtBat(id, { runs_scored: 1 })));
      // Después de anotar, vuelve al modo automático: siguiente bateador
      onTargetChange(null);
    }, `Guardado: ${batter.name} — ${describeResult(values.code)}`);
  };

  const undoLast = () => {
    if (!lastPlay) return;
    run(async () => {
      await Promise.all(decodeScored(lastPlay.notes).map((id) => updateAtBat(id, { runs_scored: 0 })));
      await deleteAtBat(lastPlay.id);
      onTargetChange(null);
    }, `Se deshizo: ${playerName(lastPlay)} — ${describeResult(lastPlay.result_type)}`);
  };

  const markRunnerScored = (ab: AtBat) =>
    run(() => updateAtBat(ab.id, { runs_scored: 1 }).then(() => undefined), `${playerName(ab)} anotó carrera`);

  const markStolenBase = (ab: AtBat) =>
    run(() => updateAtBat(ab.id, { stolen_base: true }).then(() => undefined), `${playerName(ab)} robó base`);

  const inningOver = outs >= 3;
  const previousInningEnded = !target && inning > 1 && atBats.length > 0 && outsInInning(atBats, inning - 1) >= 3 && !atBats.some((ab) => ab.inning === inning);

  return (
    <Card className="overflow-hidden border-2 border-leather shadow-lg">
      {/* Marcador en vivo */}
      <div className="scoreboard-panel flex flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="icon"
            className="text-scoreboard-muted hover:bg-white/10 hover:text-scoreboard-foreground"
            onClick={() => changeInning(-1)}
            disabled={inning <= 1}
            aria-label="Inning anterior"
          >
            <ChevronLeft className="h-5 w-5" />
          </Button>
          <div className="text-center">
            <p className="font-display text-[11px] uppercase tracking-[0.3em] text-scoreboard-muted">Inning</p>
            <p className="font-scoreboard scoreboard-glow text-4xl leading-none">{inning}</p>
          </div>
          <Button
            variant="ghost"
            size="icon"
            className="text-scoreboard-muted hover:bg-white/10 hover:text-scoreboard-foreground"
            onClick={() => changeInning(1)}
            aria-label="Inning siguiente"
          >
            <ChevronRight className="h-5 w-5" />
          </Button>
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
            Este inning ya tiene 3 outs. Usa las flechas para cambiar de inning si quieres corregir algo.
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
            <div className="flex flex-wrap gap-2">
              <Button variant="outline" size="sm" onClick={() => move(-1)} aria-label="Bateador anterior">
                <ChevronLeft className="h-4 w-4" />
                Anterior
              </Button>
              <Button variant="outline" size="sm" onClick={() => move(1)} aria-label="Bateador siguiente">
                Siguiente
                <ChevronRight className="h-4 w-4" />
              </Button>
              <Button variant="outline" size="sm" className="gap-1.5" onClick={() => onSubstitute(battingOrder, inning)}>
                <ArrowLeftRight className="h-4 w-4" />
                Cambiar jugador
              </Button>
            </div>
          </div>
        ) : (
          <p className="text-muted-foreground">No hay bateador para este turno. Revisa el lineup.</p>
        )}

        {target && (
          <p className="text-sm text-muted-foreground">
            Elegiste este turno a mano.{' '}
            <button type="button" className="font-medium text-primary underline" onClick={() => onTargetChange(null)}>
              Volver al turno que sigue
            </button>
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
              En base este inning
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
                      Anotó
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
              Usa “Anotó” si llegó a home sin batazo (wild pitch, robo, error, etc.).
            </p>
          </div>
        )}

        {/* Mensaje y deshacer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          <div role="status" aria-live="polite" className="min-h-6 text-sm">
            {message && (
              <span className={`flex items-center gap-1.5 font-medium ${message.type === 'success' ? 'text-win' : 'text-loss'}`}>
                {message.type === 'success' ? <CheckCircle2 className="h-4 w-4" /> : <AlertCircle className="h-4 w-4" />}
                {message.text}
              </span>
            )}
          </div>
          {lastPlay && (
            <Button variant="ghost" size="sm" className="gap-1.5" onClick={undoLast} disabled={saving}>
              <Undo2 className="h-4 w-4" />
              Deshacer: {playerName(lastPlay)} — {describeResult(lastPlay.result_type)}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
