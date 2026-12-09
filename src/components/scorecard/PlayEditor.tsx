// src/components/scorecard/PlayEditor.tsx
// Corregir o borrar una jugada ya anotada.
'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { deleteAtBat, updateAtBat } from '@/lib/supabase-queries';
import { decodeScored, describeResult, type AtBat, type ScorePlayer } from '@/lib/scorecard';
import { Trash2 } from 'lucide-react';
import { PlayForm, type PlayValues } from './PlayForm';

export function PlayEditor({
  atBat,
  player,
  onClose,
  onSaved,
}: {
  atBat: AtBat;
  player?: ScorePlayer;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const run = async (action: () => Promise<unknown>) => {
    setSaving(true);
    setError(null);
    try {
      await action();
      await onSaved();
      onClose();
    } catch (e) {
      console.error('Error editando jugada:', e);
      setError('No se pudo guardar. Intenta de nuevo.');
    } finally {
      setSaving(false);
    }
  };

  const save = (values: PlayValues) =>
    run(() =>
      updateAtBat(atBat.id, {
        result_type: values.code,
        rbis: values.rbis,
        runs_scored: values.batterScored ? 1 : 0,
        stolen_base: values.stolenBase,
      })
    );

  const remove = () =>
    run(async () => {
      // Quita también las carreras que esta jugada le dio a otros corredores
      await Promise.all(decodeScored(atBat.notes).map((id) => updateAtBat(id, { runs_scored: 0 })));
      await deleteAtBat(atBat.id);
    });

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle className="font-display text-2xl uppercase">Corregir jugada</DialogTitle>
          <DialogDescription>
            {player ? `#${player.number} ${player.name}` : 'Jugador'} · Inning {atBat.inning} · Ahora:{' '}
            {describeResult(atBat.result_type)}
          </DialogDescription>
        </DialogHeader>

        <PlayForm
          mode="edit"
          initial={{
            code: atBat.result_type,
            rbis: atBat.rbis ?? 0,
            batterScored: (atBat.runs_scored ?? 0) > 0,
            stolenBase: !!atBat.stolen_base,
          }}
          saving={saving}
          onSubmit={save}
          onCancel={onClose}
        />

        {error && <p className="text-sm text-loss">{error}</p>}

        <div className="border-t pt-4">
          {confirmDelete ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">¿Borrar esta jugada?</span>
              <Button variant="destructive" size="sm" onClick={remove} disabled={saving}>
                Sí, borrar
              </Button>
              <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)} disabled={saving}>
                No
              </Button>
            </div>
          ) : (
            <Button variant="ghost" size="sm" className="gap-1.5 text-loss hover:text-loss" onClick={() => setConfirmDelete(true)}>
              <Trash2 className="h-4 w-4" />
              Borrar jugada
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
