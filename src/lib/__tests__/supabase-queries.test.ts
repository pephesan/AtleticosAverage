import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeDb, type FakeDb } from './fake-supabase';

// Todas las funciones usan esta base de mentira en lugar de la real
const holder = vi.hoisted(() => ({ db: null as unknown as FakeDb }));
vi.mock('@/lib/supabase', () => ({ supabase: { from: (t: string) => holder.db.from(t) } }));

const q = await import('../supabase-queries');
const { loadSeasonData, ALL_SEASONS } = await import('../season-data');

const fail = { message: 'sin conexión' };
let db: FakeDb;
const use = (tables: Parameters<typeof createFakeDb>[0]) => {
  db = createFakeDb(tables);
  holder.db = db;
};

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  use({});
});

describe('lecturas: si la base falla, la página no truena', () => {
  it('listas vacías y nulos en lugar de errores', async () => {
    for (const t of ['players', 'games', 'player_stats', 'payment_concepts', 'payments', 'game_lineups', 'at_bats', 'player_substitutions', 'game_attendance', 'pitching_events', 'fielding_errors', 'game_rsvps', 'pitch_counts']) {
      db.failOn[t] = fail;
    }
    expect(await q.getPlayers()).toEqual([]);
    expect(await q.getPlayerById(1)).toBeNull();
    expect(await q.getPlayerStats()).toEqual([]);
    expect(await q.getPlayerStatsById(1)).toBeNull();
    expect(await q.getGames()).toEqual([]);
    expect(await q.getGameById(1)).toBeNull();
    expect(await q.getTeamStats()).toBeNull();
    expect(await q.getPaymentConcepts()).toEqual([]);
    expect(await q.getPaymentConceptById(1)).toBeNull();
    expect(await q.getPayments()).toEqual([]);
    expect(await q.getPaymentsByConceptId(1)).toEqual([]);
    expect(await q.getPaymentsByPlayerId(1)).toEqual([]);
    expect(await q.getGameLineup(1)).toEqual([]);
    expect(await q.getAtBats(1)).toEqual([]);
    expect(await q.getSubstitutions(1)).toEqual([]);
    expect(await q.getGameAttendance(1)).toEqual([]);
    expect(await q.getPitchingEvents(1)).toEqual([]);
    expect(await q.getFieldingErrors(1)).toEqual([]);
    expect(await q.getGameRsvps(1)).toEqual([]);
    expect(await q.getPitchCounts({ gameId: 1 })).toEqual([]);
  });

  it('un juego o jugador que no existe regresa null', async () => {
    expect(await q.getGameById(999)).toBeNull();
    expect(await q.getPlayerById(999)).toBeNull();
    expect(await q.getPaymentConceptById(999)).toBeNull();
  });

  it('jugadores ordenados por número y juegos del más reciente', async () => {
    use({
      players: [{ id: 1, number: 33 }, { id: 2, number: 5 }],
      games: [{ id: 1, date: '2027-01-03' }, { id: 2, date: '2027-02-10' }],
    });
    expect((await q.getPlayers()).map((p) => p.number)).toEqual([5, 33]);
    expect((await q.getGames()).map((g) => g.id)).toEqual([2, 1]);
  });

  it('filtra por juego cuando se pide', async () => {
    use({ pitching_events: [{ id: 1, game_id: 1 }, { id: 2, game_id: 2 }], fielding_errors: [{ id: 1, game_id: 2 }] });
    expect(await q.getPitchingEvents(2)).toHaveLength(1);
    expect(await q.getPitchingEvents()).toHaveLength(2);
    expect(await q.getFieldingErrors(1)).toHaveLength(0);
  });
});

describe('escrituras: si fallan, avisan (no se pierden en silencio)', () => {
  it('cada función que guarda lanza el error', async () => {
    for (const t of ['players', 'games', 'player_stats', 'payment_concepts', 'payments', 'game_lineups', 'at_bats', 'player_substitutions', 'game_attendance', 'pitching_events', 'fielding_errors', 'game_rsvps', 'pitch_counts']) {
      db.failOn[t] = fail;
    }
    const writes: (() => Promise<unknown>)[] = [
      () => q.addPlayer({ name: 'A', number: 1, position: 'P' }),
      () => q.updatePlayer(1, { name: 'A', number: 1, position: 'P' }),
      () => q.deletePlayer(1),
      () => q.addPlayers([{ name: 'A', number: 1, position: 'P' }]),
      () => q.deletePlayers([1]),
      () => q.addGame({ date: '2027-01-01', opponent: 'X', location: 'home' }),
      () => q.updateGame(1, { result: 'W' }),
      () => q.deleteGame(1),
      () => q.addPaymentConcept({ name: 'X', total_amount: 1, amount_per_player: 0, type: 'meta' }),
      () => q.updatePaymentConcept(1, { name: 'Y' }),
      () => q.deletePaymentConcept(1),
      () => q.deleteGoal(1),
      () => q.addPayment({ player_id: 1, concept_id: 1, amount_paid: 1, payment_date: '2027-01-01', payment_method: 'efectivo' }),
      () => q.deletePayment(1),
      () => q.createGameLineup([{ game_id: 1, player_id: 1, batting_order: 1, position: 'P' }]),
      () => q.replaceGameLineup(1, []),
      () => q.addAtBat({ game_id: 1, player_id: 1, inning: 1, batting_order: 1, result_type: 'K' }),
      () => q.updateAtBat(1, { rbis: 1 }),
      () => q.deleteAtBat(1),
      () => q.addSubstitution({ game_id: 1, inning: 1, player_out_id: 1, player_in_id: 2, batting_order: 1, position: 'P' }),
      () => q.deleteSubstitution(1),
      () => q.recalculateAllPlayerStats(),
      () => q.setPlayerAttendance(1, 1, 'early'),
      () => q.setPlayerAttendance(1, 1, null),
      () => q.addPitchingEvent({ game_id: 1, player_id: 1, inning: 1, event: 'K' }),
      () => q.deletePitchingEvent(1),
      () => q.addFieldingError({ game_id: 1, player_id: 1, inning: 1, position: 'SS' }),
      () => q.deleteFieldingError(1),
      () => q.setGameRsvp(1, 1, 'yes'),
      () => q.setGameRsvp(1, 1, null),
      () => q.savePitchCount(1, 1, 80),
      () => q.addPlayerStats({ player_id: 1, games_played: 0, at_bats: 0, hits: 0, doubles: 0, triples: 0, home_runs: 0, rbi: 0, walks: 0, strikeouts: 0, stolen_bases: 0, batting_average: 0, on_base_percentage: 0, slugging_percentage: 0 }),
      () => q.updatePlayerStats(1, { hits: 1 }),
    ];
    for (const write of writes) await expect(write()).rejects.toEqual(fail);
  });
});

describe('jugadores', () => {
  it('al agregar jugadores se crean sus estadísticas en cero', async () => {
    const added = await q.addPlayers([{ name: 'Ana', number: 7, position: 'SS' }, { name: 'Beto', number: 9, position: 'P' }]);
    expect(added).toHaveLength(2);
    expect(db.tables.player_stats.map((s) => [s.player_id, s.hits, s.batting_average])).toEqual([[added[0].id, 0, 0], [added[1].id, 0, 0]]);
  });

  it('agregar, editar y borrar uno', async () => {
    const p = await q.addPlayer({ name: 'Ana', number: 7, position: 'SS' });
    expect((await q.updatePlayer(p.id, { name: 'Ana Ruiz', number: 8, position: 'SS' })).number).toBe(8);
    await q.deletePlayer(p.id);
    expect(db.tables.players).toHaveLength(0);
  });

  it('no deja borrar a quien tiene historial, y dice por qué', async () => {
    use({
      players: [{ id: 1 }, { id: 2 }, { id: 3 }],
      player_stats: [{ id: 1, player_id: 1 }, { id: 2, player_id: 2 }, { id: 3, player_id: 3 }],
      at_bats: [{ id: 1, player_id: 1 }],
      payments: [{ id: 1, player_id: 1 }],
      player_substitutions: [{ id: 1, player_out_id: 9, player_in_id: 2 }],
    });
    const { deleted, blocked } = await q.deletePlayers([1, 2, 3]);
    expect(deleted).toEqual([3]);
    expect(blocked.get(1)?.sort()).toEqual(['pagos', 'turnos al bat']);
    expect(blocked.get(2)).toEqual(['sustituciones']);
    expect(db.tables.players.map((p) => p.id)).toEqual([1, 2]);
    expect(db.tables.player_stats.map((s) => s.player_id)).toEqual([1, 2]);
  });

  it('con "borrar historial" se va todo lo del jugador y nada de los demás', async () => {
    const tables = ['at_bats', 'game_lineups', 'payments', 'pitching_events', 'fielding_errors', 'game_rsvps', 'pitch_counts', 'game_attendance'];
    use({
      players: [{ id: 1 }, { id: 2 }],
      player_stats: [{ id: 1, player_id: 1 }, { id: 2, player_id: 2 }],
      player_substitutions: [{ id: 1, player_out_id: 1, player_in_id: 2 }],
      ...Object.fromEntries(tables.map((t) => [t, [{ id: 1, player_id: 1 }, { id: 2, player_id: 2 }]])),
    });
    const { deleted } = await q.deletePlayers([1], { includeHistory: true });
    expect(deleted).toEqual([1]);
    for (const t of tables) expect(db.tables[t].map((r) => r.player_id), t).toEqual([2]);
    expect(db.tables.player_substitutions).toHaveLength(0);
    expect(db.tables.players.map((p) => p.id)).toEqual([2]);
    // Las sustituciones se borran antes que los turnos a los que apuntan
    expect(db.log.indexOf('delete player_substitutions')).toBeLessThan(db.log.indexOf('delete at_bats'));
  });

  it('lista vacía no hace nada', async () => {
    expect((await q.deletePlayers([])).deleted).toEqual([]);
    expect(db.log).toEqual([]);
  });
});

describe('juegos', () => {
  it('borrar un juego quita todo lo suyo, deja los demás juegos y recalcula', async () => {
    const related = ['player_substitutions', 'at_bats', 'pitching_events', 'fielding_errors', 'game_rsvps', 'pitch_counts', 'game_lineups', 'game_attendance'];
    use({
      games: [{ id: 1 }, { id: 2 }],
      players: [{ id: 5 }],
      player_stats: [{ id: 1, player_id: 5, hits: 2 }],
      ...Object.fromEntries(related.map((t) => [t, [{ id: 1, game_id: 1, player_id: 5, result_type: '1B' }, { id: 2, game_id: 2, player_id: 5, result_type: 'K' }]])),
    });
    await q.deleteGame(1);
    for (const t of related) expect(db.tables[t].map((r) => r.game_id), t).toEqual([2]);
    expect(db.tables.games.map((g) => g.id)).toEqual([2]);
    // Ya no cuenta el hit del juego borrado
    expect(db.tables.player_stats[0]).toMatchObject({ hits: 0, at_bats: 1, calculated_from_scorecard: true });
    expect(db.log.indexOf('delete player_substitutions')).toBeLessThan(db.log.indexOf('delete at_bats'));
    expect(db.log.indexOf('delete at_bats')).toBeLessThan(db.log.indexOf('delete games'));
  });

  it('agregar y terminar un juego', async () => {
    const g = await q.addGame({ date: '2027-01-03', opponent: 'Noroeste', location: 'away' });
    const done = await q.updateGame(g.id, { score_us: 5, score_them: 3, result: 'W', winning_pitcher_id: 2 });
    expect(done).toMatchObject({ result: 'W', score_us: 5, winning_pitcher_id: 2 });
  });

  it('récord del equipo: solo cuentan juegos jugados; promedio = hits / turnos', async () => {
    use({
      games: [
        { id: 1, result: 'W', score_us: 7, score_them: 2 },
        { id: 2, result: 'L', score_us: 1, score_them: 4 },
        { id: 3, result: 'T', score_us: 3, score_them: 3 },
        { id: 4, result: null, score_us: null, score_them: null },
      ],
      player_stats: [{ id: 1, hits: 3, at_bats: 10 }, { id: 2, hits: 1, at_bats: 10 }],
    });
    expect(await q.getTeamStats()).toEqual({
      wins: 1, losses: 1, ties: 1, games_played: 3, total_runs: 11, runs_allowed: 9,
      total_hits: 4, total_at_bats: 20, team_batting_average: 0.2,
    });
  });

  it('récord sin turnos no divide entre cero', async () => {
    use({ games: [], player_stats: [] });
    expect((await q.getTeamStats())?.team_batting_average).toBe(0);
  });
});

describe('scorecard', () => {
  it('anotar, corregir y borrar un turno', async () => {
    const ab = await q.addAtBat({ game_id: 1, player_id: 5, inning: 1, batting_order: 1, result_type: '1B' });
    expect((await q.updateAtBat(ab.id, { runs_scored: 1, notes: 'anotaron:3' })).runs_scored).toBe(1);
    await q.deleteAtBat(ab.id);
    expect(db.tables.at_bats).toHaveLength(0);
  });

  it('reemplazar el lineup borra el anterior solo de ese juego', async () => {
    use({ game_lineups: [{ id: 1, game_id: 1, player_id: 1, batting_order: 1 }, { id: 2, game_id: 2, player_id: 1, batting_order: 1 }] });
    await q.replaceGameLineup(1, [{ player_id: 3, batting_order: 1, position: 'SS' }, { player_id: 4, batting_order: 2, position: 'C' }]);
    expect(db.tables.game_lineups.filter((r) => r.game_id === 1).map((r) => r.player_id)).toEqual([3, 4]);
    expect(db.tables.game_lineups.filter((r) => r.game_id === 2)).toHaveLength(1);
    expect((await q.getGameLineup(1)).map((r) => r.batting_order)).toEqual([1, 2]);
  });

  it('cambios de jugador', async () => {
    const s = await q.addSubstitution({ game_id: 1, inning: 4, player_out_id: 1, player_in_id: 2, batting_order: 3, position: 'SS' });
    expect(await q.getSubstitutions(1)).toHaveLength(1);
    await q.deleteSubstitution(s.id);
    expect(await q.getSubstitutions(1)).toHaveLength(0);
  });

  it('pitcheo y errores a la defensa', async () => {
    const e = await q.addPitchingEvent({ game_id: 1, player_id: 2, inning: 1, event: 'K' });
    const err = await q.addFieldingError({ game_id: 1, player_id: 3, inning: 1, position: 'SS' });
    expect(e).toMatchObject({ event: 'K' });
    expect(err).toMatchObject({ position: 'SS' });
    await q.deletePitchingEvent(e.id);
    await q.deleteFieldingError(err.id);
    expect(db.tables.pitching_events).toHaveLength(0);
    expect(db.tables.fielding_errors).toHaveLength(0);
  });

  it('recalcular estadísticas: actualiza las que existen y crea las que faltan', async () => {
    use({
      players: [{ id: 1 }, { id: 2 }, { id: 3 }],
      player_stats: [{ id: 10, player_id: 1, hits: 99 }, { id: 11, player_id: 3, hits: 5 }],
      at_bats: [
        { id: 1, game_id: 1, player_id: 1, result_type: '1B', runs_scored: 1, rbis: 0, stolen_base: false },
        { id: 2, game_id: 1, player_id: 1, result_type: 'K', runs_scored: 0, rbis: 0, stolen_base: false },
        { id: 3, game_id: 1, player_id: 2, result_type: 'HR', runs_scored: 1, rbis: 1, stolen_base: false },
      ],
    });
    expect(await q.recalculateAllPlayerStats()).toEqual({ success: true, playersUpdated: 3 });
    const byPlayer = (id: number) => db.tables.player_stats.find((s) => s.player_id === id);
    expect(byPlayer(1)).toMatchObject({ id: 10, hits: 1, at_bats: 2, batting_average: 0.5 });
    expect(byPlayer(2)).toMatchObject({ hits: 1, home_runs: 1 });
    expect(byPlayer(3)).toMatchObject({ id: 11, hits: 0, at_bats: 0 }); // ya sin turnos: en cero
    expect(db.tables.player_stats).toHaveLength(3);
  });
});

describe('asistencia, confirmaciones y lanzamientos', () => {
  it('pasar lista: temprano, tarde y quitar, sin duplicar', async () => {
    use({ game_attendance: [] });
    await q.setPlayerAttendance(1, 5, 'early');
    await q.setPlayerAttendance(1, 5, 'late');
    expect(db.tables.game_attendance).toHaveLength(1);
    expect(db.tables.game_attendance[0].early).toBe(false);
    await q.setPlayerAttendance(1, 5, null);
    expect(db.tables.game_attendance).toHaveLength(0);
  });

  it('confirmar que va al juego, cambiar de opinión y quitar', async () => {
    await q.setGameRsvp(1, 5, 'yes');
    const changed = await q.setGameRsvp(1, 5, 'no');
    expect(changed?.status).toBe('no');
    expect(await q.getGameRsvps(1)).toHaveLength(1);
    await q.setGameRsvp(1, 5, null);
    expect(await q.getGameRsvps(1)).toHaveLength(0);
  });

  it('guardar lanzamientos varias veces deja un solo número por pitcher y juego', async () => {
    await q.savePitchCount(1, 2, 40);
    await q.savePitchCount(1, 2, 85);
    await q.savePitchCount(2, 2, 30);
    expect((await q.getPitchCounts({ gameId: 1 })).map((r) => r.pitches)).toEqual([85]);
    expect(await q.getPitchCounts({ playerId: 2 })).toHaveLength(2);
  });
});

describe('finanzas', () => {
  it('crear meta, aportar y borrar la meta con sus aportaciones', async () => {
    use({ payments: [{ id: 50, concept_id: 99, player_id: 1, amount_paid: 10, payment_date: '2027-01-01' }] });
    const goal = await q.addPaymentConcept({ name: 'Uniformes', total_amount: 3000, amount_per_player: 0, type: 'meta' });
    await q.addPayment({ player_id: 1, concept_id: goal.id, amount_paid: 500, payment_date: '2027-01-05', payment_method: 'efectivo' });
    expect(await q.getPaymentsByConceptId(goal.id)).toHaveLength(1);
    expect((await q.updatePaymentConcept(goal.id, { status: 'completed' })).status).toBe('completed');
    await q.deleteGoal(goal.id);
    expect(db.tables.payment_concepts).toHaveLength(0);
    expect(db.tables.payments.map((p) => p.id)).toEqual([50]); // las de otra meta se quedan
  });

  it('borrar una aportación', async () => {
    use({ payments: [{ id: 1 }, { id: 2 }] });
    await q.deletePayment(1);
    expect(db.tables.payments.map((p) => p.id)).toEqual([2]);
  });

  it('resumen de finanzas: metas activas contra lo recaudado', async () => {
    use({
      payment_concepts: [{ id: 1, status: 'active', total_amount: 1000 }, { id: 2, status: 'completed', total_amount: 500 }],
      payments: [{ id: 1, amount_paid: 300 }, { id: 2, amount_paid: 200 }],
      players: [{ id: 1 }, { id: 2 }, { id: 3 }],
    });
    expect(await q.getFinanceStats()).toEqual({ totalExpected: 1000, totalCollected: 500, totalPending: 500, totalPlayers: 3 });
  });
});

describe('temporadas', () => {
  const tables = {
    players: [{ id: 1, number: 1 }],
    games: [
      { id: 1, date: '2026-11-01' },
      { id: 2, date: '2027-01-03' },
      { id: 3, date: '2027-02-10' },
    ],
    at_bats: [{ game_id: 1, player_id: 1 }, { game_id: 2, player_id: 1 }, { game_id: 3, player_id: 1 }],
    pitching_events: [{ id: 1, game_id: 1 }, { id: 2, game_id: 3 }],
    game_attendance: [{ game_id: 2, player_id: 1 }],
    fielding_errors: [{ id: 1, game_id: 1 }],
  };

  it('por defecto abre la temporada más reciente', async () => {
    use(tables);
    const data = await loadSeasonData();
    expect(data.seasons).toEqual(['2027', '2026']);
    expect(data.season).toBe('2027');
    expect(data.seasonLabel).toBe('Temporada 2027');
    expect(data.games.map((g) => g.id)).toEqual([3, 2]);
    expect(data.atBats).toHaveLength(2);
    expect(data.pitching).toHaveLength(1);
    expect(data.attendance).toHaveLength(1);
    expect(data.fieldingErrors).toHaveLength(0);
  });

  it('una temporada anterior y "todas"', async () => {
    use(tables);
    expect((await loadSeasonData('2026')).atBats).toHaveLength(1);
    const all = await loadSeasonData(ALL_SEASONS);
    expect(all.seasonLabel).toBe('Todas las temporadas');
    expect(all.atBats).toHaveLength(3);
  });

  it('un año que no existe en la liga abre la más reciente', async () => {
    use(tables);
    expect((await loadSeasonData('1999')).season).toBe('2027');
  });

  it('sin juegos todavía: temporada del año actual, todo vacío', async () => {
    use({});
    const data = await loadSeasonData();
    expect(data.seasons).toEqual([String(new Date().getFullYear())]);
    expect(data.games).toEqual([]);
  });

  it('si una tabla falla, el resto sí carga', async () => {
    use(tables);
    db.failOn.pitching_events = fail;
    const data = await loadSeasonData(ALL_SEASONS);
    expect(data.pitching).toEqual([]);
    expect(data.atBats).toHaveLength(3);
  });
});
