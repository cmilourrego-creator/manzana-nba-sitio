// v276: respaldo de ESPN. Si el teléfono de alguien no logra conectarse con ESPN (su red, su DNS o un bloqueador),
// la página pide lo mismo aquí y este programa lo trae de ESPN. Solo GET y solo las rutas de NBA que usa la página.
//   /api/espn/s/apis/...  → https://site.api.espn.com/apis/...
//   /api/espn/w/apis/...  → la misma ruta en site.api.espn.com (ver HOSTS)
// Cloudflare guarda cada respuesta 20 s, así muchas visitas a la vez cuestan una sola consulta a ESPN.
// v278: COPIA GUARDADA. Las respuestas buenas de marcadores, posiciones, lesiones, partidos, equipos y jugadores se guardan
// en D1 (tabla espn_copias). Si ESPN entero no responde (error o 5xx), se entrega la última copia (hasta 48 h) con la
// cabecera X-Mz-Copia (hora de la copia) y la página avisa «datos guardados de hace X min». El reloj de 5 min
// (guardarCopias) mantiene frescas las de la portada aunque nadie use el respaldo.
const ORIGENES = ['https://manzanabasket.com', 'https://www.manzanabasket.com', 'https://manzana-nba-sitio.vercel.app'];
// site.web.api.espn.com rechaza (403) las consultas desde Cloudflare; site.api.espn.com entrega lo mismo (comprobado 30-dic), así que ambos van por site.api
const HOSTS = { s: 'https://site.api.espn.com/', w: 'https://site.api.espn.com/' };
const PERMITIDO = /^apis\/(site\/v2\/sports\/basketball\/nba(\/|$)|v2\/sports\/basketball\/nba\/|common\/v3\/(search|sports\/basketball\/nba\/))/;
// Qué se guarda (lo que hace falta para ver la página): no noticias, traspasos ni búsquedas
const GUARDAR = /^apis\/(site\/v2\/sports\/basketball\/nba\/(scoreboard|injuries|summary|teams\/[a-z0-9]+(\/(schedule|statistics|roster))?)$|v2\/sports\/basketball\/nba\/standings$|common\/v3\/sports\/basketball\/nba\/athletes\/\d+(\/(overview|splits|gamelog|stats))?$)/;
const MAX_COPIA = 1900000, VIDA_COPIA = 48 * 36e5;
// v290: tope de espacio. Las copias de fichas de jugador (athletes) crecen con cada jugador que alguien abre (64 MB el
// 31-dic); la base D1 es la misma de votos y visitas, con 500 MB en el plan gratis. Duran 24 h y se guardan las 600 más
// recientes: total estimado ≤ ~170 MB. (Comprimir se descartó: ~7 ms de CPU por copia grande, cerca del tope gratis de 10 ms.)
const VIDA_JUGADOR = 24 * 36e5, MAX_JUGADORES = 600;

// Clave de la copia: ruta + parámetros ordenados, sin los que solo rompen caché (_cb, _)
export function claveCopia(ruta, search) {
  const p = new URLSearchParams(search || '');
  const q = [...p.entries()].filter(([k]) => k !== '_cb' && k !== '_').sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return ruta + (q.length ? '?' + new URLSearchParams(q).toString() : '');
}
let tablaOk = false;
async function tabla(env) {
  if (tablaOk || !env.VOTOS) return;
  await env.VOTOS.prepare('CREATE TABLE IF NOT EXISTS espn_copias (clave TEXT PRIMARY KEY, t INTEGER NOT NULL, cuerpo TEXT NOT NULL)').run();
  tablaOk = true;
}
export async function guardarCopia(env, clave, cuerpo, ahora = Date.now()) {
  if (!env.VOTOS || !cuerpo || cuerpo.length > MAX_COPIA) return false;
  await tabla(env);
  await env.VOTOS.prepare('INSERT INTO espn_copias (clave, t, cuerpo) VALUES (?, ?, ?) ON CONFLICT(clave) DO UPDATE SET t = excluded.t, cuerpo = excluded.cuerpo').bind(clave, ahora, cuerpo).run();
  return true;
}
export async function leerCopia(env, clave, ahora = Date.now()) {
  if (!env.VOTOS) return null;
  await tabla(env);
  const r = await env.VOTOS.prepare('SELECT t, cuerpo FROM espn_copias WHERE clave = ?').bind(clave).first();
  const vida = clave.startsWith('apis/common/v3/sports/basketball/nba/athletes/') ? VIDA_JUGADOR : VIDA_COPIA;
  return r && ahora - r.t < vida ? r : null;
}

export async function manejarEspn(request, env, ctx, f = fetch, ahora = Date.now()) {
  const o = request.headers.get('Origin') || '';
  const cors = ORIGENES.includes(o) ? { 'Access-Control-Allow-Origin': o, 'Access-Control-Expose-Headers': 'X-Mz-Copia', 'Vary': 'Origin' } : {};
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' } });
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: cors });
  const url = new URL(request.url);
  const m = /^\/api\/espn\/([sw])\/(.+)$/.exec(url.pathname);
  if (!m || !PERMITIDO.test(m[2]) || m[2].includes('..')) return new Response('{"ok":false}', { status: 404, headers: { 'Content-Type': 'application/json', ...cors } });
  const ruta = m[2], guardable = GUARDAR.test(ruta), clave = guardable ? claveCopia(ruta, url.search) : null;
  const copia = async () => {
    const c = clave ? await leerCopia(env, clave, ahora).catch(() => null) : null;
    return c ? new Response(c.cuerpo, { status: 200, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Mz-Copia': String(c.t), ...cors } }) : null;
  };
  let r;
  try { r = await f(HOSTS[m[1]] + ruta + url.search, { headers: { 'Accept': 'application/json' }, signal: AbortSignal.timeout(12000), cf: { cacheTtlByStatus: { '200-299': 20, '300-599': 0 }, cacheEverything: true } }); }
  catch (e) { return (await copia()) || new Response('{"ok":false,"error":"espn"}', { status: 502, headers: { 'Content-Type': 'application/json', ...cors } }); }
  if (r.status >= 500) { const c = await copia(); if (c) return c; }
  const h = { 'Content-Type': r.headers.get('content-type') || 'application/json', 'Cache-Control': r.ok ? 'public, max-age=20' : 'no-store', ...cors };
  if (r.ok && guardable) {
    const txt = await r.text();
    const p = guardarCopia(env, clave, txt, ahora).catch(() => null);
    if (ctx && ctx.waitUntil) ctx.waitUntil(p); else await p;
    return new Response(txt, { status: r.status, headers: h });
  }
  return new Response(r.body, { status: r.status, headers: h });
}

// Reloj de 5 min: copias frescas de lo que muestra la portada (marcadores de ayer, hoy y mañana, posiciones y lesiones)
const fechaNY = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(ms)).replace(/-/g, '');
export async function guardarCopias(env, ahora = Date.now(), f = fetch) {
  if (!env.VOTOS) return null;
  const rutas = [
    ...[-1, 0, 1].map((d) => ['apis/site/v2/sports/basketball/nba/scoreboard', '?dates=' + fechaNY(ahora + d * 864e5)]),
    ['apis/site/v2/sports/basketball/nba/scoreboard', ''],
    ['apis/v2/sports/basketball/nba/standings', ''],
    ['apis/site/v2/sports/basketball/nba/injuries', ''],
  ];
  const res = {};
  try {
    await tabla(env);
    await env.VOTOS.batch([
      env.VOTOS.prepare('DELETE FROM espn_copias WHERE t < ?').bind(ahora - VIDA_COPIA),
      env.VOTOS.prepare("DELETE FROM espn_copias WHERE clave LIKE 'apis/common/v3/sports/basketball/nba/athletes/%' AND t < ?").bind(ahora - VIDA_JUGADOR),
      env.VOTOS.prepare("DELETE FROM espn_copias WHERE clave IN (SELECT clave FROM espn_copias WHERE clave LIKE 'apis/common/v3/sports/basketball/nba/athletes/%' ORDER BY t DESC LIMIT -1 OFFSET ?)").bind(MAX_JUGADORES),
    ]);
  } catch (e) { /* limpieza: no es grave */ }
  for (const [ruta, q] of rutas) {
    const clave = claveCopia(ruta, q);
    try {
      const r = await f(HOSTS.s + ruta + q, { headers: { 'Accept': 'application/json' }, signal: AbortSignal.timeout(12000) });
      if (!r.ok) { res[clave] = r.status; continue; }
      const txt = await r.text();
      JSON.parse(txt);   // solo se guarda si es JSON válido
      res[clave] = (await guardarCopia(env, clave, txt, ahora)) ? 'ok' : 'grande';
    } catch (e) { res[clave] = 'error'; }
  }
  return res;
}
