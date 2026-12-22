// «¿A quién apoyas?»: apoyo de los hinchas a cada equipo en un partido (no es pronóstico ni apuesta).
// Un voto por dispositivo y partido; se puede cambiar hasta que el partido termina. Base D1 «manzana-votos».
// Sin cuentas ni datos personales: el dispositivo es un código al azar que guarda el navegador.
const ORIGENES = ['https://manzanabasket.com', 'https://www.manzanabasket.com', 'https://manzana-nba-sitio.vercel.app'];
const MAX_CUERPO = 2048, MAX_PARTIDOS = 20;
const ID_OK = /^\d{6,12}$/, DISP_OK = /^[A-Za-z0-9_-]{16,40}$/;
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=';

function cors(origen) {
  return { 'Access-Control-Allow-Origin': origen, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' };
}
const resp = (obj, status, h) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...h } });

// Estado del partido según ESPN (pre / in / post), con memoria de 60 s por partido
const estadoMem = new Map();
const ymdEste = (iso) => { const t = new Date(iso); if (isNaN(t)) return null; const e = new Date(t.getTime() - 5 * 36e5); return e.toISOString().slice(0, 10).replace(/-/g, ''); };
async function estadoPartido(id, fecha) {
  const m = estadoMem.get(id);
  if (m && Date.now() - m.t < 60000) return m.st;
  const ymd = ymdEste(fecha);
  if (!ymd) return null;
  const r = await fetch(ESPN + ymd, { cf: { cacheTtl: 60, cacheEverything: true }, signal: AbortSignal.timeout(4000) });
  if (!r.ok) return null;
  const d = await r.json();
  let st = null;
  for (const ev of d.events || []) {
    const s = ev.status && ev.status.type && ev.status.type.state;
    estadoMem.set(String(ev.id), { st: s, t: Date.now() });
    if (String(ev.id) === id) st = s;
  }
  if (estadoMem.size > 500) estadoMem.clear();
  return st;
}

async function conteos(env, ids, disp) {
  const out = {};
  ids.forEach((id) => (out[id] = { a: 0, h: 0 }));
  const q = '?,'.repeat(ids.length).slice(0, -1);
  const r = await env.VOTOS.prepare(`SELECT partido, equipo, COUNT(*) AS n FROM votos WHERE partido IN (${q}) GROUP BY partido, equipo`).bind(...ids).all();
  (r.results || []).forEach((x) => { if (out[x.partido]) out[x.partido][x.equipo] = x.n; });
  if (disp) {
    const mios = await env.VOTOS.prepare(`SELECT partido, equipo FROM votos WHERE disp = ? AND partido IN (${q})`).bind(disp, ...ids).all();
    (mios.results || []).forEach((x) => { if (out[x.partido]) out[x.partido].mio = x.equipo; });
  }
  return out;
}

export async function manejarVotos(request, env) {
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
  const disp = d && typeof d.disp === 'string' && DISP_OK.test(d.disp) ? d.disp : null;

  if (url.pathname === '/api/votos/ver') {
    const ids = Array.isArray(d && d.partidos) ? [...new Set(d.partidos.map(String))].filter((x) => ID_OK.test(x)).slice(0, MAX_PARTIDOS) : [];
    if (!ids.length) return resp({ ok: false, error: 'partidos' }, 400, h);
    return resp({ ok: true, votos: await conteos(env, ids, disp) }, 200, h);
  }
  if (url.pathname === '/api/votos/votar') {
    const id = String((d && d.partido) || '');
    const eq = d && d.equipo;
    if (!ID_OK.test(id) || !disp || !(eq === 'a' || eq === 'h' || eq === null)) return resp({ ok: false, error: 'datos' }, 400, h);
    const st = await estadoPartido(id, d.fecha);
    if (!st) return resp({ ok: false, error: 'partido' }, 404, h);
    if (st === 'post') return resp({ ok: false, error: 'terminado', votos: await conteos(env, [id], disp) }, 409, h);
    if (eq === null) await env.VOTOS.prepare('DELETE FROM votos WHERE partido = ? AND disp = ?').bind(id, disp).run();
    else await env.VOTOS.prepare('INSERT INTO votos (partido, disp, equipo, t) VALUES (?, ?, ?, ?) ON CONFLICT (partido, disp) DO UPDATE SET equipo = excluded.equipo, t = excluded.t').bind(id, disp, eq, Date.now()).run();
    return resp({ ok: true, votos: await conteos(env, [id], disp) }, 200, h);
  }
  return resp({ ok: false, error: 'ruta' }, 404, h);
}
