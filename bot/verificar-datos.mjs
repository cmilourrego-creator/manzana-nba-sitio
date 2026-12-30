// Verificador diario de las estadísticas de la página (Manzana NBA).
// Compara las dos fuentes que usa manzanabasket.com, una contra la otra:
//   · datos_nba.json (NBA.com): promedios, partidos jugados y percentiles de la tarjeta
//   · ESPN (/athletes/{id}/stats): los mismos promedios y los totales de la vista «Totales»
// Revisa a todos los jugadores que la página compara (los mismos de los percentiles).
// Si encuentra algo raro, avisa a Camilo por Telegram (bot de Sugerencias, vía /api/aviso-admin del Worker).
// Si todo está bien no manda nada (con --siempre manda el resumen igual).
//
// Uso: node bot/verificar-datos.mjs [--siempre] [--sin-envio]
// Variables: ENVIO_TOKEN (para avisar; sin él solo imprime), DATOS_URL y AVISO_URL (opcionales, para pruebas).
const DATOS_URL = process.env.DATOS_URL || 'https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-datos/main/datos_nba.json';
const AVISO_URL = process.env.AVISO_URL || 'https://manzanabasket.com/api/aviso-admin';
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
const ESPN_ATL = 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes';
const SIEMPRE = process.argv.includes('--siempre'), SIN_ENVIO = process.argv.includes('--sin-envio');

// Márgenes: los dos sitios redondean a 1 decimal y pueden actualizarse a horas distintas
const TOL = { PTS: 0.25, REB: 0.25, AST: 0.25, STL: 0.15, BLK: 0.15, FG3A: 0.25, FTM: 0.25, MIN: 0.6, FG_PCT: 0.7, FG3_PCT: 0.9 };
const NOMBRE = { PTS: 'puntos', REB: 'rebotes', AST: 'asistencias', STL: 'robos', BLK: 'bloqueos', FG3A: 'triples intentados', FTM: 'libres convertidos', MIN: 'minutos', FG_PCT: 'tiros de campo %', FG3_PCT: 'triples %' };

const espera = (ms) => new Promise((r) => setTimeout(r, ms));
async function json(url, intentos = 3) {
  for (let i = 1; ; i++) {
    try { const r = await fetch(url, { headers: { 'User-Agent': 'manzana-nba-verificador' } }); if (r.ok) return await r.json(); if (r.status === 404) return null; throw new Error('HTTP ' + r.status); }
    catch (e) { if (i >= intentos) throw new Error(`${url.split('?')[0]}: ${e.message}`); await espera(1500 * i); }
  }
}
const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.'’-]/g, ' ').replace(/\b(jr|sr|ii|iii|iv|v)\b/g, '').replace(/\s+/g, ' ').trim();
const f1 = (v) => (Math.round(v * 10) / 10).toLocaleString('es-CL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

// Promedios de la temporada desde ESPN (si cambió de equipo hay una fila por equipo: se suman los totales)
function espnTemporada(d) {
  const cats = (d && d.categories) || [];
  const tot = cats.find((c) => c.name === 'totals'), avg = cats.find((c) => c.name === 'averages');
  if (!tot || !avg || !(tot.statistics || []).length) return null;
  const anio = Math.max(...tot.statistics.map((s) => s.season?.year || 0));
  // Si cambió de equipo, ESPN manda una fila por equipo y otra con el total («2026-27 Totals», sin equipo): se usa la del total
  const filas = (c) => { const xs = (c.statistics || []).filter((s) => s.season?.year === anio), t = xs.filter((s) => !s.teamId); return t.length ? t : xs; };
  const num = (v) => { const n = parseFloat(String(v).replace(/,/g, '')); return isFinite(n) ? n : 0; };
  const par = (v, k) => num(String(v).split('-')[k]);
  const ix = (c, l) => c.labels.indexOf(l);
  const t = { GP: 0, MIN: 0, PTS: 0, REB: 0, AST: 0, STL: 0, BLK: 0, FGM: 0, FGA: 0, FG3M: 0, FG3A: 0, FTM: 0, avgPTSxGP: 0 };
  filas(avg).forEach((f) => { const gp = num(f.stats[ix(avg, 'GP')]); t.GP += gp; t.MIN += gp * num(f.stats[ix(avg, 'MIN')]); t.avgPTSxGP += gp * num(f.stats[ix(avg, 'PTS')]); });
  filas(tot).forEach((f) => { const g = (l) => f.stats[ix(tot, l)];
    t.PTS += num(g('PTS')); t.REB += num(g('REB')); t.AST += num(g('AST')); t.STL += num(g('STL')); t.BLK += num(g('BLK'));
    t.FGM += par(g('FG'), 0); t.FGA += par(g('FG'), 1); t.FG3M += par(g('3PT'), 0); t.FG3A += par(g('3PT'), 1); t.FTM += par(g('FT'), 0); });
  if (!t.GP) return null;
  const n = t.GP;
  return { GP: n, temporada: filas(tot)[0]?.season?.displayName || '', totPTS: t.PTS, avgPTSxGP: t.avgPTSxGP,
    PTS: t.PTS / n, REB: t.REB / n, AST: t.AST / n, STL: t.STL / n, BLK: t.BLK / n, FG3A: t.FG3A / n, FTM: t.FTM / n, MIN: t.MIN / n,
    FG_PCT: t.FGA ? (100 * t.FGM) / t.FGA : null, FG3_PCT: t.FG3A ? (100 * t.FG3M) / t.FG3A : null };
}

async function main() {
  const problemas = [], notas = [];
  const datos = await json(`${DATOS_URL}?v=${Date.now()}`);
  if (!datos || !Array.isArray(datos.jugadores)) throw new Error('datos_nba.json no se pudo leer');

  // 1) Los datos del día están al día
  const hace = (Date.now() - Date.parse(String(datos.actualizado).replace(/\+00:00$/, 'Z'))) / 36e5;
  if (!isFinite(hace) || hace > 36) problemas.push(`Datos de NBA.com sin actualizar: última vez ${datos.actualizado || '¿?'} (hace ${isFinite(hace) ? Math.round(hace) : '¿?'} h)`);

  // Los mismos jugadores que compara la página (app.js: NBA_POOL_LIST)
  const maxPj = Math.max(...datos.jugadores.map((p) => p.pj || 0));
  const pool = datos.jugadores.filter((p) => (p.pj || 0) >= Math.max(3, maxPj * 0.3) && (p.min || 0) >= 15);
  if (pool.length < 200) problemas.push(`Pocos jugadores comparados: ${pool.length} (lo normal es más de 250)`);

  // 2) Percentiles: entre 0 y 100, y en orden (más valor → percentil igual o mayor)
  const claves = Object.keys(pool[0]?.stats || {});
  for (const k of claves) {
    const xs = pool.map((p) => p.stats?.[k]).filter((s) => s && s.pct != null && isFinite(Number(s.valor)));
    const fuera = xs.filter((s) => s.pct < 0 || s.pct > 100).length;
    if (fuera) problemas.push(`Percentiles de ${NOMBRE[k] || k}: ${fuera} fuera de 0–100`);
    const ord = xs.slice().sort((a, b) => a.valor - b.valor); let saltos = 0;
    for (let i = 1; i < ord.length; i++) if (ord[i].valor > ord[i - 1].valor && ord[i].pct < ord[i - 1].pct - 2) saltos++;
    if (saltos) problemas.push(`Percentiles de ${NOMBRE[k] || k}: ${saltos} fuera de orden`);
  }

  // 3) ESPN: buscar el id de cada jugador en las plantillas de los 30 equipos
  const eqs = (await json(`${ESPN}/teams`))?.sports?.[0]?.leagues?.[0]?.teams?.map((t) => t.team) || [];
  const ids = new Map();
  for (const t of eqs) { const r = await json(`${ESPN}/teams/${t.id}/roster`).catch(() => null); (r?.athletes || []).forEach((a) => ids.set(norm(a.displayName || a.fullName), a.id)); }
  if (eqs.length < 30 || ids.size < 400) problemas.push(`ESPN: plantillas incompletas (${eqs.length} equipos, ${ids.size} jugadores)`);

  // 4) Cada jugador: NBA.com contra ESPN
  // Los que no están en ninguna plantilla: se buscan en ESPN. Si son agentes libres (cortados) no se revisan; si tienen equipo, sí.
  const sinEquipo = [];
  for (const p of pool) {
    if (ids.has(norm(p.nombre))) continue;
    const r = await json(`https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(p.nombre)}&limit=3&type=player&sport=basketball&league=nba`).catch(() => null);
    const it = (r?.items || []).find((x) => norm(x.displayName) === norm(p.nombre));
    if (!it) continue;
    const a = await json(`${ESPN_ATL}/${it.id}`).catch(() => null);
    if (a?.athlete?.status?.type === 'free-agent') sinEquipo.push(p.nombre); else ids.set(norm(p.nombre), it.id);
  }
  let revisados = 0, desfase = 0; const sinId = [];
  const cola = pool.slice().filter((p) => !sinEquipo.includes(p.nombre));
  async function trabajador() {
    for (let p; (p = cola.shift());) {
      const id = ids.get(norm(p.nombre)); if (!id) { sinId.push(p.nombre); continue; }
      let e; try { e = espnTemporada(await json(`${ESPN_ATL}/${id}/stats`)); } catch (x) { notas.push(`${p.nombre}: ESPN no respondió`); continue; }
      if (!e) { notas.push(`${p.nombre}: ESPN sin datos de la temporada`); continue; }
      revisados++;
      // Totales de ESPN coherentes con sus promedios (vista «Totales»)
      if (Math.abs(e.totPTS - e.avgPTSxGP) > 0.06 * e.GP + 1) problemas.push(`${p.nombre}: total de puntos de ESPN (${e.totPTS}) no cuadra con su promedio × ${e.GP} PJ`);
      const dpj = (p.pj || 0) - e.GP;
      if (Math.abs(dpj) >= 2) { problemas.push(`${p.nombre}: partidos jugados ${p.pj} (NBA.com) vs ${e.GP} (ESPN)`); continue; }
      if (dpj !== 0) { desfase++; continue; }   // un partido de diferencia: se actualizaron a horas distintas
      for (const k of Object.keys(TOL)) {
        const a = k === 'MIN' ? p.min : p.stats?.[k]?.valor, b = e[k];
        if (a == null || b == null || !isFinite(a) || !isFinite(b)) continue;
        if (Math.abs(a - b) > TOL[k]) problemas.push(`${p.nombre}: ${NOMBRE[k]} ${f1(a)} (página) vs ${f1(b)} (ESPN) · ${e.GP} PJ`);
      }
    }
  }
  await Promise.all(Array.from({ length: 6 }, trabajador));
  if (sinId.length > 15) problemas.push(`${sinId.length} jugadores sin encontrar en ESPN (ej.: ${sinId.slice(0, 3).join(', ')})`);
  if (revisados < (pool.length - sinEquipo.length) * 0.8) problemas.push(`Solo se pudo revisar a ${revisados} de ${pool.length} jugadores`);

  const fecha = new Date().toLocaleDateString('es-CL', { timeZone: 'America/Santiago', day: 'numeric', month: 'short' });
  const lineas = [`🍎 Verificador de datos · ${fecha}`, ''];
  if (problemas.length) {
    lineas.push(`⚠️ ${problemas.length} ${problemas.length === 1 ? 'cosa para revisar' : 'cosas para revisar'}:`);
    problemas.slice(0, 25).forEach((x) => lineas.push('• ' + x));
    if (problemas.length > 25) lineas.push(`… y ${problemas.length - 25} más`);
  } else lineas.push(`✅ Todo cuadra: ${revisados} jugadores revisados contra ESPN.`);
  const cuando = (iso) => { const d = new Date(String(iso).replace(/\+00:00$/, 'Z')); return isNaN(d) ? String(iso || '¿?') : d.toLocaleString('es-CL', { timeZone: 'America/Santiago', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', '') + ' (Chile)'; };
  lineas.push('', `Revisados: ${revisados} de ${pool.length} · al día con ESPN: ${revisados - desfase} · con un partido de desfase: ${desfase}`);
  lineas.push(`Datos de NBA.com: ${cuando(datos.actualizado)} · percentiles revisados en ${claves.length} estadísticas`);
  if (sinEquipo.length) lineas.push(`Sin equipo ahora (no se revisa): ${sinEquipo.join(', ')}`);
  if (sinId.length) lineas.push(`Sin encontrar en ESPN: ${sinId.length}${sinId.length <= 5 ? ' (' + sinId.join(', ') + ')' : ''}`);
  const texto = lineas.join('\n');
  console.log(texto);
  if (process.env.GITHUB_STEP_SUMMARY) { const fs = await import('node:fs'); fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '```\n' + texto + '\n```\n'); }

  if ((problemas.length || SIEMPRE) && !SIN_ENVIO) {
    if (!process.env.ENVIO_TOKEN) { console.log('\n(sin ENVIO_TOKEN: no se envía a Telegram)'); return; }
    const r = await fetch(AVISO_URL, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ENVIO_TOKEN}` }, body: JSON.stringify({ texto }) });
    console.log('\nAviso a Telegram:', r.status, await r.text().catch(() => ''));
    if (!r.ok) process.exitCode = 1;
  }
}
main().catch((e) => { console.error('Verificador: ' + e.message); process.exitCode = 1; });
