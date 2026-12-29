// src/components/scorecard/InningChangeDialog.tsx
// Pantalla de cambio de entrada al caer el tercer out: qué terminó, cómo
// quedó esa mitad del inning, el marcador y a quién le toca batear ahora.
'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ArrowRight, Flag, Undo2 } from 'lucide-react';

export type Side = 'us' | 'them';

/** "alta" si ese equipo batea primero en el inning (el visitante), "baja" si no */
export function halfOf(side: Side, weBatFirst: boolean) {
  return (side === 'us') === weBatFirst ? 'alta' : 'baja';
}

export interface HalfSummary {
  runs: number;
  hits: number;
  walks: number;
  strikeouts: number;
}

export function InningChangeDialog({
  endedSide,
  inning,
  weBatFirst,
  opponent,
  summary,
  ourRuns,
  theirRuns,
  onContinue,
  onUndo,
  onFinishGame,
}: {
  /** Quién acaba de terminar de batear */
  endedSide: Side;
  inning: number;
  weBatFirst: boolean;
  opponent: string;
  summary: HalfSummary;
  ourRuns: number;
  theirRuns: number;
  onContinue: () => void;
  /** Deshace el último out (por si se anotó por error) */
  onUndo: () => Promise<void>;
  onFinishGame: () => void;
}) {
  const [undoing, setUndoing] = useState(false);

  const endedTeam = endedSide === 'us' ? 'Atléticos' : opponent;
  const nextSide: Side = endedSide === 'us' ? 'them' : 'us';
  const nextTeam = nextSide === 'us' ? 'Atléticos' : opponent;
  const endedHalf = halfOf(endedSide, weBatFirst);
  // Al terminar la baja se pasa al siguiente inning
  const nextInning = endedHalf === 'baja' ? inning + 1 : inning;
  const nextHalf = halfOf(nextSide, weBatFirst);

  const undo = async () => {
    setUndoing(true);
    try {
      await onUndo();
    } finally {
      setUndoing(false);
    }
  };

  const stats = [
    ['Carreras', summary.runs],
    ['Hits', summary.hits],
    ['Bases por bolas', summary.walks],
    ['Ponches', summary.strikeouts],
  ] as const;

  return (
    <Dialog open onOpenChange={(open) => !open && onContinue()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-3xl uppercase">¡3 outs!</DialogTitle>
          <DialogDescription className="text-base">
            Terminó la <strong>{endedHalf}</strong> del <strong>{inning}º inning</strong>. {endedTeam} ya no batea.
          </DialogDescription>
        </DialogHeader>

        {/* Cómo les fue en esta mitad */}
        <div>
          <p className="mb-2 text-sm font-medium">Así le fue a {endedTeam} en este inning:</p>
          <div className="grid grid-cols-4 gap-2 text-center">
            {stats.map(([label, value]) => (
              <div key={label} className="rounded-lg bg-muted p-2">
                <p className="font-scoreboard text-2xl">{value}</p>
                <p className="text-[11px] leading-tight text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Marcador */}
        <div className="scoreboard-panel grid grid-cols-2 divide-x divide-scoreboard-line rounded-lg text-center">
          <div className="p-3">
            <p className="font-display text-xs uppercase tracking-[0.3em] text-scoreboard-muted">Atléticos</p>
            <p className="font-scoreboard scoreboard-glow text-4xl">{ourRuns}</p>
          </div>
          <div className="p-3">
            <p className="truncate font-display text-xs uppercase tracking-[0.3em] text-scoreboard-muted">{opponent}</p>
            <p className="font-scoreboard scoreboard-glow text-4xl">{theirRuns}</p>
          </div>
        </div>

        {/* Qué sigue */}
        <div className={cn('rounded-lg border-2 p-4', nextSide === 'us' ? 'border-primary bg-primary/5' : 'border-clay bg-clay/10')}>
          <p className="font-display text-xs uppercase tracking-[0.3em] text-muted-foreground">Ahora</p>
          <p className="text-2xl font-black">Batea {nextTeam}</p>
          <p className="text-sm text-muted-foreground">
            {nextHalf === 'alta' ? 'Alta' : 'Baja'} del {nextInning}º inning ·{' '}
            {nextSide === 'us' ? 'anota cada turno de nuestros bateadores' : 'anota lo que pasa contra nuestro pitcher'}
          </p>
        </div>

        <div className="space-y-2">
          <Button size="lg" className="min-h-14 w-full gap-2 font-display text-lg uppercase tracking-wider" onClick={onContinue}>
            Empezar: batea {nextTeam}
            <ArrowRight className="h-5 w-5" />
          </Button>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button variant="outline" className="flex-1 gap-2" onClick={undo} disabled={undoing}>
              <Undo2 className="h-4 w-4" />
              {undoing ? 'Deshaciendo...' : 'No fue out, deshacer'}
            </Button>
            {inning >= 5 && (
              <Button variant="outline" className="flex-1 gap-2" onClick={onFinishGame}>
                <Flag className="h-4 w-4" />
                Se acabó el juego
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
