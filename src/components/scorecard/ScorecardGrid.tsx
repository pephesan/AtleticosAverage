// src/components/scorecard/ScorecardGrid.tsx
// Hoja completa: una fila por turno en el orden al bat (los cambios van en la misma fila)
// y un resumen por jugador abajo.
'use client';

import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { deleteSubstitution } from '@/lib/supabase-queries';
import {
  activePlayerAt,
  currentInning,
  describeResult,
  playerLine,
  resultTone,
  runsInInning,
  sortByEntry,
  totalRuns,
  type AtBat,
  type LineupEntry,
  type ScorePlayer,
  type Substitution,
} from '@/lib/scorecard';
import { cn } from '@/lib/utils';
import { ArrowLeftRight, X } from 'lucide-react';
import { useState } from 'react';

export function ScorecardGrid({
  lineup,
  atBats,
  substitutions,
  isAuthenticated,
  highlight,
  onPickCell,
  onEditPlay,
  onChanged,
}: {
  lineup: LineupEntry[];
  atBats: AtBat[];
  substitutions: Substitution[];
  isAuthenticated: boolean;
  highlight?: { inning: number; battingOrder: number };
  onPickCell: (inning: number, battingOrder: number) => void;
  onEditPlay: (atBat: AtBat) => void;
  onChanged: () => Promise<void>;
}) {
  const [removingSub, setRemovingSub] = useState<number | null>(null);
  const lastInningWithData = Math.max(0, ...atBats.map((ab) => ab.inning));
  const innings = Math.max(9, lastInningWithData, isAuthenticated ? currentInning(atBats) : 0);
  const ordered = sortByEntry(atBats);

  const removeSubstitution = async (sub: Substitution) => {
    if (!confirm(`¿Quitar el cambio de #${sub.player_in.number} ${sub.player_in.name}?`)) return;
    setRemovingSub(sub.id);
    try {
      await deleteSubstitution(sub.id);
      await onChanged();
    } catch (error) {
      console.error('Error eliminando cambio:', error);
      alert('No se pudo quitar el cambio');
    } finally {
      setRemovingSub(null);
    }
  };

  // Todos los que jugaron, en orden de aparición, para el resumen
  const appeared: { player: ScorePlayer; position: string; battingOrder: number; isSub: boolean }[] = [];
  lineup.forEach((l) => {
    appeared.push({ player: l.player, position: l.position, battingOrder: l.batting_order, isSub: false });
    substitutions
      .filter((s) => s.batting_order === l.batting_order)
      .sort((a, b) => a.inning - b.inning)
      .forEach((s) => appeared.push({ player: s.player_in, position: s.position, battingOrder: s.batting_order, isSub: true }));
  });

  return (
    <div className="space-y-6">
      <Card className="overflow-hidden shadow-md">
        <CardHeader>
          <CardTitle className="text-2xl uppercase">Hoja de anotación</CardTitle>
          <CardDescription>
            {isAuthenticated
              ? 'Toca una jugada para corregirla, o una casilla vacía para anotar ahí.'
              : 'Resumen de cada turno al bat por inning.'}
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="bg-muted">
                  <th className="sticky left-0 z-20 min-w-[200px] border-r bg-muted p-2 text-left font-display uppercase tracking-wider">
                    Bateador
                  </th>
                  {Array.from({ length: innings }, (_, i) => (
                    <th key={i} className="min-w-[64px] border-r p-2 text-center font-scoreboard">
                      {i + 1}
                    </th>
                  ))}
                  <th className="min-w-[64px] p-2 text-center font-display uppercase">H-VB</th>
                </tr>
              </thead>
              <tbody>
                {lineup.map((slot) => {
                  const subs = substitutions
                    .filter((s) => s.batting_order === slot.batting_order)
                    .sort((a, b) => a.inning - b.inning);
                  const slotAtBats = atBats.filter((ab) => ab.batting_order === slot.batting_order);
                  const hits = slotAtBats.filter((ab) => ['1B', '2B', '3B', 'HR'].includes(ab.result_type)).length;
                  const abs = slotAtBats.filter((ab) => !['BB', 'HBP', 'SAC', 'SF'].includes(ab.result_type)).length;

                  return (
                    <tr key={slot.id} className="border-b align-top">
                      <td className="sticky left-0 z-10 border-r bg-card p-2">
                        <div className="flex items-start gap-2">
                          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-leather font-scoreboard text-xs text-leather-foreground">
                            {slot.batting_order}
                          </span>
                          <div className="min-w-0 space-y-0.5">
                            <p className={cn('truncate font-semibold', subs.length > 0 && 'text-muted-foreground line-through decoration-1')}>
                              #{slot.player.number} {slot.player.name}{' '}
                              <span className="text-xs font-normal no-underline">{slot.position}</span>
                            </p>
                            {subs.map((s) => (
                              <p key={s.id} className="flex items-center gap-1 truncate text-xs">
                                <ArrowLeftRight className="h-3 w-3 shrink-0 text-clay" />
                                <span className="font-semibold">
                                  #{s.player_in.number} {s.player_in.name}
                                </span>
                                <span className="text-muted-foreground">
                                  {s.position} · desde {s.inning}º
                                </span>
                                {isAuthenticated && (
                                  <button
                                    type="button"
                                    onClick={() => removeSubstitution(s)}
                                    disabled={removingSub === s.id}
                                    className="ml-0.5 rounded p-0.5 text-muted-foreground hover:bg-loss/10 hover:text-loss"
                                    aria-label={`Quitar cambio de ${s.player_in.name}`}
                                    title="Quitar cambio"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                )}
                              </p>
                            ))}
                          </div>
                        </div>
                      </td>

                      {Array.from({ length: innings }, (_, i) => {
                        const inning = i + 1;
                        const plays = ordered.filter((ab) => ab.batting_order === slot.batting_order && ab.inning === inning);
                        const isHighlighted = highlight?.inning === inning && highlight.battingOrder === slot.batting_order;
                        const active = activePlayerAt(lineup, substitutions, slot.batting_order, inning);

                        return (
                          <td
                            key={inning}
                            className={cn('border-r p-1 text-center', isHighlighted && 'bg-gold/25 ring-2 ring-inset ring-gold')}
                          >
                            <div className="flex min-h-12 flex-col items-center justify-center gap-1">
                              {plays.map((ab) => (
                                <button
                                  key={ab.id}
                                  type="button"
                                  disabled={!isAuthenticated}
                                  onClick={() => onEditPlay(ab)}
                                  title={`${describeResult(ab.result_type)}${ab.rbis ? ` · ${ab.rbis} CI` : ''}${ab.runs_scored ? ' · anotó' : ''}${ab.stolen_base ? ' · robó base' : ''}`}
                                  className={cn(
                                    'relative min-w-12 rounded px-1.5 py-1 font-scoreboard text-xs font-bold disabled:cursor-default',
                                    resultTone(ab.result_type),
                                    isAuthenticated && 'hover:ring-2 hover:ring-primary'
                                  )}
                                >
                                  {ab.result_type}
                                  {(ab.runs_scored ?? 0) > 0 && (
                                    <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-gold ring-2 ring-card" aria-label="anotó" />
                                  )}
                                  {(ab.rbis ?? 0) > 0 && <span className="ml-0.5 text-[10px] opacity-80">·{ab.rbis}</span>}
                                </button>
                              ))}
                              {plays.length === 0 && isAuthenticated && active && (
                                <button
                                  type="button"
                                  onClick={() => onPickCell(inning, slot.batting_order)}
                                  className="h-10 w-full rounded text-muted-foreground/50 hover:bg-primary/10 hover:text-primary"
                                  aria-label={`Anotar a ${active.name} en el inning ${inning}`}
                                >
                                  +
                                </button>
                              )}
                              {/* Otro turno en el mismo inning (se le dio la vuelta al lineup) */}
                              {plays.length > 0 && isAuthenticated && active && (
                                <button
                                  type="button"
                                  onClick={() => onPickCell(inning, slot.batting_order)}
                                  className="h-6 w-full rounded text-xs text-muted-foreground/40 hover:bg-primary/10 hover:text-primary"
                                  title="Agregar otro turno en este inning"
                                  aria-label={`Agregar otro turno de ${active.name} en el inning ${inning}`}
                                >
                                  +
                                </button>
                              )}
                            </div>
                          </td>
                        );
                      })}

                      <td className="p-2 text-center font-scoreboard">
                        {hits}-{abs}
                      </td>
                    </tr>
                  );
                })}

                <tr className="bg-muted font-bold">
                  <td className="sticky left-0 z-10 border-r bg-muted p-2 font-display uppercase tracking-wider">Carreras</td>
                  {Array.from({ length: innings }, (_, i) => (
                    <td key={i} className="border-r p-2 text-center font-scoreboard text-base">
                      {atBats.some((ab) => ab.inning === i + 1) ? runsInInning(atBats, i + 1) : ''}
                    </td>
                  ))}
                  <td className="p-2 text-center font-scoreboard text-xl">{totalRuns(atBats)}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p className="flex flex-wrap gap-x-4 gap-y-1 px-4 py-3 text-xs text-muted-foreground">
            <span><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-win align-middle" />Hit</span>
            <span><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-leather align-middle" />Se embasó sin hit</span>
            <span><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-loss align-middle" />Ponche</span>
            <span><span className="mr-1 inline-block h-3 w-3 rounded-sm bg-muted-foreground/25 align-middle" />Out</span>
            <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-full bg-gold align-middle" />Anotó carrera</span>
            <span>·2 = carreras impulsadas</span>
          </p>
        </CardContent>
      </Card>

      {/* Resumen por jugador */}
      <Card className="shadow-md">
        <CardHeader>
          <CardTitle className="text-2xl uppercase">Resumen por jugador</CardTitle>
          <CardDescription>
            VB = veces al bat · H = hits · C = carreras · CI = carreras impulsadas · BB = bases por bolas y golpeados · K = ponches
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted font-display uppercase tracking-wider">
                  <th className="p-2 text-left">Jugador</th>
                  {['VB', 'H', 'C', 'CI', 'BB', 'K'].map((h) => (
                    <th key={h} className="w-12 p-2 text-center">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {appeared.map(({ player, position, battingOrder, isSub }) => {
                  const line = playerLine(atBats, player.id);
                  return (
                    <tr key={`${battingOrder}-${player.id}`} className="border-b last:border-b-0">
                      <td className={cn('p-2', isSub && 'pl-6')}>
                        {isSub && <ArrowLeftRight className="mr-1 inline h-3 w-3 text-clay" />}
                        <span className="font-semibold">
                          #{player.number} {player.name}
                        </span>{' '}
                        <span className="text-xs text-muted-foreground">{position}</span>
                      </td>
                      {[line.atBats, line.hits, line.runs, line.rbis, line.walks, line.strikeouts].map((v, i) => (
                        <td key={i} className="p-2 text-center font-scoreboard">{v}</td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {isAuthenticated && substitutions.length === 0 && (
            <p className="px-4 py-3 text-xs text-muted-foreground">
              Para un cambio usa “Cambiar jugador” arriba, junto al bateador.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
