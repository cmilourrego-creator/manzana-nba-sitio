/* Manzana NBA · Service Worker
 * Objetivo: que la web se instale como app y abra aunque no haya internet,
 * SIN mostrar datos viejos cuando hay conexión.
 *  - Página (HTML): copia guardada de esta versión al instante (si tiene menos de 3 días) y la red la renueva en segundo plano.
 *  - Datos propios: SIEMPRE red primero; la copia guardada solo se usa sin conexión.
 *  - Íconos, imágenes propias y manifest: copia guardada primero (ahorra datos y créditos de Netlify).
 *  - app.js?v=vNNN: copia guardada de esa misma versión primero (el enlace cambia con cada versión).
 *  - ESPN, GitHub (datos en vivo) y cualquier otro dominio de datos: no se tocan (van directo a la red).
 *  - Librerías externas (Tailwind, fuentes, iconos...): copia guardada + actualización en segundo plano.
 *  - Con señal lenta: si la página no llega en 4 segundos, se muestra la copia guardada (y se actualiza sola en segundo plano).
 * Para forzar que todos los celulares tomen una versión nueva, sube el número de VERSION.
 */
const VERSION = 'v221';
const CORE = 'manzana-core-' + VERSION;
const LIBS = 'manzana-libs-' + VERSION;
const CORE_FILES = ['./', 'app.js', 'app.js?v=' + VERSION, 'tailwind.css', 'manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const LIB_HOSTS = ['cdn.tailwindcss.com', 'cdnjs.cloudflare.com', 'cdn.jsdelivr.net', 'unpkg.com', 'fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CORE)
      .then((c) => Promise.all(CORE_FILES.map((u) => (u === './'
        ? fetch(new Request(u, { cache: 'reload' })).then((r) => (r.ok ? guardarPagina(c, r) : null))
        : c.add(new Request(u, { cache: 'reload' }))).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CORE && k !== LIBS).map((k) => caches.delete(k))))
      .then(() => self.registration.navigationPreload && self.registration.navigationPreload.enable().catch(() => null))
      .then(() => self.clients.claim())
  );
});

const ESPERA_RED_MS = 4000;
const SIN_CONEXION = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<title>Manzana NBA · sin conexión</title><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;' +
  'background:#050506;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:24px;box-sizing:border-box}' +
  'h1{font-size:22px;margin:0 0 8px}p{color:#93A1BC;margin:0 0 20px}button{background:#F59E1B;color:#050506;border:0;border-radius:12px;' +
  'padding:12px 22px;font-weight:800;font-size:16px}</style></head><body><div><h1>🍎 Sin conexión</h1>' +
  '<p>Manzana NBA necesita internet para cargar los datos.</p><button onclick="location.reload()">Reintentar</button></div></body></html>';

// Página: si hay una copia guardada de esta misma versión y tiene menos de 3 días, se muestra al instante
// y la de la red se guarda en segundo plano para la próxima vez. Al publicar una versión nueva cambia VERSION:
// el teléfono instala el SW nuevo con su propia copia de la página y aparece el cartel «Hay una versión nueva».
// Sin copia (o muy vieja): red primero, con el límite de 4 s de antes.
const COPIA_MAX_MS = 3 * 24 * 3600 * 1000;
async function guardarPagina(cache, res) {   // guarda la página con la hora, para saber qué tan vieja es la copia
  const h = new Headers(res.headers); h.set('x-mz-guardada', String(Date.now()));
  await cache.put('./', new Response(await res.blob(), { status: res.status, statusText: res.statusText, headers: h }));
}
async function paginaConLimite(event) {
  const cache = await caches.open(CORE);
  const red = (async () => {
    const pre = event.preloadResponse ? await event.preloadResponse.catch(() => null) : null;
    const res = pre || await fetch(new Request('./', { cache: 'no-cache' }));
    if (res && res.ok) await guardarPagina(cache, res.clone());
    return res;
  })();
  event.waitUntil(red.catch(() => null));        // aunque mostremos la copia, la nueva se termina de guardar
  const guardada = await cache.match('./');
  const t = guardada ? +(guardada.headers.get('x-mz-guardada') || 0) : 0;
  if (guardada && t && Date.now() - t < COPIA_MAX_MS) return guardada;
  const plazo = new Promise((ok) => setTimeout(() => ok(null), ESPERA_RED_MS));
  try {
    const res = guardada ? await Promise.race([red, plazo]) : await red;
    if (res) return res;
  } catch (err) { /* sin red: abajo se usa la copia */ }
  return guardada || new Response(SIN_CONEXION, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch (err) {
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
}

// Íconos e imágenes propias casi nunca cambian: se sirven desde la copia guardada (no gastan datos ni créditos).
// Al subir VERSION se renuevan.
async function cacheFirst(req) {
  const cache = await caches.open(CORE);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok) cache.put(req, res.clone());
  return res;
}
const STATIC_RE = /\.(?:png|jpe?g|webp|svg|ico)$/i;

// Archivos con la versión en el enlace (app.js?v=v199, tailwind.css?v=91): mientras la versión sea la misma, el contenido no cambia,
// así que se usa la copia del teléfono sin preguntar a la red (abre más rápido). Al publicar una versión nueva,
// el enlace cambia (?v=v200) y se descarga de nuevo. La copia se busca con el enlace exacto, versión incluida.
const CON_VERSION_RE = /[?&]v=v?\d+(?:&|$)/;   // app.js?v=v220 y tailwind.css?v=91
async function conVersion(req) {
  const cache = await caches.open(CORE);
  const hit = await cache.match(req);
  if (hit) return hit;
  return networkFirst(req, CORE);
}

async function staleWhileRevalidate(req) {   // devuelve {res, net}; quien llama espera a 'net' con waitUntil
  const cache = await caches.open(LIBS);
  const hit = await cache.match(req);
  const net = fetch(req).then(async (res) => {
    if (res && (res.ok || res.type === 'opaque')) await cache.put(req, res.clone());
    return res;
  }).catch(() => null);
  return { res: hit || null, net };
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (url.origin === self.location.origin) {
    // La página: red primero. Sin conexión, la última copia guardada.
    if (req.mode === 'navigate' && (url.pathname === '/' || url.pathname.endsWith('/index.html'))) {
      event.respondWith(paginaConLimite(event));
      return;
    }
    // sw.js nunca se guarda (así las actualizaciones llegan siempre)
    if (url.pathname.endsWith('/sw.js')) return;
    // Íconos e imágenes propias y manifest: copia guardada primero
    if (STATIC_RE.test(url.pathname) || url.pathname.endsWith('/manifest.json')) {
      event.respondWith(cacheFirst(req));
      return;
    }
    // app.js?v=...: copia guardada de esa misma versión primero
    if (CON_VERSION_RE.test(url.search)) {
      event.respondWith(conVersion(req));
      return;
    }
    // Datos propios (datos_nba.json, lesiones.json...): red primero
    event.respondWith(networkFirst(req, CORE));
    return;
  }

  // Librerías y fuentes: copia guardada + actualización en segundo plano
  if (LIB_HOSTS.includes(url.hostname)) {
    if (/[?&]\d{10,}$/.test(url.search)) return; // exportar PNG agrega un número único: no guardar
    const r = staleWhileRevalidate(req);
    event.waitUntil(r.then((x) => x.net));
    event.respondWith(r.then(async (x) => x.res || (await x.net) || Response.error()));
    return;
  }
  // Todo lo demás (ESPN, GitHub raw, imágenes de equipos...): directo a la red, sin guardar.
});

// Avisos (web push). El servicio manda un JSON {titulo, texto, url}; si falta algo se muestra un aviso genérico
// (el navegador exige mostrar siempre una notificación).
// Si el aviso trae la hora de inicio (UTC), se cambia «(21:00 Chile)» por la hora del teléfono; si algo falla queda el texto tal cual.
function cuerpoAviso(d) {
  let t = d.texto || 'Hay novedades de tus equipos.';
  try {
    const ms = d.inicio ? Date.parse(d.inicio) : NaN;
    if (!isNaN(ms)) {
      const h = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(new Date(ms));
      t = t.replace(/\s*\(\d{1,2}:\d{2} Chile\)\s*$/, '') + ` (${h})`;
    }
  } catch (e) { /* se deja el texto original */ }
  return t;
}
self.addEventListener('push', (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { /* sin datos */ }
  event.waitUntil(self.registration.showNotification(d.titulo || 'Manzana NBA', {
    body: cuerpoAviso(d),
    icon: 'icon-192.png', badge: 'icon-192.png', tag: d.tag || 'manzana', data: { url: d.url || './' },
  }));
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || './', self.location.href).href;
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => x.url.startsWith(self.location.origin));
    return c ? c.focus().then(() => ('navigate' in c ? c.navigate(url) : null)) : self.clients.openWindow(url);
  }));
});
