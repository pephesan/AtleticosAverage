// src/lib/defense.ts
// Defensa: errores de nuestros jugadores mientras batea el rival.
// Si alguien acumula varios errores en un juego, se sugiere cambiarlo por
// alguien de la banca que juegue esa posición.
import { activePlayerAt, type LineupEntry, type ScorePlayer, type Substitution } from './scorecard';
import { positionFit, type PositionedPlayer } from './positions';
import { attendanceStatus, type AttendanceEntry } from './auto-lineup';

export interface FieldingError {
  id: number;
  game_id: number;
  player_id: number;
  inning: number;
  /** Posición que jugaba cuando cometió el error */
  position: string | null;
}

/** Errores en un mismo juego a partir de los cuales se sugiere el cambio */
export const ERRORS_TO_SUGGEST_CHANGE = 2;

export interface Fielder {
  battingOrder: number;
  player: ScorePlayer & { position: string };
}

/** Los que están en el campo en cierto inning (considera los cambios) */
export function fieldersAt(lineup: LineupEntry[], substitutions: Substitution[], inning: number): Fielder[] {
  return lineup
    .map((l) => ({ battingOrder: l.batting_order, player: activePlayerAt(lineup, substitutions, l.batting_order, inning) }))
    .filter((f): f is Fielder => f.player !== undefined)
    .sort((a, b) => fieldOrder(a.player.position) - fieldOrder(b.player.position));
}

/** Orden del campo: P, C, 1B, 2B, 3B, SS, LF, CF, RF y luego el resto */
const FIELD = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF'];
const fieldOrder = (pos: string) => {
  const i = FIELD.indexOf(pos);
  return i === -1 ? FIELD.length : i;
};

export function errorsByPlayer(errors: Pick<FieldingError, 'player_id'>[]): Map<number, number> {
  const map = new Map<number, number>();
  for (const e of errors) map.set(e.player_id, (map.get(e.player_id) ?? 0) + 1);
  return map;
}

export interface ChangeSuggestion {
  fielder: Fielder;
  errors: number;
  /** Mejor opción de la banca para esa posición, si hay alguien */
  replacement?: ScorePlayer & PositionedPlayer;
  /** Qué tan bien juega esa posición: principal, secundaria o ninguna */
  fit?: 'principal' | 'secundaria' | 'otra';
}

/**
 * Jugadores en el campo con demasiados errores hoy y quién de la banca
 * podría entrar: primero los que juegan esa posición (principal, luego
 * secundaria), después los que llegaron al juego, y menos errores hoy.
 */
export function changeSuggestions({
  fielders,
  errors,
  roster,
  attendance,
  dismissed = new Map(),
}: {
  fielders: Fielder[];
  errors: Pick<FieldingError, 'player_id'>[];
  roster: (ScorePlayer & PositionedPlayer)[];
  attendance: AttendanceEntry[];
  /** Jugador → errores que tenía cuando se decidió dejarlo */
  dismissed?: Map<number, number>;
}): ChangeSuggestion[] {
  const counts = errorsByPlayer(errors);
  const playing = new Set(fielders.map((f) => f.player.id));
  const tookPart = new Set(errors.map((e) => e.player_id));
  // Si se pasó lista, la banca son los que vinieron; si no, todo el roster
  const rollCalled = attendance.length > 0;
  const bench = roster.filter(
    (p) => !playing.has(p.id) && !tookPart.has(p.id) && (!rollCalled || attendanceStatus(attendance, p.id) !== null)
  );

  return fielders
    .map((fielder) => ({ fielder, errors: counts.get(fielder.player.id) ?? 0 }))
    .filter(({ fielder, errors: n }) => n >= ERRORS_TO_SUGGEST_CHANGE && n > (dismissed.get(fielder.player.id) ?? 0))
    .map(({ fielder, errors: n }) => {
      const pos = fielder.player.position;
      const rank = (p: PositionedPlayer) => positionFit(p, pos) ?? 2;
      const best = [...bench].sort((a, b) => rank(a) - rank(b) || a.number - b.number)[0];
      const fit = best ? (['principal', 'secundaria', 'otra'] as const)[rank(best)] : undefined;
      return { fielder, errors: n, replacement: best, fit };
    });
}
