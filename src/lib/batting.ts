// src/lib/batting.ts
// Estadísticas de bateo calculadas desde los turnos del scorecard, y el mínimo
// de turnos para entrar a los líderes.

export interface AtBatRow {
  game_id: number;
  player_id: number;
  result_type: string;
  runs_scored: number | null;
  rbis: number | null;
  stolen_base: boolean | null;
}

const HITS = ['1B', '2B', '3B', 'HR'];
/** No cuentan como turno oficial: bases por bolas, golpeados y sacrificios */
const NOT_AT_BAT = ['BB', 'HBP', 'SAC', 'SF'];

/** Tipo de jugada guardado: "G6-3" (rola al SS) o "F8" (elevado al CF) → "G" / "F" */
const baseCode = (code: string) => (/^[FGL]\d(-\d)?$/.test(code) ? code.charAt(0) : code);

/** Totales de bateo de un jugador; las columnas coinciden con la tabla player_stats */
export function computeBattingStats(atBats: AtBatRow[]) {
  const codes = atBats.map((ab) => baseCode(ab.result_type));
  const count = (code: string) => codes.filter((c) => c === code).length;

  const singles = count('1B');
  const doubles = count('2B');
  const triples = count('3B');
  const homeRuns = count('HR');
  const hits = codes.filter((c) => HITS.includes(c)).length;
  const walks = count('BB');
  const hitByPitch = count('HBP');
  // Para el OBP solo cuenta el elevado de sacrificio, no el toque
  const sacrificeFlies = count('SF');
  const atBatsCount = codes.filter((c) => !NOT_AT_BAT.includes(c)).length;
  const runs = atBats.reduce((sum, ab) => sum + (ab.runs_scored || 0), 0);
  const rbis = atBats.reduce((sum, ab) => sum + (ab.rbis || 0), 0);

  const avg = atBatsCount > 0 ? hits / atBatsCount : 0;
  const plateAppearances = atBatsCount + walks + hitByPitch + sacrificeFlies;
  const obp = plateAppearances > 0 ? (hits + walks + hitByPitch) / plateAppearances : 0;
  const totalBases = singles + doubles * 2 + triples * 3 + homeRuns * 4;
  const slg = atBatsCount > 0 ? totalBases / atBatsCount : 0;
  const round = (n: number) => parseFloat(n.toFixed(3));

  return {
    games_played: new Set(atBats.map((ab) => ab.game_id)).size,
    at_bats: atBatsCount,
    runs,
    hits,
    doubles,
    triples,
    home_runs: homeRuns,
    rbi: rbis,
    rbis,
    walks,
    strikeouts: count('K'),
    stolen_bases: atBats.filter((ab) => ab.stolen_base).length,
    batting_average: round(avg),
    avg: round(avg),
    on_base_percentage: round(obp),
    obp: round(obp),
    slugging_percentage: round(slg),
    slg: round(slg),
  };
}

/** Turnos mínimos por juego del equipo para entrar a los líderes de promedio */
export const MIN_AT_BATS_PER_TEAM_GAME = 2;

/** Turnos que hacen falta para calificar, según los juegos que lleva el equipo */
export function qualifyingAtBats(teamGamesPlayed: number) {
  return Math.max(1, teamGamesPlayed * MIN_AT_BATS_PER_TEAM_GAME);
}
