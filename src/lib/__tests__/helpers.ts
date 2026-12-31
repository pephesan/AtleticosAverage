// Datos de ejemplo para las pruebas
let nextId = 1;
export const resetIds = () => {
  nextId = 1;
};

export function atBat(
  playerId: number,
  result: string,
  extra: Partial<{ game_id: number; inning: number; batting_order: number; runs_scored: number; rbis: number; stolen_base: boolean }> = {}
) {
  return {
    id: nextId++,
    game_id: extra.game_id ?? 1,
    player_id: playerId,
    inning: extra.inning ?? 1,
    batting_order: extra.batting_order ?? playerId,
    result_type: result,
    runs_scored: extra.runs_scored ?? 0,
    rbis: extra.rbis ?? 0,
    stolen_base: extra.stolen_base ?? false,
    notes: null as string | null,
  };
}

export function pitch(playerId: number, event: string, extra: Partial<{ game_id: number; inning: number }> = {}) {
  return { id: nextId++, game_id: extra.game_id ?? 1, player_id: playerId, inning: extra.inning ?? 1, event } as {
    id: number;
    game_id: number;
    player_id: number;
    inning: number;
    event: 'OUT' | 'K' | 'H' | 'HR' | 'BB' | 'HBP' | 'R' | 'UR';
  };
}

export function game(id: number, extra: Partial<{ date: string; opponent: string; location: 'home' | 'away'; score_us: number | null; score_them: number | null; result: 'W' | 'L' | 'T' | null; winning_pitcher_id: number | null; losing_pitcher_id: number | null }> = {}) {
  return {
    id,
    date: extra.date ?? `2027-01-${String(id).padStart(2, '0')}`,
    opponent: extra.opponent ?? 'Rival',
    location: extra.location ?? 'home',
    score_us: extra.score_us ?? null,
    score_them: extra.score_them ?? null,
    result: extra.result ?? null,
    winning_pitcher_id: extra.winning_pitcher_id ?? null,
    losing_pitcher_id: extra.losing_pitcher_id ?? null,
  };
}
