// src/components/RegisterServiceWorker.tsx
// Activa el service worker (copia sin señal) solo en producción.
'use client';

import { useEffect } from 'react';

export function RegisterServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js').catch((e) => console.error('No se pudo activar el modo sin señal:', e));
  }, []);
  return null;
}
