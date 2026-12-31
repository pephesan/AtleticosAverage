// src/lib/team-stats.ts
// Cálculos de temporada desde las jugadas guardadas: bateo por jugador, resumen
// del equipo, récord contra cada rival, juego por juego, rachas, asistencia y
// pizarra por inning. Todo es puro: recibe datos, no consulta la base.

import { computeBattingStats, type AtBatRow } from '@/lib/batting';
import { era, pitchingLine, whip, type PitchingEvent } from '@/lib/pitching';

export interface SeasonGame {
  id: number;
  date: string;
  opponent: string;
  location: 'home' | 'away';
  score_us: number | null;
  score_them: number | null;
  result: 'W' | 'L' | 'T' | null;
  winning_pitcher_id?: number | null;
  losing_pitcher_id?: number | null;
}

export interface SeasonAtBat extends AtBatRow {
  inning: number;
}

export interface SeasonAttendance {
  game_id: number;
  player_id: number;
  early: boolean;
}

export type BattingStats = ReturnType<typeof computeBattingStats> & { player_id: number };

export const ops = (s: { on_base_percentage: number; slugging_percentage: number }) =>
  s.on_base_percentage + s.slugging_percentage;

/** ".312"; "1.050" si pasa de 1 */
export const formatAverage = (value: number) => (value >= 1 ? value.toFixed(3) : value.toFixed(3).replace(/^0/, ''));

/** Bateo de cada jugador del roster (los que no han bateado, en 0) */
export function battingByPlayer(playerIds: number[], atBats: AtBatRow[]): BattingStats[] {
  return playerIds.map((player_id) => ({
    player_id,
    ...computeBattingStats(atBats.filter((ab) => ab.player_id === player_id)),
  }));
}

export interface Record3 {
  wins: number;
  losses: number;
  ties: number;
}

const recordOf = (games: SeasonGame[]): Record3 => ({
  wins: games.filter((g) => g.result === 'W').length,
  losses: games.filter((g) => g.result === 'L').length,
  ties: games.filter((g) => g.result === 'T').length,
});

export const formatRecord = (r: Record3) => `${r.wins}-${r.losses}${r.ties > 0 ? `-${r.ties}` : ''}`;

/** Porcentaje de ganados: los empates cuentan como medio juego */
export const winPct = (r: Record3) => {
  const total = r.wins + r.losses + r.ties;
  return total > 0 ? (r.wins + r.ties / 2) / total : 0;
};

/** Resumen del equipo en la temporada */
export function teamSummary(games: SeasonGame[], atBats: AtBatRow[], pitching: PitchingEvent[]) {
  const played = games.filter((g) => g.result !== null);
  const runsFor = played.reduce((sum, g) => sum + (g.score_us ?? 0), 0);
  const runsAgainst = played.reduce((sum, g) => sum + (g.score_them ?? 0), 0);
  const pitchingTotals = pitchingLine(pitching);
  return {
    gamesPlayed: played.length,
    record: recordOf(played),
    home: recordOf(played.filter((g) => g.location === 'home')),
    away: recordOf(played.filter((g) => g.location === 'away')),
    runsFor,
    runsAgainst,
    runDiff: runsFor - runsAgainst,
    runsPerGame: played.length > 0 ? runsFor / played.length : 0,
    runsAgainstPerGame: played.length > 0 ? runsAgainst / played.length : 0,
    batting: computeBattingStats(atBats),
    pitching: pitchingTotals,
    era: era(pitchingTotals),
    whip: whip(pitchingTotals),
  };
}

export interface OpponentRecord extends Record3 {
  opponent: string;
  games: number;
  runsFor: number;
  runsAgainst: number;
}

/** Récord contra cada rival (sin distinguir mayúsculas ni espacios de más) */
export function recordVsOpponents(games: SeasonGame[]): OpponentRecord[] {
  const byKey = new Map<string, SeasonGame[]>();
  for (const g of games.filter((game) => game.result !== null)) {
    const key = g.opponent.trim().toLowerCase();
    byKey.set(key, [...(byKey.get(key) ?? []), g]);
  }
  return [...byKey.values()]
    .map((list) => ({
      opponent: list[0].opponent.trim(),
      games: list.length,
      ...recordOf(list),
      runsFor: list.reduce((sum, g) => sum + (g.score_us ?? 0), 0),
      runsAgainst: list.reduce((sum, g) => sum + (g.score_them ?? 0), 0),
    }))
    .sort((a, b) => b.games - a.games || a.opponent.localeCompare(b.opponent));
}

export interface GameLogEntry {
  game: SeasonGame;
  stats: ReturnType<typeof computeBattingStats>;
}

/** Juegos en que bateó el jugador, del más reciente al más antiguo */
export function playerGameLog(playerId: number, games: SeasonGame[], atBats: AtBatRow[]): GameLogEntry[] {
  const own = atBats.filter((ab) => ab.player_id === playerId);
  return games
    .filter((g) => own.some((ab) => ab.game_id === g.id))
    .sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id)
    .map((game) => ({ game, stats: computeBattingStats(own.filter((ab) => ab.game_id === game.id)) }));
}

/** Juegos seguidos (los más recientes) con al menos un hit */
export function hitStreak(log: GameLogEntry[]) {
  let streak = 0;
  for (const entry of log) {
    if (entry.stats.hits === 0) break;
    streak++;
  }
  return streak;
}

/** Bateo en sus últimos N juegos */
export function lastGames(playerId: number, log: GameLogEntry[], atBats: AtBatRow[], n = 5) {
  const ids = new Set(log.slice(0, n).map((e) => e.game.id));
  return { games: ids.size, stats: computeBattingStats(atBats.filter((ab) => ab.player_id === playerId && ids.has(ab.game_id))) };
}

/**
 * Asistencia: de los juegos en que se pasó lista, a cuántos vino y en cuántos
 * llegó temprano.
 */
export function playerAttendance(playerId: number, attendance: SeasonAttendance[]) {
  const gamesWithRollCall = new Set(attendance.map((a) => a.game_id));
  const own = attendance.filter((a) => a.player_id === playerId);
  const attended = new Set(own.map((a) => a.game_id)).size;
  return {
    games: gamesWithRollCall.size,
    attended,
    early: own.filter((a) => a.early).length,
    pct: gamesWithRollCall.size > 0 ? attended / gamesWithRollCall.size : null,
  };
}

export interface LinescoreRow {
  runs: (number | null)[];
  totalRuns: number;
  hits: number;
}

/**
 * Pizarra por inning. Nuestras carreras salen de los turnos; las del rival, del
 * pitcheo (si no se anotó pitcheo, sus innings quedan vacíos).
 */
export function linescore(
  atBats: SeasonAtBat[],
  pitching: PitchingEvent[],
  minInnings = 9
): { innings: number; us: LinescoreRow; them: LinescoreRow } {
  const innings = Math.max(minInnings, ...atBats.map((ab) => ab.inning), ...pitching.map((e) => e.inning));
  const range = Array.from({ length: innings }, (_, i) => i + 1);
  const ourRuns = (inning: number) => {
    const plays = atBats.filter((ab) => ab.inning === inning);
    return plays.length > 0 ? plays.reduce((sum, ab) => sum + (ab.runs_scored || 0), 0) : null;
  };
  const theirRuns = (inning: number) => {
    const events = pitching.filter((e) => e.inning === inning);
    return events.length > 0 ? pitchingLine(events).runs : null;
  };
  return {
    innings,
    us: {
      runs: range.map(ourRuns),
      totalRuns: atBats.reduce((sum, ab) => sum + (ab.runs_scored || 0), 0),
      hits: computeBattingStats(atBats).hits,
    },
    them: {
      runs: range.map(theirRuns),
      totalRuns: pitchingLine(pitching).runs,
      hits: pitchingLine(pitching).hits,
    },
  };
}
