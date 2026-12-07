// Tweet diario de resultados NBA para @manzanaNBA (vía Typefully).
//
// 1. Lee los partidos terminados de la jornada (API pública de ESPN, la misma que usa manzanabasket.com).
// 2. Genera la imagen 1080x1350 con el estilo de las tarjetas de Manzana NBA (Playwright).
// 3. Sube la imagen a Typefully y crea el post en X.
//
// Variables de entorno:
//   TYPEFULLY_API_KEY   (obligatoria salvo con --solo-imagen)
//   TYPEFULLY_SOCIAL_SET  id de la cuenta en Typefully (por defecto 376799 = @manzanaNBA)
//   MODO                publicar | cola | borrador   (por defecto: publicar)
//   FECHA               YYYY-MM-DD de la jornada (por defecto: ayer, hora de Nueva York)
// Opciones:
//   --solo-imagen       genera imagen y texto en ./salida sin publicar nada
//   --datos archivo.json  usa un scoreboard de ESPN guardado en vez de descargarlo

const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const SOLO_IMAGEN = args.includes('--solo-imagen');
const DATOS = args.includes('--datos') ? args[args.indexOf('--datos') + 1] : null;
const MODO = (process.env.MODO || 'publicar').toLowerCase();
const SOCIAL_SET = process.env.TYPEFULLY_SOCIAL_SET || '376799';
const API = 'https://api.typefully.com/v2';
const SALIDA = path.join(process.cwd(), 'salida');
const POR_IMAGEN = 10; // partidos por imagen (X admite hasta 4 imágenes)

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

function ayerNY() {
  const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());
  const d = new Date(hoy + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
const fechaLarga = (f) => { const [y, m, d] = f.split('-').map(Number); return `${d} ${MESES[m - 1]} ${y}`; };
const fechaCorta = (f) => { const [, m, d] = f.split('-').map(Number); return `${d} ${MESES[m - 1]}`; };
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function leerScoreboard(fecha) {
  if (DATOS) return JSON.parse(fs.readFileSync(DATOS, 'utf8'));
  const url = `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${fecha.replace(/-/g, '')}`;
  for (let i = 1; i <= 3; i++) {
    try {
      const r = await fetch(url);
      if (r.ok) return r.json();
      console.warn(`ESPN respondió ${r.status} (intento ${i})`);
    } catch (e) { console.warn(`ESPN falló (intento ${i}): ${e.message}`); }
    await new Promise((ok) => setTimeout(ok, 5000 * i));
  }
  throw new Error('No pude leer el scoreboard de ESPN');
}

function lider(comp, cat) {
  const l = (comp.leaders || []).find((x) => x.name === cat);
  const a = l && l.leaders && l.leaders[0];
  return a ? { nombre: a.athlete?.displayName || a.athlete?.shortName || '', corto: a.athlete?.shortName || '', valor: Number(a.value ?? parseFloat(a.displayValue)) || 0 } : null;
}

function partidos(sb) {
  return (sb.events || []).map((ev) => {
    const c = ev.competitions?.[0];
    if (!c || !c.status?.type?.completed) return null;
    const eq = (lado) => {
      const t = c.competitors.find((x) => x.homeAway === lado);
      return {
        abr: t.team.abbreviation,
        nombre: t.team.shortDisplayName || t.team.name || t.team.abbreviation,
        logo: t.team.logo || `https://a.espncdn.com/i/teamlogos/nba/500/${t.team.abbreviation.toLowerCase()}.png`,
        color: '#' + (t.team.color || '333333'),
        pts: Number(t.score),
        record: t.records?.find((r) => r.type === 'total' || r.name === 'overall')?.summary || '',
        gana: !!t.winner,
        pts_lider: lider(t, 'points'),
      };
    };
    const visita = eq('away'), local = eq('home');
    if (!visita.gana && !local.gana) (visita.pts > local.pts ? visita : local).gana = true;
    const det = c.status.type.shortDetail || c.status.type.detail || 'Final';
    const ot = /OT/i.test(det) ? det.replace(/^Final\/?/i, '').trim() || 'OT' : '';
    return { visita, local, ot };
  }).filter(Boolean);
}

function jugadorDeLaNoche(ps) {
  let best = null;
  for (const p of ps) for (const t of [p.visita, p.local]) {
    if (t.pts_lider && (!best || t.pts_lider.valor > best.valor)) best = { ...t.pts_lider, equipo: t.abr, gana: t.gana };
  }
  return best;
}

// ---------------- Imagen ----------------
const LOGO = fs.readFileSync(path.join(__dirname, 'logo.svg'), 'utf8');

function filaHTML(p) {
  const lado = (t, der) => `
    <div class="eq ${t.gana ? 'w' : 'l'} ${der ? 'der' : ''}">
      <div class="lg" style="background:radial-gradient(circle at 50% 40%, ${t.color}55, transparent 70%)"><img src="${esc(t.logo)}"></div>
      <div class="tx"><b>${esc(t.abr)}</b><i>${esc(t.record)}</i></div>
      <div class="pt">${t.pts}</div>
    </div>`;
  const top = [p.visita, p.local].filter((t) => t.pts_lider).sort((a, b) => b.pts_lider.valor - a.pts_lider.valor)[0];
  return `<div class="row">
    ${lado(p.visita, false)}
    <div class="mid"><span>${p.ot ? 'FINAL · ' + esc(p.ot) : 'FINAL'}</span>${top ? `<em>${esc(top.pts_lider.corto)} ${top.pts_lider.valor} PTS</em>` : ''}</div>
    ${lado(p.local, true)}
  </div>`;
}

function tarjetaHTML(ps, fecha, pagina, paginas) {
  const titulo = paginas > 1 ? `Resultados<br><span>NBA ${pagina}/${paginas}</span>` : 'Resultados<br><span>NBA</span>';
  const n = ps.length, h = Math.min(150, Math.floor((1080 - 12 * (n - 1)) / Math.max(n, 1)));
  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo+Black&family=Inter:wght@400;600;800;900&display=swap" rel="stylesheet">
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{width:1080px;height:1350px;background:#050506;color:#fff;font-family:'Inter',sans-serif;overflow:hidden}
  .cap{position:relative;width:1080px;height:1350px}
  .hd{display:flex;align-items:center;gap:22px;height:176px;padding:40px 46px 26px}
  .hd svg{flex:none;width:100px;height:100px}
  .hd h1{flex:1;font-family:'Archivo Black','Inter',sans-serif;font-size:66px;line-height:.92;letter-spacing:-.02em;text-transform:uppercase;white-space:nowrap}
  .hd h1 span{background:linear-gradient(90deg,#E5484D,#F59E1B,#F2C94C,#2FB86B);-webkit-background-clip:text;background-clip:text;color:transparent}
  .dt{flex:none;padding:12px 20px;border:1px solid #23232A;border-radius:16px;background:#121216;text-align:right;font-size:16px;font-weight:800;letter-spacing:.08em;line-height:1.5;text-transform:uppercase;color:#9CA3AF}
  .dt b{color:#fff}
  .list{display:flex;flex-direction:column;gap:12px;padding:6px 46px 0}
  .row{display:flex;align-items:center;height:${h}px;border:1px solid #1C1C22;border-radius:20px;background:linear-gradient(90deg,#101014,#0B0B0E 50%,#101014);padding:0 22px}
  .eq{flex:1;display:flex;align-items:center;gap:16px;min-width:0}
  .eq.der{flex-direction:row-reverse;text-align:right}
  .lg{flex:none;width:${Math.round(h * 0.68)}px;height:${Math.round(h * 0.68)}px;border-radius:50%;display:flex;align-items:center;justify-content:center}
  .lg img{width:84%;height:84%;object-fit:contain}
  .tx b{display:block;font-family:'Archivo Black',sans-serif;font-size:${Math.round(h * 0.26)}px;letter-spacing:.01em}
  .tx i{font-style:normal;font-size:16px;font-weight:600;color:#6B7280}
  .pt{margin:0 6px 0 auto;font-family:'Archivo Black',sans-serif;font-size:${Math.round(h * 0.42)}px;font-variant-numeric:tabular-nums}
  .eq.der .pt{margin:0 auto 0 6px}
  .eq.l .pt,.eq.l .tx b{color:#5B5F69}
  .eq.w .pt{color:#fff}
  .mid{flex:none;width:250px;text-align:center;display:flex;flex-direction:column;gap:6px}
  .mid span{font-size:15px;font-weight:900;letter-spacing:.14em;color:#F59E1B}
  .mid em{font-style:normal;font-size:15px;font-weight:700;color:#9CA3AF;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ft{position:absolute;left:46px;right:46px;bottom:28px;display:flex;justify-content:space-between;font-size:16px;font-weight:800;letter-spacing:.06em;color:#6B7280;white-space:nowrap}
  .ft b{color:#fff}
</style></head><body><div class="cap">
  <div class="hd">${LOGO}<h1>${titulo}</h1>
    <div class="dt"><b>${esc(fechaLarga(fecha))}</b><br>${n} partido${n === 1 ? '' : 's'}</div></div>
  <div class="list">${ps.map(filaHTML).join('')}</div>
  <div class="ft"><span><b>MANZANA NBA</b> · manzanabasket.com</span><span>ESPN · @manzanaNBA</span></div>
</div></body></html>`;
}

async function generarImagenes(ps, fecha) {
  fs.mkdirSync(SALIDA, { recursive: true });
  const grupos = [];
  const nimg = Math.min(4, Math.ceil(ps.length / POR_IMAGEN));
  const tam = Math.ceil(ps.length / nimg);
  for (let i = 0; i < ps.length; i += tam) grupos.push(ps.slice(i, i + tam));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 });
  const archivos = [];
  for (let i = 0; i < grupos.length; i++) {
    await page.setContent(tarjetaHTML(grupos[i], fecha, i + 1, grupos.length), { waitUntil: 'networkidle', timeout: 45000 }).catch(() => {});
    await page.evaluate(() => document.fonts && document.fonts.ready);
    // Logo que no cargue: se oculta en vez de mostrar el ícono roto
    await page.evaluate(() => document.querySelectorAll('img').forEach((im) => { if (!im.naturalWidth) im.style.visibility = 'hidden'; }));
    const f = path.join(SALIDA, `resultados_${fecha}_${i + 1}.png`);
    await page.screenshot({ path: f, clip: { x: 0, y: 0, width: 1080, height: 1350 } });
    archivos.push(f);
  }
  await browser.close();
  return archivos;
}

// ---------------- Texto ----------------
// X cuenta emojis y algunos símbolos como 2 caracteres y los enlaces como 23
function largoX(t) {
  let n = 0;
  for (const ch of t.replace(/\S+\.(com|co|net|org)\S*/g, 'x'.repeat(23))) n += ch.codePointAt(0) > 0x10ff ? 2 : 1;
  return n;
}

function textoTweet(ps, fecha) {
  const lineas = ps.map((p) => {
    const [a, b] = [p.visita, p.local];
    return `${a.gana ? '✅' : '▫️'} ${a.abr} ${a.pts}-${b.pts} ${b.abr} ${b.gana ? '✅' : '▫️'}${p.ot ? ` (${p.ot})` : ''}`;
  });
  const top = jugadorDeLaNoche(ps);
  const cab = `🏀 Resultados NBA · ${fechaCorta(fecha)}`;
  const mvp = top ? `\n\n🔥 ${top.nombre}: ${top.valor} PTS` : '';
  const pie = '\n\n📊 manzanabasket.com\n#NBA #NBAenEspañol';
  const lineasSimple = ps.map((p) => `${p.visita.abr} ${p.visita.pts}-${p.local.pts} ${p.local.abr}${p.ot ? ` (${p.ot})` : ''}`);
  const opciones = [
    `${cab}\n\n${lineas.join('\n')}${mvp}${pie}`,
    `${cab}\n\n${lineasSimple.join('\n')}${mvp}${pie}`,
    `${cab}\n\n${lineasSimple.join('\n')}${pie}`,
    `${cab} (${ps.length} partidos)${mvp}\n\nTodos los marcadores en la imagen 👇${pie}`,
  ];
  return opciones.find((t) => largoX(t) <= 280) || opciones[opciones.length - 1];
}

// ---------------- Typefully ----------------
async function tf(metodo, ruta, cuerpo) {
  const r = await fetch(API + ruta, {
    method: metodo,
    headers: { Authorization: `Bearer ${process.env.TYPEFULLY_API_KEY}`, 'Content-Type': 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const txt = await r.text();
  if (!r.ok) throw new Error(`Typefully ${metodo} ${ruta} → ${r.status}: ${txt.slice(0, 500)}`);
  return txt ? JSON.parse(txt) : {};
}

async function subirImagen(archivo, alt) {
  const { media_id, upload_url } = await tf('POST', `/social-sets/${SOCIAL_SET}/media/upload`, { file_name: path.basename(archivo), alt_text: alt });
  const put = await fetch(upload_url, { method: 'PUT', body: fs.readFileSync(archivo) });
  if (!put.ok) throw new Error(`Subida de imagen falló: ${put.status}`);
  for (let i = 0; i < 30; i++) {
    const m = await tf('GET', `/social-sets/${SOCIAL_SET}/media/${media_id}`);
    if (m.status === 'ready') return media_id;
    if (m.status === 'failed') throw new Error('Typefully no pudo procesar la imagen');
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  throw new Error('La imagen no quedó lista a tiempo');
}

async function main() {
  const fecha = process.env.FECHA || ayerNY();
  console.log(`Jornada: ${fecha} · modo: ${SOLO_IMAGEN ? 'solo imagen' : MODO}`);
  const ps = partidos(await leerScoreboard(fecha));
  if (!ps.length) { console.log('No hubo partidos terminados esa jornada: no se publica nada.'); return; }

  const archivos = await generarImagenes(ps, fecha);
  const texto = textoTweet(ps, fecha);
  fs.writeFileSync(path.join(SALIDA, 'tweet.txt'), texto);
  console.log(`\n${texto}\n\n(${largoX(texto)} caracteres) · imágenes: ${archivos.map((a) => path.basename(a)).join(', ')}`);
  if (SOLO_IMAGEN) return;

  if (!process.env.TYPEFULLY_API_KEY) throw new Error('Falta el secreto TYPEFULLY_API_KEY');
  const alt = `Resultados NBA del ${fechaLarga(fecha)}: ` + ps.map((p) => `${p.visita.nombre} ${p.visita.pts}, ${p.local.nombre} ${p.local.pts}`).join('; ');
  const media = [];
  for (const a of archivos) media.push(await subirImagen(a, alt.slice(0, 1000)));

  const cuerpo = {
    draft_title: `Resultados NBA ${fecha}`,
    platforms: { x: { enabled: true, posts: [{ text: texto, media_ids: media }] } },
  };
  if (MODO === 'publicar') cuerpo.publish_at = 'now';
  else if (MODO === 'cola') cuerpo.publish_at = 'next-free-slot';
  const d = await tf('POST', `/social-sets/${SOCIAL_SET}/drafts`, cuerpo);
  console.log(`Typefully: borrador ${d.id} · ${MODO === 'publicar' ? 'publicándose en X' : MODO === 'cola' ? 'en la cola' : 'guardado como borrador'}`);
}

main().catch((e) => { console.error(e.message || e); process.exit(1); });
