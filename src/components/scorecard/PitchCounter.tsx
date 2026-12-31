// src/components/scorecard/PitchCounter.tsx
// Contador de lanzamientos del pitcher en turno: un botón grande "+1" por
// cada lanzamiento. Avisa cuando va cansado y muestra su último descanso.
// Se guarda en el celular al instante y se sube a la base unos segundos después
// (si no hay señal, se reintenta solo).
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/components/ui/button';
import { getPitchCounts, savePitchCount, type PitchCount } from '@/lib/supabase-queries';
import { PITCH_LIMIT, PITCH_WARNING, daysBetween, pitchLevel, recommendedRestDays } from '@/lib/pitch-count';
import { cn } from '@/lib/utils';
import { AlertTriangle, Minus, Plus } from 'lucide-react';

const localKey = (gameId: number, playerId: number) => `atleticos-pitches-${gameId}-${playerId}`;
const pendingKey = 'atleticos-pitches-pending';

type Pending = Record<string, { gameId: number; playerId: number; pitches: number }>;

function readPending(): Pending {
  try {
    return JSON.parse(localStorage.getItem(pendingKey) ?? '{}') as Pending;
  } catch {
    return {};
  }
}

/** Sube los conteos pendientes; los que fallan se quedan para el siguiente intento */
async function flushPending() {
  const pending = readPending();
  for (const [key, row] of Object.entries(pending)) {
    try {
      await savePitchCount(row.gameId, row.playerId, row.pitches);
      const now = readPending();
      if (now[key]?.pitches === row.pitches) {
        delete now[key];
        localStorage.setItem(pendingKey, JSON.stringify(now));
      }
    } catch {
      return; // sin señal: se reintenta después
    }
  }
}

export function PitchCounter({
  gameId,
  gameDate,
  pitcher,
}: {
  gameId: number;
  gameDate: string;
  pitcher: { id: number; name: string };
}) {
  // Lo guardado en este celular (el componente se monta de nuevo al cambiar de pitcher)
  const [pitches, setPitches] = useState(() => {
    const local = Number(typeof localStorage === 'undefined' ? NaN : localStorage.getItem(localKey(gameId, pitcher.id)));
    return isNaN(local) ? 0 : local;
  });
  const [history, setHistory] = useState<PitchCount[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Lo que hay en la base (pudo anotarlo otro celular)
  useEffect(() => {
    let cancelled = false;
    getPitchCounts({ playerId: pitcher.id }).then((rows) => {
      if (cancelled) return;
      setHistory(rows);
      const today = rows.find((r) => r.game_id === gameId);
      // Lo que falta subir de este celular manda; si no, lo de la base (pudo anotarlo otro celular)
      const unsent = readPending()[`${gameId}-${pitcher.id}`];
      if (today && !unsent) setPitches(today.pitches);
    });
    return () => {
      cancelled = true;
    };
  }, [gameId, pitcher.id]);

  useEffect(() => {
    const retry = () => void flushPending();
    window.addEventListener('online', retry);
    const interval = setInterval(retry, 20_000);
    return () => {
      window.removeEventListener('online', retry);
      clearInterval(interval);
    };
  }, []);

  const change = useCallback(
    (delta: number) => {
      setPitches((current) => {
        const next = Math.max(0, current + delta);
        localStorage.setItem(localKey(gameId, pitcher.id), String(next));
        const pending = readPending();
        pending[`${gameId}-${pitcher.id}`] = { gameId, playerId: pitcher.id, pitches: next };
        localStorage.setItem(pendingKey, JSON.stringify(pending));
        return next;
      });
      // Subir unos segundos después del último toque, no en cada uno
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => void flushPending(), 2_500);
    },
    [gameId, pitcher.id]
  );

  const level = pitchLevel(pitches);
  const previous = history
    .filter((r) => r.game_id !== gameId && r.game?.date && r.game.date <= gameDate && r.pitches > 0)
    .sort((a, b) => (b.game!.date > a.game!.date ? 1 : -1))[0];
  const rest = previous ? daysBetween(previous.game!.date, gameDate) : null;
  const needed = previous ? recommendedRestDays(previous.pitches) : 0;

  return (
    <div className="space-y-3 rounded-lg border-2 p-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="font-display text-[11px] uppercase tracking-[0.3em] text-muted-foreground">Lanzamientos</p>
          <p
            className={cn(
              'font-scoreboard text-5xl leading-none',
              level === 'warning' && 'text-clay',
              level === 'limit' && 'text-loss'
            )}
            aria-live="polite"
          >
            {pitches}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="icon"
            className="h-12 w-12"
            onClick={() => change(-1)}
            disabled={pitches === 0}
            aria-label="Quitar un lanzamiento"
          >
            <Minus className="h-5 w-5" />
          </Button>
          <Button className="h-16 min-w-28 gap-2 text-xl font-black" onClick={() => change(1)} aria-label="Sumar un lanzamiento">
            <Plus className="h-6 w-6" />1
          </Button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Toca +1 en cada lanzamiento, incluido el que termina el turno.</p>

      {level !== 'ok' && (
        <p
          role="alert"
          className={cn(
            'flex items-start gap-2 rounded-md px-3 py-2 text-sm font-medium',
            level === 'limit' ? 'bg-loss/10 text-loss' : 'bg-clay/10'
          )}
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          {level === 'limit'
            ? `${pitcher.name} ya lleva ${pitches} lanzamientos (${PITCH_LIMIT} o más). Lo recomendable es cambiarlo para cuidar su brazo.`
            : `${pitcher.name} va en ${pitches} lanzamientos. Ve calentando a otro pitcher (límite sugerido: ${PITCH_LIMIT}).`}
        </p>
      )}

      {previous && rest !== null && (
        <p className={cn('text-sm', rest < needed ? 'font-medium text-clay' : 'text-muted-foreground')}>
          Último juego: {previous.pitches} lanzamientos vs {previous.game?.opponent}, hace {rest} {rest === 1 ? 'día' : 'días'}.
          {rest < needed
            ? ` Con esos lanzamientos se recomiendan ${needed} días de descanso: ojo con su brazo.`
            : ' Ya descansó lo recomendado.'}
        </p>
      )}
      <p className="sr-only">Aviso a los {PITCH_WARNING} lanzamientos y límite sugerido de {PITCH_LIMIT}.</p>
    </div>
  );
}
