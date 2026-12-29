// src/lib/auto-lineup.ts
// Asistencia de un juego y armado automático del lineup: entran los que
// llegaron temprano, el orden al bat sale de las estadísticas y las
// posiciones de lo que cada quien sabe jugar.

import { assignPositions, type PositionedPlayer } from '@/lib/positions';

export type AttendanceStatus = 'early' | 'late';

export interface AttendanceEntry {
  game_id: number;
  player_id: number;
  /** true: llegó temprano (entra al lineup inicial); false: llegó tarde (banca) */
  early: boolean;
  arrived_at: string;
}

export interface BattingStats {
  player_id: number;
  at_bats: number;
  on_base_percentage: number;
  slugging_percentage: number;
}

/** Turnos al bat mínimos para que sus estadísticas cuenten en el orden */
export const MIN_AT_BATS_FOR_ORDER = 10;
/** Titulares: uno por cada posición defensiva; el resto va a la banca */
export const STARTERS = 9;

export function attendanceStatus(attendance: AttendanceEntry[], playerId: number): AttendanceStatus | null {
  const entry = attendance.find((a) => a.player_id === playerId);
  return entry ? (entry.early ? 'early' : 'late') : null;
}

const byArrival = (a: AttendanceEntry, b: AttendanceEntry) => a.arrived_at.localeCompare(b.arrived_at);

export interface AutoLineupResult {
  slots: { player_id: number; position: string }[];
  /** Los que vinieron pero no son titulares, en el orden en que llegaron */
  bench: number[];
  /** Cuántos de los que llegaron tarde se usaron para completar la defensa */
  lateUsed: number;
  /** Cuántos tienen estadísticas suficientes para ordenarlos por ellas */
  rankedByStats: number;
}

/**
 * Arma el lineup inicial con 9 titulares, uno por posición:
 * - Titulares: los primeros 9 en llegar temprano. Si no alcanzan, se completa
 *   con los que llegaron tarde, en el orden en que llegaron. El resto, banca.
 * - Orden al bat: los que tienen suficientes turnos van por OPS (OBP + SLG),
 *   con el de mejor OBP entre los 4 primeros como primer bate. Los demás
 *   (sin estadísticas todavía) siguen en el orden en que llegaron.
 * - Posiciones: se reparten con sus principales y secundarias.
 */
export function buildAutoLineup(
  players: (PositionedPlayer & { id: number })[],
  attendance: AttendanceEntry[],
  stats: BattingStats[]
): AutoLineupResult {
  const inRoster = (a: AttendanceEntry) => players.some((p) => p.id === a.player_id);
  const early = attendance.filter((a) => a.early && inRoster(a)).sort(byArrival);
  const late = attendance.filter((a) => !a.early && inRoster(a)).sort(byArrival);
  const arrivals = [...early, ...late].map((a) => a.player_id);
  const starters = arrivals.slice(0, STARTERS);
  const bench = arrivals.slice(STARTERS);
  const lateUsed = starters.filter((id) => late.some((a) => a.player_id === id)).length;

  const statsOf = (id: number) => stats.find((s) => s.player_id === id && s.at_bats >= MIN_AT_BATS_FOR_ORDER);
  const ops = (id: number) => {
    const s = statsOf(id)!;
    return (s.on_base_percentage ?? 0) + (s.slugging_percentage ?? 0);
  };

  const ranked = starters.filter((id) => statsOf(id)).sort((a, b) => ops(b) - ops(a));
  const unranked = starters.filter((id) => !statsOf(id));

  // Primer bate: el que más se embasa entre los mejores bateadores
  const leadoffPool = ranked.slice(0, 4);
  if (leadoffPool.length > 1) {
    const leadoff = leadoffPool.reduce((best, id) =>
      statsOf(id)!.on_base_percentage > statsOf(best)!.on_base_percentage ? id : best
    );
    ranked.splice(ranked.indexOf(leadoff), 1);
    ranked.unshift(leadoff);
  }

  const order = [...ranked, ...unranked];
  const slots = assignPositions(
    order.map((player_id) => ({ player_id, position: '' })),
    players
  );

  return { slots, bench, lateUsed, rankedByStats: ranked.length };
}
