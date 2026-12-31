// src/lib/scorecard.ts
// Lógica compartida del scorecard: catálogo de jugadas y estado del juego
// derivado de los turnos guardados (inning actual, outs, quién batea).

export type ResultGroup = 'hit' | 'out' | 'onbase';

export interface ResultDef {
  code: string;
  label: string;
  hint: string;
  group: ResultGroup;
  outs: number;
  /** Se le puede indicar quién fildeó (opcional) */
  fielder?: boolean;
  /** Carreras impulsadas sugeridas por defecto: no cuentan en error ni doble play */
  noRbi?: boolean;
}

export const RESULTS: ResultDef[] = [
  { code: '1B', label: 'Sencillo', hint: 'Hit, llegó a 1ª', group: 'hit', outs: 0 },
  { code: '2B', label: 'Doble', hint: 'Hit, llegó a 2ª', group: 'hit', outs: 0 },
  { code: '3B', label: 'Triple', hint: 'Hit, llegó a 3ª', group: 'hit', outs: 0 },
  { code: 'HR', label: 'Jonrón', hint: 'Recorrió las 4 bases', group: 'hit', outs: 0 },

  { code: 'K', label: 'Ponche', hint: '3 strikes', group: 'out', outs: 1 },
  { code: 'F', label: 'Elevado', hint: 'La atraparon en el aire', group: 'out', outs: 1, fielder: true },
  { code: 'G', label: 'Rola', hint: 'Por el piso, out en base', group: 'out', outs: 1, fielder: true },
  { code: 'L', label: 'Línea', hint: 'Batazo directo atrapado', group: 'out', outs: 1, fielder: true },
  { code: 'DP', label: 'Doble play', hint: '2 outs en la jugada', group: 'out', outs: 2, noRbi: true },
  { code: 'SF', label: 'Elevado de sacrificio', hint: 'Lo atraparon pero entró la carrera', group: 'out', outs: 1 },
  { code: 'SAC', label: 'Toque de sacrificio', hint: 'Tocó la bola para avanzar corredores', group: 'out', outs: 1 },

  { code: 'BB', label: 'Base por bolas', hint: '4 bolas', group: 'onbase', outs: 0 },
  { code: 'HBP', label: 'Golpeado', hint: 'Le pegó el lanzamiento', group: 'onbase', outs: 0 },
  { code: 'E', label: 'Error', hint: 'Se embasó por error de la defensa', group: 'onbase', outs: 0, noRbi: true },
  { code: 'FC', label: 'Escogencia', hint: 'Out a otro corredor, él quedó en base', group: 'onbase', outs: 1 },
];

export const GROUP_LABELS: Record<ResultGroup, string> = {
  hit: 'Hit',
  out: 'Out',
  onbase: 'Se embasó sin hit',
};

export const FIELDERS = [
  { n: 1, pos: 'P' },
  { n: 2, pos: 'C' },
  { n: 3, pos: '1B' },
  { n: 4, pos: '2B' },
  { n: 5, pos: '3B' },
  { n: 6, pos: 'SS' },
  { n: 7, pos: 'LF' },
  { n: 8, pos: 'CF' },
  { n: 9, pos: 'RF' },
];

export const POSITIONS = ['P', 'C', '1B', '2B', '3B', 'SS', 'LF', 'CF', 'RF', 'DH'] as const;
/** Bateador extra: se puede repetir para lineups de más de 10 */
export const EXTRA_HITTER = 'EH';

const HITS = ['1B', '2B', '3B', 'HR'];
/** No cuentan como turno oficial (VB) */
const NOT_AT_BAT = ['BB', 'HBP', 'SAC', 'SF'];

/** Código guardado → definición. Acepta los códigos antiguos (F7, G6-3, ...). */
export function getResultDef(code: string): ResultDef | undefined {
  if (code === 'FC') return RESULTS.find((r) => r.code === 'FC');
  const exact = RESULTS.find((r) => r.code === code);
  if (exact) return exact;
  const prefix = code.charAt(0);
  if (prefix === 'P') return RESULTS.find((r) => r.code === 'F'); // "pop", tratado como elevado
  return RESULTS.find((r) => r.fielder && r.code === prefix);
}

/** Construye el código con el fildeador opcional: F8, G6-3, L4 */
export function buildResultCode(code: string, fielder?: number) {
  if (!fielder) return code;
  if (code === 'G') return fielder === 3 ? 'G3' : `G${fielder}-3`;
  return `${code}${fielder}`;
}

/** Texto legible: "Elevado al CF", "Rola SS a 1B" */
export function describeResult(code: string) {
  const def = getResultDef(code);
  if (!def) return code;
  if (!def.fielder || code.length === 1) return def.label;
  const fielder = parseInt(code.charAt(1), 10);
  const pos = FIELDERS.find((f) => f.n === fielder)?.pos;
  return pos ? `${def.label} al ${pos}` : def.label;
}

export const isHit = (code: string) => HITS.includes(code);
export const countsAsAtBat = (code: string) => !NOT_AT_BAT.includes(code);
export const outsFor = (code: string) => getResultDef(code)?.outs ?? 0;
/** El bateador quedó en base (puede anotar después) */
export const reachesBase = (code: string) => {
  const def = getResultDef(code);
  return !!def && (def.group === 'onbase' || (def.group === 'hit' && code !== 'HR'));
};

// ---------- Tipos de datos del juego ----------

export interface ScorePlayer {
  id: number;
  name: string;
  number: number;
}

export interface LineupEntry {
  id: number;
  player_id: number;
  batting_order: number;
  position: string;
  player: ScorePlayer;
}

export interface AtBat {
  id: number;
  game_id: number;
  player_id: number;
  inning: number;
  batting_order: number;
  result_type: string;
  runs_scored: number | null;
  rbis: number | null;
  stolen_base: boolean | null;
  notes: string | null;
  player?: ScorePlayer;
}

export interface Substitution {
  id: number;
  inning: number;
  batting_order: number;
  position: string;
  player_out_id: number;
  player_in_id: number;
  player_in: ScorePlayer;
}

// ---------- Carreras acreditadas por una jugada ----------
// En `notes` se guarda a quién se le acreditó la carrera en esa jugada,
// para poder deshacerla: "anotaron:12,15"

export const SCORED_PREFIX = 'anotaron:';

export function encodeScored(atBatIds: number[]) {
  return atBatIds.length > 0 ? `${SCORED_PREFIX}${atBatIds.join(',')}` : null;
}

export function decodeScored(notes: string | null): number[] {
  if (!notes?.startsWith(SCORED_PREFIX)) return [];
  return notes
    .slice(SCORED_PREFIX.length)
    .split(',')
    .map((n) => parseInt(n, 10))
    .filter((n) => !isNaN(n));
}

// ---------- Estado derivado ----------

/** Turnos en el orden en que se anotaron */
export function sortByEntry(atBats: AtBat[]) {
  return [...atBats].sort((a, b) => a.id - b.id);
}

export function outsInInning(atBats: AtBat[], inning: number) {
  return atBats.filter((ab) => ab.inning === inning).reduce((sum, ab) => sum + outsFor(ab.result_type), 0);
}

export function runsInInning(atBats: AtBat[], inning: number) {
  return atBats.filter((ab) => ab.inning === inning).reduce((sum, ab) => sum + (ab.runs_scored || 0), 0);
}

export function totalRuns(atBats: AtBat[]) {
  return atBats.reduce((sum, ab) => sum + (ab.runs_scored || 0), 0);
}

/**
 * Última jugada del juego "en curso": la del inning más alto y, dentro de él,
 * la anotada más recientemente. Así, corregir un inning anterior no mueve el flujo.
 */
function latestPlay(atBats: AtBat[]) {
  return atBats.reduce<AtBat | undefined>(
    (best, ab) => (!best || ab.inning > best.inning || (ab.inning === best.inning && ab.id > best.id) ? ab : best),
    undefined
  );
}

/** Inning en curso: el de la última jugada, o el siguiente si ya hubo 3 outs */
export function currentInning(atBats: AtBat[]) {
  const last = latestPlay(atBats);
  if (!last) return 1;
  return outsInInning(atBats, last.inning) >= 3 ? last.inning + 1 : last.inning;
}

/** Turno al bat que sigue según la última jugada */
export function nextBattingOrder(atBats: AtBat[], lineupSize: number) {
  const last = latestPlay(atBats);
  if (!last || lineupSize === 0) return 1;
  return (last.batting_order % lineupSize) + 1;
}

/** Jugador que ocupa un turno al bat en cierto inning (considera los cambios) */
export function activePlayerAt(
  lineup: LineupEntry[],
  substitutions: Substitution[],
  battingOrder: number,
  inning: number
): ScorePlayer & { position: string } | undefined {
  const sub = substitutions
    .filter((s) => s.batting_order === battingOrder && s.inning <= inning)
    .sort((a, b) => b.inning - a.inning || b.id - a.id)[0];
  if (sub) return { ...sub.player_in, position: sub.position };
  const entry = lineup.find((l) => l.batting_order === battingOrder);
  return entry ? { ...entry.player, position: entry.position } : undefined;
}

/** Corredores del inning que se embasaron y aún no anotan */
export function runnersOnBase(atBats: AtBat[], inning: number) {
  return sortByEntry(atBats).filter(
    (ab) => ab.inning === inning && reachesBase(ab.result_type) && !(ab.runs_scored && ab.runs_scored > 0)
  );
}

export interface PlayerLine {
  atBats: number;
  hits: number;
  runs: number;
  rbis: number;
  walks: number;
  strikeouts: number;
}

/** Línea de bateo (box score) de un jugador en este juego */
export function playerLine(atBats: AtBat[], playerId: number): PlayerLine {
  const own = atBats.filter((ab) => ab.player_id === playerId);
  return {
    atBats: own.filter((ab) => countsAsAtBat(ab.result_type)).length,
    hits: own.filter((ab) => isHit(ab.result_type)).length,
    runs: own.reduce((sum, ab) => sum + (ab.runs_scored || 0), 0),
    rbis: own.reduce((sum, ab) => sum + (ab.rbis || 0), 0),
    walks: own.filter((ab) => ab.result_type === 'BB' || ab.result_type === 'HBP').length,
    strikeouts: own.filter((ab) => ab.result_type === 'K').length,
  };
}

/** Clases de color para cada tipo de jugada */
export function resultTone(code: string) {
  const def = getResultDef(code);
  if (!def) return 'bg-muted text-foreground';
  if (def.group === 'hit') return 'bg-win text-win-foreground';
  if (code === 'K') return 'bg-loss text-loss-foreground';
  if (def.group === 'onbase') return 'bg-leather text-leather-foreground';
  return 'bg-muted-foreground/25 text-foreground';
}
