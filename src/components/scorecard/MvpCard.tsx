// src/components/scorecard/MvpCard.tsx
// Jugador del juego, al terminar.
import { gameMvp } from '@/lib/awards';
import type { AtBatRow } from '@/lib/batting';
import type { PitchingEvent } from '@/lib/pitching';
import type { ScorePlayer } from '@/lib/scorecard';
import { Trophy } from 'lucide-react';

export function MvpCard({
  game,
  atBats,
  pitching,
  players,
}: {
  game: { id: number; winning_pitcher_id?: number | null };
  atBats: AtBatRow[];
  pitching: PitchingEvent[];
  players: ScorePlayer[];
}) {
  const mvp = gameMvp({ id: game.id, winning_pitcher_id: game.winning_pitcher_id ?? null }, atBats, pitching);
  const player = mvp && players.find((p) => p.id === mvp.playerId);
  if (!mvp || !player) return null;

  return (
    <div className="mvp-reveal flex items-center gap-4 rounded-xl border-2 border-gold bg-gold/10 px-5 py-4">
      <Trophy className="h-10 w-10 shrink-0 text-gold" aria-hidden />
      <div className="min-w-0">
        <p className="font-display text-xs uppercase tracking-[0.3em] text-muted-foreground">Jugador del juego</p>
        <p className="truncate text-2xl font-black">
          #{player.number} {player.name}
        </p>
        <p className="text-sm text-muted-foreground">{mvp.summary}</p>
      </div>
    </div>
  );
}
