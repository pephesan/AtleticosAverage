// src/components/scorecard/PitchingPanel.tsx
// Mientras batea el rival: elegir quién lanza y tocar lo que pasa en cada
// bateador (out, ponche, hit, base por bolas, carrera...). Cuenta outs y
// avanza el inning solo.
'use client';

import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { queuedDelete, queuedInsert } from '@/lib/offline-queue';
import {
  PITCH_EVENTS,
  currentOpponentInning,
  formatInnings,
  opponentOuts,
  pitchersInOrder,
  pitchingLine,
  type PitchEventCode,
  type PitchingEvent,
} from '@/lib/pitching';
import { positionFit, type PositionedPlayer } from '@/lib/positions';
import type { ScorePlayer } from '@/lib/scorecard';
import { cn } from '@/lib/utils';
import { AlertCircle, CheckCircle2, ChevronLeft, ChevronRight, Flag, RotateCcw, Wrench } from 'lucide-react';
import { Chip, OutsLights } from './controls';
import { PitchCounter } from './PitchCounter';

type Pitcher = ScorePlayer & PositionedPlayer;

const TONE: Record<'good' | 'bad' | 'run', string> = {
  good: 'border-win/50 hover:border-win hover:bg-win/10',
  bad: 'border-loss/40 hover:border-loss hover:bg-loss/10',
  run: 'border-gold/60 hover:border-gold hover:bg-gold/15',
};

export function PitchingPanel({
  gameId,
  opponent,
  players,
  defaultPitcherId,
  events,
  onChange,
  onSideRetired,
  halfLabel,
  gameDate,
}: {
  gameId: number;
  opponent: string;
  players: Pitcher[];
  /** El que juega de P en el lineup, si hay */
  defaultPitcherId?: number;
  events: PitchingEvent[];
  onChange: (events: PitchingEvent[]) => void;
  /** Se llama al tercer out del inning en curso: nos toca batear */
  onSideRetired?: (inning: number) => void;
  /** "Alta" o "Baja" del inning, según quién batea primero */
  halfLabel?: string;
  /** Fecha del juego, para el descanso del pitcher */
  gameDate: string;
}) {
  const [inningOverride, setInningOverride] = useState<number | null>(null);
  const [chosenPitcher, setChosenPitcher] = useState<number | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const ordered = [...events].sort((a, b) => a.id - b.id);
  const lastEvent = ordered[ordered.length - 1];
  const pitcherId = chosenPitcher ?? lastEvent?.player_id ?? defaultPitcherId ?? null;
  const pitcher = players.find((p) => p.id === pitcherId);

  const inning = inningOverride ?? currentOpponentInning(events);
  const inningEvents = events.filter((e) => e.inning === inning);
  const outs = opponentOuts(events, inning);
  const inningLine = pitchingLine(inningEvents);
  const gameLine = pitchingLine(events);
  const previousInningEnded =
    inningOverride === null && inning > 1 && inningEvents.length === 0 && opponentOuts(events, inning - 1) >= 3;

  // Pitchers primero: los que juegan P y los que ya lanzaron hoy
  const pitchedToday = new Set(pitchersInOrder(events));
  const pitcherRank = (p: Pitcher) => (pitchedToday.has(p.id) ? 0 : positionFit(p, 'P') !== null ? 1 : 2);
  const candidates = [...players].sort((a, b) => pitcherRank(a) - pitcherRank(b) || a.number - b.number);

  const record = async (code: PitchEventCode) => {
    if (!pitcher) {
      setChoosing(true);
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const saved = (await queuedInsert('pitching_events', { game_id: gameId, player_id: pitcher.id, inning, event: code })) as PitchingEvent;
      const next = [...events, saved];
      onChange(next);
      // Al tercer out se pasa solo al siguiente inning y nos toca batear
      const closesInning = opponentOuts(next, inning) >= 3;
      if (closesInning) setInningOverride(null);
      if (closesInning && inningOverride === null) onSideRetired?.(inning);
      const def = PITCH_EVENTS.find((d) => d.code === code)!;
      setMessage({ type: 'success', text: `${pitcher.name}: ${def.label.toLowerCase()} (inning ${inning})` });
    } catch (e) {
      console.error('Error guardando pitcheo:', e);
      const detail = (e as { message?: string })?.message;
      setMessage({ type: 'error', text: `No se pudo guardar${detail ? `: ${detail}` : ''}. Intenta de nuevo.` });
    } finally {
      setSaving(false);
    }
  };

  const undo = async () => {
    if (!lastEvent) return;
    setSaving(true);
    setMessage(null);
    try {
      await queuedDelete('pitching_events', lastEvent.id);
      onChange(events.filter((e) => e.id !== lastEvent.id));
      setInningOverride(null);
      const def = PITCH_EVENTS.find((d) => d.code === lastEvent.event);
      setMessage({ type: 'success', text: `Se deshizo: ${def?.label ?? lastEvent.event} (inning ${lastEvent.inning})` });
    } catch (e) {
      console.error('Error deshaciendo pitcheo:', e);
      setMessage({ type: 'error', text: 'No se pudo deshacer. Intenta de nuevo.' });
    } finally {
      setSaving(false);
    }
  };

  const choose = (id: number) => {
    setChosenPitcher(id);
    setChoosing(false);
  };

  return (
    <Card className="overflow-hidden border-2 border-clay shadow-lg">
      {/* Marcador del rival */}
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
            <p className="font-scoreboard scoreboard-glow text-3xl leading-none">{inningLine.runs}</p>
          </div>
          <div>
            <p className="truncate font-display text-[11px] uppercase tracking-[0.3em] text-scoreboard-muted">{opponent}</p>
            <p className="font-scoreboard scoreboard-glow text-3xl leading-none">{gameLine.runs}</p>
          </div>
        </div>
      </div>

      <CardContent className="space-y-5 pt-5">
        {previousInningEnded && (
          <p className="flex items-center gap-2 rounded-md bg-gold/20 px-3 py-2 text-sm font-medium">
            <Flag className="h-4 w-4" />
            3 outs: terminó el inning {inning - 1} del rival. Ahora el inning {inning}.
          </p>
        )}

        {/* Quién lanza */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-display text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Lanzando</p>
            {pitcher ? (
              <p className="text-2xl font-black">
                #{pitcher.number} {pitcher.name}
              </p>
            ) : (
              <p className="text-lg font-semibold text-clay">Elige quién está lanzando</p>
            )}
          </div>
          <Button variant="outline" onClick={() => setChoosing((open) => !open)} aria-expanded={choosing}>
            {pitcher ? 'Cambiar pitcher' : 'Elegir pitcher'}
          </Button>
        </div>

        {(choosing || !pitcher) && (
          <div className="flex flex-wrap gap-1.5">
            {candidates.map((p) => (
              <Chip key={p.id} selected={p.id === pitcherId} onClick={() => choose(p.id)}>
                #{p.number} {p.name}
                {pitchedToday.has(p.id) && <span className="ml-1 text-xs opacity-70">ya lanzó</span>}
                {!pitchedToday.has(p.id) && positionFit(p, 'P') !== null && <span className="ml-1 text-xs opacity-70">P</span>}
              </Chip>
            ))}
          </div>
        )}

        {pitcher && <PitchCounter key={pitcher.id} gameId={gameId} gameDate={gameDate} pitcher={pitcher} />}

        {/* Qué pasó con el bateador */}
        <div>
          <p className="mb-2 text-lg font-semibold">¿Qué pasó con el bateador de {opponent}?</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {PITCH_EVENTS.map((def) => (
              <button
                key={def.code}
                type="button"
                onClick={() => record(def.code)}
                disabled={saving || outs >= 3}
                title={def.hint}
                className={cn(
                  'flex min-h-20 flex-col items-start justify-center rounded-lg border-2 bg-card px-3 py-2 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                  TONE[def.tone]
                )}
              >
                <span className="font-display text-lg font-bold uppercase leading-tight">{def.label}</span>
                <span className="text-xs text-muted-foreground">{def.hint}</span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Un out por toque: un doble play son 2 outs. En un jonrón, la carrera del bateador ya se cuenta; agrega
            aparte las de los corredores que estaban en base.
          </p>
        </div>

        {outs >= 3 && (
          <p className="rounded-md bg-loss/10 px-3 py-2 text-sm font-medium text-loss">
            Este inning ya tiene 3 outs. Si quieres corregir algo, abre &quot;Corregir inning&quot; abajo.
          </p>
        )}

        {/* Inning actual */}
        <p className="font-scoreboard text-sm text-muted-foreground">
          Inning {inning}: {inningLine.hits} H · {inningLine.runs} C · {inningLine.walks} BB · {inningLine.strikeouts} K
        </p>

        {/* Confirmación grande y deshacer */}
        <div role="status" aria-live="polite">
          {message && (
            <div
              className={cn(
                'flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3',
                message.type === 'success' ? 'bg-win/10 text-win' : 'bg-loss/10 text-loss'
              )}
            >
              <span className="flex items-center gap-2 text-base font-semibold">
                {message.type === 'success' ? <CheckCircle2 className="h-5 w-5" /> : <AlertCircle className="h-5 w-5" />}
                {message.text}
              </span>
              {message.type === 'success' && lastEvent && (
                <Button variant="outline" className="gap-1.5 text-foreground" onClick={undo} disabled={saving}>
                  <RotateCcw className="h-4 w-4" />
                  Me equivoqué, deshacer
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-4">
          {!message && lastEvent ? (
            <Button variant="outline" size="sm" className="gap-2" onClick={undo} disabled={saving}>
              <RotateCcw className="h-4 w-4" />
              Deshacer lo último
            </Button>
          ) : (
            <span />
          )}
          <details className="w-full sm:w-auto">
            <summary className="flex cursor-pointer items-center gap-1.5 text-sm font-medium text-muted-foreground">
              <Wrench className="h-4 w-4" />
              Corregir inning
            </summary>
            <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border-2 border-dashed p-3">
              <span className="text-sm font-medium">Inning</span>
              <Button variant="outline" size="sm" onClick={() => setInningOverride(Math.max(1, inning - 1))} disabled={inning <= 1}>
                <ChevronLeft className="h-4 w-4" />
                Anterior
              </Button>
              <Button variant="outline" size="sm" onClick={() => setInningOverride(inning + 1)}>
                Siguiente
                <ChevronRight className="h-4 w-4" />
              </Button>
              {inningOverride !== null && (
                <Button variant="ghost" size="sm" onClick={() => setInningOverride(null)}>
                  Volver al inning en curso
                </Button>
              )}
            </div>
          </details>
        </div>
      </CardContent>
    </Card>
  );
}

/** Línea de pitcheo del juego, una fila por pitcher */
export function PitchingBox({ events, players }: { events: PitchingEvent[]; players: ScorePlayer[] }) {
  const pitchers = pitchersInOrder(events);
  if (pitchers.length === 0) return null;

  return (
    <Card className="shadow-md">
      <CardContent className="overflow-x-auto pt-5">
        <h3 className="mb-3 font-display text-sm font-semibold uppercase tracking-wider">Pitcheo</h3>
        <table className="w-full text-sm">
          <thead>
            <tr className="text-xs uppercase tracking-wider text-muted-foreground">
              <th className="pb-2 text-left font-medium">Pitcher</th>
              {['IP', 'H', 'C', 'CL', 'BB', 'K', 'HR'].map((h) => (
                <th key={h} className="w-12 pb-2 text-center font-medium">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pitchers.map((id) => {
              const player = players.find((p) => p.id === id);
              const line = pitchingLine(events.filter((e) => e.player_id === id));
              return (
                <tr key={id} className="border-t">
                  <td className="py-2 font-semibold">
                    #{player?.number} {player?.name ?? 'Jugador'}
                  </td>
                  {[formatInnings(line.outs), line.hits, line.runs, line.earnedRuns, line.walks, line.strikeouts, line.homeRuns].map(
                    (v, i) => (
                      <td key={i} className="py-2 text-center font-scoreboard">
                        {v}
                      </td>
                    )
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-muted-foreground">IP = entradas lanzadas · C = carreras · CL = carreras limpias</p>
      </CardContent>
    </Card>
  );
}
