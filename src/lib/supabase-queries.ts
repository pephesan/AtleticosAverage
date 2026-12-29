// src/lib/supabase-queries.ts
import { supabase } from './supabase';

// ========== READ OPERATIONS ==========

// Obtener todos los jugadores
export async function getPlayers() {
  const { data, error } = await supabase
    .from('players')
    .select('*')
    .order('number', { ascending: true });
  
  if (error) {
    console.error('Error fetching players:', error);
    return [];
  }
  return data || [];
}

// Obtener un jugador por ID
export async function getPlayerById(id: number) {
  const { data, error } = await supabase
    .from('players')
    .select('*')
    .eq('id', id)
    .single();
  
  if (error) {
    console.error('Error fetching player:', error);
    return null;
  }
  return data;
}

// Obtener todas las estadísticas de jugadores
export async function getPlayerStats() {
  const { data, error } = await supabase
    .from('player_stats')
    .select('*');
  
  if (error) {
    console.error('Error fetching player stats:', error);
    return [];
  }
  return data || [];
}

const playerStats = await getPlayerStats();
console.log('📊 Player Stats:', playerStats);

// Obtener estadísticas de un jugador específico
export async function getPlayerStatsById(playerId: number) {
  const { data, error } = await supabase
    .from('player_stats')
    .select('*')
    .eq('player_id', playerId)
    .single();
  
  if (error) {
    console.error('Error fetching player stats:', error);
    return null;
  }
  return data;
}

// Obtener todos los juegos
export async function getGames() {
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .order('date', { ascending: false });
  
  if (error) {
    console.error('Error fetching games:', error);
    return [];
  }
  return data || [];
}

export async function getGameById(id: number) {
  const { data, error } = await supabase
    .from('games')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('Error fetching game:', error);
    return null;
  }
  return data;
}

export async function getTeamStats() {
  // Obtener todos los juegos
  const { data: games, error: gamesError } = await supabase
    .from('games')
    .select('*');
  
  if (gamesError) {
    console.error('Error fetching games:', gamesError);
    return null;
  }

  // Calcular récord dinámicamente
  const wins = games?.filter(g => g.result === 'W').length || 0;
  const losses = games?.filter(g => g.result === 'L').length || 0;
  const ties = games?.filter(g => g.result === 'T').length || 0;

  // Obtener stats de jugadores para calcular totales
  const { data: playerStats, error: statsError } = await supabase
    .from('player_stats')
    .select('*');
  
  if (statsError) {
    console.error('Error fetching player stats:', statsError);
  }

  const totalRuns = playerStats?.reduce((sum, p) => sum + (p.rbi || 0), 0) || 0;
  const totalHits = playerStats?.reduce((sum, p) => sum + (p.hits || 0), 0) || 0;
  const avgBatting = playerStats && playerStats.length > 0
    ? playerStats.reduce((sum, p) => sum + (p.batting_average || 0), 0) / playerStats.length
    : 0;

  return {
    wins,
    losses,
    ties,
    total_runs: totalRuns,
    total_hits: totalHits,
    team_batting_average: avgBatting
  };
}

// ========== CRUD OPERATIONS ==========

// ===== PLAYERS =====
export async function addPlayer(player: NewPlayer) {
  const { data, error } = await supabase
    .from('players')
    .insert([player])
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function updatePlayer(id: number, player: NewPlayer) {
  const { data, error } = await supabase
    .from('players')
    .update(player)
    .eq('id', id)
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function deletePlayer(id: number) {
  const { error } = await supabase
    .from('players')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
}

export type NewPlayer = { name: string; number: number; position: string; secondary_positions?: string[] };

const EMPTY_PLAYER_STATS = {
  games_played: 0,
  at_bats: 0,
  hits: 0,
  doubles: 0,
  triples: 0,
  home_runs: 0,
  rbi: 0,
  walks: 0,
  strikeouts: 0,
  stolen_bases: 0,
  batting_average: 0,
  on_base_percentage: 0,
  slugging_percentage: 0,
};

// Agrega uno o varios jugadores y crea sus estadísticas iniciales en 0
export async function addPlayers(players: NewPlayer[]) {
  const { data, error } = await supabase
    .from('players')
    .insert(players)
    .select();

  if (error) throw error;

  const { error: statsError } = await supabase
    .from('player_stats')
    .insert(data.map((player) => ({ player_id: player.id, ...EMPTY_PLAYER_STATS })));

  if (statsError) throw statsError;
  return data;
}

export type PlayerDependency = 'turnos al bat' | 'alineaciones' | 'pagos' | 'sustituciones' | 'pitcheo';

// Revisa qué jugadores tienen historial (turnos, alineaciones, pagos o sustituciones).
// Ese historial impide borrarlos sin perder datos de juegos y finanzas.
export async function getPlayerDependencies(ids: number[]) {
  const deps = new Map<number, Set<PlayerDependency>>();
  const mark = (id: number | null, dep: PlayerDependency) => {
    if (id == null || !ids.includes(id)) return;
    if (!deps.has(id)) deps.set(id, new Set());
    deps.get(id)!.add(dep);
  };

  const [atBats, lineups, payments, subs, pitching] = await Promise.all([
    supabase.from('at_bats').select('player_id').in('player_id', ids),
    supabase.from('game_lineups').select('player_id').in('player_id', ids),
    supabase.from('payments').select('player_id').in('player_id', ids),
    supabase
      .from('player_substitutions')
      .select('player_out_id, player_in_id')
      .or(`player_out_id.in.(${ids.join(',')}),player_in_id.in.(${ids.join(',')})`),
    supabase.from('pitching_events').select('player_id').in('player_id', ids),
  ]);

  for (const result of [atBats, lineups, payments, subs, pitching]) {
    if (result.error) throw result.error;
  }
  atBats.data?.forEach((r) => mark(r.player_id, 'turnos al bat'));
  lineups.data?.forEach((r) => mark(r.player_id, 'alineaciones'));
  payments.data?.forEach((r) => mark(r.player_id, 'pagos'));
  pitching.data?.forEach((r) => mark(r.player_id, 'pitcheo'));
  subs.data?.forEach((r) => {
    mark(r.player_out_id, 'sustituciones');
    mark(r.player_in_id, 'sustituciones');
  });

  return new Map([...deps].map(([id, set]) => [id, [...set]]));
}

// Elimina jugadores y sus estadísticas.
// - Por defecto, los que tienen historial no se tocan y se devuelven en `blocked`.
// - Con `includeHistory`, primero borra su historial (sustituciones, turnos al bat,
//   alineaciones y pagos) y luego al jugador: borrón y cuenta nueva, irreversible.
export async function deletePlayers(ids: number[], options: { includeHistory?: boolean } = {}) {
  if (ids.length === 0) return { deleted: [] as number[], blocked: new Map<number, PlayerDependency[]>() };

  if (options.includeHistory) {
    const idList = ids.join(',');
    const steps = [
      () => supabase.from('player_substitutions').delete().or(`player_out_id.in.(${idList}),player_in_id.in.(${idList})`),
      () => supabase.from('at_bats').delete().in('player_id', ids),
      () => supabase.from('game_lineups').delete().in('player_id', ids),
      () => supabase.from('payments').delete().in('player_id', ids),
      () => supabase.from('pitching_events').delete().in('player_id', ids),
    ];
    // En orden: las sustituciones pueden apuntar a turnos y alineaciones
    for (const step of steps) {
      const { error } = await step();
      if (error) throw error;
    }
  }

  const blocked = options.includeHistory ? new Map<number, PlayerDependency[]>() : await getPlayerDependencies(ids);
  const deletable = ids.filter((id) => !blocked.has(id));

  if (deletable.length > 0) {
    const { error: statsError } = await supabase.from('player_stats').delete().in('player_id', deletable);
    if (statsError) throw statsError;

    const { error } = await supabase.from('players').delete().in('id', deletable);
    if (error) throw error;
  }

  return { deleted: deletable, blocked };
}

// ===== PLAYER STATS =====
export async function addPlayerStats(stats: {
  player_id: number;
  games_played: number;
  at_bats: number;
  hits: number;
  doubles: number;
  triples: number;
  home_runs: number;
  rbi: number;
  walks: number;
  strikeouts: number;
  stolen_bases: number;
  batting_average: number;
  on_base_percentage: number;
  slugging_percentage: number;
}) {
  const { data, error } = await supabase
    .from('player_stats')
    .insert([stats])
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function updatePlayerStats(
  playerId: number,
  stats: {
    games_played?: number;
    at_bats?: number;
    hits?: number;
    doubles?: number;
    triples?: number;
    home_runs?: number;
    rbi?: number;
    walks?: number;
    strikeouts?: number;
    stolen_bases?: number;
    batting_average?: number;
    on_base_percentage?: number;
    slugging_percentage?: number;
  }
) {
  const { data, error } = await supabase
    .from('player_stats')
    .update(stats)
    .eq('player_id', playerId)
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

// ===== GAMES =====
export async function addGame(game: {
  date: string;
  opponent: string;
  location: 'home' | 'away';
  score_us?: number | null;
  score_them?: number | null;
  result?: 'W' | 'L' | 'T' | null;
}) {
  const { data, error } = await supabase
    .from('games')
    .insert([game])
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function updateGame(
  id: number,
  game: {
    date?: string;
    opponent?: string;
    location?: 'home' | 'away';
    score_us?: number | null;
    score_them?: number | null;
    result?: 'W' | 'L' | 'T' | null;
    winning_pitcher_id?: number | null;
    losing_pitcher_id?: number | null;
  }
) {
  const { data, error } = await supabase
    .from('games')
    .update(game)
    .eq('id', id)
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function deleteGame(id: number) {
  const { error } = await supabase
    .from('games')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
}

// ========== FINANCE OPERATIONS ==========

// ===== PAYMENT CONCEPTS =====
export async function getPaymentConcepts() {
  const { data, error } = await supabase
    .from('payment_concepts')
    .select('*')
    .order('created_at', { ascending: false });
  
  if (error) {
    console.error('Error fetching payment concepts:', error);
    return [];
  }
  return data || [];
}

export async function getPaymentConceptById(id: number) {
  const { data, error } = await supabase
    .from('payment_concepts')
    .select('*')
    .eq('id', id)
    .maybeSingle();

  if (error) {
    console.error('Error fetching payment concept:', error);
    return null;
  }
  return data;
}

export async function addPaymentConcept(concept: {
  name: string;
  description?: string;
  total_amount: number;
  amount_per_player: number;
  type: string;
  due_date?: string;
}) {
  const { data, error } = await supabase
    .from('payment_concepts')
    .insert([concept])
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function updatePaymentConcept(
  id: number,
  concept: {
    name?: string;
    description?: string | null;
    total_amount?: number;
    amount_per_player?: number;
    status?: string;
    due_date?: string | null;
  }
) {
  const { data, error } = await supabase
    .from('payment_concepts')
    .update(concept)
    .eq('id', id)
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function deletePaymentConcept(id: number) {
  const { error } = await supabase
    .from('payment_concepts')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
}

// Borra una meta junto con sus aportaciones
export async function deleteGoal(id: number) {
  const { error: paymentsError } = await supabase.from('payments').delete().eq('concept_id', id);
  if (paymentsError) throw paymentsError;
  const { error } = await supabase.from('payment_concepts').delete().eq('id', id);
  if (error) throw error;
}

// ===== PAYMENTS =====
export async function getPayments() {
  const { data, error } = await supabase
    .from('payments')
    .select(`
      *,
      players!inner(name)
    `)
    .order('payment_date', { ascending: false });
  
  if (error) {
    console.error('Error fetching payments:', error);
    return [];
  }
  return data || [];
}

export async function getPaymentsByConceptId(conceptId: number) {
  const { data, error } = await supabase
    .from('payments')
    .select(`
      *,
      players!inner(name)
    `)
    .eq('concept_id', conceptId)
    .order('payment_date', { ascending: false });
  
  if (error) {
    console.error('Error fetching payments:', error);
    return [];
  }
  return data || [];
}

export async function getPaymentsByPlayerId(playerId: number) {
  const { data, error } = await supabase
    .from('payments')
    .select(`
      *,
      payment_concepts!inner(name, amount_per_player)
    `)
    .eq('player_id', playerId)
    .order('payment_date', { ascending: false });
  
  if (error) {
    console.error('Error fetching payments:', error);
    return [];
  }
  return data || [];
}

export async function addPayment(payment: {
  player_id: number;
  concept_id: number;
  amount_paid: number;
  payment_date: string;
  payment_method: string;
  notes?: string;
}) {
  const { data, error } = await supabase
    .from('payments')
    .insert([payment])
    .select()
    .single();
  
  if (error) throw error;
  return data;
}

export async function deletePayment(id: number) {
  const { error } = await supabase
    .from('payments')
    .delete()
    .eq('id', id);
  
  if (error) throw error;
}

// ===== FINANCE STATS =====
export async function getFinanceStats() {
  // Obtener todos los conceptos activos
  const { data: concepts } = await supabase
    .from('payment_concepts')
    .select('*')
    .eq('status', 'active');

  // Obtener todos los pagos
  const { data: payments } = await supabase
    .from('payments')
    .select('amount_paid');

  // Obtener total de jugadores
  const { data: players } = await supabase
    .from('players')
    .select('id');

  const totalExpected = concepts?.reduce((sum, c) => sum + (c.total_amount || 0), 0) || 0;
  const totalCollected = payments?.reduce((sum, p) => sum + (p.amount_paid || 0), 0) || 0;
  const totalPlayers = players?.length || 0;

  return {
    totalExpected,
    totalCollected,
    totalPending: totalExpected - totalCollected,
    totalPlayers,
  };
}

// ==========================================
// SCORECARD QUERIES
// ==========================================

// Obtener lineup de un juego
export async function getGameLineup(gameId: number) {
  const { data, error } = await supabase
    .from('game_lineups')
    .select(`
      *,
      player:players(*)
    `)
    .eq('game_id', gameId)
    .order('batting_order', { ascending: true });

  if (error) {
    console.error('Error fetching game lineup:', error);
    return [];
  }
  return data;
}

// Crear lineup para un juego
export async function createGameLineup(lineup: { 
  game_id: number; 
  player_id: number; 
  batting_order: number; 
  position: string; 
}[]) {
  const { data, error } = await supabase
    .from('game_lineups')
    .insert(lineup)
    .select();

  if (error) {
    console.error('Error creating game lineup:', error);
    throw error;
  }
  return data;
}

// Reemplazar el lineup de un juego (borra el anterior y guarda el nuevo)
export async function replaceGameLineup(
  gameId: number,
  lineup: { player_id: number; batting_order: number; position: string }[]
) {
  const { error: deleteError } = await supabase.from('game_lineups').delete().eq('game_id', gameId);
  if (deleteError) throw deleteError;

  const { data, error } = await supabase
    .from('game_lineups')
    .insert(lineup.map((row) => ({ ...row, game_id: gameId })))
    .select();

  if (error) throw error;
  return data;
}

// Obtener todos los turnos al bat de un juego
export async function getAtBats(gameId: number) {
  const { data, error } = await supabase
    .from('at_bats')
    .select(`
      *,
      player:players(*)
    `)
    .eq('game_id', gameId)
    .order('inning', { ascending: true })
    .order('batting_order', { ascending: true });

  if (error) {
    console.error('Error fetching at bats:', error);
    return [];
  }
  return data;
}

// Registrar un turno al bat
export async function addAtBat(atBat: {
  game_id: number;
  player_id: number;
  inning: number;
  batting_order: number;
  result_type: string;
  runs_scored?: number;
  rbis?: number;
  stolen_base?: boolean;
  notes?: string | null;
}) {
  const { data, error } = await supabase
    .from('at_bats')
    .insert(atBat)
    .select()
    .single();

  if (error) {
    console.error('Error adding at bat:', error);
    throw error;
  }
  return data;
}

// Eliminar un turno al bat
export async function deleteAtBat(id: number) {
  const { error } = await supabase
    .from('at_bats')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting at bat:', error);
    throw error;
  }
}

// Actualizar un turno al bat
export async function updateAtBat(id: number, updates: {
  result_type?: string;
  runs_scored?: number;
  rbis?: number;
  stolen_base?: boolean;
  notes?: string | null;
}) {
  const { data, error } = await supabase
    .from('at_bats')
    .update(updates)
    .eq('id', id)
    .select()
    .single();

  if (error) {
    console.error('Error updating at bat:', error);
    throw error;
  }
  return data;
}

// Obtener sustituciones de un juego
export async function getSubstitutions(gameId: number) {
  const { data, error } = await supabase
    .from('player_substitutions')
    .select(`
      *,
      player_out:player_out_id(id, name, number),
      player_in:player_in_id(id, name, number)
    `)
    .eq('game_id', gameId)
    .order('inning', { ascending: true });

  if (error) {
    console.error('Error fetching substitutions:', error);
    return [];
  }
  return data;
}

// Registrar una sustitución
export async function addSubstitution(substitution: {
  game_id: number;
  inning: number;
  player_out_id: number;
  player_in_id: number;
  batting_order: number;
  position: string;
}) {
  const { data, error } = await supabase
    .from('player_substitutions')
    .insert(substitution)
    .select()
    .single();

  if (error) {
    console.error('Error adding substitution:', error);
    throw error;
  }
  return data;
}

// Eliminar una sustitución
export async function deleteSubstitution(id: number) {
  const { error } = await supabase
    .from('player_substitutions')
    .delete()
    .eq('id', id);

  if (error) {
    console.error('Error deleting substitution:', error);
    throw error;
  }
}


// Calcular estadísticas de un jugador desde todos sus at_bats
export async function calculatePlayerStatsFromScorecard(playerId: number, gameId?: number) {
  // Si gameId está presente, solo calcular para ese juego
  let query = supabase
    .from('at_bats')
    .select('*')
    .eq('player_id', playerId);
  
  if (gameId) {
    query = query.eq('game_id', gameId);
  }

  const { data: atBats, error } = await query;

  if (error) {
    console.error('Error fetching at bats for calculation:', error);
    return null;
  }

  if (!atBats || atBats.length === 0) {
    return null;
  }

  // Calcular estadísticas
  const hits = atBats.filter(ab => ['1B', '2B', '3B', 'HR'].includes(ab.result_type));
  const singles = atBats.filter(ab => ab.result_type === '1B').length;
  const doubles = atBats.filter(ab => ab.result_type === '2B').length;
  const triples = atBats.filter(ab => ab.result_type === '3B').length;
  const homeRuns = atBats.filter(ab => ab.result_type === 'HR').length;
  const strikeouts = atBats.filter(ab => ab.result_type === 'K').length;
  const walks = atBats.filter(ab => ab.result_type === 'BB').length;
  const hitByPitch = atBats.filter(ab => ab.result_type === 'HBP').length;
  const sacrifices = atBats.filter(ab => ab.result_type === 'SAC').length;

  // Turnos oficiales: no incluyen bases por bolas, golpeados ni sacrificios
  const atBatsCount = atBats.filter(ab => !['BB', 'HBP', 'SAC'].includes(ab.result_type)).length;
  
  const totalHits = hits.length;
  const runs = atBats.reduce((sum, ab) => sum + (ab.runs_scored || 0), 0);
  const rbis = atBats.reduce((sum, ab) => sum + (ab.rbis || 0), 0);
  const stolenBases = atBats.filter(ab => ab.stolen_base).length;

  // Calcular AVG
  const avg = atBatsCount > 0 ? totalHits / atBatsCount : 0;

  // Calcular OBP (On Base Percentage)
  const plateAppearances = atBatsCount + walks + hitByPitch + sacrifices;
  const obp = plateAppearances > 0 ? (totalHits + walks + hitByPitch) / plateAppearances : 0;

  // Calcular SLG (Slugging)
  const totalBases = singles + (doubles * 2) + (triples * 3) + (homeRuns * 4);
  const slg = atBatsCount > 0 ? totalBases / atBatsCount : 0;

  return {
    player_id: playerId,
    games_played: gameId ? 1 : [...new Set(atBats.map(ab => ab.game_id))].length,
    at_bats: atBatsCount,
    runs: runs,
    hits: totalHits,
    doubles: doubles,
    triples: triples,
    home_runs: homeRuns,
    rbi: rbis,  // Usar 'rbi' (singular) para compatibilidad con la UI
    rbis: rbis, // Mantener también 'rbis' (plural)
    walks: walks,
    strikeouts: strikeouts,
    stolen_bases: stolenBases,
    batting_average: parseFloat(avg.toFixed(3)), // Usar 'batting_average' para compatibilidad con la UI
    avg: parseFloat(avg.toFixed(3)), // Mantener también 'avg'
    obp: parseFloat(obp.toFixed(3)),
    slg: parseFloat(slg.toFixed(3)),
    on_base_percentage: parseFloat(obp.toFixed(3)),
    slugging_percentage: parseFloat(slg.toFixed(3)),
  };
}

// Sincronizar estadísticas de un juego completo
export async function syncGameStatsToPlayerStats(gameId: number) {
  const { data: atBats, error: atBatsError } = await supabase
    .from('at_bats')
    .select('player_id')
    .eq('game_id', gameId);

  if (atBatsError) throw atBatsError;

  // Para cada jugador del juego se recalculan sus stats TOTALES (todos los juegos)
  const uniquePlayerIds = [...new Set(atBats?.map(ab => ab.player_id) || [])];

  for (const playerId of uniquePlayerIds) {
    const stats = await calculatePlayerStatsFromScorecard(playerId);
    if (!stats) continue;

    const { data: existingStats } = await supabase
      .from('player_stats')
      .select('id')
      .eq('player_id', playerId)
      .maybeSingle();

    const payload = {
      ...stats,
      calculated_from_scorecard: true,
      last_synced_at: new Date().toISOString(),
    };

    const { error } = existingStats
      ? await supabase.from('player_stats').update(payload).eq('id', existingStats.id)
      : await supabase.from('player_stats').insert(payload);

    if (error) throw error;
  }

  return { success: true, playersUpdated: uniquePlayerIds.length };
}

// Recalcular todas las estadísticas desde todos los juegos
export async function recalculateAllStatsFromScorecard() {
  try {
    // Obtener todos los jugadores que tienen at_bats
    const { data: atBats, error } = await supabase
      .from('at_bats')
      .select('player_id');

    if (error) throw error;

    const uniquePlayerIds = [...new Set(atBats?.map(ab => ab.player_id) || [])];

    for (const playerId of uniquePlayerIds) {
      const stats = await calculatePlayerStatsFromScorecard(playerId);
      
      if (!stats) continue;

      const { data: existingStats } = await supabase
        .from('player_stats')
        .select('id')
        .eq('player_id', playerId)
        .single();

      if (existingStats) {
        await supabase
          .from('player_stats')
          .update({
            ...stats,
            calculated_from_scorecard: true,
            last_synced_at: new Date().toISOString(),
          })
          .eq('id', existingStats.id);
      } else {
        await supabase
          .from('player_stats')
          .insert({
            ...stats,
            calculated_from_scorecard: true,
            last_synced_at: new Date().toISOString(),
          });
      }
    }

    return { success: true, playersUpdated: uniquePlayerIds.length };
  } catch (error) {
    console.error('Error recalculating all stats:', error);
    throw error;
  }
}
// ===== ASISTENCIA =====
// Quién vino a cada juego y si llegó temprano (lineup inicial) o tarde (banca)

export async function getGameAttendance(gameId: number) {
  const { data, error } = await supabase
    .from('game_attendance')
    .select('game_id, player_id, early, arrived_at')
    .eq('game_id', gameId)
    .order('arrived_at', { ascending: true });

  if (error) {
    console.error('Error fetching attendance:', error);
    return [];
  }
  return data || [];
}

// status null = no vino (se borra el registro)
export async function setPlayerAttendance(gameId: number, playerId: number, status: 'early' | 'late' | null) {
  if (status === null) {
    const { error } = await supabase
      .from('game_attendance')
      .delete()
      .eq('game_id', gameId)
      .eq('player_id', playerId);
    if (error) throw error;
    return null;
  }

  // Al cambiar de temprano a tarde se conserva la hora en que llegó
  const { data, error } = await supabase
    .from('game_attendance')
    .upsert({ game_id: gameId, player_id: playerId, early: status === 'early' }, { onConflict: 'game_id,player_id' })
    .select('game_id, player_id, early, arrived_at')
    .single();
  if (error) throw error;
  return data;
}

// ===== PITCHEO =====
// Contadores que se anotan mientras batea el rival (ver src/lib/pitching.ts)

export async function getPitchingEvents(gameId?: number) {
  let query = supabase.from('pitching_events').select('id, game_id, player_id, inning, event').order('id');
  if (gameId !== undefined) query = query.eq('game_id', gameId);
  const { data, error } = await query;

  if (error) {
    console.error('Error fetching pitching events:', error);
    return [];
  }
  return data || [];
}

export async function addPitchingEvent(event: { game_id: number; player_id: number; inning: number; event: string }) {
  const { data, error } = await supabase
    .from('pitching_events')
    .insert(event)
    .select('id, game_id, player_id, inning, event')
    .single();
  if (error) throw error;
  return data;
}

export async function deletePitchingEvent(id: number) {
  const { error } = await supabase.from('pitching_events').delete().eq('id', id);
  if (error) throw error;
}
