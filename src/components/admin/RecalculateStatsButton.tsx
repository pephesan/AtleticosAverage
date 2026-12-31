// src/components/admin/RecalculateStatsButton.tsx
// Recalcula las estadísticas de bateo de todos desde los turnos del scorecard.
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { recalculateAllPlayerStats } from '@/lib/supabase-queries';
import { useAuth } from '@/hooks/useAuth';
import { RefreshCw } from 'lucide-react';

export function RecalculateStatsButton() {
  const { isAuthenticated } = useAuth();
  const router = useRouter();
  const [running, setRunning] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  if (!isAuthenticated) return null;

  const run = async () => {
    setRunning(true);
    setMessage(null);
    try {
      const { playersUpdated } = await recalculateAllPlayerStats();
      setMessage({ type: 'success', text: `Listo: ${playersUpdated} jugadores recalculados desde el scorecard.` });
      router.refresh();
    } catch (error) {
      console.error('Error recalculando estadísticas:', error);
      setMessage({ type: 'error', text: 'No se pudieron recalcular. Intenta de nuevo.' });
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <Button onClick={run} disabled={running} className="gap-2">
        <RefreshCw className={running ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
        {running ? 'Recalculando...' : 'Recalcular desde el scorecard'}
      </Button>
      {message && (
        <p className={message.type === 'success' ? 'text-sm text-win' : 'text-sm text-loss'}>{message.text}</p>
      )}
    </div>
  );
}
