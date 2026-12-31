// src/app/manifest.ts
// Para instalar la app en el celular: ícono en la pantalla de inicio y a
// pantalla completa, sin la barra del navegador.
import type { MetadataRoute } from 'next';
import { TEAM } from '@/lib/team';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: TEAM.name,
    short_name: TEAM.shortName,
    description: `${TEAM.tagline}: lineup, scorecard y estadísticas.`,
    lang: 'es-MX',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#ffffff',
    theme_color: '#0f2a20',
    icons: [
      { src: '/icons/icon-192-v2.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512-v2.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/maskable-512-v2.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
