// «Sin él»: cómo le va a cada equipo con y sin cada jugador en la temporada (mismo período para récord y tiros).
// Con los mismos boxscores calcula también la «defensa por posición» (defpos.json): lo que cada equipo permite cada 48 minutos
// a bases/escoltas (G), aleros (F) y pívots (C), con su puesto de 30. Se sube a /api/defpos.json (tarjeta del jugador).
// Baja de ESPN todos los partidos terminados de la temporada regular, calcula y sube el resultado (~50 KB) a
// manzanabasket.com/api/sinel.json (worker/sinel.js, KV AVISOS). La página lo usa en Lesiones.
// Uso: node bot/sin-el.mjs [--carpeta <dir>]   (con --carpeta solo guarda sinel.json y defpos.json, sin subir; para probar)
// Necesita ENVIO_TOKEN para subir. Sin dependencias.
import fs from 'node:fs';
import path from 'node:path';

const SITIO = process.env.OG_SITIO || 'https://manzanabasket.com';
const API = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
const INICIO = process.env.SINEL_DESDE || '2026-10-20';
const args = process.argv.slice(2);
const CARPETA = args.includes('--carpeta') ? args[args.indexOf('--carpeta') + 1] : '';
const MIN = 3, PPG_MIN = 8;
const get = async (u) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return r.json(); } catch (e) { /* reintenta */ } await new Promise((o) => setTimeout(o, 1000 * (i + 1))); } return null; };
const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
const fechaEU = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(iso));
const r1 = (x) => Math.round(x * 10) / 10;
const avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;

// 1) Partidos terminados de la temporada regular
const ids = [];
let diasMal = 0;
for (let d = new Date(INICIO + 'T12:00:00Z'); d < new Date(); d = new Date(d.getTime() + 864e5)) {
  const sb = await get(`${API}/scoreboard?dates=${ymd(d)}`);
  if (!sb) { diasMal++; continue; }
  (sb.events || []).forEach((e) => { if (e.status?.type?.completed && e.season?.type === 2) ids.push(e.id); });
}
if (diasMal > 2) throw new Error(`ESPN no respondió ${diasMal} días de la agenda: no se sube nada`);

// 2) Boxscore de cada partido: quién jugó y cuántos tiros intentó
const juegos = [], cola = [...ids];
let fallos = 0;
await Promise.all([...Array(6)].map(async () => { while (cola.length) { const id = cola.shift(); const s = await get(`${API}/summary?event=${id}`); const c = s?.header?.competitions?.[0];
  if (!c || !(s.boxscore?.players || []).length) { fallos++; continue; }
  juegos.push({ id, fecha: c.date, eq: c.competitors.map((t) => ({ ab: t.team.abbreviation, ha: t.homeAway, pts: +t.score, gano: !!t.winner })),
    jug: s.boxscore.players.map((t) => { const st = t.statistics?.[0] || {}, k = st.keys || [];
      const iF = k.indexOf('fieldGoalsMade-fieldGoalsAttempted'), iP = k.indexOf('points'), iM = k.indexOf('minutes');
      const iR = k.indexOf('rebounds'), iA = k.indexOf('assists'), i3 = k.indexOf('threePointFieldGoalsMade-threePointFieldGoalsAttempted'), iS = k.indexOf('steals'), iB = k.indexOf('blocks');
      return { ab: t.team.abbreviation, a: (st.athletes || []).map((a) => { const v = a.stats || [];
        return { id: a.athlete.id, n: a.athlete.displayName, jugo: !a.didNotPlay && v.length > 0 && +v[iM] > 0, fga: +String(v[iF] || '0-0').split('-')[1] || 0, pts: +v[iP] || 0,
          pos: a.athlete.position?.abbreviation || '', min: +v[iM] || 0, reb: +v[iR] || 0, ast: +v[iA] || 0, tp: +String(v[i3] || '0-0').split('-')[0] || 0, stl: +v[iS] || 0, blk: +v[iB] || 0 }; }) }; }) });
} }));
if (fallos > ids.length * 0.03) throw new Error(`Faltan ${fallos} de ${ids.length} boxscores: no se sube nada`);
juegos.sort((a, b) => a.fecha.localeCompare(b.fecha));

// 3) Partidos de cada equipo y quién jugó en cada uno
const porEq = {}, ultimoEq = {}, nombre = {}, puntos = {};
for (const g of juegos) for (const t of g.jug) {
  const yo = g.eq.find((e) => e.ab === t.ab), rival = g.eq.find((e) => e.ab !== t.ab);
  if (!yo || !rival) continue;
  const fila = { f: g.fecha, gano: yo.gano, pf: yo.pts, pc: rival.pts, riv: rival.ab, casa: yo.ha === 'home', jug: {} };
  for (const a of t.a) if (a.jugo) { fila.jug[a.id] = a.fga; nombre[a.id] = a.n; ultimoEq[a.id] = t.ab; (puntos[a.id] ||= []).push(a.pts); }
  (porEq[t.ab] ||= []).push(fila);
}

// 4) Con y sin cada jugador, en su equipo actual y desde su primer partido ahí (sirve para traspasos)
const out = {};
for (const pid in ultimoEq) {
  if (avg(puntos[pid]) < PPG_MIN) continue;
  const gs = porEq[ultimoEq[pid]], desde = gs.slice(gs.findIndex((g) => pid in g.jug));
  const con = desde.filter((g) => pid in g.jug), sin = desde.filter((g) => !(pid in g.jug));
  if (con.length < MIN || sin.length < MIN) continue;
  const rec = (a) => [a.filter((g) => g.gano).length, a.filter((g) => !g.gano).length];
  const prom = (a, k) => r1(avg(a.map((g) => g[k])));
  const comp = {};
  for (const g of desde) for (const q in g.jug) { if (q === pid) continue; const c = (comp[q] ||= { con: [], sin: [] }); (pid in g.jug ? c.con : c.sin).push(g.jug[q]); }
  const tiran = Object.entries(comp).filter(([, c]) => c.con.length >= MIN && c.sin.length >= MIN)
    .map(([q, c]) => ({ id: q, n: nombre[q], con: r1(avg(c.con)), sin: r1(avg(c.sin)), pj: c.sin.length, d: r1(avg(c.sin) - avg(c.con)) }))
    .filter((x) => x.d >= 1).sort((a, b) => b.d - a.d).slice(0, 3);
  out[pid] = { n: nombre[pid], eq: ultimoEq[pid], ppg: r1(avg(puntos[pid])),
    con: { r: rec(con), pf: prom(con, 'pf'), pc: prom(con, 'pc') }, sin: { r: rec(sin), pf: prom(sin, 'pf'), pc: prom(sin, 'pc') },
    tiran, ult: sin.slice(-5).reverse().map((g) => [g.gano ? 1 : 0, g.pf, g.pc, g.riv, g.casa ? 1 : 0, fechaEU(g.f)]) };
}
const res = { generado: new Date().toISOString(), desde: fechaEU(juegos[0].fecha), partidos: juegos.length, j: out };
const txt = JSON.stringify(res);
console.log(`${juegos.length} partidos · ${Object.keys(out).length} jugadores · ${txt.length} bytes`);
if (Object.keys(out).length < 20) throw new Error('Muy pocos jugadores: algo raro en ESPN, no se sube nada');
// 5) Defensa por posición: lo que permite cada equipo a cada posición rival (G/F/C) cada 48 minutos; puesto 1 = el que menos permite
const K = ['pts', 'reb', 'ast', 'tp', 'stl', 'blk'], acc = {};
for (const g of juegos) {
  if (g.jug.length !== 2) continue;
  g.jug.forEach((t, i) => { const def = g.jug[1 - i].ab;
    for (const p of t.a) { const pos = String(p.pos || '')[0]; if (!p.jugo || !pos || !'GFC'.includes(pos)) continue;
      const o = ((acc[def] ||= {})[pos] ||= { min: 0, ...Object.fromEntries(K.map((k) => [k, 0])) });
      o.min += p.min; K.forEach((k) => (o[k] += p[k])); } });
}
const dp = { generado: res.generado, partidos: juegos.length, equipos: {}, liga: {} };
for (const pos of 'GFC') for (const k of K) {
  const eqs = Object.keys(acc).filter((t) => acc[t][pos] && acc[t][pos].min > 0);
  const arr = eqs.map((t) => [t, (acc[t][pos][k] / acc[t][pos].min) * 48]).sort((a, b) => a[1] - b[1]);
  const tot = eqs.reduce((s2, t) => [s2[0] + acc[t][pos][k], s2[1] + acc[t][pos].min], [0, 0]);
  if (tot[1]) (dp.liga[pos] ||= {})[k] = +((tot[0] / tot[1]) * 48).toFixed(1);
  arr.forEach(([t, v], i) => { ((dp.equipos[t] ||= {})[pos] ||= {})[k] = [+v.toFixed(1), i + 1]; });
}
const dpTxt = JSON.stringify(dp);
console.log(`defensa por posición: ${Object.keys(dp.equipos).length} equipos · ${dpTxt.length} bytes`);
if (Object.keys(dp.equipos).length < 28) throw new Error('Defensa por posición: faltan equipos, no se sube');

if (CARPETA) { fs.mkdirSync(CARPETA, { recursive: true }); fs.writeFileSync(path.join(CARPETA, 'sinel.json'), txt); fs.writeFileSync(path.join(CARPETA, 'defpos.json'), dpTxt); process.exit(0); }
if (!process.env.ENVIO_TOKEN) throw new Error('Falta ENVIO_TOKEN');
const subir = async (archivo, cuerpo) => {
  const r = await fetch(`${SITIO}/api/${archivo}`, { method: 'PUT', headers: { Authorization: `Bearer ${process.env.ENVIO_TOKEN}`, 'Content-Type': 'application/json' }, body: cuerpo, signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(`No se pudo subir ${archivo} (HTTP ${r.status} ${j.error || ''})`);
  console.log('Subido', archivo);
};
await subir('sinel.json', txt);
await subir('defpos.json', dpTxt);
