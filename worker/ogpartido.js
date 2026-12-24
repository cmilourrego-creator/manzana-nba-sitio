// Vista previa de partidos al compartir manzanabasket.com/?partido=<id> (WhatsApp, X, Telegram…).
// Las imágenes (final y previa, 1200×630) las hace el bot og/partidos.mjs (GitHub Actions) y las sube aquí;
// se guardan en el KV AVISOS y caducan solas a los 30 días. El título se arma en el momento con ESPN.
// Si algo falla, el worker sirve la página normal con la imagen general (nada se rompe).
const SITIO = 'https://manzanabasket.com';
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=';
const TIPOS = ['final', 'previa'];
const DIAS30 = 30 * 24 * 3600;
const MAX_IMG = 400 * 1024;
const enc = new TextEncoder();
async function iguales(a, b) {
  const h = async (x) => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(x)));
  const [x, y] = await Promise.all([h(a), h(b)]); let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0;
}
const json = (o, st = 200) => new Response(JSON.stringify(o), { status: st, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const RUTA = /^\/(?:api\/)?og\/p\/(\d{6,12})-(final|previa)\.jpg$/;

// /og/p/<id>-<tipo>.jpg (GET: la imagen) · /api/og/p/<id>-<tipo>.jpg (PUT: la sube el bot) · /api/og/estado?ids=a,b (qué hay)
export async function manejarOgPartido(request, env, url) {
  if (!env.AVISOS) return json({ ok: false, error: 'sin-configurar' }, 503);
  if (url.pathname === '/api/og/estado') {
    const ids = String(url.searchParams.get('ids') || '').split(',').filter((x) => /^\d{6,12}$/.test(x)).slice(0, 60);
    const out = {};
    await Promise.all(ids.map(async (id) => { const v = await env.AVISOS.get('og:pi:' + id); if (v) out[id] = v; }));
    return json({ ok: true, hay: out });
  }
  const m = RUTA.exec(url.pathname);
  if (!m) return json({ ok: false, error: 'ruta' }, 404);
  const [, id, tipo] = m;
  if (url.pathname.startsWith('/api/')) {
    if (request.method !== 'PUT') return json({ ok: false, error: 'metodo' }, 405);
    const tok = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
    if (!env.ENVIO_TOKEN || !tok || !(await iguales(tok, env.ENVIO_TOKEN))) return json({ ok: false, error: 'token' }, 401);
    const buf = await request.arrayBuffer(), b = new Uint8Array(buf);
    if (buf.byteLength < 2000 || buf.byteLength > MAX_IMG || b[0] !== 0xff || b[1] !== 0xd8) return json({ ok: false, error: 'imagen' }, 400);
    await env.AVISOS.put(`og:p:${id}:${tipo}`, buf, { expirationTtl: DIAS30 });
    // Índice corto: «final» manda sobre «previa»
    const antes = await env.AVISOS.get('og:pi:' + id);
    if (tipo === 'final' || antes !== 'final') await env.AVISOS.put('og:pi:' + id, tipo, { expirationTtl: DIAS30 });
    return json({ ok: true, id, tipo, bytes: buf.byteLength });
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return json({ ok: false, error: 'metodo' }, 405);
  const img = await env.AVISOS.get(`og:p:${id}:${tipo}`, 'arrayBuffer');
  if (!img) return new Response('No existe', { status: 404, headers: { 'Cache-Control': 'no-store' } });
  return new Response(request.method === 'HEAD' ? null : img, { headers: { 'Content-Type': 'image/jpeg', 'Content-Length': String(img.byteLength), 'Cache-Control': `public, max-age=${tipo === 'final' ? 604800 : 3600}` } });
}

// Estado del partido en español, como en la página: «Q3 5:12», «TE 1:10», «Medio tiempo»
function estadoEs(st) {
  const n = st?.type?.name || '', p = Number(st?.period) || 0, reloj = st?.displayClock || '';
  if (n === 'STATUS_HALFTIME') return 'Medio tiempo';
  const q = p > 4 ? (p > 5 ? `TE${p - 4}` : 'TE') : `Q${p || 1}`;
  if (n === 'STATUS_END_PERIOD') return `Fin ${q}`;
  return `${q} ${reloj}`.trim();
}
function horaChile(iso) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false })
    .formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${(p.weekday || '').replace('.', '')} ${p.day} ${(p.month || '').replace('.', '')} · ${p.hour}:${p.minute} (Chile)`;
}

// Título, descripción e imagen para ?partido=<id>. null si no se pudo (se sirve la página normal).
export async function datosPartido(env, url) {
  const id = (String(url.searchParams.get('partido') || '').match(/^\d{6,12}/) || [])[0];
  if (!id) return null;
  const [r, hay] = await Promise.all([
    fetch(ESPN + id, { cf: { cacheTtl: 20, cacheEverything: true }, signal: AbortSignal.timeout(3000) }),
    env.AVISOS ? env.AVISOS.get('og:pi:' + id) : null,
  ]);
  if (!r.ok) return null;
  const d = await r.json(), c = d?.header?.competitions?.[0];
  const A = c?.competitors?.find((x) => x.homeAway === 'away'), H = c?.competitors?.find((x) => x.homeAway === 'home');
  if (!A || !H) return null;
  const nom = (t) => t.team?.shortDisplayName || t.team?.name || t.team?.abbreviation || '';
  const st = c.status || {}, estado = st.type?.state;
  const lider = () => (d.leaders || []).map((l) => l.leaders?.find((x) => x.name === 'points')?.leaders?.[0]).filter(Boolean)
    .sort((a, b) => Number(b.displayValue) - Number(a.displayValue))[0];
  let titulo, desc, img = null, alt;
  if (estado === 'post' && st.type?.completed) {
    titulo = `${nom(A)} ${A.score}-${H.score} ${nom(H)} · Final`;
    const l = lider();
    desc = `${l ? `Máximo anotador: ${l.athlete?.displayName} (${l.displayValue} PTS). ` : ''}Boxscore, jugadas y estadísticas en español en Manzana NBA.`;
    if (hay === 'final') img = `${SITIO}/og/p/${id}-final.jpg`;
    alt = `${nom(A)} ${A.score}-${H.score} ${nom(H)}, resultado final`;
  } else if (estado === 'in') {
    titulo = `EN VIVO · ${estadoEs(st)} · ${nom(A)} ${A.score}-${H.score} ${nom(H)}`;
    desc = 'Boxscore en vivo, jugadas y estadísticas en español en Manzana NBA.';
    if (hay) img = `${SITIO}/og/p/${id}-previa.jpg`;
    alt = `${nom(A)} vs ${nom(H)} en Manzana NBA`;
  } else if (estado === 'pre') {
    titulo = `${nom(A)} vs ${nom(H)} · ${horaChile(c.date)}`;
    desc = 'Previa del partido: cara a cara, lesiones y quintetos en español en Manzana NBA.';
    if (hay) img = `${SITIO}/og/p/${id}-previa.jpg`;
    alt = `Previa ${nom(A)} vs ${nom(H)} en Manzana NBA`;
  } else return null;
  return { titulo, desc, img, alt };
}
