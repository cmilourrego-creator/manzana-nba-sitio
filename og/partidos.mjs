// Bot de imágenes de vista previa de partidos (1200×630, escudos chicos; diseño aprobado el 23 dic).
// Revisa la jornada de ESPN (ayer, hoy y mañana, hora de EE. UU.) y sube a manzanabasket.com:
//   - «previa» de cada partido por jugar que empieza en menos de 30 h (una vez),
//   - «final» de cada partido terminado (una vez).
// El worker (worker/ogpartido.js) las guarda 30 días y las muestra al compartir ?partido=<id>.
// Uso: node og/partidos.mjs --chequear   (sin dependencias: dice si hay algo que hacer, para GitHub Actions)
//      node og/partidos.mjs              (genera y sube; necesita ENVIO_TOKEN y `npm ci` en og/)
//      node og/partidos.mjs --carpeta <dir> [ids]   (genera en una carpeta sin subir nada, para probar)
import fs from 'node:fs';
import path from 'node:path';

const SITIO = process.env.OG_SITIO || 'https://manzanabasket.com';
const API = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
const DIR = path.dirname(new URL(import.meta.url).pathname);
const args = process.argv.slice(2);
const CHEQUEAR = args.includes('--chequear');
const CARPETA = args.includes('--carpeta') ? args[args.indexOf('--carpeta') + 1] : '';
const SOLO = CARPETA ? (args[args.indexOf('--carpeta') + 2] || '').split(',').filter(Boolean) : [];
async function get(u, tipo = 'json', intentos = 3) {
  for (let i = 0; i < intentos; i++) {
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(20000) });
      if (r.ok) return tipo === 'json' ? r.json() : Buffer.from(await r.arrayBuffer());
      if (r.status === 404) return null;
    } catch (e) { /* reintenta */ }
    await new Promise((ok) => setTimeout(ok, 800 * (i + 1)));
  }
  return null;
}
const LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(DIR, 'logo-transp.png')).toString('base64');

const hex = (c, d) => (/^[0-9a-f]{6}$/i.test(c || '') ? '#' + c : d);
const lum = (h) => { h = h.replace('#', ''); return 0.299 * parseInt(h.slice(0, 2), 16) + 0.587 * parseInt(h.slice(2, 4), 16) + 0.114 * parseInt(h.slice(4, 6), 16); };
function h(type, style, ...children) { return { type, props: { style, children: children.flat().filter((x) => x !== null && x !== false && x !== undefined) } }; }
function img(src, style) { return { type: 'img', props: { src, style } }; }
const color = (t) => { let c = hex(t.color, '#2A2A30'); if (lum(c) < 28) c = hex(t.alternateColor, '#2A2A30'); if (lum(c) > 225) c = '#8A8F98'; return c; };

const logos = {};
async function equipo(c) {
  const t = c.team, ab = String(t.abbreviation || '').toLowerCase();
  if (!(ab in logos)) { const b = await get(`https://a.espncdn.com/i/teamlogos/nba/500/${ab}.png`, 'buf'); logos[ab] = b ? 'data:image/png;base64,' + b.toString('base64') : null; }
  const logo = logos[ab];
  const lid = (n) => (c.leaders || []).find((l) => l.name === n)?.leaders?.[0];
  return { nombre: t.shortDisplayName, ab: t.abbreviation, rec: (c.records || [])[0]?.summary || '', score: Number(c.score || 0), col: color(t), logo, lid };
}

const barra = () => h('div', { position: 'absolute', left: 0, top: 0, width: 1200, height: 8, display: 'flex' },
  ...['#E5484D', '#F59E1B', '#F2C94C', '#2FB86B'].map((c) => h('div', { flex: 1, height: 8, background: c })));
const marca = () => h('div', { position: 'absolute', left: 56, top: 44, display: 'flex', alignItems: 'center' },
  img(LOGO, { width: 50, height: 50, marginRight: 14 }),
  h('div', { fontFamily: 'Archivo', fontSize: 27, color: '#F3F5F9', letterSpacing: 1 }, 'MANZANA NBA'));
const etiqueta = (txt, fondo, borde, colorTxt) => h('div', { position: 'absolute', right: 56, top: 50, display: 'flex', fontSize: 22, fontWeight: 800, letterSpacing: 2, color: colorTxt, background: fondo, border: `2px solid ${borde}`, borderRadius: 10, padding: '6px 16px' }, txt);
const brillo = (a, b) => h('div', { position: 'absolute', left: 0, top: 0, width: 1200, height: 630, display: 'flex',
  backgroundImage: `radial-gradient(circle at 12% 52%, ${a}66 0%, transparent 46%), radial-gradient(circle at 88% 52%, ${b}66 0%, transparent 46%)` });
const escudo = (e) => h('div', { width: 132, height: 132, borderRadius: 66, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,.45)', border: '2px solid rgba(255,255,255,.14)' },
  e.logo ? img(e.logo, { width: 100, height: 100 }) : null);
const lado = (e, apagado) => h('div', { width: 300, display: 'flex', flexDirection: 'column', alignItems: 'center' },
  escudo(e),
  h('div', { fontFamily: 'Bebas', fontSize: e.nombre.length <= 8 ? 64 : e.nombre.length <= 10 ? 56 : 48, lineHeight: 1, whiteSpace: 'nowrap', color: apagado ? '#8B93A1' : '#FFFFFF', marginTop: 16, letterSpacing: 1 }, e.nombre.toUpperCase()),
  h('div', { fontSize: 24, fontWeight: 600, color: '#A7B0C0', marginTop: 4 }, e.rec));
const pie = (...hijos) => h('div', { position: 'absolute', left: 56, right: 56, bottom: 40, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }, ...hijos);
const web = () => h('div', { fontSize: 24, fontWeight: 800, color: '#F3F5F9' }, 'manzanabasket.com');

function final(ev, A, H, fecha) {
  const ganaA = A.score > H.score;
  const top = [A, H].map((e) => e.lid('points')).filter(Boolean).sort((x, y) => Number(y.value) - Number(x.value))[0];
  return h('div', { width: 1200, height: 630, display: 'flex', position: 'relative', background: '#000000', fontFamily: 'Inter', overflow: 'hidden' },
    brillo(A.col, H.col), barra(), marca(), etiqueta('FINAL · ' + fecha, 'rgba(0,0,0,.5)', 'rgba(255,255,255,.35)', '#FFFFFF'),
    h('div', { position: 'absolute', left: 0, top: 172, width: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center' },
      lado(A, !ganaA),
      h('div', { width: 520, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Bebas', fontSize: String(A.score).length + String(H.score).length >= 6 ? 178 : 210, lineHeight: 1 },
        h('div', { color: ganaA ? '#FFFFFF' : '#6B7280' }, String(A.score)),
        h('div', { display: 'flex', color: '#5B6270', fontFamily: 'Inter', fontWeight: 800, fontSize: 96, lineHeight: 1, margin: '0 26px', paddingBottom: 34 }, '–'),
        h('div', { color: ganaA ? '#6B7280' : '#FFFFFF' }, String(H.score))),
      lado(H, ganaA)),
    pie(top ? h('div', { display: 'flex', fontSize: 25, fontWeight: 800, color: '#2B1A00', background: '#F59E1B', borderRadius: 999, padding: '10px 24px' }, `★ ${top.athlete.displayName} · ${top.displayValue} PTS`) : h('div', {}), web()));
}

function previa(ev, A, H, dia, hora) {
  const fig = (e) => { const r = e.lid('rating'); const p = e.lid('pointsPerGame'); const rb = e.lid('reboundsPerGame');
    if (!p) return h('div', { width: 500, display: 'flex' });
    const nom = (r || p).athlete.displayName; const reb = rb && rb.athlete.displayName === nom ? ` · ${rb.displayValue} REB` : '';
    return h('div', { width: 500, display: 'flex', flexDirection: 'column', padding: '14px 22px', borderRadius: 14, background: 'rgba(255,255,255,.05)', border: '1px solid rgba(255,255,255,.12)' },
      h('div', { fontSize: 18, fontWeight: 800, color: '#F59E1B', letterSpacing: 2 }, 'FIGURA · ' + e.nombre.toUpperCase()),
      h('div', { fontSize: 27, fontWeight: 800, color: '#FFFFFF', marginTop: 4 }, nom),
      h('div', { fontSize: 22, fontWeight: 600, color: '#A7B0C0', marginTop: 2 }, `${p.displayValue} PTS${reb} por partido`)); };
  return h('div', { width: 1200, height: 630, display: 'flex', position: 'relative', background: '#000000', fontFamily: 'Inter', overflow: 'hidden' },
    brillo(A.col, H.col), barra(), marca(), etiqueta('PREVIA', 'rgba(245,158,27,.16)', 'rgba(245,158,27,.75)', '#F59E1B'),
    h('div', { position: 'absolute', left: 0, top: 124, width: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center' },
      lado(A, false),
      h('div', { width: 520, display: 'flex', flexDirection: 'column', alignItems: 'center' },
        h('div', { fontSize: 26, fontWeight: 800, color: '#A7B0C0', letterSpacing: 4 }, dia),
        h('div', { fontFamily: 'Bebas', fontSize: 170, lineHeight: 1, color: '#FFFFFF', marginTop: 6 }, hora),
        h('div', { fontSize: 20, fontWeight: 600, color: '#8B93A1', marginTop: 2 }, 'hora de Chile')),
      lado(H, false)),
    h('div', { position: 'absolute', left: 56, right: 56, bottom: 96, display: 'flex', justifyContent: 'space-between' }, fig(A), fig(H)),
    pie(h('div', { fontSize: 22, fontWeight: 600, color: '#A7B0C0' }, 'Cara a cara · lesiones · quintetos'), web()));
}


// Fecha de la jornada (hora de EE. UU., como la agenda de ESPN) en YYYYMMDD
const ymd = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(t)).replace(/-/g, '');
const DIAS = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'], MESES = ['ENE', 'FEB', 'MAR', 'ABR', 'MAY', 'JUN', 'JUL', 'AGO', 'SEP', 'OCT', 'NOV', 'DIC'];
const etiquetaDia = (s, conDia) => { const y = +s.slice(0, 4), m = +s.slice(4, 6) - 1, d = +s.slice(6, 8); const w = new Date(Date.UTC(y, m, d)).getUTCDay(); return `${conDia ? DIAS[w] + ' ' : ''}${d} ${MESES[m]}`; };
const horaCL = (iso) => new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));

// Qué partidos necesitan imagen
async function pendientes() {
  const ahora = Date.now(), dias = [...new Set([ahora - 864e5, ahora, ahora + 864e5].map(ymd))];
  const evs = [];
  for (const d of dias) {
    const sb = await get(`${API}/scoreboard?dates=${d}`);
    (sb?.events || []).forEach((e) => evs.push({ e, dia: d }));
  }
  let hay = {};
  if (!CARPETA) {
    const ids = evs.map((x) => x.e.id).join(',');
    const r = ids ? await get(`${SITIO}/api/og/estado?ids=${ids}`) : { ok: true, hay: {} };
    if (!r || !r.ok) { console.log('No se pudo leer qué imágenes hay en el sitio'); return null; }
    hay = r.hay || {};
  }
  const lista = [];
  for (const { e, dia } of evs) {
    const st = e.status?.type || {}, t = new Date(e.date).getTime();
    if (SOLO.length && !SOLO.includes(e.id)) continue;
    if (st.state === 'post' && st.completed && hay[e.id] !== 'final') lista.push({ e, dia, tipo: 'final' });
    else if (st.state === 'pre' && !hay[e.id] && t - ahora < 30 * 3600e3 && t - ahora > -3600e3) lista.push({ e, dia, tipo: 'previa' });
  }
  return lista;
}

async function main() {
  const lista = await pendientes();
  if (lista === null) { salida('no'); return; }
  console.log(lista.length ? `Imágenes por hacer: ${lista.map((x) => `${x.e.shortName} (${x.tipo})`).join(', ')}` : 'Nada por hacer');
  if (CHEQUEAR) { salida(lista.length ? 'si' : 'no'); return; }
  if (!lista.length) return;
  if (!CARPETA && !process.env.ENVIO_TOKEN) throw new Error('Falta ENVIO_TOKEN');
  const [{ default: satori }, { Resvg }, { default: sharp }] = await Promise.all([import('satori'), import('@resvg/resvg-js'), import('sharp')]);
  const F = (n) => fs.readFileSync(path.join(DIR, 'fonts', n));
  const fonts = [
    { name: 'Bebas', data: F('BebasNeue.ttf'), weight: 400 },
    { name: 'Archivo', data: F('ArchivoBlack.ttf'), weight: 400 },
    { name: 'Inter', data: F('Inter-600.ttf'), weight: 600 },
    { name: 'Inter', data: F('Inter-800.ttf'), weight: 800 },
  ];
  let errores = 0;
  for (const { e, dia, tipo } of lista) {
    try {
      const cs = e.competitions[0].competitors;
      const A = await equipo(cs.find((c) => c.homeAway === 'away')), H = await equipo(cs.find((c) => c.homeAway === 'home'));
      const el = tipo === 'final' ? final(e, A, H, etiquetaDia(dia, false)) : previa(e, A, H, etiquetaDia(ymd(e.date), true), horaCL(e.date));
      const svg = await satori(el, { width: 1200, height: 630, fonts });
      const jpg = await sharp(new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng()).jpeg({ quality: 86 }).toBuffer();
      const nombre = `${e.id}-${tipo}.jpg`;
      if (CARPETA) { fs.mkdirSync(CARPETA, { recursive: true }); fs.writeFileSync(path.join(CARPETA, nombre), jpg); console.log(`  ${e.shortName}: ${nombre} (${jpg.length} bytes)`); continue; }
      const r = await fetch(`${SITIO}/api/og/p/${nombre}`, { method: 'PUT', headers: { Authorization: `Bearer ${process.env.ENVIO_TOKEN}`, 'Content-Type': 'image/jpeg' }, body: jpg, signal: AbortSignal.timeout(20000) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) { errores++; console.log(`  ${e.shortName} ${tipo}: no se pudo subir (HTTP ${r.status} ${j.error || ''})`); }
      else console.log(`  ${e.shortName} ${tipo}: subida (${jpg.length} bytes)`);
    } catch (err) { errores++; console.log(`  ${e.shortName} ${tipo}: error ${err.message}`); }
  }
  if (errores) { console.log(`${errores} con error`); process.exitCode = 1; }
}
function salida(v) { if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `toca=${v}\n`); console.log('toca=' + v); }
await main();
