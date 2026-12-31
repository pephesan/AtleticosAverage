import { beforeEach, describe, expect, it } from 'vitest';
import { formatAverage, formatRecord, hitStreak, linescore, playerAttendance, playerGameLog, recordVsOpponents, teamSummary, winPct } from '../team-stats';
import { atBat, game, pitch, resetIds } from './helpers';

beforeEach(resetIds);

describe('estadísticas del equipo', () => {
  const games = [
    game(1, { opponent: 'Noroeste', location: 'home', score_us: 5, score_them: 3, result: 'W' }),
    game(2, { opponent: 'noroeste ', location: 'away', score_us: 2, score_them: 6, result: 'L' }),
    game(3, { opponent: 'Halcones', location: 'home', score_us: 4, score_them: 4, result: 'T' }),
    game(4, { opponent: 'Futuro' }), // aún no se juega
  ];

  it('récord, local/visitante y carreras a favor y en contra', () => {
    const t = teamSummary(games, [], []);
    expect(t.gamesPlayed).toBe(3);
    expect(formatRecord(t.record)).toBe('1-1-1');
    expect(formatRecord(t.home)).toBe('1-0-1');
    expect(formatRecord(t.away)).toBe('0-1');
    expect(t.runsFor).toBe(11);
    expect(t.runsAgainst).toBe(13);
    expect(t.runDiff).toBe(-2);
  });

  it('el empate cuenta como medio juego ganado', () => {
    expect(winPct({ wins: 1, losses: 1, ties: 1 })).toBeCloseTo(0.5, 3);
  });

  it('junta al mismo rival aunque esté escrito distinto', () => {
    const vs = recordVsOpponents(games);
    const noroeste = vs.find((o) => o.opponent.trim().toLowerCase() === 'noroeste');
    expect(noroeste?.games).toBe(2);
  });

  it('formatea promedios como en béisbol', () => {
    expect(formatAverage(0.3125)).toBe('.313');
    expect(formatAverage(1.05)).toBe('1.050');
  });

  it('juego por juego y racha de hit', () => {
    const atBats = [atBat(1, '1B', { game_id: 1 }), atBat(1, 'K', { game_id: 2 }), atBat(1, '2B', { game_id: 3 })];
    const log = playerGameLog(1, games, atBats);
    expect(log.map((e) => e.game.id)).toEqual([3, 2, 1]); // del más reciente al más viejo
    expect(hitStreak(log)).toBe(1);
  });

  it('asistencia: solo cuentan los juegos en que se pasó lista', () => {
    const attendance = [
      { game_id: 1, player_id: 1, early: true },
      { game_id: 1, player_id: 2, early: false },
      { game_id: 2, player_id: 2, early: true },
    ];
    const a = playerAttendance(1, attendance);
    expect(a.games).toBe(2);
    expect(a.attended).toBe(1);
    expect(a.pct).toBeCloseTo(0.5, 3);
  });

  it('pizarra: carreras por inning de cada equipo', () => {
    const atBats = [atBat(1, 'HR', { inning: 1, runs_scored: 1 }), atBat(2, 'K', { inning: 2 })];
    const board = linescore(atBats, [pitch(9, 'R', { inning: 1 }), pitch(9, 'OUT', { inning: 2 })]);
    expect(board.us.runs[0]).toBe(1);
    expect(board.us.runs[1]).toBe(0);
    expect(board.them.runs[0]).toBe(1);
    expect(board.us.totalRuns).toBe(1);
    expect(board.us.hits).toBe(1);
  });
});
