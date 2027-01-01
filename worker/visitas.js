// v267: visitas propias (anónimas, sin cookies), resumen diario por Telegram y guardia de fallas.
//  - POST /api/visita: la página avisa 1 vez por sesión (y qué secciones usa, y errores). Se guarda en D1 (binding VOTOS)
//    con un número al azar del teléfono (mz_disp), país (de Cloudflare) y si es celular. Nada de IP ni datos personales.
//  - Resumen: todos los días ~10:40 (Chile) llega al chat del bot de Sugerencias con las visitas de ayer y el canal de Telegram.
//  - Guardia: cada 10 min revisa página, ESPN, datos de NBA.com, lesiones, avisos y errores de la página.
//    Si algo falla avisa UNA vez al mismo chat y otra vez cuando se arregla. El estado queda en KV (cfg:guardia).
//  - POST /api/visitas-admin (Bearer ENVIO_TOKEN): ?ver=1 muestra el resumen sin enviarlo; ?enviar=1 lo envía ahora.

const SITIO = 'https://manzanabasket.com';
const DATOS = 'https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-datos/main/';
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/';
const CANALES = [['canal', 'manzana_nba_reportinjury', 'Canal de Telegram'], ['comunidad', 'manzana_nba_comunidad', 'Comunidad']];
const SECCIONES = { ficha: 'Fichas de jugador', partido: 'Partidos', lesiones: 'Lesiones', destacados: 'Destacados', lideres: 'Líderes',
  misequipos: 'Mis equipos', analizador: 'Analizador', comparador: 'Comparador', posiciones: 'Posiciones', calientes: 'Calientes',
  totales: 'Totales', descarga: 'Descargas de imagen', sincomp: 'Sin compañero',
  dobles: 'Dobles-dobles', ataque: 'Ataque y defensa', novatos: 'Carrera al Novato' };
const ENTRADAS = ['inicio', 'jugador', 'partido', 'comparar'];

export const diaCL = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date(ms));
const horaCL = (ms) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Santiago', hour: '2-digit', hour12: false }).format(new Date(ms))) % 24;
const minCL = (ms) => new Date(ms).getUTCMinutes();
const resp = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const leerKV = async (env, k, def) => { try { const v = await env.AVISOS.get(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } };
const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

let tablasOk = false;
export async function tablas(env) {
  if (tablasOk) return;
  await env.VOTOS.batch([
    env.VOTOS.prepare('CREATE TABLE IF NOT EXISTS visitas (dia TEXT NOT NULL, disp TEXT NOT NULL, pais TEXT, movil INTEGER, app INTEGER, entrada TEXT, nueva INTEGER, n INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (dia, disp))'),
    env.VOTOS.prepare('CREATE TABLE IF NOT EXISTS usos (dia TEXT NOT NULL, disp TEXT NOT NULL, sec TEXT NOT NULL, PRIMARY KEY (dia, disp, sec))'),
    env.VOTOS.prepare('CREATE TABLE IF NOT EXISTS errores (hora TEXT NOT NULL, msg TEXT NOT NULL, n INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (hora, msg))'),
  ]);
  tablasOk = true;
}

// v273: un error queda anotado por hora (Chile). Lo usan la página (fallas y «no cargó») y los reportes de error de la gente.
const horaTx = (ms) => diaCL(ms) + ' ' + String(horaCL(ms)).padStart(2, '0');
export async function anotarError(env, msg, ahora = Date.now()) {
  if (!env.VOTOS) return;
  await tablas(env);
  await env.VOTOS.prepare('INSERT INTO errores (hora, msg, n) VALUES (?, ?, 1) ON CONFLICT (hora, msg) DO UPDATE SET n = n + 1').bind(horaTx(ahora), String(msg).slice(0, 120)).run();
}
// v273: errores de las últimas 24 h (para la revisión de cada 3 h: antes no los miraba)
export async function errores24(env, ahora = Date.now()) {
  if (!env.VOTOS) return null;
  try {
    await tablas(env);
    const r = await env.VOTOS.prepare('SELECT msg, SUM(n) AS n FROM errores WHERE hora >= ? GROUP BY msg ORDER BY n DESC LIMIT 8').bind(horaTx(ahora - 864e5)).all();
    return r.results || [];
  } catch (e) { return null; }
}

// ---------- POST /api/visita ----------
export async function manejarVisita(request, env, ahora = Date.now()) {
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  const ori = request.headers.get('origin') || request.headers.get('referer') || '';
  if (!/^https:\/\/(www\.)?manzanabasket\.com(\/|$)/.test(ori)) return new Response(null, { status: 403 });
  if (!env.VOTOS) return new Response(null, { status: 503 });
  const txt = await request.text();
  if (txt.length > 600) return new Response(null, { status: 413 });
  let b; try { b = JSON.parse(txt); } catch (e) { return new Response(null, { status: 400 }); }
  const d = String(b.d || '');
  if (!/^[A-Za-z0-9_-]{16,40}$/.test(d)) return new Response(null, { status: 400 });
  await tablas(env);
  const dia = diaCL(ahora);
  if (b.e !== undefined) {
    const ua = request.headers.get('user-agent') || '';
    const pais = String(request.cf?.country || '').slice(0, 2).toUpperCase() || null;
    const movil = /Mobi|Android|iPhone|iPad/i.test(ua) ? 1 : 0;
    const entrada = ENTRADAS.includes(b.e) ? b.e : 'inicio';
    await env.VOTOS.prepare('INSERT INTO visitas (dia, disp, pais, movil, app, entrada, nueva, n) VALUES (?, ?, ?, ?, ?, ?, ?, 1) ON CONFLICT (dia, disp) DO UPDATE SET n = n + 1, app = MAX(app, excluded.app)')
      .bind(dia, d, pais, movil, b.app ? 1 : 0, entrada, b.nv ? 1 : 0).run();
  } else if (b.s !== undefined) {
    if (!SECCIONES[b.s]) return new Response(null, { status: 400 });
    await env.VOTOS.prepare('INSERT OR IGNORE INTO usos (dia, disp, sec) VALUES (?, ?, ?)').bind(dia, d, b.s).run();
  } else if (b.err !== undefined) {
    let msg = String(b.err).replace(/\s+/g, ' ').trim().slice(0, 120);
    if (msg.length < 3) return new Response(null, { status: 400 });
    // v279: en fallas de red se anota el país (de Cloudflare), para ver si es una compañía de internet de un país
    const pais = String(request.cf?.country || '').slice(0, 2).toUpperCase();
    if (pais && /^(red:|no cargó|partido: sin conexión)/.test(msg)) msg = msg + ' · ' + pais;
    await anotarError(env, msg, ahora);
  } else return new Response(null, { status: 400 });
  return new Response(null, { status: 204 });
}

// ---------- Telegram ----------
async function aTelegram(env, texto, f = fetch) {
  if (!env.SUG_BOT_TOKEN || !env.SUG_CHAT_ID) return false;
  const r = await f(`https://api.telegram.org/bot${env.SUG_BOT_TOKEN}/sendMessage`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: env.SUG_CHAT_ID, text: texto.slice(0, 3900), disable_web_page_preview: true }),
    signal: AbortSignal.timeout(8000),
  });
  return r.ok;
}
// Suscriptores de un canal o grupo público: la página t.me/<nombre> dice «1 234 subscribers» o «210 members».
export function leerSuscriptores(html) {
  const m = /tgme_page_extra[^>]*>\s*([\d][\d\s.,\u00a0\u202f]*)\s*(subscribers?|members?|suscriptores|miembros)/i.exec(String(html || ''));
  return m ? Number(m[1].replace(/[^\d]/g, '')) : null;
}
async function suscriptores(f) {
  const out = {};
  for (const [k, u] of CANALES) {
    try { const r = await f(`https://t.me/${u}`, { signal: AbortSignal.timeout(8000), headers: { 'user-agent': 'Mozilla/5.0 (compatible; ManzanaNBA)' } }); out[k] = r.ok ? leerSuscriptores(await r.text()) : null; } catch (e) { out[k] = null; }
  }
  return out;
}

// ---------- Avisos de equipos (v281) ----------
// Cuenta los teléfonos con avisos activados leyendo solo la lista de claves s:… de KV (los equipos van en la metadata),
// sin abrir ninguna suscripción. 1 lectura de lista cada 1000 teléfonos.
export async function contarAvisos(env, maxPaginas = 10) {
  if (!env.AVISOS) return null;
  let cursor, total = 0; const porEq = {};
  for (let i = 0; i < maxPaginas; i++) {
    const l = await env.AVISOS.list({ prefix: 's:', limit: 1000, cursor });
    for (const k of l.keys) { total++; for (const e of (k.metadata && k.metadata.eq) || []) porEq[e] = (porEq[e] || 0) + 1; }
    if (l.list_complete || !l.cursor) break;
    cursor = l.cursor;
  }
  const equipos = Object.entries(porEq).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([eq, n]) => ({ eq, n }));
  return { dispositivos: total, equipos };
}

// ---------- Resumen diario ----------
export async function datosDia(env, dia) {
  await tablas(env);
  const q = (sql, ...a) => env.VOTOS.prepare(sql).bind(...a);
  const [tot, paises, usos, errs] = await env.VOTOS.batch([
    q('SELECT COUNT(*) AS personas, COALESCE(SUM(n), 0) AS visitas, COALESCE(SUM(nueva), 0) AS nuevas, COALESCE(SUM(movil), 0) AS movil, COALESCE(SUM(app), 0) AS app FROM visitas WHERE dia = ?', dia),
    q("SELECT COALESCE(pais, '?') AS pais, COUNT(*) AS n FROM visitas WHERE dia = ? GROUP BY pais ORDER BY n DESC LIMIT 4", dia),
    q('SELECT sec, COUNT(*) AS n FROM usos WHERE dia = ? GROUP BY sec ORDER BY n DESC LIMIT 5', dia),
    // v290: hasta 15 (antes 3): los rescates «red:» ocupaban los 3 lugares y escondían fallas reales con pocas personas
    q('SELECT msg, SUM(n) AS n FROM errores WHERE hora LIKE ? GROUP BY msg ORDER BY n DESC LIMIT 15', dia + '%'),
  ]);
  return { dia, ...(tot.results[0] || { personas: 0, visitas: 0, nuevas: 0, movil: 0, app: 0 }), paises: paises.results, usos: usos.results, errores: errs.results };
}
const nombrePais = (c) => { if (!c || c === '?' || c === 'XX' || c === 'T1') return 'otro'; try { return new Intl.DisplayNames(['es'], { type: 'region' }).of(c) || c; } catch (e) { return c; } };
const variacion = (a, b) => (b ? `${a >= b ? '+' : '−'}${Math.abs(Math.round(((a - b) / b) * 100))} %` : '');
const fechaLarga = (dia) => new Date(dia + 'T15:00:00Z').toLocaleDateString('es-CL', { timeZone: 'America/Santiago', weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '');

// v290: cuánto del plan gratis de Cloudflare se usa (pedido de Camilo: avisar al pasar el 50 %).
// Base D1: tamaño exacto (meta.size_after). Pedidos y escrituras del día: ESTIMADOS con las visitas de ayer (Cloudflare no
// entrega el conteo al programa sin otra clave): cada visita ≈ 8 pedidos al servidor; cada rescate ≈ 3; relojes y bots ≈ 1000.
// Escrituras: visitas + secciones + errores ×2 + votos + ~1800 de las copias de ESPN del reloj de 5 min; todo ×1,5 por si acaso.
export const PLAN_GRATIS = { baseMB: 500, pedidos: 100000, escrituras: 100000 };
export async function usoPlan(env, ahora = Date.now()) {
  const dia = diaCL(ahora - 864e5);
  const q = (sql, ...a) => env.VOTOS.prepare(sql).bind(...a);
  const [t, v, u, e, w] = await env.VOTOS.batch([
    q('SELECT 1 AS x'),
    q('SELECT COALESCE(SUM(n), 0) AS n FROM visitas WHERE dia = ?', dia),
    q('SELECT COUNT(*) AS n FROM usos WHERE dia = ?', dia),
    q('SELECT COALESCE(SUM(n), 0) AS n FROM errores WHERE hora LIKE ?', dia + '%'),
    q('SELECT COUNT(*) AS n FROM votos WHERE t >= ? AND t < ?', Date.parse(dia + 'T03:00:00Z'), Date.parse(dia + 'T03:00:00Z') + 864e5),
  ]);
  const n = (r) => Number(r?.results?.[0]?.n) || 0;
  const V = n(v), U = n(u), E = n(e), W = n(w);
  const baseMB = Math.round((Number(t?.meta?.size_after) || 0) / 1048576);
  const pedidos = Math.round(V * 8 + E * 3 + 1000), escrituras = Math.round((V + U + 2 * E + W + 1800) * 1.5);
  const pct = (x, lim) => Math.round((x / lim) * 100);
  const p = { base: pct(baseMB, PLAN_GRATIS.baseMB), pedidos: pct(pedidos, PLAN_GRATIS.pedidos), escrituras: pct(escrituras, PLAN_GRATIS.escrituras) };
  return { dia, baseMB, pedidos, escrituras, pct: p, maximo: Math.max(p.base, p.pedidos, p.escrituras) };
}
function lineaPlan(u) {
  return `${u.maximo >= 50 ? '🚨' : '💾'} Plan gratis de Cloudflare: base ${miles(u.baseMB)} de 500 MB (${u.pct.base} %) · pedidos ~${miles(u.pedidos)} de 100.000 al día (${u.pct.pedidos} %) · escrituras ~${miles(u.escrituras)} de 100.000 (${u.pct.escrituras} %)`;
}

export async function armarResumen(env, ahora = Date.now(), f = fetch) {
  const ayer = diaCL(ahora - 864e5), antes = diaCL(ahora - 2 * 864e5), semana = diaCL(ahora - 8 * 864e5);
  const [a, b, c] = [await datosDia(env, ayer), await datosDia(env, antes), await datosDia(env, semana)];
  const tg = await suscriptores(f), tgPrev = await leerKV(env, 'cfg:tg-prev', {});
  const L = [`📊 Manzana NBA · visitas del ${fechaLarga(ayer)}`, ''];
  const comp = [variacion(a.personas, b.personas) && `${variacion(a.personas, b.personas)} vs. día anterior`, variacion(a.personas, c.personas) && `${variacion(a.personas, c.personas)} vs. hace una semana`].filter(Boolean);
  L.push(`👥 ${miles(a.personas)} personas${comp.length ? ` (${comp.join(' · ')})` : ''}`);
  L.push(`🔁 ${miles(a.visitas)} visitas · 🆕 ${miles(a.nuevas)} por primera vez`);
  if (a.personas) {
    L.push(`📱 Celular ${pct(a.movil, a.personas)} % · 📲 Con la app instalada ${pct(a.app, a.personas)} %`);
    const otros = a.personas - a.paises.reduce((s, p) => s + p.n, 0);
    L.push('🌎 ' + a.paises.map((p) => `${nombrePais(p.pais)} ${pct(p.n, a.personas)} %`).join(' · ') + (otros > 0 ? ` · otros ${pct(otros, a.personas)} %` : ''));
    if (a.usos.length) L.push('🏀 Lo más usado: ' + a.usos.map((u) => `${SECCIONES[u.sec] || u.sec} ${miles(u.n)}`).join(' · '));
  }
  const tgTx = CANALES.map(([k, , nom]) => { if (tg[k] == null) return null; const d = tgPrev[k] != null ? tg[k] - tgPrev[k] : null; return `${nom}: ${miles(tg[k])}${d ? ` (${d > 0 ? '+' : '−'}${miles(Math.abs(d))} desde el último resumen)` : ''}`; }).filter(Boolean);
  if (tgTx.length) L.push('✈️ ' + tgTx.join(' · '));
  // v281: teléfonos con avisos de equipos activados (y cambio desde el último resumen)
  let av = null;
  try { av = await contarAvisos(env); } catch (e) { /* sin el dato */ }
  if (av) {
    const prev = (await leerKV(env, 'cfg:avisos-prev', {})).dispositivos, dif = prev != null ? av.dispositivos - prev : 0;
    L.push(`🔔 Avisos de equipos: ${miles(av.dispositivos)} ${av.dispositivos === 1 ? 'teléfono' : 'teléfonos'}${dif ? ` (${dif > 0 ? '+' : '−'}${miles(Math.abs(dif))} desde el último resumen)` : ''}`
      + (av.equipos.length ? ' · más seguidos: ' + av.equipos.map((x) => `${x.eq.toUpperCase()} ${x.n}`).join(' · ') : ''));
  }
  // v290: los «red: …» son rescates del respaldo de ESPN (la persona vio todo bien), no fallas: van aparte y con ✅
  const resc = a.errores.filter((e) => /^red:/.test(e.msg)), fallas = a.errores.filter((e) => !/^red:/.test(e.msg));
  const nFal = fallas.reduce((s, e) => s + e.n, 0), nRes = resc.reduce((s, e) => s + e.n, 0);
  const porPais = {}; resc.forEach((e) => { const k = (/·\s*([A-Z]{2})\s*$/.exec(e.msg) || [])[1] || '?'; porPais[k] = (porPais[k] || 0) + e.n; });
  const paisesRes = Object.entries(porPais).sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, n]) => `${k === '?' ? 'otros' : nombrePais(k)} ${miles(n)}`).join(' · ');
  L.push(nFal ? `⚠️ Fallas en la página: ${miles(nFal)} (${fallas.map((e) => `${e.msg} ×${e.n}`).join('; ').slice(0, 300)})` : '✅ Sin fallas en la página');
  if (nRes) L.push(`✅ Rescates del respaldo de ESPN: ${miles(nRes)} (${paisesRes}). Esas personas vieron todo bien.`);
  let plan = null;
  try { plan = await usoPlan(env, ahora); L.push(lineaPlan(plan)); } catch (e) { /* sin el dato */ }
  L.push('', 'Personas = teléfonos o computadores distintos (sin cookies ni datos personales).');
  return { texto: L.join('\n'), ayer: a, tg, av, plan };
}

// Llamado por el cron cada 5 min: envía el resumen una vez al día, a partir de las 10:40 de Chile.
export async function resumenDiario(env, ahora = Date.now(), f = fetch, forzar = false) {
  if (!env.VOTOS || !env.AVISOS) return null;
  const hoy = diaCL(ahora);
  if (!forzar && (horaCL(ahora) < 10 || (horaCL(ahora) === 10 && minCL(ahora) < 40))) return null;
  if (!forzar && (await env.AVISOS.get('cfg:resumen-dia')) === hoy) return null;
  const r = await armarResumen(env, ahora, f);
  const ok = await aTelegram(env, r.texto, f);
  // v290: aviso aparte si algo del plan gratis pasó el 50 % (una vez al día, con el resumen)
  if (ok && r.plan && r.plan.maximo >= 50 && !forzar) {
    const cual = Object.entries({ 'el espacio de la base': r.plan.pct.base, 'los pedidos del día (estimado)': r.plan.pct.pedidos, 'las escrituras del día (estimado)': r.plan.pct.escrituras }).filter(([, x]) => x >= 50).map(([k, x]) => `${k} ${x} %`).join(', ');
    await aTelegram(env, `🚨 Manzana NBA · plan gratis de Cloudflare\n\nYa se usa más de la mitad: ${cual}.\n\nHay margen, pero conviene decidir: pasar al plan de 5 USD (Workers Paid) o pedirle a Claude Code que reduzca el uso.`, f).catch(() => false);
  }
  if (ok) {
    if (!forzar) await env.AVISOS.put('cfg:resumen-dia', hoy);   // un envío a mano no reemplaza al de las 10:40
    await env.AVISOS.put('cfg:visitas-ayer', JSON.stringify({ dia: r.ayer.dia, personas: r.ayer.personas, visitas: r.ayer.visitas, canal: r.tg.canal }));
    if (Object.values(r.tg).some((v) => v != null)) await env.AVISOS.put('cfg:tg-prev', JSON.stringify(r.tg));
    if (r.av && !forzar) await env.AVISOS.put('cfg:avisos-prev', JSON.stringify({ dispositivos: r.av.dispositivos }));
    // Se guardan 400 días de visitas; los errores, 30 días
    if (!forzar) await env.VOTOS.batch([env.VOTOS.prepare('DELETE FROM visitas WHERE dia < ?').bind(diaCL(ahora - 400 * 864e5)),
      env.VOTOS.prepare('DELETE FROM usos WHERE dia < ?').bind(diaCL(ahora - 400 * 864e5)), env.VOTOS.prepare('DELETE FROM errores WHERE hora < ?').bind(diaCL(ahora - 30 * 864e5))]).catch(() => {});
  }
  return { enviado: ok, texto: r.texto };
}

// ---------- v295: resumen semanal (los lunes, después del diario) ----------
// Semana de lunes a domingo (hora de Chile). Personas = teléfonos distintos en la semana (no la suma de los días).
const NUEVAS = [['novatos', 'Carrera al Novato'], ['ataque', 'Ataque y defensa'], ['dobles', 'Dobles-dobles']];
const sumaDia = (dia, n) => { const d = new Date(dia + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
export function semanaPasada(ahora = Date.now()) {
  const hoy = diaCL(ahora), dow = new Date(hoy + 'T12:00:00Z').getUTCDay();   // 0 = domingo
  const lunes = sumaDia(hoy, -((dow + 6) % 7) - 7);
  return { desde: lunes, hasta: sumaDia(lunes, 6), prevDesde: sumaDia(lunes, -7), prevHasta: sumaDia(lunes, -1) };
}
export async function datosSemana(env, desde, hasta) {
  await tablas(env);
  const q = (sql, ...a) => env.VOTOS.prepare(sql).bind(...a);
  const [tot, dias, usos, errs] = await env.VOTOS.batch([
    q('SELECT COUNT(DISTINCT disp) AS personas, COALESCE(SUM(n), 0) AS visitas, COALESCE(SUM(nueva), 0) AS nuevas, COUNT(DISTINCT CASE WHEN app = 1 THEN disp END) AS app FROM visitas WHERE dia BETWEEN ? AND ?', desde, hasta),
    q('SELECT dia, COUNT(*) AS n FROM visitas WHERE dia BETWEEN ? AND ? GROUP BY dia ORDER BY dia', desde, hasta),
    q('SELECT sec, COUNT(DISTINCT disp) AS n FROM usos WHERE dia BETWEEN ? AND ? GROUP BY sec ORDER BY n DESC', desde, hasta),
    q("SELECT CASE WHEN msg LIKE 'red:%' THEN 'res' ELSE 'fal' END AS k, COALESCE(SUM(n), 0) AS n FROM errores WHERE hora >= ? AND hora < ? GROUP BY k", desde, sumaDia(hasta, 1)),
  ]);
  const t = tot.results[0] || {}, e = Object.fromEntries((errs.results || []).map((x) => [x.k, x.n]));
  return { desde, hasta, personas: t.personas || 0, visitas: t.visitas || 0, nuevas: t.nuevas || 0, app: t.app || 0, dias: dias.results || [],
    usos: Object.fromEntries((usos.results || []).map((x) => [x.sec, x.n])), rescates: e.res || 0, fallas: e.fal || 0 };
}
export async function armarSemanal(env, ahora = Date.now(), f = fetch) {
  const w = semanaPasada(ahora);
  const a = await datosSemana(env, w.desde, w.hasta), b = await datosSemana(env, w.prevDesde, w.prevHasta);
  const cmp = (x, y) => (y ? ` (${variacion(x, y)} vs. semana anterior)` : '');
  const L = [`📅 Manzana NBA · semana del ${fechaLarga(w.desde)} al ${fechaLarga(w.hasta)}`, ''];
  L.push(`👥 ${miles(a.personas)} personas distintas${cmp(a.personas, b.personas)}`);
  L.push(`🔁 ${miles(a.visitas)} visitas · 🆕 ${miles(a.nuevas)} por primera vez · 📲 ${pct(a.app, a.personas)} % con la app instalada`);
  if (a.dias.length) {
    const prom = a.dias.reduce((s, d) => s + d.n, 0) / a.dias.length, mejor = a.dias.slice().sort((x, y) => y.n - x.n)[0];
    L.push(`📈 Promedio ${miles(prom)} personas al día · mejor día: ${fechaLarga(mejor.dia)} (${miles(mejor.n)})${a.dias.length < 7 ? ` · hay datos de ${a.dias.length} de los 7 días` : ''}`);
  }
  const top = Object.entries(a.usos).sort((x, y) => y[1] - x[1]).slice(0, 6);
  if (top.length) L.push('🏀 Lo más usado (personas): ' + top.map(([k, n]) => `${SECCIONES[k] || k} ${miles(n)}${b.usos[k] ? ` (${variacion(n, b.usos[k])})` : ''}`).join(' · '));
  L.push('✨ Lo nuevo: ' + NUEVAS.map(([k, nom]) => `${nom} ${miles(a.usos[k] || 0)}${b.usos[k] ? ` (antes ${miles(b.usos[k])})` : ''}`).join(' · '));
  L.push(`✅ Rescates del respaldo de ESPN: ${miles(a.rescates)}${b.rescates ? ` (antes ${miles(b.rescates)})` : ''} · ${a.fallas ? `⚠️ fallas en la página: ${miles(a.fallas)}` : 'sin fallas en la página'}`);
  const tg = await suscriptores(f).catch(() => ({})), prev = await leerKV(env, 'cfg:tg-sem', {});
  const tgTx = CANALES.map(([k, , nom]) => { if (tg[k] == null) return null; const d = prev[k] != null ? tg[k] - prev[k] : null; return `${nom}: ${miles(tg[k])}${d ? ` (${d > 0 ? '+' : '−'}${miles(Math.abs(d))} en la semana)` : ''}`; }).filter(Boolean);
  if (tgTx.length) L.push('✈️ ' + tgTx.join(' · '));
  L.push('', 'Personas = teléfonos o computadores distintos en toda la semana (sin cookies ni datos personales).');
  return { texto: L.join('\n'), semana: a, antes: b, tg };
}
// Llamado por el cron cada 5 min (después del diario): los lunes desde las 10:45 de Chile, una vez.
export async function resumenSemanal(env, ahora = Date.now(), f = fetch, forzar = false) {
  if (!env.VOTOS || !env.AVISOS) return null;
  const w = semanaPasada(ahora);
  if (!forzar) {
    if (new Date(diaCL(ahora) + 'T12:00:00Z').getUTCDay() !== 1) return null;
    if (horaCL(ahora) < 10 || (horaCL(ahora) === 10 && minCL(ahora) < 45)) return null;
    if ((await env.AVISOS.get('cfg:resumen-sem')) === w.desde) return null;
    if ((await env.AVISOS.get('cfg:resumen-dia')) !== diaCL(ahora)) return null;   // primero sale el diario
  }
  const r = await armarSemanal(env, ahora, f);
  const ok = await aTelegram(env, r.texto, f);
  if (ok && !forzar) {
    await env.AVISOS.put('cfg:resumen-sem', w.desde);
    if (Object.values(r.tg).some((v) => v != null)) await env.AVISOS.put('cfg:tg-sem', JSON.stringify(r.tg));
  }
  return { enviado: ok, texto: r.texto };
}

// ---------- Guardia ----------
const NECESITA = { pagina: 2, espn: 2, datos: 1, lesiones: 1, avisos: 3, err: 1 };   // fallos seguidos antes de avisar
async function getJson(f, url, ms = 10000) { const r = await f(url, { signal: AbortSignal.timeout(ms), cf: { cacheTtl: 60 } }); if (!r.ok) throw new Error('respondió ' + r.status); return r.json(); }
const fechaNY = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(ms)).replace(/-/g, '');

export async function chequeos(env, ahora = Date.now(), f = fetch, todo = false) {
  const out = {};   // clave → texto del problema (null = bien). Claves ausentes = no se revisó esta vez.
  const cadaHora = todo || minCL(ahora) < 10;
  // 1. La página (archivos publicados)
  try {
    const r = await env.ASSETS.fetch(new Request(SITIO + '/'));
    const h = r.ok ? await r.text() : '';
    out.pagina = r.ok && /id="app-ver">v\d+/.test(h) ? null : `La página no carga bien (index.html respondió ${r.status})`;
  } catch (e) { out.pagina = 'La página no carga (' + e.message + ')'; }
  // 2. ESPN (marcadores)
  try { const d = await getJson(f, ESPN + 'scoreboard?dates=' + fechaNY(ahora - 4 * 36e5)); out.espn = Array.isArray(d.events) ? null : 'ESPN responde sin partidos (datos raros)'; }
  catch (e) { out.espn = 'ESPN no responde (marcadores): ' + e.message; }
  if (cadaHora) {
    // 3. Datos de NBA.com (los sube la VM ~09:00 UTC)
    try {
      const d = await getJson(f, DATOS + 'datos_nba.json');
      const h = (ahora - Date.parse(String(d.actualizado).replace(/\+00:00$/, 'Z'))) / 36e5;
      out.datos = h > 30 || isNaN(h) ? `Los datos de NBA.com no se actualizan hace ${isNaN(h) ? '¿?' : Math.round(h)} h (la VM los sube a las 06:00 de Chile)` : null;
    } catch (e) { out.datos = 'No se puede leer datos_nba.json: ' + e.message; }
    // 4. Lesiones: solo es problema si ESPN tiene reportes más nuevos que lo último del canal
    try {
      const les = await getJson(f, DATOS + 'lesiones.json');
      const g = Date.parse(les.generado), min = (ahora - g) / 6e4;
      if (min < 360) out.lesiones = null;
      else {
        const inj = await getJson(f, ESPN + 'injuries', 15000);
        let ult = 0; (inj.injuries || []).forEach((t) => (t.injuries || []).forEach((i) => { const x = Date.parse(i.date); if (x > ult) ult = x; }));
        out.lesiones = ult && (ult - g) / 6e4 >= 90 ? `lesiones.json sin cambios hace ${Math.round(min / 60)} h y ESPN tiene reportes nuevos (revisar la VM y el bot traductor)` : null;
      }
    } catch (e) { out.lesiones = 'No se puede revisar lesiones: ' + e.message; }
  }
  // 5. Revisor de avisos (cron.js)
  const u = await leerKV(env, 'cfg:ultimo', null);
  if (u) out.avisos = u.errores && u.errores.length ? 'El revisor de avisos tiene errores: ' + u.errores.join('; ').slice(0, 160) : null;
  // 6. Errores de la página: el mismo error 8 veces o más en la hora actual y la anterior
  if (env.VOTOS) {
    try {
      await tablas(env);
      const h1 = diaCL(ahora) + ' ' + String(horaCL(ahora)).padStart(2, '0'), h0 = diaCL(ahora - 36e5) + ' ' + String(horaCL(ahora - 36e5)).padStart(2, '0');
      const r = await env.VOTOS.prepare("SELECT msg, SUM(n) AS n FROM errores WHERE hora IN (?, ?) AND msg NOT LIKE 'red:%' GROUP BY msg HAVING SUM(n) >= 8 ORDER BY n DESC LIMIT 3").bind(h0, h1).all();
      out.err = r.results.length ? 'Errores repetidos en la página (última hora): ' + r.results.map((x) => `«${x.msg}» ×${x.n}`).join('; ') : null;
    } catch (e) { /* sin D1: no se revisa */ }
  }
  return out;
}

export async function vigilar(env, ahora = Date.now(), f = fetch) {
  if (!env.AVISOS || minCL(ahora) % 10 >= 5) return null;   // cada 10 min (el cron corre cada 5)
  const st = await leerKV(env, 'cfg:guardia', { p: {} }), antes = JSON.stringify(st);
  const res = await chequeos(env, ahora, f);
  const nuevos = [], resueltos = [];
  for (const [k, txt] of Object.entries(res)) {
    const e = st.p[k];
    if (txt) {
      const x = e || { desde: ahora, fallos: 0, avisado: false };
      x.fallos += 1; x.txt = txt;
      if (!x.avisado && x.fallos >= (NECESITA[k] || 1)) { x.avisado = true; nuevos.push(txt); }
      st.p[k] = x;
    } else if (e) {
      if (e.avisado) resueltos.push(`${e.txt.split(':')[0]} (duró ${Math.max(1, Math.round((ahora - e.desde) / 6e4))} min)`);
      delete st.p[k];
    }
  }
  st.t = new Date(ahora).toISOString();
  if (nuevos.length) await aTelegram(env, `🚨 Manzana NBA · algo falla\n\n${nuevos.map((t) => '• ' + t).join('\n')}\n\nTe aviso cuando se arregle. Claude también lo revisa en la próxima revisión (cada 3 h).`, f).catch(() => {});
  if (resueltos.length) await aTelegram(env, `✅ Manzana NBA · resuelto\n\n${resueltos.map((t) => '• ' + t).join('\n')}`, f).catch(() => {});
  // Se guarda solo si cambió algo de los problemas (no el reloj), para gastar pocas escrituras de KV
  const sinT = (o) => JSON.stringify({ p: o.p });
  if (sinT(st) !== sinT(JSON.parse(antes))) await env.AVISOS.put('cfg:guardia', JSON.stringify(st));
  return { res, nuevos, resueltos, st };
}

// ---------- POST /api/visitas-admin ----------
async function iguales(a, b) {
  const h = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s))));
  const [x, y] = [await h(a), await h(b)]; let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0;
}
export async function manejarVisitasAdmin(request, env, ahora = Date.now(), f = fetch) {
  if (request.method !== 'POST') return resp({ ok: false, error: 'metodo' }, 405);
  const tok = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  if (!env.ENVIO_TOKEN || !tok || !(await iguales(tok, env.ENVIO_TOKEN))) return resp({ ok: false, error: 'token' }, 401);
  if (!env.VOTOS || !env.AVISOS) return resp({ ok: false, error: 'sin-servicio' }, 503);
  const url = new URL(request.url);
  if (url.searchParams.has('semana')) return resp({ ok: true, ...(url.searchParams.has('enviar') ? await resumenSemanal(env, ahora, f, true) : { texto: (await armarSemanal(env, ahora, f)).texto }) });
  if (url.searchParams.has('enviar')) return resp({ ok: true, ...(await resumenDiario(env, ahora, f, true)) });
  if (url.searchParams.has('guardia')) return resp({ ok: true, chequeos: await chequeos(env, ahora, f, true), estado: await leerKV(env, 'cfg:guardia', null) });
  const r = await armarResumen(env, ahora, f);
  return resp({ ok: true, texto: r.texto, hoy: await datosDia(env, diaCL(ahora)) });
}
