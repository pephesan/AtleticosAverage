import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeDb, type FakeDb } from './fake-supabase';

const holder = vi.hoisted(() => ({ db: null as unknown as FakeDb }));
vi.mock('@/lib/supabase', () => ({ supabase: { from: (t: string) => holder.db.from(t) } }));

const { GET } = await import('../../app/admin/respaldo/route');

/** Lee un .xlsx sin compresión: nombre de cada hoja → filas de texto */
async function readXlsx(response: Response) {
  const bytes = new Uint8Array(await response.arrayBuffer());
  const view = new DataView(bytes.buffer);
  const files = new Map<string, string>();
  for (let pos = 0; view.getUint32(pos, true) === 0x04034b50; ) {
    const size = view.getUint32(pos + 18, true);
    const nameLength = view.getUint16(pos + 26, true);
    const start = pos + 30 + nameLength;
    files.set(new TextDecoder().decode(bytes.slice(pos + 30, start)), new TextDecoder().decode(bytes.slice(start, start + size)));
    pos = start + size;
  }
  const names = [...files.get('xl/workbook.xml')!.matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]);
  return new Map(
    names.map((name, i) => {
      const xml = files.get(`xl/worksheets/sheet${i + 1}.xml`)!;
      const rows = [...xml.matchAll(/<row r="\d+">(.*?)<\/row>/g)].map(([, row]) =>
        [...row.matchAll(/<t xml:space="preserve">([^<]*)<\/t>|<v>([^<]*)<\/v>/g)].map(([, t, v]) => t ?? v)
      );
      return [name, rows];
    })
  );
}

beforeEach(() => vi.spyOn(console, 'error').mockImplementation(() => undefined));

describe('respaldo en Excel', () => {
  it('trae todas las hojas con nombres legibles junto a los ids', async () => {
    holder.db = createFakeDb({
      players: [{ id: 1, name: 'Jose Sandoval', number: 33, secondary_positions: ['SS', 'CF'] }],
      games: [{ id: 20, date: '2027-01-03', opponent: 'Noroeste', winning_pitcher_id: 1 }],
      at_bats: [{ id: 1, game_id: 20, player_id: 1, result_type: 'HR' }],
      payment_concepts: [{ id: 6, name: 'Uniformes' }],
      payments: [{ id: 1, player_id: 1, concept_id: 6, amount_paid: 500 }],
    });
    const response = await GET();
    expect(response.headers.get('content-type')).toContain('spreadsheetml');
    expect(response.headers.get('content-disposition')).toMatch(/atleticos-respaldo-\d{4}-\d{2}-\d{2}\.xlsx/);

    const sheets = await readXlsx(response);
    expect([...sheets.keys()]).toEqual([
      'Jugadores', 'Juegos', 'Turnos al bat', 'Pitcheo', 'Lanzamientos', 'Errores', 'Lineups',
      'Cambios', 'Asistencia', 'Confirmaciones', 'Metas', 'Pagos', 'Estadísticas guardadas',
    ]);
    expect(sheets.get('Jugadores')![1]).toContain('SS, CF'); // listas como texto
    expect(sheets.get('Juegos')![0]).toContain('pitcher ganador');
    expect(sheets.get('Juegos')![1]).toContain('#33 Jose Sandoval');
    expect(sheets.get('Turnos al bat')![1]).toEqual(['1', '20', '2027-01-03 vs Noroeste', '1', '#33 Jose Sandoval', 'HR']);
    expect(sheets.get('Pagos')![1]).toEqual(['1', '1', '#33 Jose Sandoval', '6', 'Uniformes', '500']);
    expect(sheets.get('Cambios')![0]).toEqual(['(sin datos)']); // hoja vacía, pero existe
  });

  it('no se corta en 1000 filas', async () => {
    holder.db = createFakeDb({ at_bats: Array.from({ length: 2345 }, (_, i) => ({ id: i + 1, game_id: 1, player_id: 1 })) });
    const sheets = await readXlsx(await GET());
    expect(sheets.get('Turnos al bat')!.length - 1).toBe(2345);
  });

  it('si una tabla falla, el respaldo de las demás sale igual', async () => {
    holder.db = createFakeDb({ players: [{ id: 1, name: 'A', number: 1 }] });
    holder.db.failOn.payments = { message: 'sin conexión' };
    const sheets = await readXlsx(await GET());
    expect(sheets.get('Jugadores')).toHaveLength(2);
    expect(sheets.get('Pagos')![0]).toEqual(['(sin datos)']);
  });
});
