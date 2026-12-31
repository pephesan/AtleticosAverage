import { describe, expect, it } from 'vitest';
import { computeBattingStats, qualifyingAtBats } from '../batting';
import { atBat } from './helpers';

describe('bateo', () => {
  it('calcula promedio, OBP y slugging', () => {
    // 2 hits (sencillo y jonrón) en 5 turnos, 1 base por bolas
    const s = computeBattingStats([atBat(1, '1B'), atBat(1, 'HR'), atBat(1, 'K'), atBat(1, 'G6-3'), atBat(1, 'F8'), atBat(1, 'BB')]);
    expect(s.at_bats).toBe(5);
    expect(s.hits).toBe(2);
    expect(s.batting_average).toBeCloseTo(0.4, 3);
    expect(s.on_base_percentage).toBeCloseTo(3 / 6, 3);
    expect(s.slugging_percentage).toBeCloseTo(5 / 5, 3);
  });

  it('los sacrificios no son vez al bat; solo el elevado cuenta para el OBP', () => {
    const s = computeBattingStats([atBat(1, '1B'), atBat(1, 'K'), atBat(1, 'SF'), atBat(1, 'SAC')]);
    expect(s.at_bats).toBe(2);
    expect(s.batting_average).toBeCloseTo(0.5, 3);
    expect(s.on_base_percentage).toBeCloseTo(1 / 3, 3);
  });

  it('el golpeado no es vez al bat pero sí se embasa', () => {
    const s = computeBattingStats([atBat(1, 'HBP'), atBat(1, 'K')]);
    expect(s.at_bats).toBe(1);
    expect(s.on_base_percentage).toBeCloseTo(0.5, 3);
  });

  it('cuenta carreras, impulsadas y robos', () => {
    const s = computeBattingStats([atBat(1, '2B', { runs_scored: 1, rbis: 2, stolen_base: true }), atBat(1, '3B', { rbis: 1 })]);
    expect(s.runs).toBe(1);
    expect(s.rbi).toBe(3);
    expect(s.stolen_bases).toBe(1);
    expect(s.doubles).toBe(1);
    expect(s.triples).toBe(1);
  });

  it('sin turnos todo queda en cero, sin dividir entre cero', () => {
    const s = computeBattingStats([]);
    expect(s.batting_average).toBe(0);
    expect(s.on_base_percentage).toBe(0);
  });

  it('para calificar se piden 2 turnos por juego del equipo', () => {
    expect(qualifyingAtBats(0)).toBe(1);
    expect(qualifyingAtBats(5)).toBe(10);
  });
});
