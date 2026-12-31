import { describe, expect, it } from 'vitest';
import { buildXlsx } from '../xlsx';

/** Lee los nombres y el contenido de un ZIP sin compresión */
function unzip(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const files = new Map<string, string>();
  let pos = 0;
  while (view.getUint32(pos, true) === 0x04034b50) {
    const size = view.getUint32(pos + 18, true);
    const nameLength = view.getUint16(pos + 26, true);
    const name = new TextDecoder().decode(bytes.slice(pos + 30, pos + 30 + nameLength));
    const start = pos + 30 + nameLength;
    files.set(name, new TextDecoder().decode(bytes.slice(start, start + size)));
    pos = start + size;
  }
  return files;
}

describe('respaldo en Excel', () => {
  const bytes = buildXlsx([
    { name: 'Jugadores', columns: ['id', 'nombre', 'activo'], rows: [[1, 'José "Pepe" Núñez <SS>', true], [2, null, false]] },
    { name: 'Turnos: 2027/01', columns: ['jugador'], rows: [] },
  ]);
  const files = unzip(bytes);

  it('trae todas las partes que Excel necesita', () => {
    for (const part of ['[Content_Types].xml', '_rels/.rels', 'xl/workbook.xml', 'xl/_rels/workbook.xml.rels', 'xl/styles.xml', 'xl/worksheets/sheet1.xml', 'xl/worksheets/sheet2.xml']) {
      expect(files.has(part), part).toBe(true);
    }
  });

  it('escapa los caracteres especiales y conserva acentos', () => {
    const sheet = files.get('xl/worksheets/sheet1.xml')!;
    expect(sheet).toContain('José &quot;Pepe&quot; Núñez &lt;SS&gt;');
    expect(sheet).toContain('<c r="A2"><v>1</v></c>');
    expect(sheet).toContain('t="b"><v>1</v>');
  });

  it('corrige nombres de hoja que Excel no acepta', () => {
    expect(files.get('xl/workbook.xml')).toContain('name="Turnos  2027 01"');
  });
});
