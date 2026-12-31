// src/lib/supabase-queries.ts
import { supabase } from './supabase';
import { computeBattingStats, type AtBatRow } from './batting';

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

  // Carreras del marcador de los juegos ya jugados (no la suma de impulsadas)
  const played = games?.filter((g) => g.result !== null) ?? [];
  const totalRuns = played.reduce((sum, g) => sum + (g.score_us || 0), 0);
  const runsAllowed = played.reduce((sum, g) => sum + (g.score_them || 0), 0);

  // Promedio del equipo: hits totales entre turnos totales (no el promedio de promedios)
  const totalHits = playerStats?.reduce((sum, p) => sum + (p.hits || 0), 0) || 0;
  const totalAtBats = playerStats?.reduce((sum, p) => sum + (p.at_bats || 0), 0) || 0;
  const avgBatting = totalAtBats > 0 ? totalHits / totalAtBats : 0;

  return {
    wins,
    losses,
    ties,
    games_played: played.length,
    total_runs: totalRuns,
    runs_allowed: runsAllowed,
    total_hits: totalHits,
    total_at_bats: totalAtBats,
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

export type PlayerDependency = 'turnos al bat' | 'alineaciones' | 'pagos' | 'sustituciones' | 'pitcheo' | 'errores';

// Revisa qué jugadores tienen historial (turnos, alineaciones, pagos o sustituciones).
// Ese historial impide borrarlos sin perder datos de juegos y finanzas.
export async function getPlayerDependencies(ids: number[]) {
  const deps = new Map<number, Set<PlayerDependency>>();
  const mark = (id: number | null, dep: PlayerDependency) => {
    if (id == null || !ids.includes(id)) return;
    if (!deps.has(id)) deps.set(id, new Set());
    deps.get(id)!.add(dep);
  };

  const [atBats, lineups, payments, subs, pitching, fielding] = await Promise.all([
    supabase.from('at_bats').select('player_id').in('player_id', ids),
    supabase.from('game_lineups').select('player_id').in('player_id', ids),
    supabase.from('payments').select('player_id').in('player_id', ids),
    supabase
      .from('player_substitutions')
      .select('player_out_id, player_in_id')
      .or(`player_out_id.in.(${ids.join(',')}),player_in_id.in.(${ids.join(',')})`),
    supabase.from('pitching_events').select('player_id').in('player_id', ids),
    supabase.from('fielding_errors').select('player_id').in('player_id', ids),
  ]);

  for (const result of [atBats, lineups, payments, subs, pitching, fielding]) {
    if (result.error) throw result.error;
  }
  atBats.data?.forEach((r) => mark(r.player_id, 'turnos al bat'));
  lineups.data?.forEach((r) => mark(r.player_id, 'alineaciones'));
  payments.data?.forEach((r) => mark(r.player_id, 'pagos'));
  pitching.data?.forEach((r) => mark(r.player_id, 'pitcheo'));
  fielding.data?.forEach((r) => mark(r.player_id, 'errores'));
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
      () => supabase.from('fielding_errors').delete().in('player_id', ids),
      () => supabase.from('game_rsvps').delete().in('player_id', ids),
      () => supabase.from('pitch_counts').delete().in('player_id', ids),
      () => supabase.from('game_attendance').delete().in('player_id', ids),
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

// Borra el juego con sus jugadas, lineup y cambios, y recalcula las
// estadísticas para que no queden números de ese juego.
export async function deleteGame(id: number) {
  // En orden: los cambios pueden apuntar a turnos y alineaciones
  for (const table of [
    'player_substitutions',
    'at_bats',
    'pitching_events',
    'fielding_errors',
    'game_rsvps',
    'pitch_counts',
    'game_lineups',
    'game_attendance',
  ]) {
    const { error } = await supabase.from(table).delete().eq('game_id', id);
    if (error) throw error;
  }

  const { error } = await supabase
    .from('games')
    .delete()
    .eq('id', id);
  
  if (error) throw error;

  await recalculateAllPlayerStats();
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


// Recalcula las estadísticas de bateo de TODOS los jugadores desde los turnos
// guardados. Los que ya no tienen turnos quedan en 0, así borrar un juego o
// corregir una jugada nunca deja números viejos.
export async function recalculateAllPlayerStats() {
  const [atBatsResult, playersResult, statsResult] = await Promise.all([
    supabase.from('at_bats').select('game_id, player_id, result_type, runs_scored, rbis, stolen_base'),
    supabase.from('players').select('id'),
    supabase.from('player_stats').select('id, player_id'),
  ]);
  for (const result of [atBatsResult, playersResult, statsResult]) {
    if (result.error) throw result.error;
  }

  const atBats = (atBatsResult.data ?? []) as AtBatRow[];
  const existing = new Map((statsResult.data ?? []).map((s) => [s.player_id, s.id]));
  const syncedAt = new Date().toISOString();

  const results = await Promise.all(
    (playersResult.data ?? []).map(({ id: playerId }) => {
      const payload = {
        player_id: playerId,
        ...computeBattingStats(atBats.filter((ab) => ab.player_id === playerId)),
        calculated_from_scorecard: true,
        last_synced_at: syncedAt,
      };
      const statsId = existing.get(playerId);
      return statsId
        ? supabase.from('player_stats').update(payload).eq('id', statsId)
        : supabase.from('player_stats').insert(payload);
    })
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw failed.error;

  return { success: true, playersUpdated: results.length };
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

// ===== DEFENSA =====
// Errores de nuestros jugadores mientras batea el rival (ver src/lib/defense.ts)

const FIELDING_COLUMNS = 'id, game_id, player_id, inning, position';

export async function getFieldingErrors(gameId?: number) {
  let query = supabase.from('fielding_errors').select(FIELDING_COLUMNS).order('id');
  if (gameId !== undefined) query = query.eq('game_id', gameId);
  const { data, error } = await query;

  if (error) {
    console.error('Error fetching fielding errors:', error);
    return [];
  }
  return data || [];
}

export async function addFieldingError(row: { game_id: number; player_id: number; inning: number; position: string | null }) {
  const { data, error } = await supabase.from('fielding_errors').insert(row).select(FIELDING_COLUMNS).single();
  if (error) throw error;
  return data;
}

export async function deleteFieldingError(id: number) {
  const { error } = await supabase.from('fielding_errors').delete().eq('id', id);
  if (error) throw error;
}

// ===== CONFIRMAR ASISTENCIA (antes del juego) =====
// Cada jugador marca desde el link del grupo si va o no va.

export type RsvpStatus = 'yes' | 'no';

export interface GameRsvp {
  game_id: number;
  player_id: number;
  status: RsvpStatus;
  updated_at?: string;
}

export async function getGameRsvps(gameId?: number) {
  let query = supabase.from('game_rsvps').select('game_id, player_id, status, updated_at');
  if (gameId !== undefined) query = query.eq('game_id', gameId);
  const { data, error } = await query;
  if (error) {
    console.error('Error fetching rsvps:', error);
    return [] as GameRsvp[];
  }
  return (data ?? []) as GameRsvp[];
}

/** status null = quitar la respuesta */
export async function setGameRsvp(gameId: number, playerId: number, status: RsvpStatus | null) {
  if (status === null) {
    const { error } = await supabase.from('game_rsvps').delete().eq('game_id', gameId).eq('player_id', playerId);
    if (error) throw error;
    return null;
  }
  const { data, error } = await supabase
    .from('game_rsvps')
    .upsert(
      { game_id: gameId, player_id: playerId, status, updated_at: new Date().toISOString() },
      { onConflict: 'game_id,player_id' }
    )
    .select('game_id, player_id, status, updated_at')
    .single();
  if (error) throw error;
  return data as GameRsvp;
}

// ===== CONTEO DE LANZAMIENTOS =====
// Una fila por pitcher y juego con el total de lanzamientos.

export interface PitchCount {
  game_id: number;
  player_id: number;
  pitches: number;
  game?: { date: string; opponent: string } | null;
}

export async function getPitchCounts(filter: { gameId?: number; playerId?: number }) {
  let query = supabase.from('pitch_counts').select('game_id, player_id, pitches, game:games(date, opponent)');
  if (filter.gameId !== undefined) query = query.eq('game_id', filter.gameId);
  if (filter.playerId !== undefined) query = query.eq('player_id', filter.playerId);
  const { data, error } = await query;
  if (error) {
    console.error('Error fetching pitch counts:', error);
    return [] as PitchCount[];
  }
  return (data ?? []) as unknown as PitchCount[];
}

export async function savePitchCount(gameId: number, playerId: number, pitches: number) {
  const { error } = await supabase
    .from('pitch_counts')
    .upsert(
      { game_id: gameId, player_id: playerId, pitches, updated_at: new Date().toISOString() },
      { onConflict: 'game_id,player_id' }
    );
  if (error) throw error;
}
