import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeDb, type FakeDb } from './fake-supabase';

// Base de mentira con "señal" que se puede apagar
const holder = vi.hoisted(() => ({ db: null as unknown as FakeDb, online: true }));
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: (t: string) => {
      if (!holder.online) holder.db.failOn[t] = { message: 'TypeError: Failed to fetch' };
      else if (holder.db.failOn[t]?.message.includes('fetch')) delete holder.db.failOn[t];
      return holder.db.from(t);
    },
  },
}));

const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
vi.stubGlobal('window', { addEventListener: () => undefined });
// Como en el navegador: navigator.onLine dice si hay señal
const nav = { onLine: true };
vi.stubGlobal('navigator', nav);

const queue = await import('../offline-queue');

beforeEach(() => {
  store.clear();
  holder.online = true;
  nav.onLine = true;
  holder.db = createFakeDb({ at_bats: [{ id: 1, game_id: 1, player_id: 5, result_type: 'K' }] });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('con señal', () => {
  it('guarda directo en la base, sin cola', async () => {
    const saved = await queue.queuedInsert('at_bats', { game_id: 1, player_id: 6, result_type: '1B' });
    expect(queue.isTempId(saved.id)).toBe(false);
    expect(holder.db.tables.at_bats).toHaveLength(2);
    expect(queue.outboxState().pending).toBe(0);
  });

  it('corregir y borrar van directo', async () => {
    await queue.queuedUpdate('at_bats', 1, { result_type: '2B' });
    expect(holder.db.tables.at_bats[0].result_type).toBe('2B');
    await queue.queuedDelete('at_bats', 1);
    expect(holder.db.tables.at_bats).toHaveLength(0);
  });

  it('si la base rechaza el dato, avisa en lugar de guardarlo para después', async () => {
    holder.db.failOn.at_bats = { message: 'violates foreign key constraint' };
    await expect(queue.queuedInsert('at_bats', { game_id: 999, player_id: 1 })).rejects.toMatchObject({ message: /foreign key/ });
    expect(queue.outboxState().pending).toBe(0);
  });
});

describe('sin señal', () => {
  it('lo pendiente se ve en pantalla: jugadas nuevas, corregidas y borradas', async () => {
    holder.online = false;
    holder.db.tables.at_bats.push({ id: 2, game_id: 1, player_id: 7, result_type: 'BB' });
    await queue.queuedInsert('at_bats', { game_id: 1, player_id: 6, result_type: '1B' });
    await queue.queuedInsert('at_bats', { game_id: 2, player_id: 6, result_type: 'HR' }); // otro juego
    await queue.queuedUpdate('at_bats', 1, { result_type: 'F8' });
    await queue.queuedDelete('at_bats', 2);
    const fromServer = holder.db.tables.at_bats.map((r) => ({ ...r })) as { id: number; game_id: number; result_type: string }[];
    const shown = queue.withPending('at_bats', 1, fromServer);
    expect(shown.map((r) => r.result_type)).toEqual(['F8', '1B']);
    expect(queue.outboxState().pending).toBe(4);
  });

  it('una vez que hay cola, lo nuevo se forma detrás aunque vuelva la señal', async () => {
    holder.online = false;
    await queue.queuedInsert('at_bats', { game_id: 1, player_id: 6, result_type: '1B' });
    holder.online = true;
    await queue.queuedInsert('at_bats', { game_id: 1, player_id: 7, result_type: '2B' });
    expect(queue.outboxState().pending).toBe(2);
    // Al volver la señal el navegador avisa ("online") y se sube todo
    expect(await queue.flushOutbox()).toBe(true);
    expect(queue.outboxState().pending).toBe(0);
    expect(holder.db.tables.at_bats.map((r) => r.result_type)).toEqual(['K', '1B', '2B']);
  });

  it('si la base rechaza algo de la cola, lo descarta, avisa y sigue con lo demás', async () => {
    holder.online = false;
    await queue.queuedUpdate('pitching_events', 50, { event: 'K' });
    await queue.queuedInsert('at_bats', { game_id: 1, player_id: 6, result_type: '1B' });
    holder.online = true;
    // La actualización 50 "la rechaza la base"
    const realFrom = holder.db.from;
    holder.db.from = (t: string) => {
      const query = realFrom(t);
      if (t === 'pitching_events') holder.db.failOn[t] = { message: 'row level security' };
      return query;
    };
    expect(await queue.flushOutbox()).toBe(true);
    expect(queue.outboxState()).toMatchObject({ pending: 0, lastError: expect.stringContaining('se descartó') });
    expect(holder.db.tables.at_bats).toHaveLength(2);
  });

  it('anotar mientras se está subiendo la cola no pierde la jugada nueva', async () => {
    holder.online = false;
    await queue.queuedInsert('at_bats', { game_id: 1, player_id: 6, result_type: '1B' });
    await vi.waitFor(() => expect(queue.outboxState().flushing).toBe(false)); // el intento sin señal ya terminó
    holder.online = true;
    // La subida tarda; a media subida el anotador registra otra jugada
    const realFrom = holder.db.from;
    let gate!: () => void;
    const paused = new Promise<void>((resolve) => (gate = resolve));
    let first = true;
    holder.db.from = (t: string) => {
      const query = realFrom(t);
      if (!first) return query;
      first = false;
      return { insert: (row: Record<string, unknown>) => ({ select: () => ({ single: () => paused.then(() => query.insert(row).select().single()) }) }) } as unknown as ReturnType<typeof realFrom>;
    };
    const flushing = queue.flushOutbox();
    await queue.queuedInsert('at_bats', { game_id: 1, player_id: 7, result_type: '2B' });
    gate();
    expect(await flushing).toBe(true);
    expect(holder.db.tables.at_bats.map((r) => r.result_type)).toEqual(['K', '1B', '2B']);
    expect(queue.outboxState().pending).toBe(0);
  });

  it('corregir o borrar una jugada mientras se sube se respeta', async () => {
    holder.online = false;
    const a = await queue.queuedInsert('at_bats', { game_id: 1, player_id: 6, result_type: '1B', runs_scored: 0 });
    const b = await queue.queuedInsert('at_bats', { game_id: 1, player_id: 7, result_type: '2B' });
    holder.online = true;
    const realFrom = holder.db.from;
    let calls = 0;
    holder.db.from = (t: string) => {
      const query = realFrom(t);
      calls += 1;
      // Mientras sube la primera, la corrigen; mientras sube la segunda, la borran
      if (calls === 1) void queue.queuedUpdate('at_bats', a.id, { runs_scored: 1 });
      if (calls === 2) void queue.queuedDelete('at_bats', b.id);
      return query;
    };
    expect(await queue.flushOutbox()).toBe(true);
    const rows = holder.db.tables.at_bats;
    expect(rows.map((r) => [r.result_type, r.runs_scored ?? null])).toEqual([['K', null], ['1B', 1]]);
    expect(queue.outboxState().pending).toBe(0);
  });

  it('avisa a la pantalla cada vez que cambia la cola', async () => {
    const listener = vi.fn();
    const unsubscribe = queue.subscribeOutbox(listener);
    holder.online = false;
    await queue.queuedInsert('at_bats', { game_id: 1, player_id: 6, result_type: '1B' });
    expect(listener).toHaveBeenCalled();
    unsubscribe();
    listener.mockClear();
    await queue.queuedInsert('at_bats', { game_id: 1, player_id: 6, result_type: '1B' });
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('qué cuenta como falta de señal', () => {
  it('reconoce los mensajes de los navegadores', () => {
    for (const m of ['Failed to fetch', 'NetworkError when attempting to fetch resource.', 'Load failed', 'Network request failed', 'fetch failed', 'The operation was aborted']) {
      expect(queue.isNetworkError({ message: m }), m).toBe(true);
    }
    expect(queue.isNetworkError({ message: 'duplicate key value' })).toBe(false);
    expect(queue.isNetworkError('timeout')).toBe(true);
  });
});
