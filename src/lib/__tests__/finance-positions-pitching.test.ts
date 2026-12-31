import { beforeEach, describe, expect, it, vi, afterEach } from 'vitest';
import { daysUntil, formatDate, formatMoney, goalProgress, suggestedShare, todayISO, type Contribution, type Goal } from '../finance';
import { assignPositions, formatPositions, parsePositions, positionFit, secondaryPositions, suggestPosition, uncoveredPositions, FIELD_POSITIONS } from '../positions';
import { era, formatRate, opponentOuts, pitchingLine, seasonPitching, strikeoutsPerGame, whip } from '../pitching';
import { game, pitch, resetIds } from './helpers';

beforeEach(resetIds);

describe('finanzas', () => {
  const goal: Goal = { id: 1, name: 'Uniformes', description: null, total_amount: 1000, amount_per_player: 0, type: 'meta', status: 'active', due_date: '2027-02-01', created_at: '' };
  const players = [{ id: 1, name: 'Ana', number: 7 }, { id: 2, name: 'Beto', number: 3 }, { id: 3, name: 'Caro', number: 1 }];
  const pay = (id: number, player_id: number, amount: number | string, date = '2027-01-10', concept_id = 1): Contribution => ({
    id, player_id, concept_id, amount_paid: amount as number, payment_date: date, payment_method: 'efectivo', notes: null,
  });

  it('progreso de la meta: recaudado, lo que falta y quién no ha puesto', () => {
    const p = goalProgress(goal, [pay(1, 1, 300), pay(2, 1, 200), pay(3, 2, 100), pay(4, 2, 999, '2027-01-10', 2)], players);
    expect(p.raised).toBe(600);
    expect(p.remaining).toBe(400);
    expect(p.surplus).toBe(0);
    expect(p.percent).toBe(60);
    expect(p.reached).toBe(false);
    expect(p.contributors.map((c) => [c.player.id, c.total, c.count])).toEqual([[1, 500, 2], [2, 100, 1]]);
    expect(p.notYet.map((x) => x.id)).toEqual([3]);
  });

  it('montos que llegan como texto desde la base se suman bien', () => {
    expect(goalProgress(goal, [pay(1, 1, '250.50'), pay(2, 2, '249.50')], players).raised).toBe(500);
  });

  it('meta cubierta con sobrante', () => {
    const p = goalProgress(goal, [pay(1, 1, 1200)], players);
    expect(p.reached).toBe(true);
    expect(p.remaining).toBe(0);
    expect(p.surplus).toBe(200);
  });

  it('meta en cero no divide entre cero', () => {
    const p = goalProgress({ ...goal, total_amount: 0 }, [], players);
    expect(p.percent).toBe(0);
    expect(p.reached).toBe(false);
  });

  it('jugador borrado sigue apareciendo con su aportación', () => {
    expect(goalProgress(goal, [pay(1, 99, 100)], players).contributors[0].player.name).toBe('Jugador eliminado');
  });

  it('aportaciones de la más reciente a la más antigua', () => {
    const p = goalProgress(goal, [pay(1, 1, 1, '2027-01-01'), pay(2, 1, 1, '2027-01-05'), pay(3, 1, 1, '2027-01-05')], players);
    expect(p.contributions.map((c) => c.id)).toEqual([3, 2, 1]);
  });

  it('cuota sugerida redondea hacia arriba', () => {
    expect(suggestedShare(1000, 3)).toBe(334);
    expect(suggestedShare(1000, 0)).toBe(1000);
  });

  it('formato de dinero y fechas en español', () => {
    expect(formatMoney(1500)).toMatch(/\$1,500$/);
    expect(formatMoney(99.5)).toMatch(/99\.50/);
    expect(formatDate('2027-01-03')).toBe('3 de enero de 2027');
    expect(formatDate('2027-01-03T23:59:00+00:00')).toBe('3 de enero de 2027'); // sin brincar de día
  });

  describe('días para la fecha límite', () => {
    beforeEach(() => vi.useFakeTimers({ now: new Date(2027, 0, 10, 22, 0) }));
    afterEach(() => vi.useRealTimers());
    it('cuenta en días de calendario', () => {
      expect(todayISO()).toBe('2027-01-10');
      expect(daysUntil('2027-01-10')).toBe(0);
      expect(daysUntil('2027-01-15')).toBe(5);
      expect(daysUntil('2027-01-08')).toBe(-2);
    });
  });
});

describe('posiciones', () => {
  it('secundarias limpias y formato', () => {
    const p = { position: '2B', secondary_positions: ['CF', '2B', 'XX', 'LF'] };
    expect(secondaryPositions(p)).toEqual(['LF', 'CF']);
    expect(formatPositions(p)).toBe('2B · LF, CF');
    expect(formatPositions({ position: 'C', secondary_positions: null })).toBe('C');
    expect(positionFit(p, '2B')).toBe(0);
    expect(positionFit(p, 'CF')).toBe(1);
    expect(positionFit(p, 'P')).toBeNull();
  });

  it('lee lo que escriben en la importación', () => {
    expect(parsePositions('ss/cf/lf')).toEqual({ position: 'SS', secondary_positions: ['CF', 'LF'] });
    expect(parsePositions(' SS / SS ')).toEqual({ position: 'SS', secondary_positions: [] });
    expect(parsePositions('ZZ')).toHaveProperty('error');
    expect(parsePositions('')).toHaveProperty('error');
  });

  it('sugiere la principal o la primera secundaria libre', () => {
    const p = { position: 'SS', secondary_positions: ['2B'] };
    expect(suggestPosition(p, new Set())).toBe('SS');
    expect(suggestPosition(p, new Set(['SS']))).toBe('2B');
    expect(suggestPosition(p, new Set(['SS', '2B']))).toBe('');
  });

  it('acomoda la defensa cubriendo las 9 posiciones', () => {
    const players = [
      { id: 1, position: 'SS' }, { id: 2, position: 'SS' }, { id: 3, position: 'SS', secondary_positions: ['2B'] },
      { id: 4, position: 'C' }, { id: 5, position: 'P' }, { id: 6, position: '1B' }, { id: 7, position: '3B' },
      { id: 8, position: 'LF' }, { id: 9, position: 'CF' }, { id: 10, position: 'RF' }, { id: 11, position: 'DH' },
    ];
    const slots = players.map((p) => ({ player_id: p.id, position: '' }));
    const result = assignPositions(slots, players);
    expect(uncoveredPositions(result)).toEqual([]);
    expect(result.find((s) => s.player_id === 3)?.position).toBe('2B'); // usa su secundaria
    expect(result.find((s) => s.player_id === 11)?.position).toBe('DH');
    expect(result.filter((s) => s.position === 'EH')).toHaveLength(1);
    expect(result).toHaveLength(11);
  });

  it('respeta lo ya elegido cuando no estorba', () => {
    const players = FIELD_POSITIONS.map((pos, i) => ({ id: i + 1, position: pos, secondary_positions: ['LF', 'CF', 'RF'] }));
    const slots = players.map((p) => ({ player_id: p.id, position: p.position }));
    expect(assignPositions(slots, players).map((s) => s.position)).toEqual([...FIELD_POSITIONS]);
  });

  it('pocos jugadores o lineup vacío no truena', () => {
    expect(assignPositions([], [])).toEqual([]);
    const two = assignPositions([{ player_id: 1, position: '' }, { player_id: 2, position: '' }], [{ id: 1, position: 'P' }]);
    expect(two.map((s) => s.position)).toContain('P');
    expect(uncoveredPositions(two)).toHaveLength(7);
  });
});

describe('pitcheo', () => {
  it('el jonrón cuenta como hit y carrera limpia; la carrera sucia no cuenta en el ERA', () => {
    const line = pitchingLine([pitch(1, 'HR'), pitch(1, 'UR'), pitch(1, 'HBP'), pitch(1, 'OUT'), pitch(1, 'K'), pitch(1, 'OUT')]);
    expect(line).toMatchObject({ outs: 3, hits: 1, runs: 2, earnedRuns: 1, hitBatters: 1, homeRuns: 1 });
    expect(era(line)).toBe(9);
    expect(whip(line)).toBe(1);
    expect(strikeoutsPerGame(line)).toBe(9);
  });

  it('sin outs no hay tasas (se muestra "-")', () => {
    const line = pitchingLine([pitch(1, 'H')]);
    expect(whip(line)).toBeNull();
    expect(strikeoutsPerGame(line)).toBeNull();
    expect(formatRate(null)).toBe('-');
    expect(formatRate(2.456)).toBe('2.46');
  });

  it('outs del rival por inning', () => {
    expect(opponentOuts([pitch(1, 'K'), pitch(1, 'OUT', { inning: 2 })], 1)).toBe(1);
  });

  it('temporada por pitcher con ganados y perdidos, aunque no tenga jugadas', () => {
    const events = [pitch(1, 'K', { game_id: 1 }), pitch(1, 'OUT', { game_id: 2 }), pitch(2, 'H', { game_id: 2 })];
    const games = [game(1, { winning_pitcher_id: 1 }), game(2, { losing_pitcher_id: 1 }), game(3, { winning_pitcher_id: 3 })];
    const season = seasonPitching(events, games);
    expect(season.find((s) => s.playerId === 1)).toMatchObject({ games: 2, wins: 1, losses: 1, outs: 2 });
    expect(season.find((s) => s.playerId === 3)).toMatchObject({ games: 0, wins: 1, outs: 0 });
    expect(season).toHaveLength(3);
  });
});
