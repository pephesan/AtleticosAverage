// src/components/scorecard/LineupSelector.tsx
// Armar el lineup tocando jugadores en el orden en que batean.
'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { replaceGameLineup } from '@/lib/supabase-queries';
import { EXTRA_HITTER, POSITIONS, type LineupEntry, type ScorePlayer } from '@/lib/scorecard';
import { assignPositions, formatPositions, positionFit, suggestPosition, uncoveredPositions } from '@/lib/positions';
import { attendanceStatus, buildAutoLineup, MIN_AT_BATS_FOR_ORDER, STARTERS, type AttendanceEntry, type BattingStats } from '@/lib/auto-lineup';
import { cn } from '@/lib/utils';
import { ArrowDown, ArrowUp, Clock, Sparkles, UserCheck, Wand2, X } from 'lucide-react';
import { AttendancePanel } from './AttendancePanel';
import type { GameRsvp } from '@/lib/supabase-queries';

type RosterPlayer = ScorePlayer & { position?: string; secondary_positions?: string[] | null };
type Slot = { player_id: number; position: string };

export function LineupSelector({
  gameId,
  players,
  existingLineup,
  hasAtBats,
  attendance,
  onAttendanceChange,
  rsvps,
  stats,
  onSaved,
  onCancel,
}: {
  gameId: number;
  players: RosterPlayer[];
  existingLineup: LineupEntry[];
  hasAtBats: boolean;
  attendance: AttendanceEntry[];
  onAttendanceChange: (attendance: AttendanceEntry[]) => void;
  rsvps?: GameRsvp[];
  stats: BattingStats[];
  onSaved: () => Promise<void>;
  onCancel?: () => void;
}) {
  const [slots, setSlots] = useState<Slot[]>(
    existingLineup.map((l) => ({ player_id: l.player_id, position: l.position }))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoNote, setAutoNote] = useState<string | null>(null);

  const usedPositions = (exceptIndex: number) =>
    new Set(slots.filter((_, i) => i !== exceptIndex).map((s) => s.position).filter((p) => p && p !== EXTRA_HITTER));

  const playerById = (id: number) => players.find((p) => p.id === id);
  // En la banca primero los que llegaron temprano, luego los tarde y al final los que no vinieron
  const PRESENCE_RANK = { early: 0, late: 1, absent: 2 } as const;
  const presenceRank = (id: number) => PRESENCE_RANK[attendanceStatus(attendance, id) ?? 'absent'];
  const bench = players
    .filter((p) => !slots.some((s) => s.player_id === p.id))
    .sort((a, b) => presenceRank(a.id) - presenceRank(b.id) || a.number - b.number);
  const earlyCount = attendance.filter((a) => a.early).length;
  const benchPresent = bench.filter((p) => attendanceStatus(attendance, p.id));
  const notHere = bench.filter((p) => !attendanceStatus(attendance, p.id));
  const overStarters = slots.length > STARTERS;

  const renderBenchPlayer = (p: RosterPlayer) => (
    <button
      key={p.id}
      type="button"
      onClick={() => add(p)}
      title="Agregar al lineup"
      className="flex min-h-11 items-center gap-2 rounded-md border-2 border-border bg-card px-3 py-1.5 text-sm transition-colors hover:border-primary"
    >
      {attendanceStatus(attendance, p.id) === 'early' && <UserCheck className="h-4 w-4 text-win" aria-label="Llegó temprano" />}
      {attendanceStatus(attendance, p.id) === 'late' && <Clock className="h-4 w-4 text-clay" aria-label="Llegó tarde" />}
      <span className="font-scoreboard text-muted-foreground">#{p.number}</span>
      <span className="font-semibold">{p.name}</span>
      {p.position && <span className="text-xs text-muted-foreground">{formatPositions(p)}</span>}
    </button>
  );
  const missingPosition = slots.some((s) => !s.position);
  // Solo se avisa de huecos en la defensa cuando ya hay jugadores para cubrirlos
  const uncovered = slots.length >= 9 ? uncoveredPositions(slots) : [];

  // Principal si está libre; si no, la primera secundaria libre
  const add = (player: RosterPlayer) =>
    setSlots([...slots, { player_id: player.id, position: suggestPosition(player, usedPositions(-1)) }]);

  // Reparte las posiciones de todos según lo que cada quien sabe jugar
  const autoAssign = () => setSlots(assignPositions(slots, players));

  // Lineup completo desde la asistencia: orden por estadísticas y posiciones
  const autoBuild = () => {
    const result = buildAutoLineup(players, attendance, stats);
    setSlots(result.slots);
    const parts = [`${result.slots.length} titulares`];
    if (result.lateUsed > 0) parts.push(`(${result.lateUsed} de los que llegaron tarde, para completar la defensa)`);
    parts.push(`y ${result.bench.length} en la banca`);
    const order =
      result.rankedByStats > 1
        ? `El orden al bat va por estadísticas (${result.rankedByStats} con ${MIN_AT_BATS_FOR_ORDER}+ turnos); el resto, en el orden en que llegaron.`
        : 'Como aún no hay suficientes estadísticas, el orden al bat va en el orden en que llegaron.';
    setAutoNote(`${parts.join(' ')}. ${order} Puedes ajustarlo antes de guardar.`);
  };

  const update = (index: number, slot: Partial<Slot>) =>
    setSlots(slots.map((s, i) => (i === index ? { ...s, ...slot } : s)));

  const moveSlot = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= slots.length) return;
    const next = [...slots];
    [next[index], next[target]] = [next[target], next[index]];
    setSlots(next);
  };

  const save = async () => {
    if (slots.length === 0 || missingPosition) return;
    setSaving(true);
    setError(null);
    try {
      await replaceGameLineup(
        gameId,
        slots.map((s, i) => ({ player_id: s.player_id, position: s.position, batting_order: i + 1 }))
      );
      await onSaved();
    } catch (e) {
      console.error('Error guardando lineup:', e);
      const detail = (e as { message?: string })?.message;
      setError(`No se pudo guardar el lineup${detail ? `: ${detail}` : ''}.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card className="shadow-md">
      <CardHeader>
        <CardTitle className="text-2xl uppercase">{existingLineup.length > 0 ? 'Editar lineup' : 'Arma el lineup'}</CardTitle>
        <CardDescription>
          Toca a los jugadores <strong>en el orden en que van a batear</strong> y elige la posición de cada uno. Si falta
          cubrir alguna, <strong>Acomodar posiciones</strong> la llena con quien también la sabe jugar.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {/* Asistencia y armado automático */}
        <div className="mb-6 space-y-3 rounded-lg border-2 border-dashed border-border p-4">
          <AttendancePanel
            gameId={gameId}
            players={players}
            attendance={attendance}
            onChange={onAttendanceChange}
            lineupStarted={existingLineup.length > 0}
            rsvps={rsvps}
          />
          <div className="flex flex-col gap-2 border-t pt-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-muted-foreground">
              Titulares: los primeros 9 en llegar temprano (si no alcanzan, se completa con los de tarde). El resto, a la banca.
            </p>
            <Button
              type="button"
              onClick={autoBuild}
              disabled={attendance.length === 0}
              className="shrink-0 gap-2 font-display uppercase tracking-wider"
            >
              <Sparkles className="h-4 w-4" />
              Armar lineup automático{earlyCount > 0 ? ` (${earlyCount})` : ''}
            </Button>
          </div>
          {autoNote && <p className="rounded-md bg-win/10 px-3 py-2 text-sm text-win">{autoNote}</p>}
        </div>

        <div className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
          {/* Orden al bat */}
          <section>
            <h3 className="mb-2 font-display text-sm font-semibold uppercase tracking-wider">
              Orden al bat ({slots.length})
            </h3>
            {slots.length === 0 ? (
              <p className="rounded-lg border-2 border-dashed p-6 text-center text-muted-foreground">
                Toca un jugador del roster para ponerlo 1º al bat.
              </p>
            ) : (
              <ol className="space-y-2">
                {slots.map((slot, index) => {
                  const player = playerById(slot.player_id);
                  const taken = usedPositions(index);
                  return (
                    <li
                      key={slot.player_id}
                      className={cn('rounded-lg border-2 p-2', !slot.position ? 'border-gold' : 'border-border')}
                    >
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-leather font-scoreboard text-leather-foreground">
                          {index + 1}
                        </span>
                        <span className="min-w-0 flex-1 truncate font-semibold">
                          #{player?.number} {player?.name}
                        </span>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => moveSlot(index, -1)} disabled={index === 0} aria-label="Subir en el orden">
                          <ArrowUp className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => moveSlot(index, 1)} disabled={index === slots.length - 1} aria-label="Bajar en el orden">
                          <ArrowDown className="h-4 w-4" />
                        </Button>
                        <Button variant="ghost" size="icon" className="h-8 w-8 hover:text-loss" onClick={() => setSlots(slots.filter((_, i) => i !== index))} aria-label={`Quitar a ${player?.name}`}>
                          <X className="h-4 w-4" />
                        </Button>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1 pl-10" role="radiogroup" aria-label={`Posición de ${player?.name}`}>
                        {[...POSITIONS, EXTRA_HITTER].map((pos) => {
                          const fit = player ? positionFit(player, pos) : null;
                          return (
                            <button
                              key={pos}
                              type="button"
                              role="radio"
                              aria-checked={slot.position === pos}
                              disabled={taken.has(pos)}
                              onClick={() => update(index, { position: pos })}
                              title={
                                pos === EXTRA_HITTER
                                  ? 'Bateador extra (solo batea)'
                                  : fit === 0
                                    ? 'Su posición principal'
                                    : fit === 1
                                      ? 'También la juega'
                                      : undefined
                              }
                              className={cn(
                                'relative h-8 min-w-9 rounded border px-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-25',
                                slot.position === pos
                                  ? 'border-leather bg-leather text-leather-foreground'
                                  : fit !== null
                                    ? 'border-primary/60 bg-primary/5 text-primary hover:border-primary'
                                    : 'border-border bg-card hover:border-primary hover:text-primary'
                              )}
                            >
                              {pos}
                              {fit === 0 && (
                                <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-gold ring-2 ring-card" aria-hidden />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Banca y resto del roster */}
          <section className="space-y-4">
            {players.length === 0 ? (
              <p className="text-sm text-muted-foreground">No hay jugadores. Agrégalos en Admin → Jugadores.</p>
            ) : (
              <>
                <div>
                  <h3 className="mb-1 font-display text-sm font-semibold uppercase tracking-wider">
                    Banca ({benchPresent.length})
                  </h3>
                  <p className="mb-2 text-xs text-muted-foreground">Vinieron pero no son titulares. Entran de cambio.</p>
                  {benchPresent.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {attendance.length === 0 ? 'Marca arriba quién vino.' : 'Todos los que vinieron están en el lineup.'}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">{benchPresent.map(renderBenchPlayer)}</div>
                  )}
                </div>
                {notHere.length > 0 && (
                  <details open={attendance.length === 0}>
                    <summary className="cursor-pointer font-display text-sm font-semibold uppercase tracking-wider text-muted-foreground">
                      {attendance.length === 0 ? 'Roster' : 'No vinieron'} ({notHere.length})
                    </summary>
                    <div className="mt-2 flex flex-wrap gap-2">{notHere.map(renderBenchPlayer)}</div>
                  </details>
                )}
              </>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              En cada jugador, el punto dorado marca su posición principal y en verde las que también juega.
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              EH = bateador extra: batea pero no juega a la defensiva. Se puede usar varias veces.
            </p>
          </section>
        </div>

        <div className="mt-6 space-y-3 border-t pt-4">
          {(missingPosition || uncovered.length > 0) && (
            <div className="flex flex-col gap-2 rounded-md bg-gold/10 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm font-medium text-clay">
                {missingPosition
                  ? 'Falta elegir la posición de algunos jugadores (marcados en dorado).'
                  : `Nadie cubre: ${uncovered.join(', ')}.`}
              </p>
              <Button variant="outline" size="sm" onClick={autoAssign} className="shrink-0 gap-2">
                <Wand2 className="h-4 w-4" />
                Acomodar posiciones
              </Button>
            </div>
          )}
          {!missingPosition && uncovered.length === 0 && slots.length > 1 && (
            <div className="flex justify-end">
              <Button variant="ghost" size="sm" onClick={autoAssign} className="gap-2 text-muted-foreground">
                <Wand2 className="h-4 w-4" />
                Acomodar posiciones
              </Button>
            </div>
          )}
          {overStarters && (
            <p className="text-sm text-muted-foreground">
              Hay {slots.length} en el lineup: {slots.length - STARTERS} más de los 9 titulares (irán de DH o bateador extra).
            </p>
          )}
          {hasAtBats && existingLineup.length > 0 && (
            <p className="text-sm text-muted-foreground">
              Ya hay jugadas anotadas. Si cambias el orden, cada jugada se queda en el número de turno donde se anotó.
            </p>
          )}
          {error && <p className="text-sm text-loss">{error}</p>}
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            {onCancel && (
              <Button variant="outline" onClick={onCancel} disabled={saving}>
                Cancelar
              </Button>
            )}
            <Button
              size="lg"
              onClick={save}
              disabled={slots.length === 0 || missingPosition || saving}
              className="font-display uppercase tracking-wider"
            >
              {saving ? 'Guardando...' : `Guardar lineup (${slots.length})`}
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
