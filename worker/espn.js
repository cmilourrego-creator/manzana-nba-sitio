// v276: respaldo de ESPN. Si el teléfono de alguien no logra conectarse con ESPN (su red, su DNS o un bloqueador),
// la página pide lo mismo aquí y este programa lo trae de ESPN. Solo GET y solo las rutas de NBA que usa la página.
//   /api/espn/s/apis/...  → https://site.api.espn.com/apis/...
//   /api/espn/w/apis/...  → la misma ruta en site.api.espn.com (ver HOSTS)
// Cloudflare guarda cada respuesta 20 s, así muchas visitas a la vez cuestan una sola consulta a ESPN.
const ORIGENES = ['https://manzanabasket.com', 'https://www.manzanabasket.com', 'https://manzana-nba-sitio.vercel.app'];
// site.web.api.espn.com rechaza (403) las consultas desde Cloudflare; site.api.espn.com entrega lo mismo (comprobado 30-dic), así que ambos van por site.api
const HOSTS = { s: 'https://site.api.espn.com/', w: 'https://site.api.espn.com/' };
const PERMITIDO = /^apis\/(site\/v2\/sports\/basketball\/nba(\/|$)|v2\/sports\/basketball\/nba\/|common\/v3\/(search|sports\/basketball\/nba\/))/;

export async function manejarEspn(request, env, f = fetch) {
  const o = request.headers.get('Origin') || '';
  const cors = ORIGENES.includes(o) ? { 'Access-Control-Allow-Origin': o, 'Vary': 'Origin' } : {};
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' } });
  if (request.method !== 'GET') return new Response(null, { status: 405, headers: cors });
  const url = new URL(request.url);
  const m = /^\/api\/espn\/([sw])\/(.+)$/.exec(url.pathname);
  if (!m || !PERMITIDO.test(m[2]) || m[2].includes('..')) return new Response('{"ok":false}', { status: 404, headers: { 'Content-Type': 'application/json', ...cors } });
  const destino = HOSTS[m[1]] + m[2] + url.search;
  let r;
  try { r = await f(destino, { headers: { 'Accept': 'application/json' }, signal: AbortSignal.timeout(12000), cf: { cacheTtl: 20, cacheEverything: true } }); }
  catch (e) { return new Response('{"ok":false,"error":"espn"}', { status: 502, headers: { 'Content-Type': 'application/json', ...cors } }); }
  const h = { 'Content-Type': r.headers.get('content-type') || 'application/json', 'Cache-Control': r.ok ? 'public, max-age=20' : 'no-store', ...cors };
  return new Response(r.body, { status: r.status, headers: h });
}
