// Base de datos de mentira, en memoria, que se comporta como el cliente de
// Supabase en lo que usa la app: select/insert/update/upsert/delete con
// eq, in, or, order, range, single y maybeSingle. Sirve para probar las
// funciones que leen y guardan sin tocar la base real.

type Row = Record<string, unknown>;
type Filter = (row: Row) => boolean;
type DbError = { message: string; code?: string };

export interface FakeDb {
  tables: Record<string, Row[]>;
  /** Tabla → error que devolverá cualquier operación sobre ella */
  failOn: Record<string, DbError>;
  /** Historial de operaciones, para revisar el orden: "delete at_bats" */
  log: string[];
  from: (table: string) => Query;
}

class Query implements PromiseLike<{ data: unknown; error: DbError | null; count?: number }> {
  private filters: Filter[] = [];
  private orders: { column: string; ascending: boolean }[] = [];
  private rangeFrom: number | null = null;
  private rangeTo: number | null = null;
  private mode: 'select' | 'insert' | 'update' | 'upsert' | 'delete' = 'select';
  private payload: Row[] = [];
  private patch: Row = {};
  private conflict: string[] = [];
  private returning = false;
  private one: 'single' | 'maybe' | null = null;
  /** Relaciones pedidas en el select: "player:players(*)", "player_in:player_in_id(...)" */
  private joins: { alias: string; table: string; fk: string }[] = [];

  constructor(private db: FakeDb, private table: string) {}

  private rows() {
    return (this.db.tables[this.table] ??= []);
  }

  select(columns = '*') {
    if (this.mode !== 'select') this.returning = true;
    const FK: Record<string, string> = { players: 'player_id', games: 'game_id', payment_concepts: 'concept_id' };
    for (const [, alias, target] of columns.matchAll(/(\w+)(?::(\w+))?(?:!inner)?\(/g)) {
      const ref = target ?? alias;
      if (ref.endsWith('_id')) this.joins.push({ alias, table: 'players', fk: ref });
      else this.joins.push({ alias, table: ref, fk: FK[ref] ?? `${ref}_id` });
    }
    return this;
  }

  private withJoins(row: Row): Row {
    const out = { ...row };
    for (const j of this.joins) {
      const found = (this.db.tables[j.table] ?? []).find((r) => r.id === row[j.fk]);
      out[j.alias] = found ? { ...found } : null;
    }
    return out;
  }
  insert(rows: Row | Row[]) {
    this.mode = 'insert';
    this.payload = Array.isArray(rows) ? rows : [rows];
    return this;
  }
  update(patch: Row) {
    this.mode = 'update';
    this.patch = patch;
    return this;
  }
  upsert(rows: Row | Row[], options: { onConflict?: string } = {}) {
    this.mode = 'upsert';
    this.payload = Array.isArray(rows) ? rows : [rows];
    this.conflict = (options.onConflict ?? 'id').split(',');
    return this;
  }
  delete() {
    this.mode = 'delete';
    return this;
  }
  eq(column: string, value: unknown) {
    this.filters.push((r) => r[column] === value);
    return this;
  }
  in(column: string, values: unknown[]) {
    this.filters.push((r) => values.includes(r[column]));
    return this;
  }
  /** Solo la forma que usa la app: "a.in.(1,2),b.in.(1,2)" */
  or(expression: string) {
    const parts = [...expression.matchAll(/(\w+)\.in\.\(([^)]*)\)/g)].map(([, column, list]) => ({
      column,
      values: list.split(',').map(Number),
    }));
    this.filters.push((r) => parts.some((p) => p.values.includes(r[p.column] as number)));
    return this;
  }
  order(column: string, options: { ascending?: boolean } = {}) {
    this.orders.push({ column, ascending: options.ascending ?? true });
    return this;
  }
  range(from: number, to: number) {
    this.rangeFrom = from;
    this.rangeTo = to;
    return this;
  }
  single() {
    this.one = 'single';
    return this;
  }
  maybeSingle() {
    this.one = 'maybe';
    return this;
  }

  private nextId() {
    return Math.max(0, ...this.rows().map((r) => Number(r.id) || 0)) + 1;
  }

  private run(): { data: unknown; error: DbError | null } {
    const failure = this.db.failOn[this.table];
    this.db.log.push(`${this.mode} ${this.table}`);
    if (failure) return { data: null, error: failure };

    const matches = (r: Row) => this.filters.every((f) => f(r));
    let result: Row[];

    switch (this.mode) {
      case 'insert': {
        result = [];
        for (const p of this.payload) {
          const row = { id: this.nextId(), ...p };
          this.rows().push(row);
          result.push(row);
        }
        if (!this.returning) return { data: null, error: null };
        break;
      }
      case 'upsert': {
        result = [];
        for (const p of this.payload) {
          const existing = this.rows().find((r) => this.conflict.every((c) => r[c] === p[c]));
          if (existing) Object.assign(existing, p);
          const row = existing ?? { id: this.nextId(), ...p };
          if (!existing) this.rows().push(row);
          result.push(row);
        }
        if (!this.returning) return { data: null, error: null };
        break;
      }
      case 'update': {
        result = this.rows().filter(matches);
        result.forEach((r) => Object.assign(r, this.patch));
        if (!this.returning) return { data: null, error: null };
        break;
      }
      case 'delete': {
        const keep = this.rows().filter((r) => !matches(r));
        result = this.rows().filter(matches);
        this.db.tables[this.table] = keep;
        return { data: null, error: null };
      }
      default: {
        result = this.rows().filter(matches).map((r) => this.withJoins(r));
        for (const { column, ascending } of [...this.orders].reverse()) {
          result.sort((a, b) => {
            const x = a[column] as string | number;
            const y = b[column] as string | number;
            const cmp = x < y ? -1 : x > y ? 1 : 0;
            return ascending ? cmp : -cmp;
          });
        }
        if (this.rangeFrom !== null) result = result.slice(this.rangeFrom, (this.rangeTo ?? result.length) + 1);
      }
    }

    if (this.one) {
      if (result.length === 1) return { data: { ...result[0] }, error: null };
      if (result.length === 0 && this.one === 'maybe') return { data: null, error: null };
      return { data: null, error: { message: `Se esperaba 1 fila y hay ${result.length}`, code: 'PGRST116' } };
    }
    return { data: result.map((r) => ({ ...r })), error: null };
  }

  then<A = { data: unknown; error: DbError | null }, B = never>(
    onFulfilled?: ((value: { data: unknown; error: DbError | null }) => A | PromiseLike<A>) | null,
    onRejected?: ((reason: unknown) => B | PromiseLike<B>) | null
  ): PromiseLike<A | B> {
    return Promise.resolve(this.run()).then(onFulfilled, onRejected);
  }
}

export function createFakeDb(tables: Record<string, Row[]> = {}): FakeDb {
  const db: FakeDb = {
    tables: structuredClone(tables),
    failOn: {},
    log: [],
    from: (table: string) => new Query(db, table),
  };
  return db;
}
