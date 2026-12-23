// Genera las imágenes de vista previa (1200×630) de cada jugador NBA: dist/og/j/<idESPN>.jpg
// y un índice compacto dist/og/datos.json que usa el worker para el título y la descripción.
// Uso: node og/generar.mjs <carpeta-salida> <datos_nba.json> [ids separados por coma para probar]
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const [OUT = 'dist', DATOS = 'datos_nba.json', SOLO = ''] = process.argv.slice(2);
const DIR = path.dirname(new URL(import.meta.url).pathname);
const F = (n) => fs.readFileSync(path.join(DIR, 'fonts', n));
const fonts = [
  { name: 'Bebas', data: F('BebasNeue.ttf'), weight: 400 },
  { name: 'Archivo', data: F('ArchivoBlack.ttf'), weight: 400 },
  { name: 'Inter', data: F('Inter-600.ttf'), weight: 600 },
  { name: 'Inter', data: F('Inter-800.ttf'), weight: 800 },
];
const LOGO = 'data:image/png;base64,' + fs.readFileSync(path.join(DIR, 'logo-og.png')).toString('base64');
const POS = { G: 'Guardia', PG: 'Base', SG: 'Escolta', SF: 'Alero', PF: 'Ala-pívot', F: 'Alero', C: 'Pívot', 'G-F': 'Escolta', 'F-G': 'Alero', 'F-C': 'Ala-pívot', 'C-F': 'Pívot' };
const API = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
const slug = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const norm = (s) => slug(s).replace(/-/g, ' ');
let ultimoError = '';
async function get(u, tipo = 'json', intentos = 3) {
  for (let i = 0; i < intentos; i++) {
    try {
      const r = await fetch(u, { signal: AbortSignal.timeout(20000) });
      if (r.ok) return tipo === 'json' ? r.json() : Buffer.from(await r.arrayBuffer());
      ultimoError = `HTTP ${r.status} en ${u.split('?')[0]}`;
      if (r.status === 404) return null;
    } catch (e) { ultimoError = `${e.name}: ${e.message}${e.cause ? ' (' + (e.cause.code || e.cause.message) + ')' : ''} en ${u.split('?')[0]}`; }
    await new Promise((ok) => setTimeout(ok, 800 * (i + 1)));
  }
  return null;
}
const b64 = (buf) => 'data:image/png;base64,' + buf.toString('base64');
const hex = (c, d) => (/^[0-9a-f]{6}$/i.test(c || '') ? '#' + c : d);
const lum = (h) => { h = h.replace('#', ''); return 0.299 * parseInt(h.slice(0, 2), 16) + 0.587 * parseInt(h.slice(2, 4), 16) + 0.114 * parseInt(h.slice(4, 6), 16); };

function h(type, style, ...children) { return { type, props: { style, children: children.flat().filter((x) => x !== null && x !== false && x !== undefined) } }; }
function img(src, style) { return { type: 'img', props: { src, style } }; }

function tarjeta(j) {
  const partes = j.nombre.trim().split(/\s+/), nom = partes[0], ape = partes.slice(1).join(' ') || partes[0];
  const tildeArriba = /[\u0300-\u0304\u0306-\u030c]/.test(ape.toUpperCase().normalize('NFD'));   // Č, Ó, Ë...: más aire sobre el apellido
  const largo = ape.length, tam = largo <= 7 ? 168 : largo <= 9 ? 146 : largo <= 12 ? 118 : largo <= 15 ? 96 : 80;
  let col = hex(j.color, '#1F2937');
  if (lum(col) < 28) col = hex(j.alt, '#2A2A30');   // equipos negros: se usa el color alterno para que se note
  const meta = [j.equipoNombre, j.camiseta ? '#' + j.camiseta : '', POS[j.pos] || ''].filter(Boolean).join(' · ');
  // Fondo negro con un brillo suave del color del equipo detrás del jugador (como las tarjetas de la página, opción C);
  // escudo chico y suave en la esquina
  return h('div', { width: 1200, height: 630, display: 'flex', position: 'relative', background: '#0B0B0B', fontFamily: 'Inter', overflow: 'hidden' },
    h('div', { position: 'absolute', left: 0, top: 0, width: 1200, height: 630, display: 'flex', backgroundImage: `radial-gradient(circle at 78% 42%, ${col}7A 0%, transparent 62%)` }),
    j.logo ? img(j.logo, { position: 'absolute', right: 36, top: 36, width: 220, height: 220, opacity: 0.10 }) : null,
    j.foto ? img(j.foto, { position: 'absolute', right: -10, bottom: 0, width: 740, height: 540 }) : null,
    h('div', { position: 'absolute', left: 0, top: 0, width: 1200, height: 8, display: 'flex' },
      ...['#E5484D', '#F59E1B', '#F2C94C', '#2FB86B'].map((c) => h('div', { flex: 1, height: 8, background: c }))),
    h('div', { position: 'absolute', left: 64, top: 52, display: 'flex', alignItems: 'center' },
      img(LOGO, { width: 54, height: 54, marginRight: 16 }),
      h('div', { fontFamily: 'Archivo', fontSize: 30, color: '#F3F5F9', letterSpacing: 1 }, 'MANZANA NBA')),
    h('div', { position: 'absolute', left: 64, top: 168, width: 600, display: 'flex', flexDirection: 'column' },
      h('div', { fontSize: 38, fontWeight: 800, color: '#F59E1B', letterSpacing: 6, textTransform: 'uppercase' }, nom),
      h('div', { fontFamily: 'Bebas', fontSize: tam, lineHeight: 0.92, color: '#FFFFFF', textTransform: 'uppercase', marginTop: tildeArriba ? 6 + Math.round(tam * 0.14) : 6 }, ape),
      h('div', { fontSize: 26, fontWeight: 600, color: '#A7B0C0', marginTop: 14 }, meta)),
    h('div', { position: 'absolute', left: 64, bottom: 48, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' },
      h('div', { display: 'flex', fontSize: 23, fontWeight: 800, color: '#2B1A00', background: '#F59E1B', borderRadius: 999, padding: '10px 22px' }, 'Percentiles · últimos partidos · análisis'),
      h('div', { fontSize: 24, fontWeight: 800, color: '#F3F5F9', marginTop: 14, marginLeft: 4 }, 'manzanabasket.com')));
}
async function png(el) {
  const svg = await satori(el, { width: 1200, height: 630, fonts });
  const raw = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } }).render().asPng();
  return sharp(raw).jpeg({ quality: 84, mozjpeg: true }).toBuffer();   // JPG: ~10 veces más liviano que PNG
}

const t0 = Date.now();
const datos = JSON.parse(fs.readFileSync(DATOS, 'utf8'));
const porNombre = {};
(datos.jugadores || []).forEach((p) => { porNombre[norm(p.nombre)] = p; });
// ESPN escribe los nombres sin tildes (Doncic); los datos del sitio los tienen bien (Dončić): se usan esos si coinciden
const nombreConTilde = (n) => porNombre[norm(n)]?.nombre || n;
const equipos = ((await get(`${API}/teams`))?.sports?.[0]?.leagues?.[0]?.teams || []).map((x) => x.team);
if (!equipos.length) throw new Error('ESPN no respondió la lista de equipos: ' + ultimoError);
const lista = [];
for (const t of equipos) {
  const r = await get(`${API}/teams/${t.id}/roster`);
  (r?.athletes || []).forEach((a) => lista.push({ id: a.id, nombre: nombreConTilde(a.displayName || a.fullName), pos: a.position?.abbreviation, camiseta: a.jersey, equipoNombre: t.displayName, equipoCorto: t.shortDisplayName || t.name || t.abbreviation, abbr: t.abbreviation, color: t.color, alt: t.alternateColor, logoUrl: t.logos?.[0]?.href }));
}
const sel = SOLO ? lista.filter((x) => SOLO.split(',').includes(x.id)) : lista;
fs.mkdirSync(path.join(OUT, 'og', 'j'), { recursive: true });
const logos = {};
let hechas = 0, fallas = 0;
const indice = { t: datos.temporada || '', j: {}, s: {} };
const cola = [...sel];
async function trabajador() {
  while (cola.length) {
    const j = cola.shift();
    try {
      if (j.logoUrl && !(j.abbr in logos)) logos[j.abbr] = get(j.logoUrl.replace('/500/', '/500/'), 'buf').then((b) => (b ? b64(b) : null));
      j.logo = await logos[j.abbr];
      const foto = await get(`https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${j.id}.png&w=740&h=540&scale=crop&cquality=80&location=origin`, 'buf', 2);
      j.foto = foto && foto.length > 2000 ? b64(foto) : null;
      fs.writeFileSync(path.join(OUT, 'og', 'j', `${j.id}.jpg`), await png(tarjeta(j)));
      hechas++;
    } catch (e) { fallas++; console.warn('sin imagen', j.id, j.nombre, e.message); }
  }
}
await Promise.all(Array.from({ length: 8 }, trabajador));
// Imagen fija para los enlaces de comparación (?cmp=)
try {
  const cmp = h('div', { width: 1200, height: 630, display: 'flex', position: 'relative', background: '#050506', fontFamily: 'Inter', overflow: 'hidden' },
    h('div', { position: 'absolute', right: 0, top: 0, width: 700, height: 630, display: 'flex', backgroundImage: 'linear-gradient(90deg, #050506 0%, #3A2406 55%, #7A4A06 100%)' }),
    h('div', { position: 'absolute', left: 0, top: 0, width: 1200, height: 8, display: 'flex' },
      ...['#E5484D', '#F59E1B', '#F2C94C', '#2FB86B'].map((c) => h('div', { flex: 1, height: 8, background: c }))),
    h('div', { position: 'absolute', left: 64, top: 52, display: 'flex', alignItems: 'center' },
      img(LOGO, { width: 54, height: 54, marginRight: 16 }),
      h('div', { fontFamily: 'Archivo', fontSize: 30, color: '#F3F5F9', letterSpacing: 1 }, 'MANZANA NBA')),
    h('div', { position: 'absolute', left: 64, top: 176, display: 'flex', flexDirection: 'column' },
      h('div', { fontSize: 38, fontWeight: 800, color: '#F59E1B', letterSpacing: 6 }, 'COMPARADOR'),
      h('div', { fontFamily: 'Bebas', fontSize: 168, lineHeight: 0.92, color: '#FFFFFF', marginTop: 6 }, '¿QUIÉN DOMINA?'),
      h('div', { fontSize: 28, fontWeight: 600, color: '#A7B0C0', marginTop: 14 }, 'Hasta 3 jugadores, cara a cara, con los números de la temporada')),
    h('div', { position: 'absolute', right: 70, top: 150, display: 'flex' },
      ...['#E5484D', '#F2C94C', '#2FB86B'].map((c, i) => h('div', { width: 26, height: [250, 330, 200][i], marginLeft: 22, marginTop: [80, 0, 130][i], borderRadius: 13, background: c }))),
    h('div', { position: 'absolute', left: 64, bottom: 48, display: 'flex', flexDirection: 'column', alignItems: 'flex-start' },
      h('div', { display: 'flex', fontSize: 23, fontWeight: 800, color: '#2B1A00', background: '#F59E1B', borderRadius: 999, padding: '10px 22px' }, 'Puntos · rebotes · asistencias · tiro'),
      h('div', { fontSize: 24, fontWeight: 800, color: '#F3F5F9', marginTop: 14, marginLeft: 4 }, 'manzanabasket.com')));
  fs.writeFileSync(path.join(OUT, 'og', 'comparar.jpg'), await png(cmp));
  indice.c = 1;
} catch (e) { console.warn('sin imagen de comparación', e.message); }
// Índice para el worker: datos por id de ESPN (enlaces ?j=) y por nombre (enlaces ?cmp=)
const fila = (p) => p && { pts: p.stats?.PTS?.valor, reb: p.stats?.REB?.valor, ast: p.stats?.AST?.valor, pj: p.pj };
lista.forEach((j) => { indice.j[j.id] = { n: j.nombre, e: j.equipoCorto || j.abbr, img: fs.existsSync(path.join(OUT, 'og', 'j', `${j.id}.jpg`)) ? 1 : 0, ...fila(porNombre[norm(j.nombre)]) }; });
(datos.jugadores || []).forEach((p) => { indice.s[slug(p.nombre)] = { n: p.nombre, e: p.equipo, ...fila(p) }; });
fs.writeFileSync(path.join(OUT, 'og', 'datos.json'), JSON.stringify(indice));
console.log(`OG: ${hechas} imágenes, ${fallas} fallas, ${lista.length} jugadores en planteles, ${((Date.now() - t0) / 1000).toFixed(0)} s`);
