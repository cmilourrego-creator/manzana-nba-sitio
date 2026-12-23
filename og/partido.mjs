// Imagen de vista previa (1200×630) de un partido: final y previa, con escudos chicos. Diseño aprobado el 23 dic (aún es simulación: falta el bot y el worker).
// Uso de prueba: node og/partido.mjs <carpeta-salida>
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.dirname(new URL(import.meta.url).pathname);
const F = (n) => fs.readFileSync(path.join(DIR, 'fonts', n));
const fonts = [
  { name: 'Bebas', data: F('BebasNeue.ttf'), weight: 400 },
  { name: 'Archivo', data: F('ArchivoBlack.ttf'), weight: 400 },
  { name: 'Inter', data: F('Inter-600.ttf'), weight: 600 },
  { name: 'Inter', data: F('Inter-800.ttf'), weight: 800 },
];
const LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(DIR, 'logo-transp.png')).toString('base64');
const API = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
const get = async (u, tipo = 'json') => { const r = await fetch(u); return tipo === 'json' ? r.json() : Buffer.from(await r.arrayBuffer()); };
const hex = (c, d) => (/^[0-9a-f]{6}$/i.test(c || '') ? '#' + c : d);
const lum = (h) => { h = h.replace('#', ''); return 0.299 * parseInt(h.slice(0, 2), 16) + 0.587 * parseInt(h.slice(2, 4), 16) + 0.114 * parseInt(h.slice(4, 6), 16); };
function h(type, style, ...children) { return { type, props: { style, children: children.flat().filter((x) => x !== null && x !== false && x !== undefined) } }; }
function img(src, style) { return { type: 'img', props: { src, style } }; }
const color = (t) => { let c = hex(t.color, '#2A2A30'); if (lum(c) < 28) c = hex(t.alternateColor, '#2A2A30'); if (lum(c) > 225) c = '#8A8F98'; return c; };

async function equipo(c) {
  const t = c.team, ab = String(t.abbreviation || '').toLowerCase();
  const logo = 'data:image/png;base64,' + (await get(`https://a.espncdn.com/i/teamlogos/nba/500/${ab}.png`, 'buf')).toString('base64');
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
  img(e.logo, { width: 100, height: 100 }));
const lado = (e, apagado) => h('div', { width: 300, display: 'flex', flexDirection: 'column', alignItems: 'center' },
  escudo(e),
  h('div', { fontFamily: 'Bebas', fontSize: 64, lineHeight: 1, color: apagado ? '#8B93A1' : '#FFFFFF', marginTop: 16, letterSpacing: 1 }, e.nombre.toUpperCase()),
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
      h('div', { width: 520, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Bebas', fontSize: 210, lineHeight: 1 },
        h('div', { color: ganaA ? '#FFFFFF' : '#6B7280' }, String(A.score)),
        h('div', { display: 'flex', color: '#5B6270', fontFamily: 'Inter', fontWeight: 800, fontSize: 96, lineHeight: 1, margin: '0 26px', paddingBottom: 34 }, '–'),
        h('div', { color: ganaA ? '#6B7280' : '#FFFFFF' }, String(H.score))),
      lado(H, ganaA)),
    pie(top ? h('div', { display: 'flex', fontSize: 25, fontWeight: 800, color: '#2B1A00', background: '#F59E1B', borderRadius: 999, padding: '10px 24px' }, `★ ${top.athlete.displayName} · ${top.displayValue} PTS`) : h('div', {}), web()));
}

function previa(ev, A, H, dia, hora) {
  const fig = (e) => { const r = e.lid('rating'); const p = e.lid('pointsPerGame'); const rb = e.lid('reboundsPerGame');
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

async function guardar(el, nombre) {
  const svg = await satori(el, { width: 1200, height: 630, fonts });
  const raw = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  await sharp(raw).jpeg({ quality: 86 }).toFile(nombre);
  console.log(nombre, fs.statSync(nombre).size, 'bytes');
}

const out = process.argv[2] || '.';
const ayer = await get(`${API}/scoreboard?dates=20261222`);
const evF = ayer.events.find((e) => e.id === '401910169');
const cF = evF.competitions[0].competitors;
await guardar(final(evF, await equipo(cF.find((c) => c.homeAway === 'away')), await equipo(cF.find((c) => c.homeAway === 'home')), '22 DIC'), path.join(out, 'og-partido-final.jpg'));
const hoy = await get(`${API}/scoreboard?dates=20261223`);
const evP = hoy.events.find((e) => /SA @ BKN/.test(e.shortName));
const cP = evP.competitions[0].competitors;
const hora = new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(evP.date));
await guardar(previa(evP, await equipo(cP.find((c) => c.homeAway === 'away')), await equipo(cP.find((c) => c.homeAway === 'home')), 'HOY · MIÉ 23 DIC', hora), path.join(out, 'og-partido-previa.jpg'));
