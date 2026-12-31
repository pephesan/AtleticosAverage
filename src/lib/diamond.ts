// src/lib/diamond.ts
// Situación del juego para el diamante en vivo: quién batea, entrada, outs y
// qué bases están ocupadas.
//
// No se anota en qué base queda cada corredor, así que se deduce de las
// jugadas: un hit de N bases avanza a todos N bases, una base por bolas solo
// empuja a los que están obligados, y quien ya anotó sale del campo. Es una
// aproximación: la cantidad de corredores siempre es la correcta, la base
// exacta puede variar en jugadas raras.
import { getResultDef, outsInInning, sortByEntry, currentInning, type AtBat } from './scorecard';
import { currentOpponentInning, opponentOuts, pitchingLine, type PitchingEvent } from './pitching';

/** Corredor en base: el turno con el que se embasó (para saber quién es) */
export type Bases = [number | null, number | null, number | null];

const HIT_BASES: Record<string, number> = { '1B': 1, '2B': 2, '3B': 3, HR: 4 };

/** Bases ocupadas por nosotros en un inning */
export function ourBases(atBats: AtBat[], inning: number): Bases {
  const plays = sortByEntry(atBats).filter((ab) => ab.inning === inning);
  const scored = new Set(plays.filter((ab) => (ab.runs_scored ?? 0) > 0).map((ab) => ab.id));
  // Posición de cada corredor: 1, 2, 3 (4 o más = ya llegó a home)
  let runners: { id: number; base: number }[] = [];

  for (const ab of plays) {
    const code = getResultDef(ab.result_type)?.code ?? ab.result_type;
    const hitBases = HIT_BASES[code];
    if (hitBases) {
      runners = runners.map((r) => ({ ...r, base: r.base + hitBases }));
      runners.push({ id: ab.id, base: hitBases });
    } else if (code === 'BB' || code === 'HBP' || code === 'E') {
      // Avanzan solo los obligados: 1ª, y si está ocupada 2ª, etc.
      const occupied = (b: number) => runners.some((r) => r.base === b);
      const forced = occupied(1) ? (occupied(2) ? (occupied(3) ? 3 : 2) : 1) : 0;
      runners = runners.map((r) => (r.base <= forced ? { ...r, base: r.base + 1 } : r));
      runners.push({ id: ab.id, base: 1 });
    } else if (code === 'FC') {
      // Out al corredor de 1ª (lo más común) y el bateador se queda en 1ª
      runners = runners.filter((r) => r.base !== 1);
      runners.push({ id: ab.id, base: 1 });
    } else if (code === 'DP') {
      // Doble play: sale el corredor más atrasado
      const trailing = [...runners].sort((a, b) => a.base - b.base)[0];
      runners = runners.filter((r) => r !== trailing);
    }
    // Quien ya anotó no cuenta como corredor
    runners = runners.filter((r) => !scored.has(r.id));
  }

  // Los que la deducción manda a home pero no se marcaron como carrera
  // se quedan en la base más adelantada que esté libre
  const bases: Bases = [null, null, null];
  for (const r of [...runners].sort((a, b) => b.base - a.base)) {
    let base = Math.min(r.base, 3);
    while (base >= 1 && bases[base - 1] !== null) base--;
    if (base >= 1) bases[base - 1] = r.id;
  }
  return bases;
}

/** Bases del rival: solo hay contadores, así que se llenan de 1ª hacia arriba */
export function theirBases(events: PitchingEvent[], inning: number): Bases {
  const line = pitchingLine(events.filter((e) => e.inning === inning));
  // Embasados (hits que no son jonrón, bases por bolas, golpeados) menos los que anotaron
  const onBase = line.hits - line.homeRuns + line.walks + line.hitBatters - (line.runs - line.homeRuns);
  const n = Math.max(0, Math.min(3, onBase));
  return [n >= 1 ? -1 : null, n >= 2 ? -1 : null, n >= 3 ? -1 : null];
}

export interface GameSituation {
  battingSide: 'us' | 'them';
  inning: number;
  half: 'alta' | 'baja';
  outs: number;
  bases: Bases;
}

/** Quién batea ahora y cómo están las bases. weBatFirst = somos visitantes */
export function gameSituation(
  atBats: AtBat[],
  pitching: PitchingEvent[],
  weBatFirst: boolean,
  side?: 'us' | 'them'
): GameSituation {
  const ours = currentInning(atBats);
  const theirs = currentOpponentInning(pitching);
  // El visitante batea primero en cada inning
  const inferred: 'us' | 'them' = weBatFirst ? (ours <= theirs ? 'us' : 'them') : theirs <= ours ? 'them' : 'us';
  const battingSide = side ?? inferred;
  const inning = battingSide === 'us' ? ours : theirs;
  const battingFirst = battingSide === 'us' ? weBatFirst : !weBatFirst;
  return {
    battingSide,
    inning,
    half: battingFirst ? 'alta' : 'baja',
    outs: Math.min(3, battingSide === 'us' ? outsInInning(atBats, inning) : opponentOuts(pitching, inning)),
    bases: battingSide === 'us' ? ourBases(atBats, inning) : theirBases(pitching, inning),
  };
}
