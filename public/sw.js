// public/sw.js
// Service worker: guarda una copia de las páginas y archivos de la app para que
// se pueda abrir o recargar sin señal en el campo. Siempre intenta primero la
// red (datos frescos) y solo usa la copia si no hay internet.
// Las llamadas a la base de datos (Supabase) no pasan por aquí.
const CACHE = 'atleticos-v1';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  // En desarrollo, no meterse con la recarga en caliente de Next
  if (url.pathname.startsWith('/_next/webpack-hmr') || url.pathname.includes('__nextjs')) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok && (response.type === 'basic' || response.type === 'default')) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request, { ignoreVary: true });
        if (cached) return cached;
        if (request.mode === 'navigate') {
          return new Response(
            '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Sin señal</title>' +
              '<body style="font-family:sans-serif;background:#0f2a20;color:#f4ecd8;padding:2rem;text-align:center">' +
              '<h1>Sin señal</h1><p>Esta página no se ha abierto antes en este celular. Vuelve a intentarlo cuando tengas internet.</p></body>',
            { headers: { 'content-type': 'text/html; charset=utf-8' } }
          );
        }
        return Response.error();
      })
  );
});
