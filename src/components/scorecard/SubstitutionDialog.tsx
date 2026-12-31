// src/components/scorecard/SubstitutionDialog.tsx
// Cambio de jugador en 4 toques: quién sale, quién entra, posición e inning.
'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { addSubstitution } from '@/lib/supabase-queries';
import {
  EXTRA_HITTER,
  POSITIONS,
  activePlayerAt,
  type LineupEntry,
  type ScorePlayer,
  type Substitution,
} from '@/lib/scorecard';
import { attendanceStatus, type AttendanceEntry } from '@/lib/auto-lineup';
import { formatPositions, positionFit, type PositionedPlayer } from '@/lib/positions';
import { cn } from '@/lib/utils';
import { ArrowRight, Clock, UserCheck } from 'lucide-react';
import { Chip, Stepper } from './controls';

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-wider">
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-leather text-xs text-leather-foreground">
          {n}
        </span>
        {title}
      </h3>
      {children}
    </section>
  );
}

export function SubstitutionDialog({
  gameId,
  lineup,
  substitutions,
  allPlayers,
  attendance = [],
  initialBattingOrder,
  initialInning,
  initialPlayerInId,
  onClose,
  onSaved,
}: {
  gameId: number;
  lineup: LineupEntry[];
  substitutions: Substitution[];
  allPlayers: (ScorePlayer & PositionedPlayer)[];
  attendance?: AttendanceEntry[];
  initialBattingOrder?: number;
  initialInning: number;
  /** Quién entra, si ya viene sugerido (por ejemplo, por errores en la defensa) */
  initialPlayerInId?: number;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [inning, setInning] = useState(initialInning);
  const [battingOrder, setBattingOrder] = useState<number | undefined>(initialBattingOrder);
  const [playerInId, setPlayerInId] = useState<number | undefined>(initialPlayerInId);
  const [position, setPosition] = useState<string | undefined>(
    initialBattingOrder ? activePlayerAt(lineup, substitutions, initialBattingOrder, initialInning)?.position : undefined
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const slots = lineup.map((l) => ({
    battingOrder: l.batting_order,
    player: activePlayerAt(lineup, substitutions, l.batting_order, inning)!,
  }));
  const playingIds = new Set(slots.map((s) => s.player?.id));
  // Primero los que están en el campo (llegaron), luego el resto del roster
  const present = (id: number) => (attendanceStatus(attendance, id) ? 0 : 1);
  const bench = allPlayers
    .filter((p) => !playingIds.has(p.id))
    .sort((a, b) => present(a.id) - present(b.id) || a.number - b.number);

  const outgoing = slots.find((s) => s.battingOrder === battingOrder)?.player;
  const incoming = allPlayers.find((p) => p.id === playerInId);
  const ready = outgoing && incoming && position;

  const chooseSlot = (order: number) => {
    setBattingOrder(order);
    setPosition(slots.find((s) => s.battingOrder === order)?.player.position);
  };

  const save = async () => {
    if (!ready || battingOrder === undefined) return;
    setSaving(true);
    setError(null);
    try {
      await addSubstitution({
        game_id: gameId,
        inning,
        player_out_id: outgoing.id,
        player_in_id: incoming.id,
        batting_order: battingOrder,
        position,
      });
      await onSaved();
      onClose();
    } catch (e) {
      console.error('Error registrando cambio:', e);
      setError('No se pudo guardar el cambio. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl uppercase">Cambiar jugador</DialogTitle>
          <DialogDescription>El que entra toma el lugar del que sale en el orden al bat.</DialogDescription>
        </DialogHeader>

        <div className="space-y-6">
          <Step n={1} title="¿Quién sale?">
            <div className="grid gap-1.5 sm:grid-cols-2">
              {slots.map((s) => (
                <button
                  key={s.battingOrder}
                  type="button"
                  onClick={() => chooseSlot(s.battingOrder)}
                  aria-pressed={battingOrder === s.battingOrder}
                  className={cn(
                    'flex items-center gap-3 rounded-md border-2 px-3 py-2 text-left transition-colors',
                    battingOrder === s.battingOrder
                      ? 'border-loss bg-loss/10'
                      : 'border-border hover:border-primary'
                  )}
                >
                  <span className="w-6 text-center font-scoreboard text-muted-foreground">{s.battingOrder}</span>
                  <span className="min-w-0 flex-1 truncate font-medium">
                    #{s.player?.number} {s.player?.name}
                  </span>
                  <span className="text-xs font-semibold text-muted-foreground">{s.player?.position}</span>
                </button>
              ))}
            </div>
          </Step>

          <Step n={2} title="¿Quién entra?">
            {bench.length === 0 ? (
              <p className="text-sm text-muted-foreground">Todos los jugadores del roster ya están jugando.</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {bench.map((p) => (
                  <Chip key={p.id} selected={playerInId === p.id} onClick={() => setPlayerInId(p.id)}>
                    {attendanceStatus(attendance, p.id) === 'early' && <UserCheck className="mr-1 inline h-3.5 w-3.5" aria-label="Llegó temprano" />}
                    {attendanceStatus(attendance, p.id) === 'late' && <Clock className="mr-1 inline h-3.5 w-3.5" aria-label="Llegó tarde" />}
                    #{p.number} {p.name}
                    {p.position && <span className="ml-1 text-xs opacity-70">{formatPositions(p)}</span>}
                  </Chip>
                ))}
              </div>
            )}
          </Step>

          <Step n={3} title="¿En qué posición juega?">
            <div className="flex flex-wrap gap-1.5">
              {[...POSITIONS, EXTRA_HITTER].map((pos) => {
                const fit = incoming ? positionFit(incoming, pos) : null;
                return (
                  <Chip
                    key={pos}
                    selected={position === pos}
                    onClick={() => setPosition(pos)}
                    className={cn('min-w-11 px-2', fit !== null && position !== pos && 'border-primary/60 text-primary')}
                  >
                    {pos}
                  </Chip>
                );
              })}
            </div>
          </Step>

          <Step n={4} title="¿Desde qué inning?">
            <Stepper label="inning" value={inning} onChange={setInning} min={1} max={15} />
          </Step>

          {ready && (
            <p className="flex flex-wrap items-center gap-2 rounded-md bg-muted px-3 py-2 text-sm">
              <span className="font-semibold text-loss">Sale #{outgoing.number} {outgoing.name}</span>
              <ArrowRight className="h-4 w-4" />
              <span className="font-semibold text-win">
                Entra #{incoming.number} {incoming.name}
              </span>
              <span className="text-muted-foreground">
                como {position}, desde el inning {inning}
              </span>
            </p>
          )}
          {error && <p className="text-sm text-loss">{error}</p>}

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="outline" onClick={onClose} disabled={saving}>
              Cancelar
            </Button>
            <Button onClick={save} disabled={!ready || saving} size="lg" className="font-display uppercase tracking-wider">
              {saving ? 'Guardando...' : 'Hacer cambio'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
