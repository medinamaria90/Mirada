// Service worker mínimo: hace la app instalable (sin barra de direcciones) y deja abrirla sin red con lo ya visto.
// Siempre red primero: un despliegue nuevo se ve en cuanto hay conexión; la caché solo responde si la red falla o tarda.
// Solo se guardan peticiones GET del propio origen.
const CACHE = 'sfumato-v1';
// Código, estilos, datos y páginas se piden revalidados (una petición condicional: 304 si no han cambiado). Sin esto,
// la caché HTTP del navegador puede servir tras un despliegue módulos viejos mezclados con los nuevos, y una pantalla
// que importa algo que el viejo no exporta no abre. Imágenes, letras y música siguen con la caché normal.
const REVALIDATE = /(?:\.(?:js|mjs|css|json|html|webmanifest)|\/)$/;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Si la red no contesta en este tiempo y la petición ya está en caché, se sirve la copia. Una conexión cortada a medias
// (p. ej. los bloqueos de IP de Cloudflare durante el fútbol en España) no falla: se queda colgada, y sin este límite la
// app instalada se quedaba en la pantalla de arranque. La petición a la red sigue y, si llega, renueva la caché.
const NETWORK_TIMEOUT_MS = 3000;
// Tras un plazo vencido, durante este tiempo lo que esté en caché se sirve al momento: si no, cada nivel de
// importaciones de módulos esperaría otros 3 s y el arranque tardaría más de 20 s.
const SLOW_NETWORK_MS = 30000;
let slowUntil = 0;

function fromNetwork(request, init) {
  return fetch(request, init).then((res) => {
    slowUntil = 0; // la red contesta: se vuelve a esperarla primero
    if (res.ok) {
      const copy = res.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy)).catch(() => { /* sin espacio: se sirve igual */ });
    }
    return res;
  });
}

// La copia en caché si la red tarda; si no hay copia, se sigue esperando a la red.
function cachedAfterTimeout(request, network) {
  let timer;
  const wait = Date.now() < slowUntil ? 0 : NETWORK_TIMEOUT_MS;
  const late = new Promise((resolve) => { timer = setTimeout(resolve, wait); })
    .then(() => {
      if (wait) slowUntil = Date.now() + SLOW_NETWORK_MS;
      return caches.match(request);
    })
    .then((hit) => hit || network);
  network.then(() => clearTimeout(timer), () => clearTimeout(timer));
  return late;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  const fresh = REVALIDATE.test(url.pathname) ? { cache: 'no-cache' } : undefined;
  const network = fromNetwork(request, fresh);
  event.respondWith(Promise.race([network, cachedAfterTimeout(request, network)])
    .catch(() => caches.match(request).then((hit) => hit || caches.match('./'))));
});
