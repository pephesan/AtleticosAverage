// src/components/admin/DeletePlayerDialog.tsx
'use client';

import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { deletePlayers } from '@/lib/supabase-queries';
import { useRouter } from 'next/navigation';
import { Trash2 } from 'lucide-react';
import { PlayerDB } from '@/types';
import { useAuth } from '@/hooks/useAuth';

export function DeletePlayerDialog({ player }: { player: PlayerDB }) {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  // Si tiene historial, se ofrece borrarlo todo (requiere escribir BORRAR)
  const [blockedBy, setBlockedBy] = useState<string[] | null>(null);
  const [confirmText, setConfirmText] = useState('');
  // Borrar con historial solo para administradores con sesión iniciada
  const wipeConfirmed = isAuthenticated && blockedBy !== null && confirmText.trim().toUpperCase() === 'BORRAR';

  const reset = () => {
    setErrorMessage(null);
    setBlockedBy(null);
    setConfirmText('');
  };

  const handleDelete = async () => {
    setLoading(true);

    try {
      setErrorMessage(null);
      const { blocked } = await deletePlayers([player.id], { includeHistory: wipeConfirmed });
      const deps = blocked.get(player.id);
      if (deps) {
        setBlockedBy(deps);
        return;
      }
      setOpen(false);
      router.refresh();
    } catch (error) {
      console.error('Error eliminando jugador:', error);
      const detail = (error as { message?: string })?.message;
      setErrorMessage(`Error al eliminar jugador${detail ? `: ${detail}` : ''}`);
    } finally {
      setLoading(false);
    }
  };


  return (
    <Dialog
      open={open}
      onOpenChange={(value) => {
        setOpen(value);
        if (!value) reset();
      }}
    >
      <DialogTrigger asChild>
        <Button variant="destructive" size="sm">
          <Trash2 className="w-4 h-4" />
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>¿Eliminar jugador?</DialogTitle>
          <DialogDescription>
            Esta acción no se puede deshacer. Se eliminará permanentemente a{' '}
            <strong>{player.name}</strong> y todas sus estadísticas.
          </DialogDescription>
        </DialogHeader>
        {blockedBy && (
          <div className="space-y-3 rounded-md border-2 border-loss bg-loss/5 p-3 text-sm">
            <p>
              <strong>{player.name}</strong> tiene {blockedBy.join(', ')} registrados.
              {isAuthenticated
                ? ' Para eliminarlo hay que borrar también ese historial (los juegos y conceptos de pago se conservan).'
                : ' Para no perder ese historial, solo un administrador puede eliminarlo.'}
            </p>
            {isAuthenticated && (
              <div>
                <label htmlFor={`wipe-${player.id}`} className="mb-1 block font-medium text-loss">
                  Escribe BORRAR para eliminarlo con todo su historial
                </label>
                <Input
                  id={`wipe-${player.id}`}
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="BORRAR"
                  autoComplete="off"
                  className="font-scoreboard uppercase"
                />
              </div>
            )}
          </div>
        )}
        {errorMessage && (
          <p role="alert" className="rounded-md bg-loss/10 px-3 py-2 text-sm text-loss">
            {errorMessage}
          </p>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancelar
          </Button>
          <Button variant="destructive" onClick={handleDelete} disabled={loading || (blockedBy !== null && !wipeConfirmed)}>
            {loading ? 'Eliminando...' : blockedBy ? 'Borrar con historial' : 'Sí, eliminar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}