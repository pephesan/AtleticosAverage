import { beforeEach, describe, expect, it } from 'vitest';
import {
  RESULTS,
  activePlayerAt,
  buildResultCode,
  countsAsAtBat,
  currentInning,
  decodeScored,
  describeResult,
  encodeScored,
  getResultDef,
  isHit,
  nextBattingOrder,
  outsFor,
  outsInInning,
  playerLine,
  reachesBase,
  resultTone,
  runnersOnBase,
  runsInInning,
  sortByEntry,
  totalRuns,
  type LineupEntry,
  type Substitution,
} from '../scorecard';
import { atBat, resetIds } from './helpers';

beforeEach(resetIds);

describe('catálogo de jugadas', () => {
  it('cada botón del scorecard tiene una definición única y válida', () => {
    const codes = RESULTS.map((r) => r.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const r of RESULTS) {
      expect(getResultDef(r.code)).toBe(r);
      expect(r.outs).toBeGreaterThanOrEqual(0);
      expect(r.label.length).toBeGreaterThan(0);
    }
  });

  it('lee los códigos con fildeador y los antiguos', () => {
    expect(getResultDef('F8')?.code).toBe('F');
    expect(getResultDef('G6-3')?.code).toBe('G');
    expect(getResultDef('L4')?.code).toBe('L');
    expect(getResultDef('P6')?.code).toBe('F'); // "pop" antiguo
    expect(getResultDef('FC')?.code).toBe('FC'); // no confundir con elevado
    expect(getResultDef('ZZ')).toBeUndefined();
  });

  it('arma el código con el fildeador', () => {
    expect(buildResultCode('F', 8)).toBe('F8');
    expect(buildResultCode('G', 6)).toBe('G6-3');
    expect(buildResultCode('G', 3)).toBe('G3');
    expect(buildResultCode('K')).toBe('K');
  });

  it('describe la jugada en español', () => {
    expect(describeResult('F8')).toBe('Elevado al CF');
    expect(describeResult('G6-3')).toBe('Rola al SS');
    expect(describeResult('HR')).toBe('Jonrón');
    expect(describeResult('F')).toBe('Elevado');
    expect(describeResult('XYZ')).toBe('XYZ'); // algo desconocido no truena
  });

  it('hits, turnos oficiales, outs y quién se queda en base', () => {
    expect(['1B', '2B', '3B', 'HR'].every(isHit)).toBe(true);
    expect(isHit('BB')).toBe(false);
    expect(['BB', 'HBP', 'SAC', 'SF'].some(countsAsAtBat)).toBe(false);
    expect(countsAsAtBat('K')).toBe(true);
    expect(countsAsAtBat('E')).toBe(true);
    expect(outsFor('DP')).toBe(2);
    expect(outsFor('G6-3')).toBe(1);
    expect(outsFor('FC')).toBe(1);
    expect(outsFor('??')).toBe(0);
    expect(reachesBase('1B')).toBe(true);
    expect(reachesBase('HR')).toBe(false); // ya anotó
    expect(reachesBase('E')).toBe(true);
    expect(reachesBase('K')).toBe(false);
  });

  it('color de cada jugada', () => {
    expect(resultTone('2B')).toContain('bg-win');
    expect(resultTone('K')).toContain('bg-loss');
    expect(resultTone('BB')).toContain('bg-leather');
    expect(resultTone('F8')).toContain('bg-muted-foreground');
    expect(resultTone('??')).toContain('bg-muted');
  });
});

describe('carreras acreditadas en una jugada', () => {
  it('se guardan y se leen igual', () => {
    expect(encodeScored([12, 15])).toBe('anotaron:12,15');
    expect(decodeScored('anotaron:12,15')).toEqual([12, 15]);
    expect(encodeScored([])).toBeNull();
  });

  it('notas vacías o de otro tipo no truenan', () => {
    expect(decodeScored(null)).toEqual([]);
    expect(decodeScored('otra nota')).toEqual([]);
    expect(decodeScored('anotaron:12,,abc')).toEqual([12]);
  });
});

describe('flujo del juego', () => {
  it('juego nuevo: primer inning y batea el primero', () => {
    expect(currentInning([])).toBe(1);
    expect(nextBattingOrder([], 9)).toBe(1);
    expect(nextBattingOrder([], 0)).toBe(1);
  });

  it('cuenta outs y carreras del inning', () => {
    const plays = [atBat(1, 'K'), atBat(2, '1B', { runs_scored: 1 }), atBat(3, 'DP'), atBat(4, 'HR', { inning: 2, runs_scored: 1 })];
    expect(outsInInning(plays, 1)).toBe(3);
    expect(runsInInning(plays, 1)).toBe(1);
    expect(totalRuns(plays)).toBe(2);
  });

  it('al tercer out pasa al siguiente inning', () => {
    const plays = [atBat(1, 'K'), atBat(2, 'F8'), atBat(3, 'G6-3')];
    expect(currentInning(plays)).toBe(2);
    expect(currentInning(plays.slice(0, 2))).toBe(1);
  });

  it('el orden al bat da la vuelta al final del lineup', () => {
    expect(nextBattingOrder([atBat(9, '1B', { batting_order: 9 })], 9)).toBe(1);
    expect(nextBattingOrder([atBat(3, '1B', { batting_order: 3 })], 9)).toBe(4);
  });

  it('corregir un inning anterior no mueve el flujo actual', () => {
    const plays = [atBat(1, 'K', { inning: 3, batting_order: 5 })];
    const fix = atBat(2, '1B', { inning: 1, batting_order: 8 }); // anotada después, pero del 1er inning
    expect(currentInning([...plays, fix])).toBe(3);
    expect(nextBattingOrder([...plays, fix], 9)).toBe(6);
  });

  it('ordena las jugadas en el orden en que se anotaron', () => {
    const a = atBat(1, 'K');
    const b = atBat(2, 'K');
    expect(sortByEntry([b, a]).map((x) => x.id)).toEqual([a.id, b.id]);
  });

  it('corredores en base: los que se embasaron y no han anotado', () => {
    const plays = [atBat(1, '1B'), atBat(2, 'BB', { runs_scored: 1 }), atBat(3, 'K'), atBat(4, 'HR'), atBat(5, '2B', { inning: 2 })];
    expect(runnersOnBase(plays, 1).map((p) => p.player_id)).toEqual([1]);
  });
});

describe('cambios en el lineup', () => {
  const player = (id: number) => ({ id, name: `J${id}`, number: id });
  const lineup: LineupEntry[] = [{ id: 1, player_id: 1, batting_order: 1, position: 'SS', player: player(1) }];
  const subs: Substitution[] = [
    { id: 1, inning: 3, batting_order: 1, position: 'SS', player_out_id: 1, player_in_id: 7, player_in: player(7) },
    { id: 2, inning: 6, batting_order: 1, position: '2B', player_out_id: 7, player_in_id: 8, player_in: player(8) },
  ];

  it('antes del cambio batea el titular; después, el que entró', () => {
    expect(activePlayerAt(lineup, subs, 1, 2)?.id).toBe(1);
    expect(activePlayerAt(lineup, subs, 1, 3)?.id).toBe(7);
    expect(activePlayerAt(lineup, subs, 1, 7)).toMatchObject({ id: 8, position: '2B' });
  });

  it('un turno vacío devuelve nada, sin tronar', () => {
    expect(activePlayerAt(lineup, subs, 5, 1)).toBeUndefined();
  });
});

describe('línea del box score', () => {
  it('suma lo de un jugador en el juego', () => {
    const plays = [
      atBat(1, '1B', { runs_scored: 1 }),
      atBat(1, 'HR', { runs_scored: 1, rbis: 2 }),
      atBat(1, 'BB'),
      atBat(1, 'HBP'),
      atBat(1, 'K'),
      atBat(1, 'SF', { rbis: 1 }),
      atBat(2, '2B'),
    ];
    expect(playerLine(plays, 1)).toEqual({ atBats: 3, hits: 2, runs: 2, rbis: 3, walks: 2, strikeouts: 1 });
    expect(playerLine(plays, 99)).toEqual({ atBats: 0, hits: 0, runs: 0, rbis: 0, walks: 0, strikeouts: 0 });
  });

  it('valores vacíos (null) en carreras o impulsadas cuentan como cero', () => {
    const play = { ...atBat(1, '1B'), runs_scored: null, rbis: null };
    expect(playerLine([play], 1).runs).toBe(0);
    expect(totalRuns([play])).toBe(0);
  });
});
