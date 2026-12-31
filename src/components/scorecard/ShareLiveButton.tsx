// src/components/scorecard/ShareLiveButton.tsx
// El anotador comparte el link del juego para que otros lo sigan en vivo.
'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Radio } from 'lucide-react';

export function ShareLiveButton({ gameId, opponent }: { gameId: number; opponent: string }) {
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = `${window.location.origin}/games/${gameId}/scorecard`;
    const text = `⚾ Sigue en vivo Atléticos vs ${opponent}:`;
    if (navigator.share) {
      try {
        await navigator.share({ title: `Atléticos vs ${opponent} en vivo`, text, url });
        return;
      } catch (e) {
        if ((e as { name?: string })?.name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`, '_blank', 'noopener');
    }
  };

  return (
    <Button variant="outline" className="gap-2" onClick={share}>
      <Radio className="h-4 w-4" />
      {copied ? 'Link copiado' : 'Compartir en vivo'}
    </Button>
  );
}
