// src/components/scorecard/LiveFeed.tsx
// Avisos de cada jugada nueva para quien sigue el juego en vivo:
// "⚾ #5 Carlos — Doble, impulsa 1". Entran desde abajo, se apilan (máximo 3)
// y se van solos. No reciben toques, así que nunca estorban.
'use client';

import { useEffect, useRef, useState } from 'react';
import { describeResult, getResultDef, type AtBat, type ScorePlayer } from '@/lib/scorecard';
import { PITCH_EVENTS, type PitchingEvent } from '@/lib/pitching';
import { cn } from '@/lib/utils';

interface FeedItem {
  key: string;
  icon: string;
  text: string;
  tone: 'us' | 'them' | 'big';
  leaving?: boolean;
}

const SHOW_MS = 4500;
const MAX_ITEMS = 3;

/**
 * Claves estables para saber qué jugadas son nuevas: no dependen del id (que
 * cambia cuando una jugada guardada sin señal se sube) y numeran las repetidas.
 */
function keysFor<T>(items: T[], signature: (item: T) => string) {
  const seen = new Map<string, number>();
  return items.map((item) => {
    const sig = signature(item);
    const n = (seen.get(sig) ?? 0) + 1;
    seen.set(sig, n);
    return { item, key: `${sig}#${n}` };
  });
}

export function LiveFeed({
  atBats,
  pitching,
  players,
  opponent,
  enabled,
}: {
  atBats: AtBat[];
  pitching: PitchingEvent[];
  players: ScorePlayer[];
  opponent: string;
  /** Solo para quien está viendo (el anotador ya ve su confirmación) */
  enabled: boolean;
}) {
  const [items, setItems] = useState<FeedItem[]>([]);
  const known = useRef<Set<string> | null>(null);

  useEffect(() => {
    const plays = keysFor([...atBats].sort((a, b) => a.id - b.id), (ab) => `ab:${ab.player_id}:${ab.inning}:${ab.batting_order}:${ab.result_type}`);
    const events = keysFor([...pitching].sort((a, b) => a.id - b.id), (e) => `p:${e.player_id}:${e.inning}:${e.event}`);
    const all = [...plays.map((p) => p.key), ...events.map((e) => e.key)];

    // La primera vez solo se toma nota de lo que ya había
    if (known.current === null || !enabled) {
      known.current = new Set(all);
      return;
    }
    const fresh: FeedItem[] = [];
    for (const { item: ab, key } of plays) {
      if (known.current.has(key)) continue;
      const p = ab.player ?? players.find((pl) => pl.id === ab.player_id);
      const who = p ? `#${p.number} ${p.name.split(' ')[0]}` : 'Atléticos';
      const code = getResultDef(ab.result_type)?.code ?? ab.result_type;
      const rbi = (ab.rbis ?? 0) > 0 ? `, impulsa ${ab.rbis}` : '';
      fresh.push({ key, icon: code === 'HR' ? '💥' : '⚾', text: `${who} — ${describeResult(ab.result_type)}${rbi}`, tone: code === 'HR' ? 'big' : 'us' });
    }
    for (const { item: e, key } of events) {
      if (known.current.has(key)) continue;
      const label = PITCH_EVENTS.find((d) => d.code === e.event)?.label ?? e.event;
      const p = players.find((pl) => pl.id === e.player_id);
      const text =
        e.event === 'K' && p
          ? `#${p.number} ${p.name.split(' ')[0]} poncha a ${opponent}`
          : e.event === 'OUT'
            ? `Out a ${opponent}`
            : `${opponent}: ${label.toLowerCase()}`;
      fresh.push({ key, icon: e.event === 'K' || e.event === 'OUT' ? '🧤' : '⚠️', text, tone: 'them' });
    }
    known.current = new Set(all);
    if (fresh.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- avisos que nacen de datos nuevos
      setItems((prev) => [...prev, ...fresh].slice(-MAX_ITEMS));
    }
  }, [atBats, pitching, players, opponent, enabled]);

  // Cada aviso se va solo: primero se desvanece y luego se quita. Cada uno
  // tiene sus propios relojes, así ningún cambio de estado los cancela.
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const scheduled = useRef(new Set<string>());
  useEffect(() => {
    items.forEach((item, index) => {
      if (scheduled.current.has(item.key)) return;
      scheduled.current.add(item.key);
      const showFor = SHOW_MS + index * 400; // si llegan juntos, se van escalonados
      timers.current.push(
        setTimeout(() => setItems((prev) => prev.map((i) => (i.key === item.key ? { ...i, leaving: true } : i))), showFor),
        setTimeout(() => {
          scheduled.current.delete(item.key);
          setItems((prev) => prev.filter((i) => i.key !== item.key));
        }, showFor + 220)
      );
    });
  }, [items]);
  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach(clearTimeout);
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      className="pointer-events-none fixed inset-x-0 bottom-4 z-[90] flex flex-col items-center gap-2 px-4"
      style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      role="status"
      aria-live="polite"
    >
      {items.map((item) => (
        <div
          key={item.key}
          data-leaving={item.leaving ?? false}
          className={cn(
            'feed-item flex max-w-md items-center gap-3 rounded-full border-2 px-5 py-2.5 text-base font-semibold shadow-xl backdrop-blur',
            item.tone === 'us' && 'border-gold/70 bg-[#10224a]/95 text-[#fbf3e1]',
            item.tone === 'big' && 'border-gold bg-gold text-[#10224a]',
            item.tone === 'them' && 'border-border bg-card/95 text-foreground'
          )}
        >
          <span aria-hidden>{item.icon}</span>
          <span className="truncate">{item.text}</span>
        </div>
      ))}
    </div>
  );
}
