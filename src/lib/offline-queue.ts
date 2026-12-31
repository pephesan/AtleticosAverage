// src/lib/offline-queue.ts
// Anotar sin señal: las jugadas, el pitcheo y los errores se guardan primero en
// el celular (localStorage) y se suben solos, en orden, cuando hay internet.
// Mientras tanto la pantalla los muestra como si ya estuvieran guardados.
'use client';

import { supabase } from './supabase';
import { SCORED_PREFIX } from './scorecard';

export type QueueTable = 'at_bats' | 'pitching_events' | 'fielding_errors';

type Row = Record<string, unknown> & { id: number };

export type QueueOp =
  | { kind: 'insert'; table: QueueTable; row: Row }
  | { kind: 'update'; table: QueueTable; id: number; patch: Record<string, unknown> }
  | { kind: 'delete'; table: QueueTable; id: number };

const STORAGE_KEY = 'atleticos-outbox-v1';
const COUNTER_KEY = 'atleticos-outbox-counter';

/**
 * Ids temporales: muy grandes para que se ordenen después de los reales
 * (las jugadas se ordenan por id) y no choquen con los de la base.
 */
const TEMP_BASE = 1_000_000_000_000;
export const isTempId = (id: number) => id >= TEMP_BASE;

function nextTempId() {
  const n = Number(localStorage.getItem(COUNTER_KEY) ?? '0') + 1;
  localStorage.setItem(COUNTER_KEY, String(n));
  return TEMP_BASE + n;
}

function read(): QueueOp[] {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]') as QueueOp[];
  } catch {
    return [];
  }
}

function write(ops: QueueOp[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(ops));
  notify();
}

// ----- Avisos a la pantalla -----
type Listener = () => void;
const listeners = new Set<Listener>();
let lastError: string | null = null;
let flushing = false;

function notify() {
  listeners.forEach((l) => l());
}

export function subscribeOutbox(listener: Listener) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function outboxState() {
  return { pending: read().length, flushing, lastError };
}

/** ¿Falló por falta de señal (y no porque la base rechazó el dato)? */
export function isNetworkError(error: unknown) {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const message = String((error as { message?: string })?.message ?? error);
  return /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|aborted/i.test(message);
}

// ----- Escribir -----

async function run(op: QueueOp): Promise<Row | null> {
  if (op.kind === 'insert') {
    const { id: _temp, ...row } = op.row;
    void _temp;
    const { data, error } = await supabase.from(op.table).insert(row).select().single();
    if (error) throw error;
    return data as Row;
  }
  if (op.kind === 'update') {
    const { error } = await supabase.from(op.table).update(op.patch).eq('id', op.id);
    if (error) throw error;
    return null;
  }
  const { error } = await supabase.from(op.table).delete().eq('id', op.id);
  if (error) throw error;
  return null;
}

/** Cambia un id temporal por el real en todo lo que sigue en la cola */
function remap(ops: QueueOp[], from: number, to: number): QueueOp[] {
  const fixNotes = (notes: unknown) => {
    if (typeof notes !== 'string' || !notes.startsWith(SCORED_PREFIX)) return notes;
    const ids = notes.slice(SCORED_PREFIX.length).split(',').map((n) => (Number(n) === from ? String(to) : n));
    return `${SCORED_PREFIX}${ids.join(',')}`;
  };
  return ops.map((op) => {
    if (op.kind === 'insert') return { ...op, row: { ...op.row, notes: fixNotes(op.row.notes) } as Row };
    const id = op.id === from ? to : op.id;
    if (op.kind === 'update') return { ...op, id, patch: 'notes' in op.patch ? { ...op.patch, notes: fixNotes(op.patch.notes) } : op.patch };
    return { ...op, id };
  });
}

/**
 * Quita de la cola la operación que se acaba de subir. Se lee la cola otra vez
 * (y no una copia de antes) porque mientras se subía pudieron anotar más
 * jugadas, corregir la que se estaba subiendo o borrarla.
 */
function settle(op: QueueOp, saved: Row | null): QueueOp[] {
  const current = read();
  if (op.kind !== 'insert') return current.slice(1);

  const index = current.findIndex((o) => o.kind === 'insert' && o.row.id === op.row.id);
  if (index === -1) {
    // La borraron mientras se subía: también hay que borrarla de la base
    return saved ? [{ kind: 'delete', table: op.table, id: saved.id }, ...current] : current;
  }
  const latest = current[index] as Extract<QueueOp, { kind: 'insert' }>;
  let rest = [...current.slice(0, index), ...current.slice(index + 1)];
  // La corrigieron mientras se subía: se manda la corrección después
  const patch = Object.fromEntries(
    Object.entries(latest.row).filter(([key, value]) => key !== 'id' && JSON.stringify(value) !== JSON.stringify(op.row[key]))
  );
  if (Object.keys(patch).length > 0) rest = [{ kind: 'update', table: op.table, id: op.row.id, patch }, ...rest];
  return saved && isTempId(op.row.id) ? remap(rest, op.row.id, saved.id) : rest;
}

/** Sube lo pendiente, en orden. Se detiene en el primer fallo para no desordenar. */
export async function flushOutbox(): Promise<boolean> {
  if (flushing) return false;
  if (read().length === 0) return true;
  flushing = true;
  // El aviso de un cambio descartado se queda hasta la siguiente subida
  lastError = null;
  notify();
  try {
    for (let op = read()[0]; op; op = read()[0]) {
      try {
        const saved = await run(op);
        write(settle(op, saved));
      } catch (error) {
        if (isNetworkError(error)) return false;
        // La base lo rechazó (dato inválido): se descarta para no trabar la cola
        console.error('Se descartó un cambio que la base rechazó:', op, error);
        lastError = 'Un cambio no se pudo subir y se descartó. Revisa la última jugada.';
        const current = read();
        write(op.kind === 'insert' ? current.filter((o) => !(o.kind === 'insert' && o.row.id === op.row.id)) : current.slice(1));
      }
    }
    return true;
  } finally {
    flushing = false;
    notify();
  }
}

/**
 * Hace el cambio en la base si hay señal; si no, lo deja en la cola.
 * Si ya hay algo en la cola, se forma detrás para respetar el orden.
 */
async function submit(op: QueueOp): Promise<Row | null> {
  if (read().length === 0) {
    try {
      return await run(op);
    } catch (error) {
      if (!isNetworkError(error)) throw error;
    }
  }
  write([...read(), op]);
  void flushOutbox();
  return op.kind === 'insert' ? op.row : null;
}

export async function queuedInsert<T extends Record<string, unknown>>(table: QueueTable, row: T) {
  return (await submit({ kind: 'insert', table, row: { ...row, id: nextTempId() } })) as T & { id: number };
}

export async function queuedUpdate(table: QueueTable, id: number, patch: Record<string, unknown>) {
  // Un cambio a algo que aún no se sube se aplica directo en la cola
  if (isTempId(id)) {
    write(read().map((op) => (op.kind === 'insert' && op.row.id === id ? { ...op, row: { ...op.row, ...patch } } : op)));
    return;
  }
  await submit({ kind: 'update', table, id, patch });
}

export async function queuedDelete(table: QueueTable, id: number) {
  // Borrar algo que aún no se sube: basta con sacarlo de la cola
  if (isTempId(id)) {
    write(read().filter((op) => !(op.kind === 'insert' && op.row.id === id)));
    return;
  }
  await submit({ kind: 'delete', table, id });
}

/** Lo que trae la base + lo que sigue en el celular, para mostrarlo en pantalla */
export function withPending<T extends { id: number; game_id: number }>(table: QueueTable, gameId: number, rows: T[]): T[] {
  let result = [...rows];
  for (const op of read()) {
    if (op.table !== table) continue;
    if (op.kind === 'insert') {
      if (op.row.game_id === gameId) result.push(op.row as unknown as T);
    } else if (op.kind === 'update') {
      result = result.map((r) => (r.id === op.id ? { ...r, ...op.patch } : r));
    } else {
      result = result.filter((r) => r.id !== op.id);
    }
  }
  return result;
}

// Reintentar al volver la señal y cada 15 segundos mientras haya pendientes
if (typeof window !== 'undefined') {
  window.addEventListener('online', () => void flushOutbox());
  setInterval(() => {
    if (read().length > 0) void flushOutbox();
  }, 15_000);
}
