// Vista previa al compartir enlaces de manzanabasket.com en redes (WhatsApp, X, Facebook, Telegram…)
// Solo actúa en la portada con ?j= (jugador), ?cmp= (comparación) o ?partido= (partido, worker/ogpartido.js) y solo para los lectores de vista previa de las redes.
// Todo lo demás (y cualquier error) pasa directo a los archivos del sitio, igual que antes.
import { manejarEstadoBot } from './estado-ia.js';
import { manejarEspn, guardarCopias } from './espn.js';
import { manejarAvisos } from './avisos.js';
import { manejarVotos } from './votos.js';
import { revisar } from './cron.js';
import { manejarOgPartido, datosPartido } from './ogpartido.js';
import { manejarSinEl, manejarDefPos, manejarZonas, manejarNovatos, manejarJugadores, manejarMaximos } from './sinel.js';
import { manejarSugerencias, manejarAvisoAdmin, manejarRespuesta } from './sugerencias.js';
import { manejarReacciones } from './reacciones.js';
import { manejarVisita, manejarVisitasAdmin, resumenDiario, resumenSemanal, vigilar } from './visitas.js';
const LECTORES = /facebookexternalhit|facebot|meta-externalagent|twitterbot|whatsapp|telegrambot|slackbot|discordbot|linkedinbot|skypeuripreview|pinterest|redditbot|applebot|embedly|iframely|vkshare|mastodon|bluesky|cardyb|snapchat|threads|instagram|viber|line\/|kakaotalk|signal/i;
const SITIO = 'https://manzanabasket.com';
let indiceMem = null, indiceT = 0;

async function indice(env, origen) {
  if (indiceMem && Date.now() - indiceT < 10 * 60 * 1000) return indiceMem;
  const r = await env.ASSETS.fetch(new Request(origen + '/og/datos.json'));
  if (!r.ok) throw new Error('sin índice');
  indiceMem = await r.json(); indiceT = Date.now();
  return indiceMem;
}
// Números del día: la misma base que usa la página (se actualiza a diario en manzana-nba-datos)
const DATOS_VIVOS = 'https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-datos/main/datos_nba.json';
const slugN = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
let vivosMem = null, vivosT = 0;
async function vivos() {
  if (vivosMem && Date.now() - vivosT < 30 * 60 * 1000) return vivosMem;
  try {
    const r = await fetch(DATOS_VIVOS, { cf: { cacheTtl: 1800, cacheEverything: true }, signal: AbortSignal.timeout(2500) });
    if (!r.ok) return vivosMem;
    const d = await r.json(), s = {};
    (d.jugadores || []).forEach((p) => { s[slugN(p.nombre)] = { n: p.nombre, e: p.equipo, pts: p.stats?.PTS?.valor, reb: p.stats?.REB?.valor, ast: p.stats?.AST?.valor, pj: p.pj }; });
    vivosMem = { t: d.temporada, s }; vivosT = Date.now();
  } catch (e) { /* sin conexión: se usan los números guardados en la compilación */ }
  return vivosMem;
}
// Combina el índice de la compilación con los números del día
async function indiceConVivos(env, origen) {
  const idx = await indice(env, origen), v = await vivos();
  if (!v) return idx;
  const j = {};
  for (const id in idx.j) { const p = idx.j[id], x = v.s[slugN(p.n)]; j[id] = x ? { ...p, pts: x.pts, reb: x.reb, ast: x.ast, pj: x.pj } : p; }
  return { ...idx, t: v.t || idx.t, j, s: { ...idx.s, ...v.s } };
}
const f1 = (v) => (typeof v === 'number' ? v.toFixed(1) : null);
function lineaStats(p) {
  const a = [[p.pts, 'puntos'], [p.reb, 'rebotes'], [p.ast, 'asistencias']].filter(([v]) => typeof v === 'number').map(([v, t]) => `${f1(v)} ${t}`);
  if (!a.length) return '';
  return a.length === 3 ? `${a[0]}, ${a[1]} y ${a[2]}` : a.join(' y ');
}
function datosJugador(idx, url) {
  const m = /^(\d{3,10})/.exec(url.searchParams.get('j') || '');
  const p = m && idx.j[m[1]];
  if (!p) return null;
  const st = lineaStats(p);
  return {
    titulo: `${p.n} · Manzana NBA`,
    desc: st ? `${p.n} (${p.e}): ${st} por partido en la temporada ${idx.t}. Percentiles, últimos partidos y análisis en español.` : `${p.n}: percentiles, últimos partidos y análisis en español en Manzana NBA.`,
    img: p.img ? `${SITIO}/og/j/${m[1]}.jpg` : null,
    alt: `${p.n} en Manzana NBA`,
  };
}
function datosComparacion(idx, url) {
  const ps = String(url.searchParams.get('cmp') || '').split(',').slice(0, 3).map((s) => idx.s[s.trim().toLowerCase()]).filter(Boolean);
  if (ps.length < 2) return null;
  const nombres = ps.map((p) => p.n).join(' vs ');
  const fila = (k, t) => (ps.every((p) => typeof p[k] === 'number') ? `${t} ${ps.map((p) => f1(p[k])).join(' · ')}` : '');
  const filas = [fila('pts', 'Puntos'), fila('reb', 'Rebotes'), fila('ast', 'Asistencias')].filter(Boolean);
  return {
    titulo: `${nombres} · Manzana NBA`,
    desc: `Comparación de la temporada ${idx.t}${filas.length ? ': ' + filas.join('; ') : ''}. Míralo completo en Manzana NBA.`,
    img: idx.c ? `${SITIO}/og/comparar.jpg` : null,
    alt: `Comparación ${nombres} en Manzana NBA`,
  };
}
class Meta {
  constructor(d, url) { this.d = d; this.url = url; }
  element(el) {
    const p = el.getAttribute('property') || el.getAttribute('name') || '';
    const d = this.d;
    if (p === 'og:title' || p === 'twitter:title') el.setAttribute('content', d.titulo);
    else if (p === 'og:description' || p === 'twitter:description' || p === 'description') el.setAttribute('content', d.desc);
    else if (p === 'og:url') el.setAttribute('content', this.url);
    else if (d.img && (p === 'og:image' || p === 'twitter:image')) el.setAttribute('content', d.img);
    else if (d.img && p === 'og:image:alt') el.setAttribute('content', d.alt);
  }
}
export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const ua = request.headers.get('user-agent') || '';
    if (url.pathname.startsWith('/api/votos/')) { try { return await manejarVotos(request, env); } catch (e) { return new Response('{"ok":false}', { status: 500, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': request.headers.get('Origin') || '*' } }); } }
    if (url.pathname.startsWith('/api/espn/')) { try { return await manejarEspn(request, env, ctx); } catch (e) { return new Response('{"ok":false}', { status: 502 }); } }
    if (url.pathname.startsWith('/api/estado-bot')) { try { return await manejarEstadoBot(request, env, ctx); } catch (e) { return new Response('ok'); } }
    if (url.pathname === '/api/visita') { try { return await manejarVisita(request, env); } catch (e) { return new Response(null, { status: 500 }); } }
    if (url.pathname === '/api/visitas-admin') { try { return await manejarVisitasAdmin(request, env); } catch (e) { return new Response(JSON.stringify({ ok: false, error: String(e.message || e).slice(0, 120) }), { status: 500, headers: { 'Content-Type': 'application/json' } }); } }
    if (url.pathname === '/api/aviso-admin') { try { return await manejarAvisoAdmin(request, env); } catch (e) { return new Response('{"ok":false}', { status: 500, headers: { 'Content-Type': 'application/json' } }); } }
    if (url.pathname.startsWith('/api/reacciones/')) { try { return await manejarReacciones(request, env); } catch (e) { return new Response('{"ok":false}', { status: 500, headers: { 'Content-Type': 'application/json' } }); } }
    if (url.pathname === '/api/respuesta' || url.pathname === '/api/respuesta/vista') { try { return await manejarRespuesta(request, env); } catch (e) { return new Response('{"ok":false}', { status: 500, headers: { 'Content-Type': 'application/json' } }); } }
    if (url.pathname === '/api/sugerencia') { try { return await manejarSugerencias(request, env); } catch (e) { return new Response('{"ok":false}', { status: 500, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': request.headers.get('Origin') || '*', 'Vary': 'Origin' } }); } }
    if (url.pathname.startsWith('/api/push/')) { try { return await manejarAvisos(request, env); } catch (e) { return new Response('{"ok":false}', { status: 500, headers: { 'Content-Type': 'application/json' } }); } }
    if (url.pathname === '/api/defpos.json') { try { return await manejarDefPos(request, env); } catch (e) { return new Response('{"ok":false}', { status: 500, headers: { 'Content-Type': 'application/json' } }); } }
    if (url.pathname === '/api/novatos.json') { try { return await manejarNovatos(request, env); } catch (e) { return new Response('{"ok":false}', { status: 500, headers: { 'Content-Type': 'application/json' } }); } }
    if (url.pathname === '/api/maximos.json') { try { return await manejarMaximos(request, env); } catch (e) { return new Response('{"ok":false}', { status: 500, headers: { 'Content-Type': 'application/json' } }); } }
    if (url.pathname === '/api/jugadores.json') { try { return await manejarJugadores(request, env); } catch (e) { return new Response('{"ok":false}', { status: 500, headers: { 'Content-Type': 'application/json' } }); } }
    if (url.pathname === '/api/zonas.json') { try { return await manejarZonas(request, env); } catch (e) { return new Response('{"ok":false}', { status: 500, headers: { 'Content-Type': 'application/json' } }); } }
    if (url.pathname === '/api/sinel.json') { try { return await manejarSinEl(request, env); } catch (e) { return new Response('{"ok":false}', { status: 500, headers: { 'Content-Type': 'application/json' } }); } }
    if (url.pathname.startsWith('/og/p/') || url.pathname.startsWith('/api/og/')) { try { return await manejarOgPartido(request, env, url); } catch (e) { return new Response('{"ok":false}', { status: 500, headers: { 'Content-Type': 'application/json' } }); } }
    if (request.method === 'GET' && url.pathname === '/' && (url.searchParams.has('j') || url.searchParams.has('cmp') || url.searchParams.has('partido')) && LECTORES.test(ua)) {
      try {
        const d = url.searchParams.has('partido') ? await datosPartido(env, url)
          : url.searchParams.has('cmp') ? datosComparacion(await indiceConVivos(env, url.origin), url) : datosJugador(await indiceConVivos(env, url.origin), url);
        if (d) {
          const base = await env.ASSETS.fetch(new Request(url.origin + '/'));
          const hd = new Headers(base.headers); hd.delete('content-length'); hd.delete('etag');
          const limpio = SITIO + '/' + url.search;
          return new HTMLRewriter()
            .on('title', { element(el) { el.setInnerContent(d.titulo); } })
            .on('meta', new Meta(d, limpio))
            .on('link[rel="canonical"]', { element(el) { el.setAttribute('href', limpio); } })
            .transform(new Response(base.body, { status: base.status, headers: hd }));
        }
      } catch (e) { /* cualquier problema: se sirve la página normal */ }
    }
    return env.ASSETS.fetch(request);
  },
  // Reloj de Cloudflare (wrangler.jsonc → triggers.crons): avisos de lesión y de partido
  async scheduled(event, env, ctx) {
    // v267: resumen diario de visitas (~10:40 Chile) y guardia de fallas (cada 10 min)
    ctx.waitUntil(resumenDiario(env).catch(() => null).then(() => resumenSemanal(env)).catch(() => null));   // v295: los lunes, el semanal después del diario
    ctx.waitUntil(vigilar(env).catch(() => null));
    // v278: copia guardada de ESPN (marcadores, posiciones y lesiones) por si ESPN entero se cae
    ctx.waitUntil(guardarCopias(env).catch(() => null));
    ctx.waitUntil(revisar(env).catch((e) => env.AVISOS && env.AVISOS.put('cfg:ultimo', JSON.stringify({ t: new Date().toISOString(), errores: ['cron: ' + e.message] }))));
  },
};
