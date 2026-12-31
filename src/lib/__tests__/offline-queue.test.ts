import { beforeEach, describe, expect, it, vi } from 'vitest';

// Base de datos simulada: se puede "quitar la señal" y anota lo que recibe
const db = vi.hoisted(() => {
  const state = { online: false, nextId: 500, calls: [] as string[] };
  const fail = () => Promise.resolve({ data: null, error: { message: 'Failed to fetch' } });
  const from = (table: string) => ({
    insert: (row: Record<string, unknown>) => ({
      select: () => ({
        single: () => {
          if (!state.online) return fail();
          state.calls.push(`insert ${table} ${JSON.stringify(row)}`);
          return Promise.resolve({ data: { ...row, id: state.nextId++ }, error: null });
        },
      }),
    }),
    update: (patch: Record<string, unknown>) => ({
      eq: (_: string, id: number) => {
        if (!state.online) return fail();
        state.calls.push(`update ${table} ${id} ${JSON.stringify(patch)}`);
        return Promise.resolve({ error: null });
      },
    }),
    delete: () => ({
      eq: (_: string, id: number) => {
        if (!state.online) return fail();
        state.calls.push(`delete ${table} ${id}`);
        return Promise.resolve({ error: null });
      },
    }),
  });
  return { state, supabase: { from } };
});
vi.mock('../supabase', () => ({ supabase: db.supabase }));

// localStorage y window mínimos para correr en Node
const store = new Map<string, string>();
vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });
vi.stubGlobal('window', { addEventListener: () => undefined });
vi.stubGlobal('navigator', { onLine: true });

const queue = await import('../offline-queue');

beforeEach(() => {
  store.clear();
  db.state.online = false;
  db.state.calls = [];
  db.state.nextId = 500;
});

describe('anotar sin señal', () => {
  it('guarda en el celular y lo muestra en pantalla', async () => {
    const play = await queue.queuedInsert('at_bats', { game_id: 1, player_id: 5, inning: 1, result_type: '1B', runs_scored: 0 });
    expect(queue.isTempId(play.id)).toBe(true);
    expect(queue.outboxState().pending).toBe(1);
    const shown = queue.withPending<{ id: number; game_id: number; result_type?: string }>('at_bats', 1, []);
    expect(shown).toHaveLength(1);
    expect(shown[0].result_type).toBe('1B');
  });

  it('deshacer algo que no se ha subido lo saca de la cola', async () => {
    const play = await queue.queuedInsert('pitching_events', { game_id: 1, player_id: 9, inning: 1, event: 'K' });
    await queue.queuedDelete('pitching_events', play.id);
    expect(queue.outboxState().pending).toBe(0);
  });

  it('sin señal no se pierde nada al reintentar', async () => {
    await queue.queuedInsert('at_bats', { game_id: 1, player_id: 5, inning: 1, result_type: '1B' });
    expect(await queue.flushOutbox()).toBe(false);
    expect(queue.outboxState().pending).toBe(1);
  });

  it('al volver la señal sube en orden y corrige las referencias a jugadas pendientes', async () => {
    const runner = await queue.queuedInsert('at_bats', { game_id: 1, player_id: 5, inning: 1, result_type: '1B', runs_scored: 0, notes: null });
    await queue.queuedInsert('at_bats', { game_id: 1, player_id: 6, inning: 1, result_type: 'HR', notes: `anotaron:${runner.id}` });
    await queue.queuedUpdate('at_bats', runner.id, { runs_scored: 1 }); // se aplica dentro del insert pendiente
    await queue.queuedUpdate('at_bats', 77, { stolen_base: true });
    db.state.online = true;
    expect(await queue.flushOutbox()).toBe(true);
    expect(queue.outboxState().pending).toBe(0);
    expect(db.state.calls).toEqual([
      'insert at_bats {"game_id":1,"player_id":5,"inning":1,"result_type":"1B","runs_scored":1,"notes":null}',
      'insert at_bats {"game_id":1,"player_id":6,"inning":1,"result_type":"HR","notes":"anotaron:500"}',
      'update at_bats 77 {"stolen_base":true}',
    ]);
  });
});
