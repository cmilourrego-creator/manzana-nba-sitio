// Avisos de equipos favoritos (web push): guarda en KV qué dispositivo sigue a qué equipos.
// Fase 2: solo suscribir, actualizar equipos y dar de baja. El envío de avisos viene en la fase 3.
// Sin cuentas ni datos personales: un dispositivo = su dirección de aviso (endpoint) + lista de equipos.
import { enviarUno } from './push.js';
import { revisar } from './cron.js';
import { errores24 } from './visitas.js';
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

const POR_PAGINA = 20;   // 1 lista + hasta 20 envíos + hasta 20 borrados: bajo el límite de 50 llamadas por solicitud
async function iguales(a, b) {
  const h = async (x) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(x)));
  const [x, y] = await Promise.all([h(a), h(b)]); let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0;
}
const enc = new TextEncoder();

// Lo llama el bot de lesiones (GitHub Actions) con el token secreto. Envía una página de dispositivos que siguen al equipo.
async function enviar(request, env) {
  const j = (o, st) => resp(o, st, {});
  const tok = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if (!env.ENVIO_TOKEN || !env.VAPID_PRIVADA || !env.AVISOS) return j({ ok: false, error: 'sin-configurar' }, 503);
  if (!tok || !(await iguales(tok, env.ENVIO_TOKEN))) return j({ ok: false, error: 'token' }, 401);
  let d; try { d = JSON.parse(await request.text()); } catch (_) { return j({ ok: false, error: 'json' }, 400); }
  if (!d || !/^[a-z0-9-]{2,30}$/.test(d.equipo || '') || !d.titulo || !d.texto) return j({ ok: false, error: 'datos' }, 400);
  // Hora de inicio (ISO en UTC): el teléfono la muestra en la hora de su país
  const inicio = typeof d.inicio === 'string' && /^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(d.inicio) && !isNaN(Date.parse(d.inicio)) ? d.inicio : undefined;
  const payload = { titulo: String(d.titulo).slice(0, 80), texto: String(d.texto).slice(0, 200), url: '/', tag: String(d.tag || '').slice(0, 60) || undefined, inicio };
  const lista = await env.AVISOS.list({ prefix: 's:', limit: POR_PAGINA, cursor: d.cursor || undefined });
  const meta = lista.keys.filter((k) => k.metadata && Array.isArray(k.metadata.eq) && k.metadata.eq.includes(d.equipo));
  const r = { ok: true, revisados: lista.keys.length, enviados: 0, muertos: 0, fallos: 0, siguiente: lista.list_complete ? null : lista.cursor };
  if (d.ensayo) { r.destinos = meta.length; return j(r, 200); }
  await Promise.all(meta.map(async (k) => {
    let v; try { v = JSON.parse(await env.AVISOS.get(k.name)); } catch (_) { v = null; }
    if (!v || !v.sub) return;
    const x = await enviarUno(env, v.sub, payload, env.__fetch || fetch);
    if (x === 'ok') r.enviados++;
    else if (x === 'muerta') { r.muertos++; await env.AVISOS.delete(k.name); }   // el aparato ya no recibe: se borra (lo promete la política de privacidad)
    else r.fallos++;
  }));
  return j(r, 200);
}

export async function manejarAvisos(request, env) {
  const url = new URL(request.url);
  if (url.pathname === '/api/push/enviar') return request.method === 'POST' ? enviar(request, env) : resp({ ok: false, error: 'metodo' }, 405, {});
  // Diagnóstico con el token: ensayo del chequeo automático (no envía) y resultado de la última vuelta
  if (url.pathname === '/api/push/revisar' || url.pathname === '/api/push/ultimo') {
    const tok = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
    if (request.method !== 'POST') return resp({ ok: false, error: 'metodo' }, 405, {});
    if (!env.ENVIO_TOKEN || !tok || !(await iguales(tok, env.ENVIO_TOKEN))) return resp({ ok: false, error: 'token' }, 401, {});
    if (url.pathname === '/api/push/ultimo') return resp({ ok: true, ultimo: JSON.parse((await env.AVISOS.get('cfg:ultimo')) || 'null'), guardia: JSON.parse((await env.AVISOS.get('cfg:guardia')) || 'null'), visitas: JSON.parse((await env.AVISOS.get('cfg:visitas-ayer')) || 'null'), errores24: await errores24(env) }, 200, {});
    return resp({ ok: true, ...(await revisar(env, { ensayo: true })) }, 200, {});
  }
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
