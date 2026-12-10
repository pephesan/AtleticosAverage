// src/components/finance/GoalActions.tsx
// Editar, cerrar/reabrir y borrar una meta (requiere sesión).
'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { deleteGoal, updatePaymentConcept } from '@/lib/supabase-queries';
import { useAuth } from '@/hooks/useAuth';
import { Archive, Pencil, RotateCcw, Trash2 } from 'lucide-react';

export function GoalActions({
  goalId,
  goalName,
  status,
  contributionsCount,
}: {
  goalId: number;
  goalName: string;
  status: string;
  contributionsCount: number;
}) {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  if (!isAuthenticated) return null;

  const toggleStatus = async () => {
    setBusy(true);
    try {
      await updatePaymentConcept(goalId, { status: status === 'active' ? 'completed' : 'active' });
      router.refresh();
    } catch (error) {
      console.error('Error cambiando estado de la meta:', error);
      alert('No se pudo actualizar la meta');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await deleteGoal(goalId);
      router.push('/finanzas');
      router.refresh();
    } catch (error) {
      console.error('Error borrando meta:', error);
      alert('No se pudo borrar la meta');
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" asChild className="gap-1.5">
        <Link href={`/finanzas/meta/${goalId}/editar`}>
          <Pencil className="h-4 w-4" />
          Editar
        </Link>
      </Button>
      <Button variant="outline" size="sm" onClick={toggleStatus} disabled={busy} className="gap-1.5">
        {status === 'active' ? <Archive className="h-4 w-4" /> : <RotateCcw className="h-4 w-4" />}
        {status === 'active' ? 'Cerrar meta' : 'Reabrir'}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(true)} disabled={busy} className="gap-1.5 text-loss hover:text-loss">
        <Trash2 className="h-4 w-4" />
        Borrar
      </Button>

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Borrar “{goalName}”?</AlertDialogTitle>
            <AlertDialogDescription>
              {contributionsCount > 0
                ? `También se borrarán sus ${contributionsCount} aportaciones registradas. No se puede deshacer.`
                : 'No se puede deshacer.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                remove();
              }}
              disabled={busy}
              className="bg-destructive text-white hover:bg-destructive/90"
            >
              {busy ? 'Borrando...' : 'Sí, borrar'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
