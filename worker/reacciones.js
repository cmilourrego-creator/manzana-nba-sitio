// v296: reacciones a las jugadas (👍 🔥 👏 🤯 🧊 👎). Una por dispositivo y jugada; se puede cambiar o quitar.
// Sin cuentas ni datos personales: el dispositivo es el mismo número al azar de los votos (mz_disp).
// Base D1 «manzana-votos», tabla reacciones. Límite contra abuso: 150 reacciones por hora por conexión
// (la conexión se guarda solo como resumen anónimo que cambia cada día).
const ORIGENES = ['https://manzanabasket.com', 'https://www.manzanabasket.com', 'https://manzana-nba-sitio.vercel.app'];
const MAX_CUERPO = 1024, POR_HORA = 150;
const ID_OK = /^\d{6,12}$/, JUG_OK = /^\d{4,24}$/, DISP_OK = /^[A-Za-z0-9_-]{16,40}$/;
export const REACCIONES = ['u', 'f', 'a', 'w', 'h', 'm'];   // 👍 buena, 🔥 en llamas, 👏 aplausos, 🤯 increíble, 🧊 sangre fría, 👎 mala

function cors(origen) {
  return { 'Access-Control-Allow-Origin': origen, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' };
}
const resp = (obj, status, h) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...h } });
async function resumen(txt) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
  return [...new Uint8Array(b)].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('');
}

// { jugada: { f: 3, a: 1 } } y mías { jugada: 'f' }
async function conteos(env, partido, disp) {
  const c = {}, mias = {};
  const r = await env.VOTOS.prepare('SELECT jugada, r, COUNT(*) AS n FROM reacciones WHERE partido = ? GROUP BY jugada, r').bind(partido).all();
  (r.results || []).forEach((x) => { (c[x.jugada] = c[x.jugada] || {})[x.r] = x.n; });
  if (disp) {
    const m = await env.VOTOS.prepare('SELECT jugada, r FROM reacciones WHERE partido = ? AND disp = ?').bind(partido, disp).all();
    (m.results || []).forEach((x) => { mias[x.jugada] = x.r; });
  }
  return { c, mias };
}

export async function manejarReacciones(request, env, ahora = Date.now()) {
  const url = new URL(request.url);
  const origen = request.headers.get('Origin') || '';
  const h = ORIGENES.includes(origen) ? cors(origen) : {};
  if (request.method === 'OPTIONS') return new Response(null, { status: ORIGENES.includes(origen) ? 204 : 403, headers: h });
  if (request.method !== 'POST') return resp({ ok: false, error: 'metodo' }, 405, h);
  if (!ORIGENES.includes(origen)) return resp({ ok: false, error: 'origen' }, 403, h);
  if (!env.VOTOS) return resp({ ok: false, error: 'sin-servicio' }, 503, h);
  if (Number(request.headers.get('content-length') || 0) > MAX_CUERPO) return resp({ ok: false, error: 'grande' }, 413, h);
  let d;
  try { const t = await request.text(); if (t.length > MAX_CUERPO) return resp({ ok: false, error: 'grande' }, 413, h); d = JSON.parse(t); } catch (_) { return resp({ ok: false, error: 'json' }, 400, h); }
  const partido = String((d && d.partido) || '');
  const disp = d && typeof d.disp === 'string' && DISP_OK.test(d.disp) ? d.disp : null;
  if (!ID_OK.test(partido)) return resp({ ok: false, error: 'partido' }, 400, h);

  if (url.pathname === '/api/reacciones/ver') return resp({ ok: true, ...(await conteos(env, partido, disp)) }, 200, h);

  if (url.pathname === '/api/reacciones/dar') {
    const jugada = String((d && d.jugada) || ''), r = d ? d.r : undefined;
    if (!disp || !JUG_OK.test(jugada) || !(r === null || REACCIONES.includes(r))) return resp({ ok: false, error: 'datos' }, 400, h);
    const ipk = await resumen((request.headers.get('CF-Connecting-IP') || 'x') + ':' + new Date(ahora).toISOString().slice(0, 10));
    const n = await env.VOTOS.prepare('SELECT COUNT(*) AS n FROM reacciones WHERE ipk = ? AND t > ?').bind(ipk, ahora - 3600e3).first();
    if (n && n.n >= POR_HORA) return resp({ ok: false, error: 'limite' }, 429, h);
    if (r === null) await env.VOTOS.prepare('DELETE FROM reacciones WHERE partido = ? AND jugada = ? AND disp = ?').bind(partido, jugada, disp).run();
    else await env.VOTOS.prepare('INSERT INTO reacciones (partido, jugada, disp, r, t, ipk) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (partido, jugada, disp) DO UPDATE SET r = excluded.r, t = excluded.t, ipk = excluded.ipk')
      .bind(partido, jugada, disp, r, ahora, ipk).run();
    // Solo se devuelve el conteo de esa jugada (la página ya tiene el resto)
    const x = await env.VOTOS.prepare('SELECT r, COUNT(*) AS n FROM reacciones WHERE partido = ? AND jugada = ? GROUP BY r').bind(partido, jugada).all();
    const c = {}; (x.results || []).forEach((y) => { c[y.r] = y.n; });
    return resp({ ok: true, jugada, c, mia: r }, 200, h);
  }
  return resp({ ok: false, error: 'ruta' }, 404, h);
}
