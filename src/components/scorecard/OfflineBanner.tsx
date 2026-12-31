// src/components/scorecard/OfflineBanner.tsx
// Aviso de lo que está guardado en el celular y aún no se sube.
'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';
import { flushOutbox, outboxState, subscribeOutbox } from '@/lib/offline-queue';
import { AlertCircle, CloudOff, RefreshCw } from 'lucide-react';

const serverSnapshot = { pending: 0, flushing: false, lastError: null as string | null };

function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
    };
  }, []);
  return online;
}

// useSyncExternalStore necesita la misma referencia mientras no cambie nada
let cached = serverSnapshot;
function snapshot() {
  const next = outboxState();
  if (next.pending !== cached.pending || next.flushing !== cached.flushing || next.lastError !== cached.lastError) {
    cached = next;
  }
  return cached;
}

export function OfflineBanner() {
  const state = useSyncExternalStore(subscribeOutbox, snapshot, () => serverSnapshot);
  const online = useOnline();

  if (state.lastError) {
    return (
      <p role="alert" className="flex items-center gap-2 rounded-lg bg-loss/10 px-4 py-3 text-sm font-medium text-loss">
        <AlertCircle className="h-5 w-5 shrink-0" />
        {state.lastError}
      </p>
    );
  }
  if (state.pending === 0 && online) return null;

  const plural = state.pending === 1 ? 'cambio guardado' : 'cambios guardados';
  return (
    <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-lg border-2 border-gold bg-gold/15 px-4 py-3">
      <p className="flex items-start gap-2 text-sm font-medium">
        <CloudOff className="mt-0.5 h-5 w-5 shrink-0" />
        <span>
          {online ? 'Subiendo' : 'Sin señal.'} {state.pending > 0 ? `${state.pending} ${plural} en este celular` : 'Lo que anotes se guarda en este celular'}
          {state.pending > 0 && (online ? '...' : '; se suben solos cuando vuelva el internet')}.
          <span className="block text-muted-foreground">Puedes seguir anotando. No cierres ni recargues esta página.</span>
        </span>
      </p>
      {state.pending > 0 && online && (
        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => void flushOutbox()} disabled={state.flushing}>
          <RefreshCw className={state.flushing ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />
          Subir ahora
        </Button>
      )}
    </div>
  );
}
