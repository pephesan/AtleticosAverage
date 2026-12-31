import { beforeEach, describe, expect, it } from 'vitest';
import { changeSuggestions, fieldersAt } from '../defense';
import { gameSituation, ourBases, theirBases } from '../diamond';
import { gameMvp, seasonRecords } from '../awards';
import { daysBetween, pitchLevel, recommendedRestDays } from '../pitch-count';
import { atBat, game, pitch, resetIds } from './helpers';

beforeEach(resetIds);

const P = (id: number, position: string, secondary: string[] = []) => ({ id, name: `J${id}`, number: id, position, secondary_positions: secondary });
const roster = [P(1, 'SS'), P(2, '2B'), P(3, 'CF'), P(4, 'C'), P(5, 'P'), P(6, '1B'), P(7, '3B'), P(8, 'LF'), P(9, 'RF'), P(10, 'LF', ['SS']), P(11, 'SS')];
const lineup = roster.slice(0, 9).map((p, i) => ({ id: i, player_id: p.id, batting_order: i + 1, position: p.position, player: p }));

describe('defensa', () => {
  const fielders = fieldersAt(lineup, [], 1);
  const err = (id: number) => ({ player_id: id });
  const present = [{ game_id: 1, player_id: 10, early: false, arrived_at: '' }, { game_id: 1, player_id: 11, early: false, arrived_at: '' }];

  it('con 1 error no sugiere cambio; con 2 sugiere al de la banca que juega esa posición', () => {
    expect(changeSuggestions({ fielders, errors: [err(1)], roster, attendance: present })).toHaveLength(0);
    const [s] = changeSuggestions({ fielders, errors: [err(1), err(1)], roster, attendance: present });
    expect(s.replacement?.id).toBe(11);
    expect(s.fit).toBe('principal');
  });

  it('si nadie de la banca la juega de principal, usa la secundaria', () => {
    const [s] = changeSuggestions({ fielders, errors: [err(1), err(1)], roster, attendance: [present[0]] });
    expect(s.replacement?.id).toBe(10);
    expect(s.fit).toBe('secundaria');
  });

  it('"dejarlo en el campo" quita el aviso hasta el siguiente error', () => {
    const dismissed = new Map([[1, 2]]);
    expect(changeSuggestions({ fielders, errors: [err(1), err(1)], roster, attendance: present, dismissed })).toHaveLength(0);
    expect(changeSuggestions({ fielders, errors: [err(1), err(1), err(1)], roster, attendance: present, dismissed })).toHaveLength(1);
  });
});

describe('diamante', () => {
  it('un doble avanza al corredor de 1ª hasta 3ª', () => {
    expect(ourBases([atBat(1, '1B'), atBat(2, '2B')], 1)).toEqual([null, 2, 1]);
  });

  it('la base por bolas solo empuja a los obligados', () => {
    expect(ourBases([atBat(1, '2B'), atBat(2, 'BB')], 1)).toEqual([2, 1, null]);
  });

  it('quien ya anotó sale del campo; el jonrón limpia las bases', () => {
    expect(ourBases([atBat(1, '1B', { runs_scored: 1 }), atBat(2, 'HR', { runs_scored: 1 })], 1)).toEqual([null, null, null]);
  });

  it('el rival: corredores según hits y bases por bolas menos carreras', () => {
    expect(theirBases([pitch(9, 'H'), pitch(9, 'BB'), pitch(9, 'R')], 1).filter((b) => b !== null)).toHaveLength(1);
  });

  it('sabe quién batea: de visitantes, al tercer out batea el rival en la baja', () => {
    const s = gameSituation([atBat(1, 'K'), atBat(2, 'F8'), atBat(3, 'G6-3')], [], true);
    expect(s.battingSide).toBe('them');
    expect(s.half).toBe('baja');
    expect(s.inning).toBe(1);
  });
});

describe('premios', () => {
  it('jugador del juego: el pitcher que dominó y ganó le gana a un bateador', () => {
    const g = game(1, { result: 'W', winning_pitcher_id: 9 });
    const atBats = [atBat(1, 'HR', { runs_scored: 1, rbis: 2 })];
    const pitching = [...Array(15)].map((_, i) => pitch(9, i % 2 ? 'K' : 'OUT', { inning: Math.floor(i / 3) + 1 }));
    expect(gameMvp(g, atBats, pitching)?.playerId).toBe(9);
  });

  it('récords de temporada: más hits en un juego', () => {
    const games = [game(1, { result: 'W' }), game(2, { result: 'L' })];
    const atBats = [atBat(1, '1B', { game_id: 1 }), atBat(2, '1B', { game_id: 2 }), atBat(2, '2B', { game_id: 2 })];
    const hits = seasonRecords(games, atBats, []).find((r) => r.label.startsWith('Más hits'));
    expect(hits).toMatchObject({ playerId: 2, value: 2 });
  });
});

describe('conteo de lanzamientos', () => {
  it('avisa a los 75 y marca límite a los 100', () => {
    expect(pitchLevel(74)).toBe('ok');
    expect(pitchLevel(75)).toBe('warning');
    expect(pitchLevel(100)).toBe('limit');
  });

  it('días de descanso', () => {
    expect(recommendedRestDays(30)).toBe(0);
    expect(recommendedRestDays(90)).toBe(4);
    expect(daysBetween('2027-01-03', '2027-01-10')).toBe(7);
  });
});
