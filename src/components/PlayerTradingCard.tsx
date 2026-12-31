// src/components/PlayerTradingCard.tsx
// El perfil como barajita de béisbol: al frente número, nombre, posición y
// promedio; al tocarla se voltea y muestra sus números de la temporada.
'use client';

import { useState } from 'react';
import { cn } from '@/lib/utils';

export interface TradingCardStats {
  avg: string;
  ops: string;
  games: number;
  atBats: number;
  hits: number;
  homeRuns: number;
  rbi: number;
  runs: number;
  stolenBases: number;
  walks: number;
}

export function PlayerTradingCard({
  name,
  number,
  position,
  secondary,
  image,
  seasonLabel,
  stats,
  mvp,
  allStar,
}: {
  name: string;
  number: number;
  position: string;
  secondary: string[];
  image?: string | null;
  seasonLabel: string;
  stats: TradingCardStats | null;
  mvp: number;
  allStar: boolean;
}) {
  const [flipped, setFlipped] = useState(false);
  const [first, ...rest] = name.split(' ');

  return (
    <div className="flex flex-col items-center gap-3 md:flex-row md:items-end md:gap-8">
      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        aria-pressed={flipped}
        aria-label={flipped ? `Ver el frente de la tarjeta de ${name}` : `Voltear la tarjeta de ${name} para ver sus números`}
        className="trading-card group w-[280px] shrink-0 sm:w-[300px]"
        data-flipped={flipped}
      >
        <div className="trading-card-inner relative aspect-[5/7] w-full">
          {/* Frente */}
          <div className="trading-card-face absolute inset-0 overflow-hidden rounded-2xl border-[6px] border-[#d6a440] bg-[#10224a] text-[#fbf3e1] shadow-2xl">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,rgba(246,210,122,0.25),transparent_55%)]" />
            <div className="relative flex h-full flex-col p-4">
              <div className="flex items-center justify-between font-display text-xs uppercase tracking-[0.3em] text-[#f3d68a]">
                <span>Atléticos</span>
                <span>{seasonLabel.startsWith('Temporada ') ? seasonLabel.replace('Temporada ', '') : 'Todas'}</span>
              </div>

              {/* Foto o número */}
              <div className="mt-3 flex flex-1 items-center justify-center rounded-xl border-2 border-[#d6a440]/60 bg-[#0b1733]">
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt="" className="h-full w-full rounded-[10px] object-cover" />
                ) : (
                  <span className="home-plate flex h-36 w-32 items-start justify-center bg-[#d6a440] pt-5 font-scoreboard text-7xl text-[#10224a]">
                    {number}
                  </span>
                )}
              </div>

              <div className="mt-3 text-left">
                <p className="font-script text-3xl leading-none text-[#f3d68a]">{first}</p>
                <p className="truncate font-display text-2xl font-black uppercase leading-tight tracking-wide">{rest.join(' ') || first}</p>
              </div>

              <div className="mt-3 flex items-end justify-between border-t border-[#d6a440]/40 pt-3">
                <div className="text-left">
                  <p className="font-display text-[10px] uppercase tracking-[0.3em] text-[#f3d68a]">Posición</p>
                  <p className="font-display text-xl font-bold">
                    {position}
                    {secondary.length > 0 && <span className="text-sm font-normal opacity-70"> / {secondary.join(' / ')}</span>}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-display text-[10px] uppercase tracking-[0.3em] text-[#f3d68a]">Promedio</p>
                  <p className="font-scoreboard text-3xl leading-none">{stats?.avg ?? '-'}</p>
                </div>
              </div>
            </div>
            {allStar && (
              <span className="absolute right-3 top-9 rotate-12 rounded-full bg-[#d6a440] px-2.5 py-1 font-display text-xs font-black uppercase text-[#10224a] shadow">
                ⭐ All-Star
              </span>
            )}
          </div>

          {/* Reverso */}
          <div className="trading-card-face trading-card-back absolute inset-0 overflow-hidden rounded-2xl border-[6px] border-[#d6a440] bg-[#fbf3e1] text-[#10224a] shadow-2xl">
            <div className="flex h-full flex-col p-4 text-left">
              <div className="flex items-baseline justify-between border-b-2 border-[#10224a] pb-2">
                <p className="truncate font-display text-lg font-black uppercase">{name}</p>
                <p className="font-scoreboard text-2xl">#{number}</p>
              </div>
              <p className="mt-1 font-display text-[10px] uppercase tracking-[0.3em] opacity-70">{seasonLabel}</p>

              {stats ? (
                <dl className="mt-3 grid flex-1 grid-cols-3 content-start gap-x-2 gap-y-3">
                  {(
                    [
                      ['J', stats.games],
                      ['VB', stats.atBats],
                      ['H', stats.hits],
                      ['HR', stats.homeRuns],
                      ['CI', stats.rbi],
                      ['C', stats.runs],
                      ['BB', stats.walks],
                      ['BR', stats.stolenBases],
                      ['MVP', mvp],
                    ] as const
                  ).map(([label, value]) => (
                    <div key={label} className="rounded-lg bg-[#10224a]/5 py-1.5 text-center">
                      <dt className="font-display text-[10px] uppercase tracking-widest opacity-70">{label}</dt>
                      <dd className="font-scoreboard text-2xl leading-tight">{value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <p className="mt-6 flex-1 text-sm opacity-70">Aún no tiene turnos en esta temporada.</p>
              )}

              {stats && (
                <div className="mt-3 grid grid-cols-2 gap-2 border-t-2 border-[#10224a] pt-2 text-center">
                  <div>
                    <p className="font-display text-[10px] uppercase tracking-widest opacity-70">AVG</p>
                    <p className="font-scoreboard text-2xl">{stats.avg}</p>
                  </div>
                  <div>
                    <p className="font-display text-[10px] uppercase tracking-widest opacity-70">OPS</p>
                    <p className="font-scoreboard text-2xl">{stats.ops}</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </button>
      <p className={cn('text-xs text-muted-foreground md:hidden')}>Toca la tarjeta para voltearla</p>
      <div>
        <h1 className="sr-only md:not-sr-only md:text-5xl md:font-black">{name}</h1>
        <p className="mt-2 hidden text-muted-foreground md:block">
          #{number} · {position}
          {secondary.length > 0 && `, también juega ${secondary.join(', ')}`}
        </p>
        <p className="mt-4 hidden text-sm text-muted-foreground md:block">Toca la tarjeta para ver sus números de la temporada.</p>
      </div>
    </div>
  );
}
