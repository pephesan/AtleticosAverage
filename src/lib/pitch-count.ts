// src/lib/pitch-count.ts
// Avisos del conteo de lanzamientos y descanso del pitcher.

/** A partir de aquí se sugiere ir calentando a otro */
export const PITCH_WARNING = 75;
/** A partir de aquí lo recomendable es cambiarlo */
export const PITCH_LIMIT = 100;

export type PitchLevel = 'ok' | 'warning' | 'limit';

export function pitchLevel(pitches: number): PitchLevel {
  if (pitches >= PITCH_LIMIT) return 'limit';
  if (pitches >= PITCH_WARNING) return 'warning';
  return 'ok';
}

/** Días completos entre dos fechas "YYYY-MM-DD" */
export function daysBetween(from: string, to: string) {
  const ms = new Date(`${to}T00:00:00`).getTime() - new Date(`${from}T00:00:00`).getTime();
  return Math.round(ms / 86_400_000);
}

/**
 * Descanso recomendado según lo que lanzó (guía general para béisbol
 * amateur de adultos): hasta 30 sin descanso, luego 1 día por cada 20-25.
 */
export function recommendedRestDays(pitches: number) {
  if (pitches <= 30) return 0;
  if (pitches <= 50) return 1;
  if (pitches <= 65) return 2;
  if (pitches <= 85) return 3;
  return 4;
}
