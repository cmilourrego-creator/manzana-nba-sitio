// «Sugerencias»: ideas y errores que mandan los usuarios desde la página. Llegan al Telegram de Camilo con un bot propio.
// Claves en los secretos de Cloudflare (nunca en el código): SUG_BOT_TOKEN (del bot) y SUG_CHAT_ID (a quién le llega).
// Sin cuentas: solo el texto, el contacto si la persona lo deja, y datos de la página para ubicar errores.
// Límite contra spam: 5 mensajes por hora por conexión (KV AVISOS, la IP se guarda solo como resumen anónimo y se borra sola).
const ORIGENES = ['https://manzanabasket.com', 'https://www.manzanabasket.com', 'https://manzana-nba-sitio.vercel.app'];
const MAX_CUERPO = 4096, MAX_TEXTO = 600, MAX_CONTACTO = 80, POR_HORA = 5;
const TIPOS = { idea: '💡 IDEA', error: '🐞 ERROR', otro: '💬 OTRO' };

function cors(origen) {
  return { 'Access-Control-Allow-Origin': origen, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '86400', 'Vary': 'Origin' };
}
const resp = (obj, status, h) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...h } });
// Texto limpio: sin caracteres de control, espacios repetidos recortados y largo máximo
const limpio = (v, max, lineas) => {
  let s = String(v == null ? '' : v).normalize('NFC').replace(lineas ? /[\u0000-\u0009\u000B-\u001F\u007F]/g : /[\u0000-\u001F\u007F]/g, ' ');
  s = s.replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  return s.length > max ? s.slice(0, max) : s;
};
async function resumen(txt) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
  return [...new Uint8Array(b)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
}

import { anotarError } from './visitas.js';

export async function manejarSugerencias(request, env) {
  const origen = request.headers.get('Origin') || '';
  const h = ORIGENES.includes(origen) ? cors(origen) : {};
  if (request.method === 'OPTIONS') return new Response(null, { status: ORIGENES.includes(origen) ? 204 : 403, headers: h });
  if (request.method !== 'POST') return resp({ ok: false, error: 'metodo' }, 405, h);
  if (!ORIGENES.includes(origen)) return resp({ ok: false, error: 'origen' }, 403, h);
  if (!env.SUG_BOT_TOKEN || !env.SUG_CHAT_ID) return resp({ ok: false, error: 'sin-servicio' }, 503, h);
  if (Number(request.headers.get('content-length') || 0) > MAX_CUERPO) return resp({ ok: false, error: 'grande' }, 413, h);
  let d;
  try { const t = await request.text(); if (t.length > MAX_CUERPO) return resp({ ok: false, error: 'grande' }, 413, h); d = JSON.parse(t); } catch (_) { return resp({ ok: false, error: 'json' }, 400, h); }
  if (!d || typeof d !== 'object') return resp({ ok: false, error: 'datos' }, 400, h);
  // Campo trampa: las personas no lo ven; los robots lo llenan. Se responde «ok» para no darles pistas.
  if (d.web) return resp({ ok: true }, 200, h);
  const tipo = TIPOS[d.tipo] ? d.tipo : 'otro';
  const texto = limpio(d.texto, MAX_TEXTO, true), contacto = limpio(d.contacto, MAX_CONTACTO, false);
  if (texto.length < 3) return resp({ ok: false, error: 'corto' }, 400, h);
  const c = d.ctx && typeof d.ctx === 'object' ? d.ctx : {};
  const ver = limpio(c.v, 12), sec = limpio(c.sec, 80), disp = c.disp === 'pc' ? 'Computador' : 'Celular', zona = limpio(c.tz, 40);

  // Límite por hora
  if (env.AVISOS) {
    const ip = request.headers.get('CF-Connecting-IP') || 'x';
    const k = `sug:${await resumen(ip + ':' + Math.floor(Date.now() / 3600e3))}`;
    const n = Number((await env.AVISOS.get(k)) || 0);
    if (n >= POR_HORA) return resp({ ok: false, error: 'limite' }, 429, h);
    await env.AVISOS.put(k, String(n + 1), { expirationTtl: 3700 });
  }

  const pie = [disp, ver, sec, zona].filter(Boolean).join(' · ');
  const msg = `${TIPOS[tipo]} · Manzana NBA\n\n${texto}\n\n${contacto ? `👤 ${contacto}\n` : '👤 (sin contacto)\n'}📱 ${pie}`;
  const r = await fetch(`https://api.telegram.org/bot${env.SUG_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.SUG_CHAT_ID, text: msg, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(8000),
  });
  // v273: el reporte de error también queda anotado (solo «reporte de usuario» y la sección; ni el texto ni el contacto)
  if (tipo === 'error') { try { await anotarError(env, `reporte de usuario · ${sec || 'sin sección'}`); } catch (e) { /* el reporte ya llegó a Telegram */ } }
  if (!r.ok) return resp({ ok: false, error: 'envio' }, 502, h);
  return resp({ ok: true }, 200, h);
}

// v264: avisos internos para Camilo (el verificador diario de datos de GitHub Actions). Llegan al mismo chat del bot de Sugerencias.
// POST /api/aviso-admin con «Authorization: Bearer ENVIO_TOKEN» y {"texto": "..."}. Sin el token correcto no se envía nada.
async function igualesSug(a, b) {
  const h = async (x) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(x)));
  const [x, y] = await Promise.all([h(a), h(b)]); let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0;
}
export async function manejarAvisoAdmin(request, env) {
  if (request.method !== 'POST') return resp({ ok: false, error: 'metodo' }, 405, {});
  const tok = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  if (!env.ENVIO_TOKEN || !tok || !(await igualesSug(tok, env.ENVIO_TOKEN))) return resp({ ok: false, error: 'token' }, 401, {});
  if (!env.SUG_BOT_TOKEN || !env.SUG_CHAT_ID) return resp({ ok: false, error: 'sin-servicio' }, 503, {});
  let d; try { const t = await request.text(); if (t.length > 8000) return resp({ ok: false, error: 'grande' }, 413, {}); d = JSON.parse(t); } catch (_) { return resp({ ok: false, error: 'json' }, 400, {}); }
  const texto = limpio(d.texto, 3800, true);
  if (texto.length < 3) return resp({ ok: false, error: 'corto' }, 400, {});
  const r = await fetch(`https://api.telegram.org/bot${env.SUG_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.SUG_CHAT_ID, text: texto, disable_web_page_preview: true }),
  });
  return resp({ ok: r.ok }, r.ok ? 200 : 502, {});
}
