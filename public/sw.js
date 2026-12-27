/* Sin internet, en lugar de la página de error del navegador se muestra la del sitio.
   No guarda nada más: ni páginas, ni fotos, ni datos. Si cambia algún archivo de la lista, subir el número. */
const GUARDADO = 'sin-conexion-1';
const PAGINA = '/sin-conexion/pagina.html';
const ARCHIVOS = [PAGINA, '/sin-conexion/cormorant-400.woff2', '/sin-conexion/mea-culpa.woff2', '/musica/planeta-0.webp', '/musica/planeta-3.webp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(GUARDADO).then(c => c.addAll(ARCHIVOS.map(a => new Request(a, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const nombre of await caches.keys()) if (nombre.startsWith('sin-conexion-') && nombre !== GUARDADO) await caches.delete(nombre);
    // Para que las páginas no esperen a que esto arranque.
    await self.registration.navigationPreload?.enable();
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const { request } = e;
  if (request.mode === 'navigate') {
    e.respondWith((async () => {
      try {
        return (await e.preloadResponse) || (await fetch(request));
      } catch {
        return (await caches.match(PAGINA)) || Response.error();
      }
    })());
    return;
  }
  const { origin, pathname } = new URL(request.url);
  if (request.method === 'GET' && origin === self.location.origin && ARCHIVOS.includes(pathname)) {
    e.respondWith(fetch(request).catch(async () => (await caches.match(pathname)) || Response.error()));
  }
});
