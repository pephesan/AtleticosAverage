import { describe, expect, it } from 'vitest';
import { currentOpponentInning, era, formatInnings, pitchingLine, pitchersInOrder, whip } from '../pitching';
import { pitch } from './helpers';

describe('pitcheo', () => {
  it('suma outs, hits, carreras limpias y sucias', () => {
    const line = pitchingLine([pitch(1, 'OUT'), pitch(1, 'K'), pitch(1, 'H'), pitch(1, 'HR'), pitch(1, 'R'), pitch(1, 'UR'), pitch(1, 'BB')]);
    expect(line.outs).toBe(2);
    expect(line.hits).toBe(2);
    expect(line.runs).toBe(3); // R + UR + la del jonrón
    expect(line.earnedRuns).toBe(2); // la sucia no cuenta
    expect(line.strikeouts).toBe(1);
  });

  it('ERA y WHIP sobre 9 innings', () => {
    // 3 innings (9 outs), 3 carreras limpias, 3 hits y 1 base por bolas
    const events = [...Array(9)].map(() => pitch(1, 'OUT'));
    events.push(pitch(1, 'H'), pitch(1, 'H'), pitch(1, 'H'), pitch(1, 'BB'), pitch(1, 'R'), pitch(1, 'R'), pitch(1, 'R'));
    const line = pitchingLine(events);
    expect(era(line)).toBeCloseTo(9, 2);
    expect(whip(line)).toBeCloseTo(4 / 3, 2);
  });

  it('sin outs no hay ERA', () => {
    expect(era(pitchingLine([pitch(1, 'H')]))).toBeNull();
  });

  it('muestra las entradas como 5.2 (5 innings y 2 outs)', () => {
    expect(formatInnings(17)).toBe('5.2');
    expect(formatInnings(9)).toBe('3.0');
  });

  it('pasa al siguiente inning del rival al tercer out', () => {
    const events = [pitch(1, 'OUT'), pitch(1, 'K'), pitch(1, 'OUT')];
    expect(currentOpponentInning(events)).toBe(2);
    expect(currentOpponentInning([])).toBe(1);
  });

  it('lista a los pitchers en el orden en que entraron', () => {
    expect(pitchersInOrder([pitch(5, 'OUT'), pitch(8, 'K'), pitch(5, 'H')])).toEqual([5, 8]);
  });
});
