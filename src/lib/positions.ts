// src/lib/positions.ts
// Posiciones de los jugadores (principal + secundarias) y acomodo automático
// de la defensa para que el lineup siempre se pueda completar.

import { EXTRA_HITTER } from '@/lib/scorecard';

export const POSITION_OPTIONS = [
  { value: 'P', label: 'Pitcher' },
  { value: 'C', label: 'Catcher' },
  { value: '1B', label: 'Primera Base' },
  { value: '2B', label: 'Segunda Base' },
  { value: '3B', label: 'Tercera Base' },
  { value: 'SS', label: 'Shortstop' },
  { value: 'LF', label: 'Left Field' },
  { value: 'CF', label: 'Center Field' },
  { value: 'RF', label: 'Right Field' },
  { value: 'DH', label: 'Designated Hitter' },
] as const;

export const POSITION_VALUES: string[] = POSITION_OPTIONS.map((p) => p.value);

/** Las 9 posiciones que hay que cubrir a la defensiva */
export const FIELD_POSITIONS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'] as const;
const DH = 'DH';

export interface PositionedPlayer {
  id?: number;
  position?: string | null;
  secondary_positions?: string[] | null;
}

/** Secundarias limpias: válidas, sin repetir y sin la principal */
export function secondaryPositions(player: PositionedPlayer): string[] {
  const list = player.secondary_positions ?? [];
  return POSITION_VALUES.filter((pos) => pos !== player.position && list.includes(pos));
}

/** "2B" o "2B · CF, LF" */
export function formatPositions(player: PositionedPlayer): string {
  const secondary = secondaryPositions(player);
  return secondary.length > 0 ? `${player.position} · ${secondary.join(', ')}` : player.position ?? '';
}

/** Qué tan bien juega un jugador una posición: 0 principal, 1 secundaria, null no la juega */
export function positionFit(player: PositionedPlayer, pos: string): 0 | 1 | null {
  if (player.position === pos) return 0;
  if (secondaryPositions(player).includes(pos)) return 1;
  return null;
}

/**
 * Lee "SS", "SS/CF" o "SS/CF/LF": la primera es
 * la principal y el resto las secundarias.
 */
export function parsePositions(token: string): { position: string; secondary_positions: string[] } | { error: string } {
  const parts = token
    .toUpperCase()
    .split('/')
    .map((p) => p.trim())
    .filter(Boolean);
  const invalid = parts.find((p) => !POSITION_VALUES.includes(p));
  if (parts.length === 0 || invalid) return { error: `Posición "${invalid ?? token}" no válida` };
  const [position, ...rest] = parts;
  return { position, secondary_positions: [...new Set(rest.filter((p) => p !== position))] };
}

/**
 * Posición sugerida al meter a un jugador al lineup: su principal si está libre,
 * si no la primera secundaria libre. Vacío si no hay ninguna.
 */
export function suggestPosition(player: PositionedPlayer, taken: Set<string>): string {
  const options = [player.position ?? '', ...secondaryPositions(player)];
  return options.find((pos) => POSITION_VALUES.includes(pos) && !taken.has(pos)) ?? '';
}

/**
 * Acomoda la defensa de todo el lineup. Primero cubre las 9 posiciones (si hay
 * jugadores suficientes), luego prefiere la posición principal de cada uno,
 * luego sus secundarias y, solo si no queda de otra, alguien que no la juega.
 * El resto va de DH y bateadores extra. Cambia lo menos posible lo ya elegido.
 */
export function assignPositions<T extends { player_id: number; position: string }>(
  slots: T[],
  players: PositionedPlayer[]
): T[] {
  const n = slots.length;
  if (n === 0) return slots;

  // Columnas: 9 defensivas, DH y un EH por jugador (el EH se puede repetir)
  const columns = [...FIELD_POSITIONS, DH, ...Array.from({ length: n }, () => EXTRA_HITTER)];
  const fit = (player: PositionedPlayer | undefined, pos: string, otherwise: number) => {
    const f = player ? positionFit(player, pos) : null;
    return f === null ? otherwise : f;
  };

  const cost = slots.map((slot) => {
    const player = players.find((p) => p.id === slot.player_id);
    return columns.map((pos) => {
      let c: number;
      if (pos === EXTRA_HITTER) c = 10;
      else if (pos === DH) c = fit(player, DH, 8);
      // Cubrir una posición defensiva siempre pesa más que cualquier preferencia
      else c = -100 + fit(player, pos, 5);
      if (slot.position === pos) c -= 0.5;
      return c;
    });
  });

  const assignment = hungarian(cost);
  return slots.map((slot, i) => ({ ...slot, position: columns[assignment[i]] }));
}

/** Posiciones defensivas que nadie cubre en el lineup */
export function uncoveredPositions(slots: { position: string }[]): string[] {
  const used = new Set(slots.map((s) => s.position));
  return FIELD_POSITIONS.filter((pos) => !used.has(pos));
}

/**
 * Asignación de costo mínimo (algoritmo húngaro) para una matriz n×m con n ≤ m.
 * Devuelve, por cada fila, el índice de la columna asignada.
 */
function hungarian(cost: number[][]): number[] {
  const n = cost.length;
  const m = cost[0].length;
  const u = new Array(n + 1).fill(0);
  const v = new Array(m + 1).fill(0);
  const p = new Array(m + 1).fill(0);
  const way = new Array(m + 1).fill(0);

  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Array(m + 1).fill(Infinity);
    const used = new Array(m + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = p[j0];
      let delta = Infinity;
      let j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) {
          minv[j] = cur;
          way[j] = j0;
        }
        if (minv[j] < delta) {
          delta = minv[j];
          j1 = j;
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[p[j]] += delta;
          v[j] -= delta;
        } else {
          minv[j] -= delta;
        }
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do {
      const j1 = way[j0];
      p[j0] = p[j1];
      j0 = j1;
    } while (j0);
  }

  const result = new Array(n).fill(0);
  for (let j = 1; j <= m; j++) if (p[j] !== 0) result[p[j] - 1] = j - 1;
  return result;
}
