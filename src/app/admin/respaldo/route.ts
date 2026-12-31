// src/app/admin/respaldo/route.ts
// Descarga un respaldo de todo en Excel: una hoja por tabla, con el nombre
// del jugador, el juego y la meta al lado de cada id para que se pueda leer.
import { supabase } from '@/lib/supabase';
import { buildXlsx, type CellValue, type Sheet } from '@/lib/xlsx';

export const dynamic = 'force-dynamic';

type Row = Record<string, unknown>;

/** Trae todas las filas, de 1000 en 1000 (el límite de cada consulta) */
async function all(table: string): Promise<Row[]> {
  const rows: Row[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select('*').order('id', { ascending: true }).range(from, from + 999);
    if (error) {
      // Tablas sin columna id (confirmaciones, lanzamientos): sin orden
      if (from === 0 && /column .*id.* does not exist/i.test(error.message)) {
        const retry = await supabase.from(table).select('*');
        return retry.data ?? [];
      }
      console.error(`Respaldo: no se pudo leer ${table}:`, error.message);
      return rows;
    }
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) return rows;
  }
}

const SHEETS: { table: string; name: string }[] = [
  { table: 'players', name: 'Jugadores' },
  { table: 'games', name: 'Juegos' },
  { table: 'at_bats', name: 'Turnos al bat' },
  { table: 'pitching_events', name: 'Pitcheo' },
  { table: 'pitch_counts', name: 'Lanzamientos' },
  { table: 'fielding_errors', name: 'Errores' },
  { table: 'game_lineups', name: 'Lineups' },
  { table: 'player_substitutions', name: 'Cambios' },
  { table: 'game_attendance', name: 'Asistencia' },
  { table: 'game_rsvps', name: 'Confirmaciones' },
  { table: 'payment_concepts', name: 'Metas' },
  { table: 'payments', name: 'Pagos' },
  { table: 'player_stats', name: 'Estadísticas guardadas' },
];

/** Columnas que apuntan a un jugador, para poner su nombre al lado */
const PLAYER_COLUMNS: Record<string, string> = {
  player_id: 'jugador',
  player_out_id: 'sale',
  player_in_id: 'entra',
  winning_pitcher_id: 'pitcher ganador',
  losing_pitcher_id: 'pitcher perdedor',
};

function toCell(value: unknown): CellValue {
  if (value === null || value === undefined) return null;
  if (typeof value === 'number' || typeof value === 'boolean' || typeof value === 'string') return value;
  if (Array.isArray(value)) return value.join(', ');
  return JSON.stringify(value);
}

export async function GET() {
  const data = await Promise.all(SHEETS.map((s) => all(s.table)));
  const byTable = new Map(SHEETS.map((s, i) => [s.table, data[i]]));

  const players = new Map((byTable.get('players') ?? []).map((p) => [p.id as number, `#${p.number} ${p.name}`]));
  const games = new Map((byTable.get('games') ?? []).map((g) => [g.id as number, `${g.date} vs ${g.opponent}`]));
  const concepts = new Map((byTable.get('payment_concepts') ?? []).map((c) => [c.id as number, String(c.name)]));

  const sheets: Sheet[] = SHEETS.map(({ table, name }) => {
    const rows = byTable.get(table) ?? [];
    const keys = [...new Set(rows.flatMap((r) => Object.keys(r)))];
    // Después de cada id, una columna con el nombre legible
    const columns: { header: string; get: (r: Row) => CellValue }[] = [];
    for (const key of keys) {
      columns.push({ header: key, get: (r) => toCell(r[key]) });
      if (PLAYER_COLUMNS[key] && table !== 'players') {
        columns.push({ header: PLAYER_COLUMNS[key], get: (r) => players.get(r[key] as number) ?? null });
      }
      if (key === 'game_id') columns.push({ header: 'juego', get: (r) => games.get(r.game_id as number) ?? null });
      if (key === 'concept_id') columns.push({ header: 'meta', get: (r) => concepts.get(r.concept_id as number) ?? null });
    }
    return {
      name,
      columns: columns.length > 0 ? columns.map((c) => c.header) : ['(sin datos)'],
      rows: rows.map((r) => columns.map((c) => c.get(r))),
    };
  });

  const today = new Date().toISOString().slice(0, 10);
  return new Response(buildXlsx(sheets), {
    headers: {
      'content-type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'content-disposition': `attachment; filename="atleticos-respaldo-${today}.xlsx"`,
      'cache-control': 'no-store',
    },
  });
}
