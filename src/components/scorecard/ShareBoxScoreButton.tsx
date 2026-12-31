// src/components/scorecard/ShareBoxScoreButton.tsx
// Compartir la imagen del box score: en el celular abre el menú de compartir
// (WhatsApp, etc.); en la compu la descarga.
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Share2 } from 'lucide-react';

export function ShareBoxScoreButton({ gameId, opponent }: { gameId: number; opponent: string }) {
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const share = async () => {
    setWorking(true);
    setError(null);
    try {
      const response = await fetch(`/games/${gameId}/boxscore`, { cache: 'no-store' });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const blob = await response.blob();
      const name = `atleticos-vs-${opponent.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
      const file = new File([blob], name, { type: 'image/png' });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `Atléticos vs ${opponent}` });
      } else {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        link.click();
        URL.revokeObjectURL(url);
      }
    } catch (e) {
      // Cerrar el menú de compartir no es un error
      if ((e as { name?: string })?.name !== 'AbortError') {
        console.error('Error compartiendo box score:', e);
        setError('No se pudo crear la imagen. Intenta de nuevo.');
      }
    } finally {
      setWorking(false);
    }
  };

  return (
    <div className="flex flex-col items-start gap-1">
      <Button variant="outline" className="gap-2" onClick={share} disabled={working}>
        <Share2 className="h-4 w-4" />
        {working ? 'Creando imagen...' : 'Compartir resultado'}
      </Button>
      {error && <p className="text-sm text-loss">{error}</p>}
    </div>
  );
}
