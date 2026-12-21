// Avisos de equipos favoritos (web push): guarda en KV qué dispositivo sigue a qué equipos.
// Fase 2: solo suscribir, actualizar equipos y dar de baja. El envío de avisos viene en la fase 3.
// Sin cuentas ni datos personales: un dispositivo = su dirección de aviso (endpoint) + lista de equipos.
const ORIGENES = ['https://manzanabasket.com', 'https://www.manzanabasket.com', 'https://manzana-nba-sitio.vercel.app'];
const MAX_CUERPO = 4096, MAX_EQUIPOS = 10;
// Solo servicios de aviso reales de los navegadores (evita que usen el servicio para llamar a cualquier dirección)
const PUSH_HOSTS = /(^|\.)(googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

function cors(origen) {
  return {
    'Access-Control-Allow-Origin': origen,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
const resp = (obj, status, h) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...h } });
async function idDe(endpoint) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(endpoint));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
function endpointValido(e) {
  try { const u = new URL(e); return u.protocol === 'https:' && e.length <= 600 && PUSH_HOSTS.test(u.hostname); } catch (_) { return false; }
}
const b64u = (s) => typeof s === 'string' && s.length > 10 && s.length <= 200 && /^[A-Za-z0-9_-]+$/.test(s);
function equiposValidos(a) {
  if (!Array.isArray(a) || a.length > MAX_EQUIPOS) return null;
  const out = [...new Set(a.map((x) => String(x)))];
  return out.every((k) => /^[a-z0-9-]{2,30}$/.test(k)) ? out : null;
}

export async function manejarAvisos(request, env) {
  const url = new URL(request.url);
  const origen = request.headers.get('Origin') || '';
  const h = ORIGENES.includes(origen) ? cors(origen) : {};
  if (request.method === 'OPTIONS') return new Response(null, { status: ORIGENES.includes(origen) ? 204 : 403, headers: h });
  if (request.method !== 'POST') return resp({ ok: false, error: 'metodo' }, 405, h);
  if (!ORIGENES.includes(origen)) return resp({ ok: false, error: 'origen' }, 403, h);
  if (!env.AVISOS) return resp({ ok: false, error: 'sin-servicio' }, 503, h);
  const len = Number(request.headers.get('content-length') || 0);
  if (len > MAX_CUERPO) return resp({ ok: false, error: 'grande' }, 413, h);
  let d;
  try { const t = await request.text(); if (t.length > MAX_CUERPO) return resp({ ok: false, error: 'grande' }, 413, h); d = JSON.parse(t); } catch (_) { return resp({ ok: false, error: 'json' }, 400, h); }

  if (url.pathname === '/api/push/suscribir') {
    const s = d && d.sub, ek = s && s.keys;
    if (!s || !endpointValido(s.endpoint) || !ek || !b64u(ek.p256dh) || !b64u(ek.auth)) return resp({ ok: false, error: 'suscripcion' }, 400, h);
    const eq = equiposValidos(d.equipos);
    if (!eq) return resp({ ok: false, error: 'equipos' }, 400, h);
    const id = await idDe(s.endpoint);
    const clave = 's:' + id;
    if (!eq.length) { await env.AVISOS.delete(clave); return resp({ ok: true, equipos: 0 }, 200, h); }
    // Se guarda la suscripción completa; los equipos van también en la metadata para poder listar por equipo sin leer cada una
    await env.AVISOS.put(clave, JSON.stringify({ sub: { endpoint: s.endpoint, keys: { p256dh: ek.p256dh, auth: ek.auth } }, equipos: eq, t: Date.now() }), { metadata: { eq } });
    return resp({ ok: true, equipos: eq.length }, 200, h);
  }
  if (url.pathname === '/api/push/baja') {
    if (!d || !endpointValido(d.endpoint)) return resp({ ok: false, error: 'suscripcion' }, 400, h);
    await env.AVISOS.delete('s:' + await idDe(d.endpoint));
    return resp({ ok: true }, 200, h);
  }
  return resp({ ok: false, error: 'ruta' }, 404, h);
}
