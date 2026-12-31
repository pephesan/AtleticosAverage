// src/components/scorecard/AttendancePanel.tsx
// Pasar lista: tocar a cada jugador conforme llega. Temprano = lineup inicial,
// tarde = banca (puede entrar de cambio).
'use client';

import { useState } from 'react';
import { setPlayerAttendance } from '@/lib/supabase-queries';
import { attendanceStatus, type AttendanceEntry, type AttendanceStatus } from '@/lib/auto-lineup';
import type { ScorePlayer } from '@/lib/scorecard';
import { cn } from '@/lib/utils';
import type { GameRsvp } from '@/lib/supabase-queries';
import { Clock, UserCheck } from 'lucide-react';

const STATUS_STYLE: Record<AttendanceStatus | 'absent', string> = {
  early: 'border-win bg-win/10 text-foreground',
  late: 'border-gold bg-gold/15 text-foreground',
  absent: 'border-dashed border-border bg-card text-muted-foreground',
};

export function AttendancePanel({
  gameId,
  players,
  attendance,
  onChange,
  lineupStarted,
  rsvps = [],
}: {
  gameId: number;
  players: ScorePlayer[];
  attendance: AttendanceEntry[];
  onChange: (attendance: AttendanceEntry[]) => void;
  /** Con el lineup ya hecho, el que llega se marca de una vez como tarde */
  lineupStarted: boolean;
  /** Quién confirmó desde el link del grupo */
  rsvps?: GameRsvp[];
}) {
  const [savingId, setSavingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const early = attendance.filter((a) => a.early).length;
  const late = attendance.length - early;
  const rsvpOf = (id: number) => rsvps.find((r) => r.player_id === id)?.status ?? null;
  // Primero los que confirmaron que van, luego sin respuesta, al final los que no van
  const rsvpRank = (id: number) => {
    const r = rsvpOf(id);
    return r === 'yes' ? 0 : r === 'no' ? 2 : 1;
  };
  const sorted = [...players].sort((a, b) => rsvpRank(a.id) - rsvpRank(b.id) || a.number - b.number);
  const confirmed = rsvps.filter((r) => r.status === 'yes').length;

  // Ciclo al tocar: no vino → temprano → tarde → no vino (al revés si ya empezó el juego)
  const nextStatus = (current: AttendanceStatus | null): AttendanceStatus | null => {
    const cycle: (AttendanceStatus | null)[] = lineupStarted ? [null, 'late', 'early'] : [null, 'early', 'late'];
    return cycle[(cycle.indexOf(current) + 1) % cycle.length];
  };

  const toggle = async (player: ScorePlayer) => {
    const next = nextStatus(attendanceStatus(attendance, player.id));
    setSavingId(player.id);
    setError(null);
    try {
      const saved = await setPlayerAttendance(gameId, player.id, next);
      const others = attendance.filter((a) => a.player_id !== player.id);
      onChange(saved ? [...others, saved as AttendanceEntry] : others);
    } catch (e) {
      console.error('Error guardando asistencia:', e);
      const detail = (e as { message?: string })?.message;
      setError(`No se pudo guardar la asistencia${detail ? `: ${detail}` : ''}.`);
    } finally {
      setSavingId(null);
    }
  };

  return (
    <section className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-display text-sm font-semibold uppercase tracking-wider">¿Quién vino? ({attendance.length})</h3>
        <p className="text-xs text-muted-foreground">
          <span className="font-semibold text-win">{early} temprano</span> ·{' '}
          <span className="font-semibold text-clay">{late} tarde</span>
        </p>
      </div>
      <p className="text-xs text-muted-foreground">
        Toca a cada jugador conforme llega: una vez <strong>temprano</strong> (entra al lineup inicial), otra vez{' '}
        <strong>tarde</strong> (banca), otra más para quitarlo.
        {confirmed > 0 && ` Primero salen los ${confirmed} que confirmaron que venían.`}
      </p>
      <div className="flex flex-wrap gap-2">
        {sorted.map((p) => {
          const status = attendanceStatus(attendance, p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => toggle(p)}
              disabled={savingId === p.id}
              aria-label={`#${p.number} ${p.name}: ${status === 'early' ? 'llegó temprano' : status === 'late' ? 'llegó tarde' : 'no ha llegado'}`}
              className={cn(
                'flex min-h-11 items-center gap-2 rounded-md border-2 px-3 py-1.5 text-sm transition-colors hover:border-primary disabled:opacity-60',
                STATUS_STYLE[status ?? 'absent']
              )}
            >
              {status === 'early' && <UserCheck className="h-4 w-4 text-win" />}
              {status === 'late' && <Clock className="h-4 w-4 text-clay" />}
              <span className="font-scoreboard">#{p.number}</span>
              <span className={cn('font-semibold', !status && 'font-normal')}>{p.name}</span>
              {!status && rsvpOf(p.id) === 'yes' && <span className="text-xs text-win">confirmó</span>}
              {!status && rsvpOf(p.id) === 'no' && <span className="text-xs">dijo que no</span>}
            </button>
          );
        })}
      </div>
      {error && <p className="text-sm text-loss">{error}</p>}
    </section>
  );
}
