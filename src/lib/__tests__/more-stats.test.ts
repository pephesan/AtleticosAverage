import { beforeEach, describe, expect, it } from 'vitest';
import { attendanceStatus, buildAutoLineup } from '../auto-lineup';
import { mvpCounts, gamePoints } from '../awards';
import { ourBases, gameSituation } from '../diamond';
import { battingByPlayer, formatAverage, formatRecord, lastGames, ops, playerGameLog } from '../team-stats';
import { atBat, game, pitch, resetIds } from './helpers';

beforeEach(resetIds);

describe('orden al bat automático', () => {
  const positions = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
  const players = positions.map((pos, i) => ({ id: i + 1, name: `J${i + 1}`, number: i + 1, position: pos }));
  const attendance = players.map((p, i) => ({ game_id: 1, player_id: p.id, early: true, arrived_at: `2027-01-03T08:0${i}:00Z` }));
  const stat = (player_id: number, obp: number, slg: number, at_bats = 20) => ({ player_id, at_bats, on_base_percentage: obp, slugging_percentage: slg });

  it('los mejores (OPS) arriba; el primer bate es el que más se embasa', () => {
    const stats = [stat(1, 0.3, 0.3), stat(2, 0.45, 0.4), stat(3, 0.35, 0.8), stat(4, 0.2, 0.2, 5)];
    const result = buildAutoLineup(players, attendance, stats);
    const order = result.slots.map((s) => s.player_id);
    expect(order[0]).toBe(2); // OBP .450
    expect(order[1]).toBe(3); // mejor OPS
    expect(order[2]).toBe(1);
    expect(result.rankedByStats).toBe(3); // el 4 tiene menos de 10 turnos
    expect(order.indexOf(4)).toBeGreaterThan(2);
  });

  it('nadie con estadísticas: orden de llegada', () => {
    expect(buildAutoLineup(players, attendance, []).slots.map((s) => s.player_id)).toEqual(players.map((p) => p.id));
  });

  it('ignora a quien pasó lista pero ya no está en el roster', () => {
    const result = buildAutoLineup(players.slice(0, 3), attendance, []);
    expect(result.slots).toHaveLength(3);
  });

  it('cuenta cuántos de los que llegaron tarde tuvieron que entrar', () => {
    const late = attendance.map((a, i) => ({ ...a, early: i < 7 }));
    expect(buildAutoLineup(players, late, []).lateUsed).toBe(2);
  });

  it('estado de asistencia', () => {
    expect(attendanceStatus(attendance, 1)).toBe('early');
    expect(attendanceStatus([{ ...attendance[0], early: false }], 1)).toBe('late');
    expect(attendanceStatus(attendance, 99)).toBeNull();
  });
});

describe('MVP de la temporada', () => {
  it('solo cuenta juegos terminados', () => {
    const games = [game(1, { result: 'W' }), game(2, { result: 'L' }), game(3)];
    const atBats = [atBat(1, 'HR', { game_id: 1, runs_scored: 1, rbis: 3 }), atBat(1, '2B', { game_id: 2, rbis: 1 }), atBat(2, 'HR', { game_id: 3, rbis: 4 })];
    const counts = mvpCounts(games, atBats, []);
    expect(counts.get(1)).toBe(2);
    expect(counts.has(2)).toBe(false);
  });

  it('un juego sin nada destacado no tiene MVP', () => {
    expect(mvpCounts([game(1, { result: 'L' })], [atBat(1, 'K')], []).size).toBe(0);
  });

  it('puntos de un juego para todos los que participaron', () => {
    const g = game(1, { result: 'W', winning_pitcher_id: 9 });
    const atBats = [atBat(1, '2B', { rbis: 1 })];
    const pitching = [pitch(9, 'K'), pitch(9, 'K'), pitch(9, 'OUT'), pitch(9, 'R')];
    expect(gamePoints(1, g, atBats, pitching)).toEqual({ playerId: 1, points: 3, summary: '1-1, 1 extra base, 1 CI' });
    // 1 inning + 2 ponches (1) − 1 carrera + 2 por ganar = 3
    expect(gamePoints(9, g, atBats, pitching)).toEqual({ playerId: 9, points: 3, summary: '1 IP, 2 K, ganó' });
    expect(gamePoints(5, g, atBats, pitching)).toEqual({ playerId: 5, points: 0, summary: '' });
  });
});

describe('diamante: más jugadas', () => {
  it('escogencia: sale el de 1ª y el bateador se queda', () => {
    expect(ourBases([atBat(1, '1B'), atBat(2, 'FC')], 1)).toEqual([2, null, null]);
  });

  it('doble play: sale el corredor más atrasado', () => {
    expect(ourBases([atBat(1, '2B'), atBat(2, 'BB'), atBat(3, 'DP')], 1)).toEqual([null, 1, null]);
  });

  it('bases llenas y base por bolas: entra uno, siguen llenas', () => {
    const plays = [atBat(1, '1B'), atBat(2, 'BB'), atBat(3, 'E'), atBat(4, 'HBP')];
    expect(ourBases(plays, 1).every((b) => b !== null)).toBe(true);
  });

  it('de locales batea primero el rival', () => {
    expect(gameSituation([], [], false)).toMatchObject({ battingSide: 'them', half: 'alta', inning: 1 });
    expect(gameSituation([], [], true)).toMatchObject({ battingSide: 'us', half: 'alta', inning: 1 });
  });
});

describe('más estadísticas', () => {
  it('formato de promedio', () => {
    expect(formatAverage(0.3125)).toBe('.313');
    expect(formatAverage(1.05)).toBe('1.050');
    expect(formatAverage(0)).toBe('.000');
    expect(ops({ on_base_percentage: 0.4, slugging_percentage: 0.5 })).toBeCloseTo(0.9);
    expect(formatRecord({ wins: 3, losses: 1, ties: 0 })).toBe('3-1');
  });

  it('bateo de todo el roster, incluidos los que no han bateado', () => {
    const rows = battingByPlayer([1, 2], [atBat(1, '1B')]);
    expect(rows.map((r) => [r.player_id, r.hits])).toEqual([[1, 1], [2, 0]]);
  });

  it('últimos juegos', () => {
    const games = [1, 2, 3, 4, 5, 6].map((id) => game(id, { result: 'W' }));
    const atBats = games.map((g) => atBat(1, g.id === 1 ? 'HR' : 'K', { game_id: g.id }));
    const log = playerGameLog(1, games, atBats);
    const recent = lastGames(1, log, atBats);
    expect(recent.games).toBe(5);
    expect(recent.stats.home_runs).toBe(0); // el jonrón fue en el juego más viejo
    expect(lastGames(1, log, atBats, 10).stats.home_runs).toBe(1);
  });
});
