import { describe, expect, it } from 'vitest';
import { assignPositions, uncoveredPositions } from '../positions';
import { buildAutoLineup } from '../auto-lineup';

const P = (id: number, position: string, secondary: string[] = []) => ({ id, name: `J${id}`, number: id, position, secondary_positions: secondary });

describe('lineup y posiciones', () => {
  it('completa el campo usando posiciones secundarias (3 de 2B y nadie en CF)', () => {
    const players = [P(1, 'P'), P(2, 'C'), P(3, '1B'), P(4, '2B'), P(5, '2B', ['CF']), P(6, '2B'), P(7, 'SS'), P(8, 'LF'), P(9, 'RF', ['3B'])];
    const slots = players.map((p) => ({ player_id: p.id, position: '' }));
    const assigned = assignPositions(slots, players);
    expect(uncoveredPositions(assigned)).toEqual([]);
    expect(assigned.find((s) => s.player_id === 5)?.position).toBe('CF');
  });

  it('9 titulares (primero los que llegaron temprano) y el resto a la banca', () => {
    const players = [...Array(15)].map((_, i) => P(i + 1, ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'][i % 9]));
    const attendance = players.map((p, i) => ({
      game_id: 1,
      player_id: p.id,
      early: i !== 0, // el primero llegó tarde
      arrived_at: new Date(2027, 0, 3, 8, i).toISOString(),
    }));
    const result = buildAutoLineup(players, attendance, []);
    expect(result.slots).toHaveLength(9);
    expect(result.bench).toHaveLength(6);
    expect(result.slots.some((s) => s.player_id === 1)).toBe(false); // el que llegó tarde va a la banca
  });
});
