// src/components/scorecard/LineupSelector.tsx
// Armar el lineup tocando jugadores en el orden en que batean.
'use client';

import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { replaceGameLineup } from '@/lib/supabase-queries';
import { EXTRA_HITTER, POSITIONS, type LineupEntry, type ScorePlayer } from '@/lib/scorecard';
import { cn } from '@/lib/utils';
import { ArrowDown, ArrowUp, X } from 'lucide-react';

type RosterPlayer = ScorePlayer & { position?: string };
type Slot = { player_id: number; position: string };

export function LineupSelector({
  gameId,
  players,
  existingLineup,
  hasAtBats,
  onSaved,
  onCancel,
}: {
  gameId: number;
  players: RosterPlayer[];
  existingLineup: LineupEntry[];
  hasAtBats: boolean;
  onSaved: () => Promise<void>;
  onCancel?: () => void;
}) {
  const [slots, setSlots] = useState<Slot[]>(
    existingLineup.map((l) => ({ player_id: l.player_id, position: l.position }))
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const usedPositions = (exceptIndex: number) =>
    new Set(slots.filter((_, i) => i !== exceptIndex).map((s) => s.position).filter((p) => p && p !== EXTRA_HITTER));

  const playerById = (id: number) => players.find((p) => p.id === id);
  const bench = players.filter((p) => !slots.some((s) => s.player_id === p.id)).sort((a, b) => a.number - b.number);
  const missingPosition = slots.some((s) => !s.position);

  const add = (player: RosterPlayer) => {
    const taken = usedPositions(-1);
    const usual = player.position && (POSITIONS as readonly string[]).includes(player.position) ? player.position : '';
    setSlots([...slots, { player_id: player.id, position: usual && !taken.has(usual) ? usual : '' }]);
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
          Toca a los jugadores <strong>en el orden en que van a batear</strong> y elige la posición de cada uno.
        </CardDescription>
      </CardHeader>
      <CardContent>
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
                        {[...POSITIONS, EXTRA_HITTER].map((pos) => (
                          <button
                            key={pos}
                            type="button"
                            role="radio"
                            aria-checked={slot.position === pos}
                            disabled={taken.has(pos)}
                            onClick={() => update(index, { position: pos })}
                            title={pos === EXTRA_HITTER ? 'Bateador extra (solo batea)' : undefined}
                            className={cn(
                              'h-8 min-w-9 rounded border px-1.5 text-xs font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-25',
                              slot.position === pos
                                ? 'border-leather bg-leather text-leather-foreground'
                                : 'border-border bg-card hover:border-primary hover:text-primary'
                            )}
                          >
                            {pos}
                          </button>
                        ))}
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </section>

          {/* Roster disponible */}
          <section>
            <h3 className="mb-2 font-display text-sm font-semibold uppercase tracking-wider">Roster</h3>
            {bench.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                {players.length === 0 ? 'No hay jugadores. Agrégalos en Admin → Jugadores.' : 'Todos ya están en el lineup.'}
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {bench.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => add(p)}
                    className="flex min-h-11 items-center gap-2 rounded-md border-2 border-border bg-card px-3 py-1.5 text-sm transition-colors hover:border-primary"
                  >
                    <span className="font-scoreboard text-muted-foreground">#{p.number}</span>
                    <span className="font-semibold">{p.name}</span>
                    {p.position && <span className="text-xs text-muted-foreground">{p.position}</span>}
                  </button>
                ))}
              </div>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              EH = bateador extra: batea pero no juega a la defensiva. Se puede usar varias veces.
            </p>
          </section>
        </div>

        <div className="mt-6 space-y-3 border-t pt-4">
          {missingPosition && <p className="text-sm font-medium text-clay">Falta elegir la posición de algunos jugadores (marcados en dorado).</p>}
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
