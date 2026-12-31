// src/lib/awards.ts
// Premios: jugador del juego (MVP) y récords de la temporada.
import { computeBattingStats, type AtBatRow } from './batting';
import { pitchingLine, type PitchingEvent } from './pitching';
import type { SeasonGame } from './team-stats';

const totalBases = (s: ReturnType<typeof computeBattingStats>) => s.hits + s.doubles + 2 * s.triples + 3 * s.home_runs;

export interface MvpCandidate {
  playerId: number;
  points: number;
  /** "3-4, 1 HR, 3 CI" */
  summary: string;
}

/**
 * Puntos del juego, fáciles de explicar:
 * - Bateo: bases totales + carreras + impulsadas + bases por bolas + robos.
 * - Pitcheo: 1 por inning lanzado + medio por ponche − 1 por carrera limpia,
 *   y 2 más si se llevó la victoria.
 */
export function gamePoints(
  playerId: number,
  game: Pick<SeasonGame, 'winning_pitcher_id'>,
  atBats: AtBatRow[],
  pitching: PitchingEvent[]
): MvpCandidate {
  const own = atBats.filter((ab) => ab.player_id === playerId);
  const ownPitching = pitching.filter((e) => e.player_id === playerId);
  const b = computeBattingStats(own);
  const p = pitchingLine(ownPitching);
  const won = game.winning_pitcher_id === playerId;

  const batting = totalBases(b) + b.runs + b.rbi + b.walks + b.stolen_bases;
  const pitched = ownPitching.length > 0 ? p.outs / 3 + p.strikeouts / 2 - p.earnedRuns + (won ? 2 : 0) : 0;

  const parts: string[] = [];
  if (own.length > 0) {
    parts.push(`${b.hits}-${b.at_bats}`);
    if (b.home_runs) parts.push(`${b.home_runs} HR`);
    if (b.doubles + b.triples) parts.push(`${b.doubles + b.triples} extra base`);
    if (b.rbi) parts.push(`${b.rbi} CI`);
    if (b.runs) parts.push(`${b.runs} C`);
    if (b.stolen_bases) parts.push(`${b.stolen_bases} BR`);
  }
  if (ownPitching.length > 0) {
    const ip = `${Math.floor(p.outs / 3)}${p.outs % 3 ? `.${p.outs % 3}` : ''}`;
    parts.push(`${ip} IP, ${p.strikeouts} K${won ? ', ganó' : ''}`);
  }

  return { playerId, points: Math.round((batting + pitched) * 10) / 10, summary: parts.join(', ') };
}

/** El mejor del juego; null si nadie hizo nada que cuente */
export function gameMvp(
  game: Pick<SeasonGame, 'id' | 'winning_pitcher_id'>,
  atBats: AtBatRow[],
  pitching: PitchingEvent[]
): MvpCandidate | null {
  const gameAtBats = atBats.filter((ab) => ab.game_id === game.id);
  const gamePitching = pitching.filter((e) => e.game_id === game.id);
  const ids = new Set([...gameAtBats.map((ab) => ab.player_id), ...gamePitching.map((e) => e.player_id)]);
  const ranked = [...ids]
    .map((id) => gamePoints(id, game, gameAtBats, gamePitching))
    .sort((a, b) => b.points - a.points || a.playerId - b.playerId);
  return ranked[0] && ranked[0].points > 0 ? ranked[0] : null;
}

/** Cuántas veces fue jugador del juego cada quien (solo juegos terminados) */
export function mvpCounts(games: SeasonGame[], atBats: AtBatRow[], pitching: PitchingEvent[]) {
  const counts = new Map<number, number>();
  for (const game of games.filter((g) => g.result !== null)) {
    const mvp = gameMvp(game, atBats, pitching);
    if (mvp) counts.set(mvp.playerId, (counts.get(mvp.playerId) ?? 0) + 1);
  }
  return counts;
}

export interface SeasonRecord {
  label: string;
  value: number;
  playerId: number;
  /** Juego donde se logró (si aplica) */
  game?: SeasonGame;
}

/** Lo mejor de la temporada en un solo juego y la racha de hit más larga */
export function seasonRecords(games: SeasonGame[], atBats: AtBatRow[], pitching: PitchingEvent[]): SeasonRecord[] {
  const played = games.filter((g) => g.result !== null).sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  const best: Record<string, SeasonRecord | undefined> = {};
  const consider = (key: string, label: string, value: number, playerId: number, game?: SeasonGame) => {
    if (value > 0 && (!best[key] || value > best[key]!.value)) best[key] = { label, value, playerId, game };
  };

  const streak = new Map<number, number>();
  for (const game of played) {
    const gameAtBats = atBats.filter((ab) => ab.game_id === game.id);
    const batters = new Set(gameAtBats.map((ab) => ab.player_id));
    for (const id of batters) {
      const s = computeBattingStats(gameAtBats.filter((ab) => ab.player_id === id));
      consider('hits', 'Más hits en un juego', s.hits, id, game);
      consider('rbi', 'Más impulsadas en un juego', s.rbi, id, game);
      consider('hr', 'Más jonrones en un juego', s.home_runs, id, game);
      consider('sb', 'Más robos en un juego', s.stolen_bases, id, game);
      // Racha: juegos seguidos con hit (un juego sin turnos oficiales no la corta)
      if (s.hits > 0) streak.set(id, (streak.get(id) ?? 0) + 1);
      else if (s.at_bats > 0) streak.set(id, 0);
      consider('streak', 'Racha de hit más larga (juegos)', streak.get(id) ?? 0, id);
    }
    const gamePitching = pitching.filter((e) => e.game_id === game.id);
    for (const id of new Set(gamePitching.map((e) => e.player_id))) {
      consider('k', 'Más ponches de un pitcher en un juego', pitchingLine(gamePitching.filter((e) => e.player_id === id)).strikeouts, id, game);
    }
  }
  return ['hits', 'rbi', 'hr', 'sb', 'streak', 'k'].map((k) => best[k]).filter((r): r is SeasonRecord => !!r);
}
