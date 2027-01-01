// «Sin él»: cómo le va a cada equipo con y sin cada jugador en la temporada (mismo período para récord y tiros).
// Con los mismos boxscores calcula también la «defensa por posición» (defpos.json): lo que cada equipo permite cada 48 minutos
// a bases/escoltas (G), aleros (F) y pívots (C), con su puesto de 30. Se sube a /api/defpos.json (tarjeta del jugador).
// Baja de ESPN todos los partidos terminados de la temporada regular, calcula y sube el resultado (~50 KB) a
// manzanabasket.com/api/sinel.json (worker/sinel.js, KV AVISOS). La página lo usa en Lesiones.
// También las «zonas de tiro» (zonas.json, v255): acierto de cada jugador por zona y lo que permite cada equipo; se sube a /api/zonas.json.
// v290: «máximos de la temporada» (maximos.json): el mejor partido de cada jugador en puntos, rebotes, asistencias y triples,
// con el partido donde lo logró por primera vez; la página marca 🔥 en el box score y en «La noche en corto». Se sube a /api/maximos.json.
// Uso: node bot/sin-el.mjs [--carpeta <dir>]   (con --carpeta solo guarda sinel.json, defpos.json y zonas.json, sin subir; para probar)
// Necesita ENVIO_TOKEN para subir. Sin dependencias.
import fs from 'node:fs';
import path from 'node:path';

const SITIO = process.env.OG_SITIO || 'https://manzanabasket.com';
const API = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
const INICIO = process.env.SINEL_DESDE || '2026-10-20';
const args = process.argv.slice(2);
const CARPETA = args.includes('--carpeta') ? args[args.indexOf('--carpeta') + 1] : '';
const MIN = 3, PPG_MIN = 8;
// v292: posición real cuando ESPN registra otra (Wembanyama: ESPN «F», juega de pívot). Misma lista que MZ_POS_FIJA en app.js.
const POS_FIJA = { '5104157': 'C' };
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

// Zonas de tiro (v255): ubicación oficial de cada tiro de campo en la jugada a jugada de ESPN. El aro está en (25, 0), en pies.
// ra = bajo el aro (< 4 pies) · pin = resto de la pintura · med = media distancia · c3 = triple de esquina · f3 = triple frontal
const ZN = ['ra', 'pin', 'med', 'c3', 'f3'];
const zLiga = Object.fromEntries(ZN.map((z) => [z, [0, 0]])), zEq = {}, zJug = {};
const zona = (x, y, pa) => (pa === 3 ? (y < 8.95 ? 'c3' : 'f3') : Math.hypot(x - 25, y) < 4 ? 'ra' : Math.abs(x - 25) < 8 && y < 13.75 ? 'pin' : 'med');
const zNuevo = () => ({ g: 0, ...Object.fromEntries(ZN.map((z) => [z, [0, 0]])) });
function zTiros(s, c) {
  const ab = {}; (c?.competitors || []).forEach((t) => { ab[String(t.team?.id)] = t.team?.abbreviation; });
  const eqs = Object.values(ab); if (eqs.length !== 2) return;
  const vistos = new Set();
  for (const p of s.plays || []) {
    const pa = Number(p.pointsAttempted), x = p.coordinate?.x, y = p.coordinate?.y;
    if (!p.shootingPlay || pa < 2 || x == null || y == null || x < 0 || x > 50 || y < -10 || y > 45) continue;
    const yo = ab[String(p.team?.id)], rival = eqs.find((e) => e !== yo), pid = p.participants?.[0]?.athlete?.id;
    if (!yo || !rival) continue;
    const z = zona(x, y, pa), ok = p.scoringPlay ? 1 : 0;
    zLiga[z][0]++; zLiga[z][1] += ok;
    const e = (zEq[rival] ||= zNuevo()); e[z][0]++; e[z][1] += ok; if (!vistos.has('e' + rival)) { vistos.add('e' + rival); e.g++; }
    if (pid) { const j = (zJug[pid] ||= zNuevo()); j[z][0]++; j[z][1] += ok; if (!vistos.has(pid)) { vistos.add(pid); j.g++; } }
  }
}

// 2) Boxscore de cada partido: quién jugó y cuántos tiros intentó
const juegos = [], cola = [...ids];
let fallos = 0;
await Promise.all([...Array(6)].map(async () => { while (cola.length) { const id = cola.shift(); const s = await get(`${API}/summary?event=${id}`); const c = s?.header?.competitions?.[0];
  if (!c || !(s.boxscore?.players || []).length) { fallos++; continue; }
  zTiros(s, c);
  juegos.push({ id, fecha: c.date, eq: c.competitors.map((t) => ({ ab: t.team.abbreviation, ha: t.homeAway, pts: +t.score, gano: !!t.winner })),
    jug: s.boxscore.players.map((t) => { const st = t.statistics?.[0] || {}, k = st.keys || [];
      const iF = k.indexOf('fieldGoalsMade-fieldGoalsAttempted'), iP = k.indexOf('points'), iM = k.indexOf('minutes');
      const iR = k.indexOf('rebounds'), iA = k.indexOf('assists'), i3 = k.indexOf('threePointFieldGoalsMade-threePointFieldGoalsAttempted'), iS = k.indexOf('steals'), iB = k.indexOf('blocks');
      return { ab: t.team.abbreviation, a: (st.athletes || []).map((a) => { const v = a.stats || [];
        return { id: a.athlete.id, n: a.athlete.displayName, jugo: !a.didNotPlay && v.length > 0 && +v[iM] > 0, fga: +String(v[iF] || '0-0').split('-')[1] || 0, pts: +v[iP] || 0,
          pos: POS_FIJA[a.athlete.id] || a.athlete.position?.abbreviation || '', tit: a.starter ? 1 : 0, min: +v[iM] || 0, reb: +v[iR] || 0, ast: +v[iA] || 0, tp: +String(v[i3] || '0-0').split('-')[0] || 0, stl: +v[iS] || 0, blk: +v[iB] || 0 }; }) }; }) });
} }));
if (fallos > ids.length * 0.03) throw new Error(`Faltan ${fallos} de ${ids.length} boxscores: no se sube nada`);
juegos.sort((a, b) => a.fecha.localeCompare(b.fecha));

// v290: máximos de la temporada. j[id] = [partidos, pts, partido, reb, partido, ast, partido, triples, partido]; con empate queda el primero
const mx = {};
for (const g of juegos) for (const t of g.jug) for (const a of t.a) {
  if (!a.jugo) continue;
  const m = (mx[a.id] ||= [0, -1, '', -1, '', -1, '', -1, '']);
  m[0]++;
  [a.pts, a.reb, a.ast, a.tp].forEach((v, i) => { if (v > m[1 + 2 * i]) { m[1 + 2 * i] = v; m[2 + 2 * i] = g.id; } });
}
const maximos = { generado: new Date().toISOString(), partidos: juegos.length, j: mx };
const mxTxt = JSON.stringify(maximos);
console.log(`máximos: ${Object.keys(mx).length} jugadores · ${mxTxt.length} bytes`);
if (Object.keys(mx).length < 300) throw new Error('Máximos: muy pocos jugadores, no se sube');

// 3) Partidos de cada equipo y quién jugó en cada uno
const porEq = {}, ultimoEq = {}, nombre = {}, puntos = {};
for (const g of juegos) for (const t of g.jug) {
  const yo = g.eq.find((e) => e.ab === t.ab), rival = g.eq.find((e) => e.ab !== t.ab);
  if (!yo || !rival) continue;
  const fila = { f: g.fecha, gano: yo.gano, pf: yo.pts, pc: rival.pts, riv: rival.ab, casa: yo.ha === 'home', jug: {} };
  for (const a of t.a) if (a.jugo) { fila.jug[a.id] = a.fga; (fila.st ||= {})[a.id] = [a.pts, a.reb, a.ast, a.min, a.tit]; nombre[a.id] = a.n; ultimoEq[a.id] = t.ab; (puntos[a.id] ||= []).push(a.pts); }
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
  for (const g of desde) for (const q in g.jug) { if (q === pid) continue; const c = (comp[q] ||= { con: [], sin: [], scon: [], ssin: [] }); (pid in g.jug ? c.con : c.sin).push(g.jug[q]); (pid in g.jug ? c.scon : c.ssin).push(g.st[q]); }
  // v268: también puntos, rebotes y asistencias con y sin él (p, r, a = [con, sin])
  const sa = (xs, i) => r1(avg(xs.map((x) => x[i])));
  const tiran = Object.entries(comp).filter(([, c]) => c.con.length >= MIN && c.sin.length >= MIN)
    .map(([q, c]) => ({ id: q, n: nombre[q], con: r1(avg(c.con)), sin: r1(avg(c.sin)), pj: c.sin.length, d: r1(avg(c.sin) - avg(c.con)),
      p: [sa(c.scon, 0), sa(c.ssin, 0)], r: [sa(c.scon, 1), sa(c.ssin, 1)], a: [sa(c.scon, 2), sa(c.ssin, 2)], m: [sa(c.scon, 3), sa(c.ssin, 3)] }))
    // v268: entra quien sube 1+ tiro o 1,5+ puntos; orden por cuántos puntos sube (antes solo por tiros)
    .filter((x) => x.d >= 1 || x.p[1] - x.p[0] >= 1.5).sort((a, b) => (b.p[1] - b.p[0]) - (a.p[1] - a.p[0]) || b.d - a.d).slice(0, 3);
  // v268: quién entra de titular cuando él falta: el compañero que más sube su % de titularidad (titular en la mitad o más de los partidos sin él)
  let reemplazo = null;
  for (const [q, c] of Object.entries(comp)) {
    if (c.ssin.length < MIN) continue;
    const tc = c.scon.filter((x) => x[4]).length, ts = c.ssin.filter((x) => x[4]).length, nc = Math.max(1, c.scon.length), sube = ts / c.ssin.length - tc / nc;
    if (ts / c.ssin.length < 0.5 || sube < 0.3 || (reemplazo && sube <= reemplazo._s)) continue;
    reemplazo = { _s: sube, id: q, n: nombre[q], tit: [tc, c.scon.length, ts, c.ssin.length], t: [r1(avg(c.con.length ? c.con : [0])), r1(avg(c.sin))],
      p: [c.scon.length ? sa(c.scon, 0) : 0, sa(c.ssin, 0)], r: [c.scon.length ? sa(c.scon, 1) : 0, sa(c.ssin, 1)], a: [c.scon.length ? sa(c.scon, 2) : 0, sa(c.ssin, 2)], m: [c.scon.length ? sa(c.scon, 3) : 0, sa(c.ssin, 3)] };
  }
  if (reemplazo) delete reemplazo._s;
  out[pid] = { n: nombre[pid], eq: ultimoEq[pid], ppg: r1(avg(puntos[pid])),
    con: { r: rec(con), pf: prom(con, 'pf'), pc: prom(con, 'pc') }, sin: { r: rec(sin), pf: prom(sin, 'pf'), pc: prom(sin, 'pc') },
    tiran, reemplazo, ult: sin.slice(-5).reverse().map((g) => [g.gano ? 1 : 0, g.pf, g.pc, g.riv, g.casa ? 1 : 0, fechaEU(g.f)]) };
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

// 6) Zonas de tiro: por jugador (sus tiros de campo) y por equipo (lo que permite a sus rivales); solo jugadores con 20 tiros o más
const zj = {}; for (const pid in zJug) { const j = zJug[pid]; if (ZN.reduce((t, z) => t + j[z][0], 0) >= 20) zj[pid] = j; }
const zn = { generado: res.generado, partidos: juegos.length, liga: zLiga, eq: zEq, j: zj };
const znTxt = JSON.stringify(zn);
console.log(`zonas de tiro: ${Object.keys(zEq).length} equipos · ${Object.keys(zj).length} jugadores · ${ZN.reduce((t, z) => t + zLiga[z][0], 0)} tiros · ${znTxt.length} bytes`);
if (Object.keys(zEq).length < 28 || Object.keys(zj).length < 100) throw new Error('Zonas de tiro: faltan datos, no se sube');

if (CARPETA) { fs.mkdirSync(CARPETA, { recursive: true }); fs.writeFileSync(path.join(CARPETA, 'sinel.json'), txt); fs.writeFileSync(path.join(CARPETA, 'defpos.json'), dpTxt); fs.writeFileSync(path.join(CARPETA, 'zonas.json'), znTxt); fs.writeFileSync(path.join(CARPETA, 'maximos.json'), mxTxt); process.exit(0); }
if (!process.env.ENVIO_TOKEN) throw new Error('Falta ENVIO_TOKEN');
const subir = async (archivo, cuerpo) => {
  const r = await fetch(`${SITIO}/api/${archivo}`, { method: 'PUT', headers: { Authorization: `Bearer ${process.env.ENVIO_TOKEN}`, 'Content-Type': 'application/json' }, body: cuerpo, signal: AbortSignal.timeout(20000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.ok) throw new Error(`No se pudo subir ${archivo} (HTTP ${r.status} ${j.error || ''})`);
  console.log('Subido', archivo);
};
await subir('sinel.json', txt);
await subir('defpos.json', dpTxt);
await subir('zonas.json', znTxt);
await subir('maximos.json', mxTxt);
