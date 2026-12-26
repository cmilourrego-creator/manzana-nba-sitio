// «Sin él» (Lesiones) y «defensa por posición» (tarjeta del jugador): datos que calcula cada mañana el bot bot/sin-el.mjs (GitHub Actions).
// PUT /api/sinel.json o /api/defpos.json con ENVIO_TOKEN los guarda en el KV AVISOS; GET los entrega a la página (y a la copia de prueba).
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
};
export function manejarSinEl(request, env) { return servirDatos(request, env, 'sinel'); }
export function manejarDefPos(request, env) { return servirDatos(request, env, 'defpos'); }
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
    return json({ ok: true, [clave === 'sinel' ? 'jugadores' : 'equipos']: Object.keys(clave === 'sinel' ? d.j : d.equipos).length, bytes: txt.length }, 200);
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ ok: false, error: 'metodo' }, 405);
  const txt = await env.AVISOS.get(clave);
  if (!txt) return json({ ok: false, error: 'sin-datos' }, 404);
  return new Response(request.method === 'HEAD' ? null : txt, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=900', ...cors } });
}
