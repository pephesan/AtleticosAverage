// src/lib/pitching.ts
// Pitcheo: mientras batea el rival se anotan contadores rápidos (out, ponche,
// hit, base por bolas, carrera...) ligados al pitcher y al inning. De ahí salen
// IP, H, C, CL, BB, K, HR, ERA y WHIP.

export type PitchEventCode = 'OUT' | 'K' | 'H' | 'HR' | 'BB' | 'HBP' | 'R' | 'UR';

export interface PitchEventDef {
  code: PitchEventCode;
  label: string;
  hint: string;
  tone: 'good' | 'bad' | 'run';
}

export const PITCH_EVENTS: PitchEventDef[] = [
  { code: 'OUT', label: 'Out', hint: 'Rola, elevado, línea...', tone: 'good' },
  { code: 'K', label: 'Ponche', hint: 'Cuenta como out', tone: 'good' },
  { code: 'H', label: 'Hit', hint: 'Sencillo, doble o triple', tone: 'bad' },
  { code: 'HR', label: 'Jonrón', hint: 'Cuenta el hit y la carrera del bateador', tone: 'bad' },
  { code: 'BB', label: 'Base por bolas', hint: '4 bolas', tone: 'bad' },
  { code: 'HBP', label: 'Golpeado', hint: 'Le pegó al bateador', tone: 'bad' },
  { code: 'R', label: 'Carrera', hint: 'Anotó un corredor', tone: 'run' },
  { code: 'UR', label: 'Carrera sucia', hint: 'Anotó por un error: no cuenta en el ERA', tone: 'run' },
];

export interface PitchingEvent {
  id: number;
  game_id: number;
  player_id: number;
  inning: number;
  event: PitchEventCode;
}

/** Innings de un juego completo, para el ERA */
const GAME_INNINGS = 9;

export interface PitchingLine {
  outs: number;
  hits: number;
  runs: number;
  earnedRuns: number;
  walks: number;
  hitBatters: number;
  strikeouts: number;
  homeRuns: number;
}

export function pitchingLine(events: PitchingEvent[]): PitchingLine {
  const count = (code: PitchEventCode) => events.filter((e) => e.event === code).length;
  const homeRuns = count('HR');
  return {
    outs: count('OUT') + count('K'),
    hits: count('H') + homeRuns,
    runs: count('R') + count('UR') + homeRuns,
    earnedRuns: count('R') + homeRuns,
    walks: count('BB'),
    hitBatters: count('HBP'),
    strikeouts: count('K'),
    homeRuns,
  };
}

/** Entradas lanzadas en notación de béisbol: 5 outs = "1.2" */
export function formatInnings(outs: number) {
  return `${Math.floor(outs / 3)}.${outs % 3}`;
}

/** Carreras limpias por juego completo */
export function era(line: PitchingLine): number | null {
  return line.outs > 0 ? (line.earnedRuns * GAME_INNINGS * 3) / line.outs : null;
}

/** Bases por bolas + hits por entrada */
export function whip(line: PitchingLine): number | null {
  return line.outs > 0 ? ((line.walks + line.hits) * 3) / line.outs : null;
}

/** Ponches por juego completo */
export function strikeoutsPerGame(line: PitchingLine): number | null {
  return line.outs > 0 ? (line.strikeouts * GAME_INNINGS * 3) / line.outs : null;
}

export const formatRate = (value: number | null) => (value === null ? '-' : value.toFixed(2));

/** Outs del rival en un inning */
export function opponentOuts(events: PitchingEvent[], inning: number) {
  return pitchingLine(events.filter((e) => e.inning === inning)).outs;
}

/** Inning en que batea el rival: el de la última jugada, o el siguiente si ya hubo 3 outs */
export function currentOpponentInning(events: PitchingEvent[]) {
  if (events.length === 0) return 1;
  const last = events.reduce((best, e) => (e.inning > best.inning || (e.inning === best.inning && e.id > best.id) ? e : best));
  return opponentOuts(events, last.inning) >= 3 ? last.inning + 1 : last.inning;
}

/** Pitchers que lanzaron en un juego, en el orden en que entraron */
export function pitchersInOrder(events: PitchingEvent[]): number[] {
  return [...new Set([...events].sort((a, b) => a.id - b.id).map((e) => e.player_id))];
}

export interface SeasonPitching extends PitchingLine {
  playerId: number;
  games: number;
  wins: number;
  losses: number;
}

/** Totales de la temporada por pitcher, con su récord de ganados y perdidos */
export function seasonPitching(
  events: PitchingEvent[],
  games: { id: number; winning_pitcher_id?: number | null; losing_pitcher_id?: number | null }[]
): SeasonPitching[] {
  const ids = new Set([
    ...events.map((e) => e.player_id),
    ...games.flatMap((g) => [g.winning_pitcher_id, g.losing_pitcher_id]).filter((id): id is number => id != null),
  ]);
  return [...ids].map((playerId) => {
    const own = events.filter((e) => e.player_id === playerId);
    return {
      playerId,
      ...pitchingLine(own),
      games: new Set(own.map((e) => e.game_id)).size,
      wins: games.filter((g) => g.winning_pitcher_id === playerId).length,
      losses: games.filter((g) => g.losing_pitcher_id === playerId).length,
    };
  });
}
