// @vitest-environment jsdom
//
// SIMULACIÓN DE UN JUEGO COMPLETO (datos ficticios)
// Atléticos visita a "Diablos de Prueba" a 5 entradas. Se usa la pantalla real
// del scorecard y se "tocan" los botones como lo haría el anotador. La base de
// datos es de mentira (en memoria): no se toca la base real.
// El guion completo está en docs/simulacion-scorecard.md.

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createFakeDb, type FakeDb } from '@/lib/__tests__/fake-supabase';

// ---------- Mundo simulado ----------

const net = vi.hoisted(() => ({ online: true }));
const holder = vi.hoisted(() => ({ db: null as unknown as FakeDb }));

vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (table: string) => {
      // Sin señal, cualquier consulta falla como falla el navegador
      if (!net.online) holder.db.failOn[table] = { message: 'TypeError: Failed to fetch' };
      else if (holder.db.failOn[table]?.message.includes('fetch')) delete holder.db.failOn[table];
      return holder.db.from(table);
    },
    channel: () => {
      const channel = { on: () => channel, subscribe: (cb?: (s: string) => void) => (cb?.('SUBSCRIBED'), channel) };
      return channel;
    },
    removeChannel: async () => 'ok',
  },
}));
vi.mock('next/link', () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

const { ScorecardView } = await import('../scorecard/ScorecardView');
const { gameMvp } = await import('@/lib/awards');

// Roster ficticio: 9 titulares y 2 en la banca
const P = (id: number, name: string, number: number, position: string, secondary: string[] = []) => ({
  id, name, number, position, secondary_positions: secondary, image: null,
});
const ROSTER = [
  P(101, 'Luis Ramírez', 2, 'CF'),
  P(102, 'Diego Torres', 7, 'SS'),
  P(103, 'Marco Herrera', 24, '1B'),
  P(104, 'Iván Castillo', 33, 'C'),
  P(105, 'Raúl Mendoza', 15, '3B'),
  P(106, 'Pablo Núñez', 9, 'LF'),
  P(107, 'Omar Vega', 11, '2B'),
  P(108, 'Hugo Salas', 5, 'RF'),
  P(109, 'Toño Ríos', 21, 'P'),
  P(110, 'Beto Lara', 8, 'LF', ['P']),
  P(111, 'Gael Cruz', 14, '2B', ['SS']),
];
const GAME_ID = 1;

function seed() {
  return createFakeDb({
    players: ROSTER,
    games: [{ id: GAME_ID, date: '2027-01-10', opponent: 'Diablos de Prueba', location: 'away', score_us: null, score_them: null, result: null, winning_pitcher_id: null, losing_pitcher_id: null }],
    game_lineups: ROSTER.slice(0, 9).map((p, i) => ({ id: i + 1, game_id: GAME_ID, player_id: p.id, batting_order: i + 1, position: p.position })),
    game_attendance: ROSTER.map((p, i) => ({ game_id: GAME_ID, player_id: p.id, early: i < 9, arrived_at: `2027-01-10T08:${String(i).padStart(2, '0')}:00Z` })),
    player_stats: ROSTER.map((p, i) => ({ id: i + 1, player_id: p.id, at_bats: 0, hits: 0, on_base_percentage: 0, slugging_percentage: 0 })),
    at_bats: [],
    pitching_events: [],
    fielding_errors: [],
    player_substitutions: [],
    pitch_counts: [],
    game_rsvps: [],
  });
}

// ---------- Lo que hace el anotador ----------

const GROUP: Record<string, string> = {
  Sencillo: 'Le pegó y llegó a base', Doble: 'Le pegó y llegó a base', Triple: 'Le pegó y llegó a base', 'Jonrón': 'Le pegó y llegó a base',
  Ponche: 'Fue out', Elevado: 'Fue out', Rola: 'Fue out', 'Línea': 'Fue out', 'Doble play': 'Fue out', 'Elevado de sacrificio': 'Fue out',
  'Base por bolas': 'Llegó a base sin hit', Error: 'Llegó a base sin hit',
};

/** Botón grande cuyo título (primer renglón) es exactamente `label` */
function bigButton(label: string) {
  const found = screen.getAllByRole('button').find((b) => b.querySelector('span')?.textContent === label);
  if (!found) throw new Error(`No encontré el botón "${label}"`);
  return found;
}

const log: string[] = [];

/** Anota un turno de Atléticos: grupo → jugada → (quién anotó) → Guardar */
async function bat(result: string, options: { runners?: string[]; fielder?: string; note?: string } = {}) {
  const batter = (await screen.findByText(/en el orden$/)).parentElement!.querySelector('p.text-2xl')!.textContent!;
  fireEvent.click(bigButton(GROUP[result]));
  fireEvent.click(bigButton(result));
  if (options.fielder) fireEvent.click(screen.getByRole('button', { name: options.fielder }));
  for (const runner of options.runners ?? []) fireEvent.click(screen.getByRole('button', { name: new RegExp(`${runner}$`) }));
  fireEvent.click(screen.getByRole('button', { name: new RegExp(`^Guardar: ${result}$`) }));
  await screen.findByText(new RegExp(`^Guardado: ${batter} — ${result}`), {}, { timeout: 3000 });
  log.push(`${batter}: ${result}${options.runners?.length ? ` (anotan ${options.runners.join(', ')})` : ''}${options.note ? ` — ${options.note}` : ''}`);
}

/** Anota lo que pasó con un bateador del rival */
async function pitchEvent(label: string) {
  const before = holder.db.tables.pitching_events.length + pendingCount();
  fireEvent.click(bigButton(label));
  await waitFor(() => expect(holder.db.tables.pitching_events.length + pendingCount()).toBe(before + 1));
  log.push(`  rival: ${label}`);
}

/** Al tercer out sale la pantalla "¡3 outs!": seguir con el otro equipo */
async function nextHalf(team: string) {
  const dialog = await screen.findByRole('dialog', {}, { timeout: 3000 });
  expect(within(dialog).getByText('¡3 outs!')).toBeTruthy();
  fireEvent.click(within(dialog).getByRole('button', { name: new RegExp(`Empezar: batea ${team}`) }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  log.push(`--- 3 outs, ahora batea ${team} ---`);
}

/** Botón "Error" de la defensa → quién fue */
async function fieldingError(name: string) {
  const before = holder.db.tables.fielding_errors.length;
  fireEvent.click(screen.getAllByRole('button').find((b) => b.textContent === 'Error' && b.hasAttribute('aria-expanded'))!);
  const chip = await waitFor(() => {
    const found = screen.getAllByRole('button').find((b) => b.textContent?.includes(name) && /^[A-Z0-9]{1,2}#/.test(b.textContent));
    if (!found) throw new Error(`No aparece ${name} en la lista de errores`);
    return found;
  });
  fireEvent.click(chip);
  await waitFor(() => expect(holder.db.tables.fielding_errors.length).toBe(before + 1));
}

const pendingCount = () => JSON.parse(localStorage.getItem('atleticos-outbox-v1') ?? '[]').length;
const runsInDb = () => holder.db.tables.at_bats.reduce((sum, ab) => sum + (Number(ab.runs_scored) || 0), 0);

// ---------- Preparación ----------

beforeAll(() => {
  holder.db = seed();
  localStorage.setItem('isAuthenticated', 'true');
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => net.online });
  window.matchMedia = vi.fn().mockReturnValue({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as typeof window.matchMedia;
  window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;
  Element.prototype.scrollIntoView = vi.fn();
  window.alert = vi.fn();
  window.HTMLCanvasElement.prototype.getContext = vi.fn() as never;
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterAll(() => cleanup());

// ---------- El juego ----------

describe('Simulación: Atléticos @ Diablos de Prueba (5 entradas)', () => {
  it('abre el scorecard con el lineup y le toca batear a Atléticos (somos visitantes)', async () => {
    render(<ScorecardView gameId={String(GAME_ID)} />);
    expect((await screen.findAllByText('Diablos de Prueba', { exact: false })).length).toBeGreaterThan(0);
    expect(screen.getByRole('tab', { name: /Batea Atléticos/ }).getAttribute('aria-selected')).toBe('true');
    expect(await screen.findByText('Luis Ramírez', { selector: 'p.text-2xl' })).toBeTruthy();
  });

  it('1ª alta: dos carreras con el doble de Iván', async () => {
    await bat('Sencillo');
    await bat('Base por bolas');
    await bat('Ponche');
    await bat('Doble', { runners: ['Luis Ramírez', 'Diego Torres'] });
    await bat('Elevado', { fielder: 'CF' });
    await bat('Rola');
    await nextHalf('Diablos de Prueba');
    expect(runsInDb()).toBe(2);
    const doble = holder.db.tables.at_bats.find((ab) => ab.result_type === '2B');
    expect(doble).toMatchObject({ player_id: 104, rbis: 2 });
    expect(holder.db.tables.at_bats.find((ab) => ab.result_type === 'F8')).toBeTruthy();
  });
  it('1ª baja: Toño los retira en orden (ponche, hit, out, out)', async () => {
    expect(await screen.findByText('#21 Toño Ríos', { selector: 'p.text-2xl' })).toBeTruthy(); // el P del lineup lanza por defecto
    for (const e of ['Ponche', 'Hit', 'Out', 'Out']) await pitchEvent(e);
    await nextHalf('Atléticos');
    expect(holder.db.tables.pitching_events.every((e) => e.player_id === 109 && e.inning === 1)).toBe(true);
  });

  it('2ª alta: jonrón de Omar; el anotador se equivoca y deshace', async () => {
    await bat('Jonrón');
    // Se equivoca: anota sencillo a Hugo y lo corrige con "Me equivoqué, deshacer"
    await bat('Sencillo', { note: 'error del anotador' });
    fireEvent.click(screen.getByRole('button', { name: /Me equivoqué, deshacer/ }));
    await screen.findByText(/^Se deshizo: #5 Hugo Salas — Sencillo/);
    log.push('  ↩ deshacer: Hugo Salas no fue sencillo');
    expect(holder.db.tables.at_bats.some((ab) => ab.player_id === 108)).toBe(false);
    await bat('Ponche');
    await bat('Error');
    await bat('Doble play');
    await nextHalf('Diablos de Prueba');
    expect(runsInDb()).toBe(3);
    expect(holder.db.tables.at_bats.find((ab) => ab.result_type === 'HR')).toMatchObject({ player_id: 107, runs_scored: 1, rbis: 1 });
  });

  it('2ª baja: jonrón de dos carreras del rival y primer error de Diego', async () => {
    await pitchEvent('Base por bolas');
    await pitchEvent('Jonrón');
    await pitchEvent('Carrera'); // el corredor que estaba en base
    await fieldingError('Diego Torres');
    log.push('  error de Diego Torres (SS)');
    for (const e of ['Out', 'Ponche', 'Out']) await pitchEvent(e);
    await nextHalf('Atléticos');
    expect(screen.getAllByText('2', { selector: '.flip-digit' }).length).toBeGreaterThan(0); // marcador del rival
  });

  it('3ª alta: SE VA LA SEÑAL a media entrada y no se pierde nada', async () => {
    await bat('Sencillo');
    net.online = false;
    log.push('  📵 se fue la señal');
    await bat('Triple', { runners: ['Diego Torres'] });
    await bat('Elevado de sacrificio', { runners: ['Marco Herrera'] });
    expect(pendingCount()).toBeGreaterThan(0);
    expect(await screen.findByText(/sin señal|guardad[ao]s? en este celular|pendiente/i)).toBeTruthy();
    // La base sigue en 3 carreras, pero en pantalla ya van 5
    expect(runsInDb()).toBe(3);
    const carreras = screen.getAllByText('Carreras').find((el) => el.nextElementSibling)!;
    expect(carreras.nextElementSibling!.textContent).toBe('5');

    net.online = true;
    log.push('  📶 volvió la señal');
    await act(async () => {
      window.dispatchEvent(new Event('online'));
    });
    await waitFor(() => expect(pendingCount()).toBe(0), { timeout: 5000 });
    expect(runsInDb()).toBe(5);
    const sf = holder.db.tables.at_bats.find((ab) => ab.result_type === 'SF')!;
    const triple = holder.db.tables.at_bats.find((ab) => ab.result_type === '3B')!;
    expect(sf.notes).toBe(`anotaron:${triple.id}`); // la referencia a la jugada pendiente se corrigió
    expect(triple.runs_scored).toBe(1);

    await bat('Ponche');
    await bat('Línea');
    await nextHalf('Diablos de Prueba');
  });

  it('3ª baja: segundo error de Diego → la app sugiere cambiarlo y se hace el cambio', async () => {
    await fieldingError('Diego Torres');
    log.push('  segundo error de Diego Torres → la app sugiere cambiarlo');
    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('lleva 2 errores');
    expect(alert.textContent).toContain('Gael Cruz'); // juega SS de secundaria y está en la banca
    fireEvent.click(within(alert).getByRole('button', { name: /Hacer el cambio/ }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Sale #7 Diego Torres/)).toBeTruthy();
    expect(within(dialog).getByText(/Entra #14 Gael Cruz/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: /Hacer cambio/ }));
    await waitFor(() => expect(holder.db.tables.player_substitutions).toHaveLength(1));
    expect(holder.db.tables.player_substitutions[0]).toMatchObject({ player_out_id: 102, player_in_id: 111, position: 'SS', batting_order: 2 });
    log.push('  🔁 cambio: sale Diego Torres, entra Gael Cruz (SS)');

    for (const e of ['Hit', 'Hit', 'Carrera', 'Out', 'Out', 'Ponche']) await pitchEvent(e);
    await nextHalf('Atléticos');
  });

  it('4ª alta: Omar se roba la segunda y Luis los trae con doble; batea Gael en lugar de Diego', async () => {
    await bat('Base por bolas');
    const omar = (await screen.findByText('Están en base ahora')).parentElement!;
    fireEvent.click(within(omar).getByRole('button', { name: 'Robó base' }));
    await screen.findByText('#11 Omar Vega robó base');
    log.push('  Omar Vega robó base');
    await bat('Sencillo');
    await bat('Ponche');
    await bat('Doble', { runners: ['Omar Vega', 'Hugo Salas'] });
    expect(await screen.findByText('Gael Cruz', { selector: 'p.text-2xl' })).toBeTruthy();
    await bat('Rola');
    await bat('Elevado');
    await nextHalf('Diablos de Prueba');
    expect(runsInDb()).toBe(7);
  });

  it('4ª baja: cambio de pitcher, entra Beto Lara; el anotador se equivoca y deshace', async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Cambiar pitcher' }));
    // El de la lista de pitchers (no el de pasar lista, que también dice su nombre)
    fireEvent.click(screen.getAllByRole('button', { name: /^#8 Beto Lara/ }).find((b) => !b.hasAttribute('aria-label'))!);
    expect(await screen.findByText('#8 Beto Lara', { selector: 'p.text-2xl' })).toBeTruthy();
    log.push('  ⚾ cambio de pitcher: entra Beto Lara');
    await pitchEvent('Base por bolas');
    fireEvent.click(screen.getByRole('button', { name: /Me equivoqué, deshacer/ }));
    await screen.findByText(/^Se deshizo: Base por bolas/);
    log.push('  ↩ deshacer: no fue base por bolas');
    for (const e of ['Ponche', 'Ponche', 'Out']) await pitchEvent(e);
    await nextHalf('Atléticos');
    expect(holder.db.tables.pitching_events.filter((e) => e.player_id === 110)).toHaveLength(3);
  });

  it('5ª alta: tres outs rápidos', async () => {
    await bat('Ponche');
    await bat('Elevado');
    await bat('Rola');
    await nextHalf('Diablos de Prueba');
  });

  it('5ª baja y fin: "Se acabó el juego", ganamos 7-3 y Toño se lleva la victoria', async () => {
    for (const e of ['Hit', 'Out', 'Out', 'Out']) await pitchEvent(e);
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: /Se acabó el juego/ }));
    const finish = await screen.findByRole('dialog');
    expect(within(finish).getByText(/Ganamos 7-3/)).toBeTruthy();
    fireEvent.click(within(finish).getByRole('button', { name: /#21 Toño Ríos/ }));
    fireEvent.click(within(finish).getByRole('button', { name: /Guardar resultado/ }));
    await waitFor(() => expect(holder.db.tables.games[0].result).toBe('W'), { timeout: 3000 });
    log.push('🏁 Final: Atléticos 7, Diablos de Prueba 3');
    expect(holder.db.tables.games[0]).toMatchObject({ score_us: 7, score_them: 3, winning_pitcher_id: 109, losing_pitcher_id: null });
  });

  it('resultado: box score, estadísticas, pitcheo y MVP correctos', async () => {
    const ab = holder.db.tables.at_bats;
    const statsOf = (id: number) => holder.db.tables.player_stats.find((s) => s.player_id === id)!;

    // Línea de cada bateador (VB, H, C, CI)
    const expected: Record<number, [number, number, number, number]> = {
      101: [3, 2, 1, 2], // Luis: 1B, DP, 2B
      102: [1, 1, 2, 0], // Diego: BB, 1B (salió en la 3ª)
      103: [3, 1, 1, 1], // Marco: K, 3B, F
      104: [2, 1, 0, 3], // Iván: 2B, SF, K
      105: [3, 0, 0, 0],
      106: [3, 0, 0, 0],
      107: [1, 1, 2, 1], // Omar: HR, BB + robo
      108: [2, 1, 1, 0], // Hugo: K, 1B
      109: [2, 0, 0, 0], // Toño: E, K
      111: [1, 0, 0, 0], // Gael: rola
    };
    for (const [id, [vb, h, c, ci]] of Object.entries(expected)) {
      const s = statsOf(Number(id));
      expect([s.at_bats, s.hits, s.runs, s.rbi], ROSTER.find((p) => p.id === Number(id))!.name).toEqual([vb, h, c, ci]);
    }
    expect(statsOf(107)).toMatchObject({ home_runs: 1, stolen_bases: 1, walks: 1 });
    expect(statsOf(110)).toMatchObject({ at_bats: 0 }); // Beto solo lanzó
    expect(ab.reduce((sum, r) => sum + (Number(r.runs_scored) || 0), 0)).toBe(7);

    // Pitcheo: Toño 3 entradas, Beto 2
    const line = (id: number) => holder.db.tables.pitching_events.filter((e) => e.player_id === id);
    expect(line(109).filter((e) => e.event === 'OUT' || e.event === 'K')).toHaveLength(9);
    expect(line(110).filter((e) => e.event === 'OUT' || e.event === 'K')).toHaveLength(6);

    // El MVP del juego: Omar (jonrón, base por bolas, robo, 2 carreras)
    const mvp = gameMvp(holder.db.tables.games[0] as never, ab as never, holder.db.tables.pitching_events as never);
    expect(mvp?.playerId).toBe(107);

    // En pantalla: tarjeta del jugador del juego y marcador final
    const card = (await screen.findByText('Jugador del juego')).parentElement!;
    expect(card.textContent).toContain('#11 Omar Vega');
    expect(card.textContent).toContain('1-1, 1 HR, 1 CI, 2 C, 1 BR');
    expect(screen.getAllByText(/W 7-3/).length).toBeGreaterThan(0);

    // Bitácora del juego para el reporte
    console.log(['', '===== BITÁCORA DE LA SIMULACIÓN =====', ...log, ''].join('\n'));
  });

  it('lo que ve la afición con el link: marcador final y jugador del juego, sin botones para anotar', async () => {
    cleanup();
    localStorage.removeItem('isAuthenticated');
    render(<ScorecardView gameId={String(GAME_ID)} />);
    expect(await screen.findByText('Jugador del juego')).toBeTruthy();
    expect(screen.getAllByText(/W 7-3/).length).toBeGreaterThan(0);
    expect(screen.queryByRole('tab', { name: /Batea Atléticos/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /Terminar juego/ })).toBeNull();
    expect(screen.queryByText('¿Qué pasó con este bateador?')).toBeNull();
    expect(screen.getByRole('button', { name: /compartir|imagen|box score/i })).toBeTruthy();
  });
});
