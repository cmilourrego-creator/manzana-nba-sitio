// «Sin él» (Lesiones) y «defensa por posición» (tarjeta del jugador): datos que calcula cada mañana el bot bot/sin-el.mjs (GitHub Actions).
// PUT /api/sinel.json, /api/defpos.json o /api/zonas.json con ENVIO_TOKEN los guarda en el KV AVISOS; GET los entrega a la página (y a la copia de prueba).
const ORIGENES = ['https://manzanabasket.com', 'https://www.manzanabasket.com', 'https://manzana-nba-sitio.vercel.app'];
const MAX = 600 * 1024;
const enc = new TextEncoder();
async function iguales(a, b) {
  const h = async (x) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(x)));
  const [x, y] = await Promise.all([h(a), h(b)]); let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0;
}
const VALIDAR = {
  sinel: (d) => d && typeof d.j === 'object' && Object.keys(d.j).length >= 20,
  defpos: (d) => d && d.equipos && typeof d.equipos === 'object' && Object.keys(d.equipos).length >= 28 && d.liga && ['G', 'F', 'C'].every((p) => d.liga[p]),
  // v255: zonas de tiro (bot/sin-el.mjs): liga, lo que permite cada equipo y cada jugador por zona
  zonas: (d) => d && d.eq && typeof d.eq === 'object' && Object.keys(d.eq).length >= 28 && d.j && Object.keys(d.j).length >= 100 && d.liga && ['ra', 'pin', 'med', 'c3', 'f3'].every((z) => Array.isArray(d.liga[z])),
  // v286: novatos de la temporada (bot/novatos.mjs): [{ id, n, ab }]
  novatos: (d) => d && Array.isArray(d.j) && d.j.length >= 10 && d.j.every((x) => x && x.id && x.n),
  // v290: máximos de la temporada (bot/sin-el.mjs): j[id] = [partidos, pts, id del partido, reb, id, ast, id, triples, id]
  maximos: (d) => d && d.j && typeof d.j === 'object' && Object.keys(d.j).length >= 300 && Object.values(d.j).every((x) => Array.isArray(x) && x.length === 9 && x[0] > 0),
  jugadores: (d) => d && Array.isArray(d.j) && d.j.length >= 300 && d.j.every((x) => Array.isArray(x) && x[0] && /^\d+$/.test(x[1])),
};
export function manejarMaximos(request, env) { return servirDatos(request, env, 'maximos'); }
export function manejarNovatos(request, env) { return servirDatos(request, env, 'novatos'); }
export function manejarJugadores(request, env) { return servirDatos(request, env, 'jugadores'); }
export function manejarSinEl(request, env) { return servirDatos(request, env, 'sinel'); }
export function manejarDefPos(request, env) { return servirDatos(request, env, 'defpos'); }
export function manejarZonas(request, env) { return servirDatos(request, env, 'zonas'); }
async function servirDatos(request, env, clave) {
  const o = request.headers.get('Origin') || '';
  const cors = ORIGENES.includes(o) ? { 'Access-Control-Allow-Origin': o, 'Vary': 'Origin' } : {};
  const json = (x, st) => new Response(JSON.stringify(x), { status: st, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors } });
  if (!env.AVISOS) return json({ ok: false, error: 'sin-configurar' }, 503);
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { ...cors, 'Access-Control-Allow-Methods': 'GET', 'Access-Control-Max-Age': '86400' } });
  if (request.method === 'PUT') {
    const tok = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
    if (!env.ENVIO_TOKEN || !tok || !(await iguales(tok, env.ENVIO_TOKEN))) return json({ ok: false, error: 'token' }, 401);
    const txt = await request.text();
    let d; try { d = JSON.parse(txt); } catch (e) { return json({ ok: false, error: 'json' }, 400); }
    if (txt.length > MAX || !VALIDAR[clave](d)) return json({ ok: false, error: 'datos' }, 400);
    await env.AVISOS.put(clave, txt);
    return json({ ok: true, [clave === 'defpos' ? 'equipos' : 'jugadores']: Object.keys(clave === 'defpos' ? d.equipos : d.j).length, bytes: txt.length }, 200);
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ ok: false, error: 'metodo' }, 405);
  const txt = await env.AVISOS.get(clave);
  if (!txt) return json({ ok: false, error: 'sin-datos' }, 404);
  return new Response(request.method === 'HEAD' ? null : txt, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=900', ...cors } });
}
