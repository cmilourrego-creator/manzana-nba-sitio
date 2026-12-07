// Utilidades compartidas por los bots de X de Manzana NBA.
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null);
const SOLO_IMAGEN = args.includes('--solo-imagen');
const MODO = (process.env.MODO || 'publicar').toLowerCase();
const SOCIAL_SET = process.env.TYPEFULLY_SOCIAL_SET || '376799';
const SALIDA = path.join(process.cwd(), 'salida');
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
const DATOS_URL = 'https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-datos/main/';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
const norm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\b(jr|sr|ii|iii|iv)\b/g, '').trim();

function hoyNY(delta = 0) {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
  const d = new Date(hoy + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + delta);
  return d.toISOString().slice(0, 10);
}
const fechaLarga = (f) => { const [y, m, d] = f.split('-').map(Number); return `${d} ${MESES[m - 1]} ${y}`; };
const fechaCorta = (f) => { const [, m, d] = f.split('-').map(Number); return `${d} ${MESES[m - 1]}`; };
const horaCO = (iso) => new Date(iso).toLocaleTimeString('es-CO', { timeZone: 'America/Bogota', hour: 'numeric', minute: '2-digit', hour12: true })
  .replace(/\s*a\.?\s*m\.?/i, ' a. m.').replace(/\s*p\.?\s*m\.?/i, ' p. m.').replace(/ /g, ' ');

async function getJSON(url, intentos = 3) {
  for (let i = 1; i <= intentos; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return r.json();
      console.warn(`${url} → ${r.status} (intento ${i})`);
    } catch (e) { console.warn(`${url} falló (intento ${i}): ${e.message}`); }
    if (i < intentos) await espera(4000 * i);
  }
  throw new Error(`No pude leer ${url}`);
}

// Fixtures de prueba: --datos carpeta con scoreboard.json, summary_<id>.json, datos_nba.json, lesiones.json, standings.json
const FIX = opt('--datos');
const fix = (n) => (FIX && fs.existsSync(path.join(FIX, n)) ? JSON.parse(fs.readFileSync(path.join(FIX, n), 'utf8')) : null);

const scoreboard = async (fecha) => fix('scoreboard.json') || getJSON(`${ESPN}/scoreboard?dates=${fecha.replace(/-/g, '')}`);
const resumen = async (id) => fix(`summary_${id}.json`) || getJSON(`${ESPN}/summary?event=${id}`);
const datosNBA = async () => fix('datos_nba.json') || getJSON(DATOS_URL + 'datos_nba.json').catch(() => null);
const lesiones = async () => fix('lesiones.json') || getJSON(DATOS_URL + 'lesiones.json').catch(() => null);
const posiciones = async () => fix('standings.json') || getJSON('https://site.api.espn.com/apis/v2/sports/basketball/nba/standings').catch(() => null);

// Abreviaturas de datos_nba.json (NBA.com) → ESPN
const A_ESPN = { GSW: 'GS', SAS: 'SA', NOP: 'NO', NYK: 'NY', UTA: 'UTAH', WAS: 'WSH' };
const aEspn = (a) => A_ESPN[a] || a;
const logoEquipo = (abr) => `https://a.espncdn.com/i/teamlogos/nba/500/${String(abr).toLowerCase()}.png`;

const LOGO = fs.readFileSync(path.join(__dirname, 'logo.svg'), 'utf8');
const logoMarca = (px, id) => LOGO.replace(/width="100" height="100"/, `width="${px}" height="${px}"`).replace(/mkbX/g, id || 'mkbX');
const FUENTES = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=Inter:wght@400;600;700;800;900&display=swap" rel="stylesheet">`;

// Renderiza páginas HTML de 1080x1350 a PNG
async function renderizar(paginas) {
  const { chromium } = require('playwright');
  fs.mkdirSync(SALIDA, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  const out = [];
  for (const { html, nombre, alto = 1350 } of paginas) {
    await page.setViewportSize({ width: 1080, height: alto });
    await page.setContent(html, { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await page.evaluate(() => document.fonts && document.fonts.ready);
    await page.evaluate(() => {
      document.querySelectorAll('img').forEach((im) => { if (!im.naturalWidth) im.style.visibility = 'hidden'; });
      // Ajusta textos con data-fit="ancho" hasta que quepan
      document.querySelectorAll('[data-fit]').forEach((el) => {
        const max = Number(el.dataset.fit); el.style.display = 'inline-block';
        let sz = parseFloat(getComputedStyle(el).fontSize);
        while (el.offsetWidth > max && sz > 40) { sz -= 4; el.style.fontSize = sz + 'px'; }
      });
    });
    const f = path.join(SALIDA, nombre);
    await page.screenshot({ path: f, clip: { x: 0, y: 0, width: 1080, height: alto } });
    out.push(f);
  }
  await browser.close();
  return out;
}

// X cuenta emojis como 2 caracteres y los enlaces como 23
function largoX(t) {
  let n = 0;
  for (const ch of t.replace(/\S+\.(com|co|net|org)\S*/g, 'x'.repeat(23))) n += ch.codePointAt(0) > 0x10ff ? 2 : 1;
  return n;
}
const primeroQueQuepa = (ops) => ops.find((t) => largoX(t) <= 280) || ops[ops.length - 1];

// ---------------- Typefully ----------------
async function tf(metodo, ruta, cuerpo) {
  const r = await fetch('https://api.typefully.com/v2' + ruta, {
    method: metodo,
    headers: { Authorization: `Bearer ${process.env.TYPEFULLY_API_KEY}`, 'Content-Type': 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(`Typefully ${metodo} ${ruta} → ${r.status}: ${txt.slice(0, 500)}`);
  return txt ? JSON.parse(txt) : {};
}

async function subirImagen(archivo, alt) {
  const { media_id, upload_url } = await tf('POST', `/social-sets/${SOCIAL_SET}/media/upload`, { file_name: path.basename(archivo), alt_text: String(alt || '').slice(0, 1000) });
  const put = await fetch(upload_url, { method: 'PUT', body: fs.readFileSync(archivo) });
  if (!put.ok) throw new Error(`Subida de imagen falló: ${put.status}`);
  for (let i = 0; i < 30; i++) {
    const m = await tf('GET', `/social-sets/${SOCIAL_SET}/media/${media_id}`);
    if (m.status === 'ready') return media_id;
    if (m.status === 'failed') throw new Error('Typefully no pudo procesar la imagen');
    await espera(2000);
  }
  throw new Error('La imagen no quedó lista a tiempo');
}

// posts: [{ texto, imagenes: [archivo], alt }] → un hilo en X
async function publicar(titulo, posts) {
  const resumenTxt = posts.map((p, i) => `--- post ${i + 1} (${largoX(p.texto)} caracteres) · ${p.imagenes.map((a) => path.basename(a)).join(', ')}\n${p.texto}`).join('\n\n');
  fs.mkdirSync(SALIDA, { recursive: true });
  fs.writeFileSync(path.join(SALIDA, `${titulo.replace(/[^\w-]+/g, '_')}.txt`), resumenTxt);
  console.log(`\n${resumenTxt}\n`);
  if (SOLO_IMAGEN) return;
  if (!process.env.TYPEFULLY_API_KEY) throw new Error('Falta el secreto TYPEFULLY_API_KEY');
  const xPosts = [];
  for (const p of posts) {
    const media = [];
    for (const a of p.imagenes) media.push(await subirImagen(a, p.alt));
    xPosts.push({ text: p.texto, media_ids: media });
  }
  const cuerpo = { draft_title: titulo, platforms: { x: { enabled: true, posts: xPosts } } };
  if (MODO === 'publicar') cuerpo.publish_at = 'now';
  else if (MODO === 'cola') cuerpo.publish_at = 'next-free-slot';
  const d = await tf('POST', `/social-sets/${SOCIAL_SET}/drafts`, cuerpo);
  console.log(`Typefully: ${titulo} → borrador ${d.id} · ${MODO === 'publicar' ? 'publicándose en X' : MODO === 'cola' ? 'en la cola' : 'guardado como borrador'}`);
}

// Último estado de cada jugador en el canal de lesiones (últimas 36 h)
function estadosLesion(les) {
  const m = new Map();
  const lim = Date.now() - 36 * 3600e3;
  for (const it of (les && les.items) || []) {
    if (it.tipo !== 'jugador' || !it.jugador || new Date(it.t).getTime() < lim) continue;
    const k = norm(it.jugador), prev = m.get(k);
    if (!prev || it.t > prev.t) m.set(k, it);
  }
  return (nombre) => (m.get(norm(nombre)) || {}).estado || null;
}

module.exports = {
  SOLO_IMAGEN, MODO, SALIDA, esc, norm, hoyNY, fechaLarga, fechaCorta, horaCO, scoreboard, resumen, datosNBA, lesiones, posiciones,
  aEspn, logoEquipo, logoMarca, FUENTES, renderizar, largoX, primeroQueQuepa, publicar, estadosLesion, opt,
};
