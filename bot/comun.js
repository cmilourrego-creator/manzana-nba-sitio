// Utilidades compartidas por los bots de X de Manzana NBA.
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const opt = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : null);
const SOLO_IMAGEN = args.includes('--solo-imagen');
// --chequear: solo decide si toca publicar (escribe toca=si|no en GITHUB_OUTPUT), sin generar imágenes
const CHEQUEAR = args.includes('--chequear');
// FORZAR=1 (ejecución manual): publica sin mirar horarios ni si ya se publicó
const FORZAR = process.env.FORZAR === '1' || process.env.FORZAR === 'true';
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
// Hora de Chile en formato 24 h (21:30), como en los posts de @manzanaNBA
const horaCL = (iso) => new Intl.DateTimeFormat('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));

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
const lesionesESPN = async () => fix('injuries.json') || getJSON(`${ESPN}/injuries`).catch(() => null);
const posiciones = async () => fix('standings.json') || getJSON('https://site.api.espn.com/apis/v2/sports/basketball/nba/standings').catch(() => null);

// Abreviaturas de datos_nba.json (NBA.com) → ESPN
const A_ESPN = { GSW: 'GS', SAS: 'SA', NOP: 'NO', NYK: 'NY', UTA: 'UTAH', WAS: 'WSH' };
const aEspn = (a) => A_ESPN[a] || a;
const logoEquipo = (abr) => `https://a.espncdn.com/i/teamlogos/nba/500/${String(abr).toLowerCase()}.png`;

const LOGO = fs.readFileSync(path.join(__dirname, 'logo.svg'), 'utf8');
const logoMarca = (px, id) => LOGO.replace(/width="100" height="100"/, `width="${px}" height="${px}"`).replace(/mkbX/g, id || 'mkbX');
const FUENTES = `<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=Inter:wght@400;600;700;800;900&display=swap" rel="stylesheet">`;

// ---------------- Estilo B (cabecera roja-naranja, colores de equipo, escudos y fotos) ----------------
// ESTILO_IMG=clasico vuelve a los diseños anteriores; FOTOS_LES=0 quita escudos y fotos
const ESTILO_B = process.env.ESTILO_IMG !== 'clasico';
const ESCUDOS = process.env.FOTOS_LES !== '0';
const rgbHex = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); const n = m ? parseInt(m[1], 16) : 0x333333; return [n >> 16, (n >> 8) & 255, n & 255]; };
const lumHex = (h) => { const [r, g, b] = rgbHex(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
// Color de equipo visible sobre fondo oscuro: si el principal es muy oscuro, el alternativo; si ambos, gris claro
const colorVivo = (t) => [t.color, t.color2].find((x) => x && lumHex(x) > 0.045) || '#9CA3AF';
const tinta = (h) => (lumHex(h) > 0.42 ? '#0B0B0F' : '#FFFFFF');
// Fotos de jugadores desde los planteles de ESPN (una consulta por equipo y ejecución)
const _planteles = {};
const claveNombre = (n) => norm(n).replace(/[^a-z0-9]/g, '');
async function fotosPlanteles(abrs) {
  await Promise.all([...new Set(abrs)].filter((a) => a && !_planteles[a]).map(async (a) => {
    const d = await getJSON(`${ESPN}/teams/${a.toLowerCase()}/roster`).catch(() => null);
    const m = {};
    for (const x of (d && d.athletes) || []) {
      const f = (x.headshot && x.headshot.href) || (x.id ? `https://a.espncdn.com/i/headshots/nba/players/full/${x.id}.png` : '');
      if (f) m[claveNombre(x.displayName || '')] = f;
    }
    _planteles[a] = m;
  }));
}
function fotoDe(abr, nombre) {
  const m = _planteles[abr] || {}, k = claveNombre(nombre || '');
  return m[k] || (k.length > 6 && (Object.entries(m).find(([x]) => x.endsWith(k.slice(-8))) || [])[1]) || '';
}
const CSS_B = `
  *{box-sizing:border-box;margin:0;padding:0}
  body{width:1080px;height:1350px;background:#0A0F1F;color:#fff;font-family:'Inter',sans-serif;overflow:hidden}
  .cap{position:relative;width:1080px;height:1350px}
  .bar{position:absolute;left:0;right:0;top:0;height:10px;z-index:1;background:linear-gradient(90deg,#E5484D 0 25%,#F59E1B 25% 50%,#F2C94C 50% 75%,#2FB86B 75%)}
  .hd{display:flex;align-items:center;gap:22px;height:180px;padding:40px 46px 30px;background:linear-gradient(90deg,#E5484D,#FF7A1A)}
  .hd svg{flex:none;width:96px;height:96px;filter:drop-shadow(0 4px 10px rgba(0,0,0,.35))}
  .hd h1{flex:1;font-family:'Archivo Black','Inter',sans-serif;font-size:62px;line-height:.92;letter-spacing:-.02em;text-transform:uppercase;white-space:nowrap;color:#fff}
  .dt{flex:none;padding:12px 20px;border:1px solid rgba(255,255,255,.25);border-radius:16px;background:rgba(0,0,0,.28);text-align:right;font-size:16px;font-weight:800;letter-spacing:.08em;line-height:1.5;text-transform:uppercase;color:#FFE3D3}
  .dt b{color:#fff}
  .ft{position:absolute;left:46px;right:46px;bottom:28px;display:flex;justify-content:space-between;font-size:16px;font-weight:800;letter-spacing:.06em;color:#8B93A1;white-space:nowrap}
  .ft b{color:#fff}
  .lgo{flex:none;width:40px;height:40px;object-fit:contain;filter:drop-shadow(0 0 2px rgba(255,255,255,.55)) drop-shadow(0 2px 4px rgba(0,0,0,.4))}
  .wm{position:absolute;width:240px;height:240px;object-fit:contain;opacity:.09;right:-50px;bottom:-70px;z-index:0}
  .der .wm{right:auto;left:-50px}
  .pill{display:inline-block;background:#F2C94C;color:#111;border-radius:999px;padding:8px 14px;font-family:'Archivo Black',sans-serif;font-weight:400;box-shadow:0 6px 18px rgba(0,0,0,.45)}`;
const cabeceraB = (l1, l2, dt) => `<div class="bar"></div><div class="hd">${logoMarca(96)}<h1>${l1}<br>${l2}</h1><div class="dt">${dt}</div></div>`;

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
// Reintenta ante límite de solicitudes (429), errores del servidor (5xx) o fallas de red
async function tf(metodo, ruta, cuerpo, intentos = 5) {
  for (let i = 1; ; i++) {
    let r, txt;
    try {
      r = await fetch('https://api.typefully.com/v2' + ruta, {
        method: metodo,
        headers: { Authorization: `Bearer ${process.env.TYPEFULLY_API_KEY}`, 'Content-Type': 'application/json' },
        body: cuerpo ? JSON.stringify(cuerpo) : undefined,
      });
      txt = await r.text();
    } catch (e) {
      if (i >= intentos) throw new Error(`Typefully ${metodo} ${ruta} sin respuesta: ${e.message}`);
      console.warn(`Typefully sin respuesta (intento ${i}): ${e.message}`); await espera(5000 * i); continue;
    }
    if (r.ok) return txt ? JSON.parse(txt) : {};
    if ((r.status === 429 || r.status >= 500) && i < intentos) {
      const ra = Number(r.headers.get('retry-after'));
      const ms = ra > 0 ? Math.min(ra, 120) * 1000 : 10000 * i;
      console.warn(`Typefully ${metodo} ${ruta} → ${r.status}, reintento en ${Math.round(ms / 1000)} s`); await espera(ms); continue;
    }
    throw new Error(`Typefully ${metodo} ${ruta} → ${r.status}: ${String(txt).slice(0, 500)}`);
  }
}

async function subirImagen(archivo, alt) {
  const { media_id, upload_url } = await tf('POST', `/social-sets/${SOCIAL_SET}/media/upload`, { file_name: path.basename(archivo), alt_text: String(alt || '').slice(0, 1000) });
  const datos = fs.readFileSync(archivo);
  for (let i = 1; ; i++) {
    const put = await fetch(upload_url, { method: 'PUT', body: datos }).catch((e) => ({ ok: false, status: e.message }));
    if (put.ok) break;
    if (i >= 4) throw new Error(`Subida de imagen falló: ${put.status}`);
    console.warn(`Subida de imagen falló (${put.status}), reintento ${i}`); await espera(5000 * i);
  }
  for (let i = 0; i < 30; i++) {
    const m = await tf('GET', `/social-sets/${SOCIAL_SET}/media/${media_id}`);
    if (m.status === 'ready') return media_id;
    if (m.status === 'failed') throw new Error('Typefully no pudo procesar la imagen');
    await espera(2000);
  }
  throw new Error('La imagen no quedó lista a tiempo');
}

// Borradores recientes de la cuenta (para no publicar dos veces lo mismo)
async function buscarBorrador(titulo) {
  if (!process.env.TYPEFULLY_API_KEY) return null;
  const r = await tf('GET', `/social-sets/${SOCIAL_SET}/drafts?limit=50&order_by=-created_at`);
  // Los borradores sin programar (pruebas manuales) no cuentan, salvo que el bot mismo trabaje en modo borrador
  const vale = (d) => (MODO === 'borrador' ? d.status !== 'error' : ['scheduled', 'published', 'publishing'].includes(d.status));
  return (r.results || []).find((d) => d.draft_title === titulo && vale(d)) || null;
}
async function reprogramar(id, iso) {
  return tf('PATCH', `/social-sets/${SOCIAL_SET}/drafts/${id}`, { publish_at: iso });
}
function marcar(toca) {
  if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `toca=${toca ? 'si' : 'no'}\n`);
  console.log(toca ? '→ Toca publicar.' : '→ No toca publicar ahora.');
}
const horaChile = (d = new Date()) => Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Santiago', hour: '2-digit', hourCycle: 'h23' }).format(d));

// posts: [{ texto, imagenes: [archivo], alt }] → un hilo en X
// cuando: ISO para programar a esa hora (si el modo es publicar); por defecto se publica ya
// X (vía Typefully) se puede pausar sin tocar Telegram: variable X_ACTIVO=0
const X_ACTIVO = process.env.X_ACTIVO !== '0';

async function publicar(titulo, posts, cuando) {
  const resumenTxt = posts.map((p, i) => `--- post ${i + 1} (${largoX(p.texto)} caracteres) · ${p.imagenes.map((a) => path.basename(a)).join(', ')}\n${p.texto}`).join('\n\n');
  fs.mkdirSync(SALIDA, { recursive: true });
  fs.writeFileSync(path.join(SALIDA, `${titulo.replace(/[^\w-]+/g, '_')}.txt`), resumenTxt);
  console.log(`\n${resumenTxt}\n`);
  if (SOLO_IMAGEN) return;
  if (!X_ACTIVO) { console.log(`X en pausa (X_ACTIVO=0): ${titulo} no se publica en X.`); return null; }
  if (!process.env.TYPEFULLY_API_KEY) throw new Error('Falta el secreto TYPEFULLY_API_KEY');
  // X (vía Typefully) rechaza la publicación directa de posts con enlaces: se avisa antes de intentar
  const conEnlace = posts.find((p) => /\b[\w-]+\.(com|me|co|net|org|io)\b|https?:\/\//i.test(p.texto));
  if (conEnlace) throw new Error(`El texto para X lleva un enlace y X no lo permite: «${conEnlace.texto.slice(0, 80)}…»`);
  const xPosts = [];
  for (const p of posts) {
    const media = [];
    for (const a of p.imagenes) media.push(await subirImagen(a, p.alt));
    xPosts.push({ text: p.texto, media_ids: media });
  }
  const cuerpo = { draft_title: titulo, platforms: { x: { enabled: true, posts: xPosts } } };
  if (MODO === 'publicar') cuerpo.publish_at = cuando && new Date(cuando) > new Date(Date.now() + 2 * 60e3) ? new Date(cuando).toISOString() : 'now';
  else if (MODO === 'cola') cuerpo.publish_at = 'next-free-slot';
  const d = await tf('POST', `/social-sets/${SOCIAL_SET}/drafts`, cuerpo);
  console.log(`Typefully: ${titulo} → borrador ${d.id} · ${MODO === 'publicar' ? (cuerpo.publish_at === 'now' ? 'publicándose en X' : `programado para ${cuerpo.publish_at}`) : MODO === 'cola' ? 'en la cola' : 'guardado como borrador'}`);
  return d;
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
  SOLO_IMAGEN, CHEQUEAR, FORZAR, MODO, X_ACTIVO, lesionesESPN, buscarBorrador, reprogramar, marcar, horaChile, SALIDA, esc, norm, hoyNY, fechaLarga, fechaCorta, horaCL, scoreboard, resumen, datosNBA, lesiones, posiciones,
  ESTILO_B, ESCUDOS, colorVivo, tinta, fotosPlanteles, fotoDe, CSS_B, cabeceraB,
  aEspn, logoEquipo, logoMarca, FUENTES, getJSON, renderizar, largoX, primeroQueQuepa, publicar, estadosLesion, opt,
};
