// src/components/finance/ContributionHistory.tsx
// Historial de aportaciones de una meta; con sesión se puede borrar una por error.
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { deletePayment } from '@/lib/supabase-queries';
import { PAYMENT_METHODS, formatDate, formatMoney, type Contribution, type TeamPlayer } from '@/lib/finance';
import { useAuth } from '@/hooks/useAuth';
import { Trash2 } from 'lucide-react';

export function ContributionHistory({
  contributions,
  players,
}: {
  contributions: Contribution[];
  players: TeamPlayer[];
}) {
  const router = useRouter();
  const { isAuthenticated } = useAuth();
  const [confirmId, setConfirmId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  if (contributions.length === 0) {
    return <p className="py-6 text-center text-muted-foreground">Aún no hay aportaciones.</p>;
  }

  const remove = async (id: number) => {
    setDeletingId(id);
    try {
      await deletePayment(id);
      setConfirmId(null);
      router.refresh();
    } catch (error) {
      console.error('Error borrando aportación:', error);
      alert('No se pudo borrar la aportación');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <ul className="divide-y divide-border">
      {contributions.map((c) => {
        const player = players.find((p) => p.id === c.player_id);
        const method = PAYMENT_METHODS.find((m) => m.value === c.payment_method)?.label ?? c.payment_method;
        return (
          <li key={c.id} className="flex flex-wrap items-center gap-3 py-3">
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {player ? `#${player.number} ${player.name}` : 'Jugador eliminado'}
              </p>
              <p className="text-xs text-muted-foreground">
                {formatDate(c.payment_date, { day: 'numeric', month: 'short', year: 'numeric' })} · {method}
                {c.notes ? ` · ${c.notes}` : ''}
              </p>
            </div>
            <span className="font-scoreboard text-lg text-win">+{formatMoney(Number(c.amount_paid))}</span>
            {isAuthenticated &&
              (confirmId === c.id ? (
                <span className="flex items-center gap-1 text-sm">
                  <button
                    type="button"
                    onClick={() => remove(c.id)}
                    disabled={deletingId === c.id}
                    className="rounded px-2 py-1 font-semibold text-loss hover:bg-loss/10"
                  >
                    {deletingId === c.id ? 'Borrando...' : 'Borrar'}
                  </button>
                  <button type="button" onClick={() => setConfirmId(null)} className="rounded px-2 py-1 hover:bg-muted">
                    No
                  </button>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmId(c.id)}
                  className="rounded p-1.5 text-muted-foreground hover:bg-loss/10 hover:text-loss"
                  aria-label={`Borrar aportación de ${player?.name ?? 'jugador'}`}
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              ))}
          </li>
        );
      })}
    </ul>
  );
}
