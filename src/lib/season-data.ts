// src/lib/season-data.ts
// Carga los datos de una temporada (el año del juego) o de toda la historia,
// para calcular las estadísticas desde las jugadas guardadas.

import { supabase } from '@/lib/supabase';
import type { PitchingEvent } from '@/lib/pitching';
import type { FieldingError } from '@/lib/defense';
import type { SeasonAtBat, SeasonAttendance, SeasonGame } from '@/lib/team-stats';
import type { PlayerDB } from '@/types';

/** Valor del parámetro ?temporada= para ver todo junto */
export const ALL_SEASONS = 'todas';

export const seasonOf = (game: { date: string }) => game.date.slice(0, 4);

export interface SeasonData {
  /** Años con juegos, del más reciente al más antiguo */
  seasons: string[];
  /** Año elegido, o "todas" */
  season: string;
  seasonLabel: string;
  players: PlayerDB[];
  /** Juegos de la temporada (incluye los que aún no se juegan) */
  games: SeasonGame[];
  atBats: SeasonAtBat[];
  pitching: PitchingEvent[];
  attendance: SeasonAttendance[];
  /** Errores de nuestra defensa */
  fieldingErrors: FieldingError[];
}

async function rows<T>(query: PromiseLike<{ data: T[] | null; error: { message: string } | null }>, label: string) {
  const { data, error } = await query;
  if (error) {
    console.error(`Error cargando ${label}:`, error);
    return [] as T[];
  }
  return data ?? [];
}

/**
 * @param requested el valor de ?temporada= (un año o "todas"). Si no viene o no
 * existe, se usa la temporada más reciente.
 */
export async function loadSeasonData(requested?: string | null): Promise<SeasonData> {
  const [players, games, atBats, pitching, attendance, fieldingErrors] = await Promise.all([
    rows<PlayerDB>(supabase.from('players').select('*').order('number'), 'jugadores'),
    rows<SeasonGame>(
      supabase
        .from('games')
        .select('id, date, opponent, location, score_us, score_them, result, winning_pitcher_id, losing_pitcher_id')
        .order('date', { ascending: false }),
      'juegos'
    ),
    rows<SeasonAtBat>(
      supabase.from('at_bats').select('game_id, player_id, inning, result_type, runs_scored, rbis, stolen_base'),
      'turnos'
    ),
    rows<PitchingEvent>(supabase.from('pitching_events').select('id, game_id, player_id, inning, event').order('id'), 'pitcheo'),
    rows<SeasonAttendance>(supabase.from('game_attendance').select('game_id, player_id, early'), 'asistencia'),
    rows<FieldingError>(supabase.from('fielding_errors').select('id, game_id, player_id, inning, position'), 'errores'),
  ]);

  const currentYear = String(new Date().getFullYear());
  const seasons = [...new Set(games.map(seasonOf))].sort().reverse();
  if (seasons.length === 0) seasons.push(currentYear);

  const season = requested === ALL_SEASONS || (requested && seasons.includes(requested)) ? requested : seasons[0];
  const seasonGames = season === ALL_SEASONS ? games : games.filter((g) => seasonOf(g) === season);
  const ids = new Set(seasonGames.map((g) => g.id));

  return {
    seasons,
    season,
    seasonLabel: season === ALL_SEASONS ? 'Todas las temporadas' : `Temporada ${season}`,
    players,
    games: seasonGames,
    atBats: atBats.filter((ab) => ids.has(ab.game_id)),
    pitching: pitching.filter((e) => ids.has(e.game_id)),
    attendance: attendance.filter((a) => ids.has(a.game_id)),
    fieldingErrors: fieldingErrors.filter((e) => ids.has(e.game_id)),
  };
}
