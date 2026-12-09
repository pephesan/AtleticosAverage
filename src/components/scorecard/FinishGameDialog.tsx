// src/components/scorecard/FinishGameDialog.tsx
// Terminar el juego: guarda el marcador final y actualiza las estadísticas en un paso.
'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { syncGameStatsToPlayerStats, updateGame } from '@/lib/supabase-queries';
import { cn } from '@/lib/utils';
import { Stepper } from './controls';

export function FinishGameDialog({
  gameId,
  opponent,
  ourRuns,
  initialTheirRuns,
  onClose,
  onSaved,
}: {
  gameId: number;
  opponent: string;
  ourRuns: number;
  initialTheirRuns: number;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [theirRuns, setTheirRuns] = useState(initialTheirRuns);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const result: 'W' | 'L' | 'T' = ourRuns > theirRuns ? 'W' : ourRuns < theirRuns ? 'L' : 'T';
  const resultLabel = { W: 'Ganamos', L: 'Perdimos', T: 'Empate' }[result];

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await updateGame(gameId, { score_us: ourRuns, score_them: theirRuns, result });
      await syncGameStatsToPlayerStats(gameId);
      await onSaved();
      onClose();
    } catch (e) {
      console.error('Error terminando juego:', e);
      const detail = (e as { message?: string })?.message;
      setError(`No se pudo guardar${detail ? `: ${detail}` : ''}. Intenta de nuevo.`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl uppercase">Terminar juego</DialogTitle>
          <DialogDescription>
            Se guarda el marcador final y se actualizan las estadísticas de los jugadores. Puedes volver a hacerlo si
            corriges algo después.
          </DialogDescription>
        </DialogHeader>

        <div className="scoreboard-panel grid grid-cols-2 divide-x divide-scoreboard-line rounded-lg text-center">
          <div className="p-4">
            <p className="font-display text-xs uppercase tracking-[0.3em] text-scoreboard-muted">Nosotros</p>
            <p className="font-scoreboard scoreboard-glow text-5xl">{ourRuns}</p>
            <p className="text-xs text-scoreboard-muted">según la hoja</p>
          </div>
          <div className="p-4">
            <p className="truncate font-display text-xs uppercase tracking-[0.3em] text-scoreboard-muted">{opponent}</p>
            <p className="font-scoreboard scoreboard-glow text-5xl">{theirRuns}</p>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4">
          <span className="text-sm font-medium">Carreras de {opponent}</span>
          <Stepper label="carreras del rival" value={theirRuns} onChange={setTheirRuns} max={99} />
        </div>

        <p
          className={cn(
            'rounded-md px-3 py-2 text-center font-display text-lg font-bold uppercase tracking-wider',
            result === 'W' && 'bg-win text-win-foreground',
            result === 'L' && 'bg-loss text-loss-foreground',
            result === 'T' && 'bg-neutral-state text-neutral-state-foreground'
          )}
        >
          {resultLabel} {ourRuns}-{theirRuns}
        </p>

        {error && <p className="text-sm text-loss">{error}</p>}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="outline" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button size="lg" onClick={save} disabled={saving} className="font-display uppercase tracking-wider">
            {saving ? 'Guardando...' : 'Guardar resultado'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
