// Previa diaria en X para @manzanaNBA (vía Typefully), 30 minutos antes del primer partido (hora Chile):
//   Post 1: tarjeta «Bajas clave de hoy» (reporte de lesiones por partido, con la hora Chile).
//   Post 2: tarjeta «Proyecciones de hoy» (jugador clave de cada equipo).
//
// El workflow corre cada 15 min y este script decide: cuando faltan ≤ 60 min para (primer partido − 30 min)
// crea el hilo programado a esa hora; si ESPN cambia la hora del primer partido, lo reprograma.
//
// Lesiones: canal de Telegram de Manzana (lesiones.json, últimas 36 h) + reporte de lesiones de ESPN.
// Solo jugadores importantes (≥ 20 min por partido en la temporada o reportados en el canal), máx. 3 por equipo.
//
// Variables: TYPEFULLY_API_KEY, TYPEFULLY_SOCIAL_SET, MODO (publicar|cola|borrador), FECHA, FORZAR=1 (manual)
// Opciones:  --chequear (solo decide si toca) · --solo-imagen · --datos carpeta

const c = require('./comun');
const pr = require('./tweet-proyecciones');
const tg = require('./telegram');
const { esc } = c;

const ANTES = 30 * 60e3;        // se publica 30 min antes del primer partido
const PREPARA = 60 * 60e3;      // se prepara hasta 60 min antes de esa hora
const MAX_POR_EQUIPO = 4;

const PARTE = {
  knee: 'rodilla', ankle: 'tobillo', hamstring: 'isquiotibial', back: 'espalda', foot: 'pie', hip: 'cadera', shoulder: 'hombro',
  calf: 'pantorrilla', groin: 'ingle', wrist: 'muñeca', hand: 'mano', illness: 'enfermedad', rest: 'descanso', concussion: 'conmoción',
  achilles: 'Aquiles', thigh: 'muslo', finger: 'dedo', toe: 'dedo del pie', elbow: 'codo', quadriceps: 'cuádriceps', personal: 'personal',
  abdomen: 'abdomen', oblique: 'oblicuo', neck: 'cuello', head: 'cabeza', face: 'cara', eye: 'ojo', nose: 'nariz', leg: 'pierna',
  'lower leg': 'pierna', chest: 'pecho', ribs: 'costillas', thumb: 'pulgar', heel: 'talón', 'not injury related': 'no lesión',
};
// Correcciones de traducciones automáticas del canal (calf → «ternero», etc.)
const ARREGLO = { ternero: 'pantorrilla', 'lesión en el isquiotibial': 'isquiotibial', isquiotibiales: 'isquiotibial', 'lesión en la rodilla': 'rodilla', 'lesión en el tobillo': 'tobillo', 'de vuelta': 'espalda' };
const parteES = (t) => { if (!t) return ''; const x = String(t).toLowerCase().trim(); const y = PARTE[x] || x; return ARREGLO[y] || y; };
const ESTADO_ESPN = (s) => {
  const x = String(s || '').toLowerCase();
  if (x === 'out' || x.includes('out for')) return 'baja';
  if (x === 'doubtful' || x === 'questionable' || x.includes('day-to-day') || x === 'game time decision') return 'dudoso';
  return null;
};

// Une el canal de Telegram (prioridad) con el reporte de ESPN → { norm(nombre): { nombre, equipo(abr), estado, parte } }
function reporteLesiones(ps, les, espn, temporada) {
  const porNombreEquipo = {}, porCompleto = {}, hoy = new Set();
  for (const p of ps) for (const t of [p.visita, p.local]) { porNombreEquipo[c.norm(t.nombre)] = t.abr; porCompleto[c.norm(t.completo)] = t.abr; hoy.add(t.abr); }
  const equipoDe = (txt) => porNombreEquipo[c.norm(txt)] || porCompleto[c.norm(txt)] || null;
  // Jugadores de los equipos de hoy (datos_nba.json) para reconocer nombres sin equipo o con otra ortografía
  const canon = {}, porApellido = {};
  const registrar = (nombre, abr) => {
    const k = c.norm(nombre);
    if (!k || !hoy.has(abr) || canon[k]) return;
    canon[k] = { nombre, abr };
    const ap = k.split(' ').slice(1).join(' ') || k;
    (porApellido[ap] = porApellido[ap] || []).push(canon[k]);
  };
  for (const j of temporada || []) registrar(j.nombre, c.aEspn(j.equipo));
  // → { nombre canónico, abr } o null si no se puede ubicar en un equipo de hoy
  const ubicar = (nombre, abrTxt) => {
    const k = c.norm(nombre);
    if (canon[k] && (!abrTxt || canon[k].abr === abrTxt)) return canon[k];
    // Mismo nombre escrito con o sin puntos/espacios (PJ Washington / P.J. Washington)
    const ks = k.replace(/[^a-z0-9]/g, '');
    const igual = Object.values(canon).filter((x) => c.norm(x.nombre).replace(/[^a-z0-9]/g, '') === ks && (!abrTxt || x.abr === abrTxt));
    if (igual.length === 1) return igual[0];
    const ap = k.split(' ').slice(1).join(' ') || k;
    // Por apellido solo si el nombre es compatible (misma inicial y mismas 3 primeras letras: Benedict ≈ Bennedict),
    // para no confundir a Jamal Murray con Dejounte Murray
    const pri = k.split(' ').length > 1 ? k.split(' ')[0] : '';
    const compatible = (x) => !pri || c.norm(x.nombre).split(' ')[0].slice(0, Math.min(3, pri.length)) === pri.slice(0, 3);
    const cands = (porApellido[ap] || porApellido[k.split(' ').pop()] || []).filter((x) => (!abrTxt || x.abr === abrTxt) && compatible(x));
    if (cands.length === 1) return cands[0];
    return abrTxt ? { nombre, abr: abrTxt } : null;
  };
  const out = {};
  for (const eq of (espn && espn.injuries) || []) {
    const abr = equipoDe(eq.displayName);
    if (!abr) continue;
    for (const it of eq.injuries || []) {
      const est = ESTADO_ESPN(it.status);
      const n = it.athlete?.displayName;
      if (!est || !n) continue;
      const u = ubicar(n, abr);
      out[c.norm(u.nombre)] = { nombre: u.nombre, equipo: abr, estado: est, parte: parteES(it.details?.type), fuente: 'espn' };
      registrar(n, abr);
    }
  }
  const lim = Date.now() - 36 * 3600e3;
  for (const it of ((les && les.items) || []).slice().sort((a, b) => String(a.t).localeCompare(String(b.t)))) {
    if (it.tipo !== 'jugador' || !it.jugador || new Date(it.t).getTime() < lim) continue;
    // Muchos posts del canal no traen el equipo: se ubica al jugador por su nombre (o apellido) entre los equipos de hoy
    if (it.equipo && !equipoDe(it.equipo)) continue; // reporte de un equipo que hoy no juega
    const u = ubicar(it.jugador, it.equipo ? equipoDe(it.equipo) : null);
    if (!u) continue;
    const est = it.estado === 'baja' ? 'baja' : ['dudoso', 'cuestionable', 'gtd'].includes(it.estado) ? 'dudoso'
      : ['probable', 'disponible', 'regreso'].includes(it.estado) ? 'fuera' : null;
    const k = c.norm(u.nombre);
    if (est === 'fuera') { delete out[k]; continue; }
    if (!est) continue;
    out[k] = { nombre: u.nombre, equipo: u.abr, estado: est, parte: parteES(it.parte) || (out[k] && out[k].parte) || '', fuente: 'telegram' };
  }
  // Importancia: minutos y puntos de la temporada
  const info = {};
  for (const j of temporada || []) info[c.norm(j.nombre)] = j;
  const porEquipo = {};
  // Un mismo jugador escrito distinto (P.J. Washington / PJ Washington) cuenta una sola vez: manda el canal
  // Apodos: el mismo jugador con su nombre de pila o su apodo (Deuce / Miles McBride)
  const APODOS = { deucemcbride: 'milesmcbride' };
  const sinSignos = (k) => { const s = k.replace(/[^a-z0-9]/g, ''); return APODOS[s] || s; };
  const vistos = {};
  for (const [k, r] of Object.entries(out)) {
    const ks = sinSignos(k), prev = vistos[ks];
    if (prev) {
      const [tel, otro] = r.fuente === 'telegram' ? [r, prev] : [prev, r];
      Object.assign(prev, { nombre: otro.nombre.length >= tel.nombre.length ? otro.nombre : tel.nombre, estado: tel.estado, parte: tel.parte || otro.parte, fuente: tel.fuente });
      delete out[k];
    } else vistos[ks] = r;
  }
  for (const [k, r] of Object.entries(out)) {
    const j = info[k] || info[Object.keys(info).find((x) => sinSignos(x) === sinSignos(k))];
    if (!(r.fuente === 'telegram' || (j && j.min >= 20))) continue;
    r.pts = j && j.stats && j.stats.PTS ? j.stats.PTS.valor : 0;
    (porEquipo[r.equipo] = porEquipo[r.equipo] || []).push(r);
  }
  // completo: todos (para el texto de Telegram); porEquipo: los más importantes (para la imagen)
  const completo = {};
  for (const a of Object.keys(porEquipo)) {
    const orden = (x, y) => (x.estado === y.estado ? 0 : x.estado === 'baja' ? -1 : 1) || y.pts - x.pts;
    completo[a] = porEquipo[a].sort(orden);
    // En la imagen entran los más importantes (por puntos), sean baja o duda: una estrella en duda pesa más que un suplente fuera
    porEquipo[a] = [...porEquipo[a]].sort((x, y) => y.pts - x.pts).slice(0, MAX_POR_EQUIPO).sort(orden);
  }
  return { porEquipo, completo, estado: (nombre) => (out[c.norm(nombre)] || {}).estado || null };
}

const corto = (n) => n.replace(/^(\S)\S*\s/, '$1. ');

function filaLes(p, porEquipo, completo) {
  const lado = (t, der) => {
    const ls = porEquipo[t.abr] || [];
    const mas = completo ? ((completo[t.abr] || []).length - ls.length) : 0;
    const items = ls.length
      ? ls.map((r) => `<li><i class="${r.estado}"></i><span>${esc(corto(r.nombre))}${r.parte ? ` <em>· ${esc(r.parte)}</em>` : ''}</span></li>`).join('')
        + (mas > 0 ? `<li class="mas"><span>+${mas} más</span></li>` : '')
      : '<li class="ok"><span>Sin bajas importantes</span></li>';
    return `<div class="eq ${der ? 'der' : ''}">
      <div class="top"><b>${esc(t.abr)}</b></div>
      <ul>${items}</ul></div>`;
  };
  return `<div class="row">${lado(p.visita, false)}<div class="mid"><b>${esc(p.hora)}</b><span>@</span></div>${lado(p.local, true)}</div>`;
}

// ---- Estilos de color (ESTILO_LES=A|B|C): colores de cada equipo, sin escudos ----
const rgbHex = (h) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(h || '')); const n = m ? parseInt(m[1], 16) : 0x333333; return [n >> 16, (n >> 8) & 255, n & 255]; };
const lumHex = (h) => { const [r, g, b] = rgbHex(h).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
// Color de equipo que se vea sobre fondo oscuro: si el principal es muy oscuro, el alternativo; si ambos, gris claro
const colorVivo = (t) => [t.color, t.color2].find((x) => x && lumHex(x) > 0.045) || '#9CA3AF';
const tinta = (h) => (lumHex(h) > 0.42 ? '#0B0B0F' : '#FFFFFF');
// Escudos y fotos de jugadores (planteles de ESPN) en la imagen de bajas
const FOTOS_LES = process.env.FOTOS_LES !== '0'; // FOTOS_LES=0 las apaga
const sinSig = (n) => c.norm(n).replace(/[^a-z0-9]/g, '');
async function ponerFotos(ps, completo) {
  const fotos = {};
  await Promise.all(ps.flatMap((p) => [p.visita, p.local]).map(async (t) => {
    const d = await c.getJSON(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${t.abr.toLowerCase()}/roster`).catch(() => null);
    for (const a of (d && d.athletes) || []) {
      const f = (a.headshot && a.headshot.href) || (a.id ? `https://a.espncdn.com/i/headshots/nba/players/full/${a.id}.png` : '');
      if (f) fotos[`${t.abr}|${sinSig(a.displayName || '')}`] = f;
    }
  }));
  for (const [abr, rs] of Object.entries(completo)) for (const r of rs) {
    const k = sinSig(r.nombre);
    r.foto = fotos[`${abr}|${k}`] || Object.entries(fotos).find(([x]) => x.startsWith(abr + '|') && (x.endsWith(k.slice(-8)) && k.length > 6))?.[1] || '';
  }
}
function tarjetaLesionesColor(ps, porEquipo, fecha, info, estilo) {
  const n = ps.length;
  const filas = (t) => (porEquipo[t.abr] || []).length + (info.completo && (info.completo[t.abr] || []).length > (porEquipo[t.abr] || []).length ? 1 : 0);
  const total = ps.map((p) => Math.max(1, filas(p.visita), filas(p.local))).reduce((a, b) => a + b, 0);
  const sep = estilo === 'B' ? 16 : 14;
  const fijo = estilo === 'B' ? 78 : 92;
  const disp = 1060 - sep * (n - 1);
  const porLinea = Math.max(24, Math.min(62, Math.floor((disp - n * fijo) / total)));
  const fs = Math.min(25, Math.round(porLinea * 0.58));
  const totPartidos = info.partidos || n;
  const pag = info.paginas > 1 ? ` · ${info.pag}/${info.paginas}` : '';
  const tot = info.bajas != null ? `${info.bajas} baja${info.bajas === 1 ? '' : 's'}${info.dudas ? ` · ${info.dudas} duda${info.dudas === 1 ? '' : 's'}` : ''}` : '';
  const lado = (t, der) => {
    const ls = porEquipo[t.abr] || [];
    const mas = info.completo ? ((info.completo[t.abr] || []).length - ls.length) : 0;
    const etq = (r) => (estilo === 'C' ? `<u class="${r.estado}">${r.estado === 'baja' ? 'FUERA' : 'DUDA'}</u>` : `<i class="${r.estado}"></i>`);
    // B: etiqueta DUDA dentro de la pastilla
    const pre = (r) => (estilo === 'B' && r.estado === 'dudoso' ? '<u>DUDA</u>' : '');
    const items = ls.length
      ? ls.map((r) => `<li class="${r.estado}">${etq(r)}<span>${FOTOS_LES && r.foto ? `<img class="ph" src="${esc(r.foto)}">` : ''}${pre(r)}${esc(corto(r.nombre))}${r.parte ? ` <em>· ${esc(r.parte)}</em>` : ''}</span></li>`).join('')
        + (mas > 0 ? `<li class="mas"><span>+${mas} más</span></li>` : '')
      : '<li class="ok"><span>Sin bajas importantes</span></li>';
    const col = colorVivo(t);
    const lg = FOTOS_LES && t.logo ? `<img class="lgo" src="${esc(t.logo)}">` : '';
    const wm = FOTOS_LES && t.logo ? `<img class="wm" src="${esc(t.logo)}">` : '';
    return `<div class="eq ${der ? 'der' : ''}" style="--c:${col};--t:${tinta(col)}">${wm}<div class="top">${lg}<b class="tag">${esc(t.abr)}</b></div><ul>${items}</ul></div>`;
  };
  const fila = (p) => `<div class="row" style="--a:${colorVivo(p.visita)};--b:${colorVivo(p.local)}">${lado(p.visita, false)}<div class="mid"><b>${esc(p.hora)}</b><span>VS</span></div>${lado(p.local, true)}</div>`;
  const css = {
    A: `body{background:radial-gradient(120% 60% at 50% -10%,#3A0D12 0,#07070A 55%)}
  .hd h1{background:linear-gradient(90deg,#FFFFFF,#FFD7D9);-webkit-background-clip:text;color:transparent}
  .hd h1 span{background:linear-gradient(90deg,#FF4D57,#FF9F1C 60%,#FFD23F);-webkit-background-clip:text;color:transparent}
  .dt{border-color:#5A1A20;background:#1A0A0D}
  .row{border-radius:22px;padding:14px 22px;border:1px solid #26262E;border-left:10px solid var(--a);border-right:10px solid var(--b);
    background:linear-gradient(90deg,color-mix(in srgb,var(--a) 34%,#0A0A0E) 0%,#111117 42%,#111117 58%,color-mix(in srgb,var(--b) 34%,#0A0A0E) 100%)}
  .tag{display:inline-block;padding:4px 14px;border-radius:10px;background:var(--c);color:var(--t);font-size:26px}
  li i{width:13px;height:13px;border-radius:50%}
  li i.baja{background:#FF4D57;box-shadow:0 0 10px #FF4D57}li i.dudoso{background:#FFB020;box-shadow:0 0 10px #FFB020}
  .mid b{color:#FFD23F}`,
    B: `body{background:#0A0F1F}
  .bar{height:10px;z-index:1}
  .hd{background:linear-gradient(90deg,#E5484D,#FF7A1A);height:180px;padding:40px 46px 30px}
  .hd h1,.hd h1 span{color:#fff}.hd svg{filter:drop-shadow(0 4px 10px rgba(0,0,0,.35))}
  .dt{background:rgba(0,0,0,.28);border-color:rgba(255,255,255,.25);color:#FFE3D3}
  .list{padding-top:20px}
  .row{border-radius:22px;padding:0;background:#121A30;border:1px solid #22305A;overflow:hidden}
  .eq{padding:0 18px 12px;background:linear-gradient(180deg,color-mix(in srgb,var(--c) 22%,#121A30),#121A30 75%)}
  .top{height:50px;margin:0 -18px 6px;padding:0 18px;background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 40%,#121A30))}
  .eq.der .top{background:linear-gradient(270deg,var(--c),color-mix(in srgb,var(--c) 40%,#121A30))}
  .tag{color:var(--t);font-size:28px}
  .mid{background:#0A0F1F;border-left:1px solid #22305A;border-right:1px solid #22305A;width:146px}
  .mid b{background:#F2C94C;color:#111;border-radius:999px;padding:8px 14px;font-size:25px;box-shadow:0 6px 18px rgba(0,0,0,.45)}
  .mid span{color:#F2C94C}
  li span{display:flex;align-items:center;gap:8px;max-width:100%;height:calc(100% - 8px);padding:0 14px;border-radius:999px}
  li span em{min-width:0;overflow:hidden;text-overflow:ellipsis}
  li.baja span{background:rgba(229,72,77,.24);border:1.5px solid rgba(255,90,96,.8)}
  li.dudoso span{background:rgba(245,158,27,.38);border:1.5px solid #FFB020}
  li.ok span,li.mas span{padding:0 4px}
  li i{display:none}
  li em{color:#C7D2FE}
  li u{text-decoration:none;font-size:.56em;font-weight:900;letter-spacing:.06em;padding:3px 7px;border-radius:6px;background:#FFB020;color:#111}
  .ley span{display:inline-flex;align-items:center;gap:8px}
  .ley i{display:none}
  .ley .p{display:inline-block;height:26px;line-height:23px;padding:0 12px;border-radius:999px;font-size:15px;color:#fff}
  .ley .p.b{background:rgba(229,72,77,.24);border:1.5px solid rgba(255,90,96,.8)}
  .ley .p.d{background:rgba(245,158,27,.38);border:1.5px solid #FFB020}
  .eq{position:relative;overflow:hidden}
  .eq .top,.eq ul{position:relative;z-index:1}
  .top{gap:12px}
  .lgo{width:40px;height:40px;object-fit:contain;filter:drop-shadow(0 0 2px rgba(255,255,255,.55)) drop-shadow(0 2px 4px rgba(0,0,0,.4))}
  .wm{position:absolute;width:260px;height:260px;object-fit:contain;opacity:.09;right:-50px;bottom:-60px;z-index:0}
  .eq.der .wm{right:auto;left:-50px}
  li .ph{flex:none;height:calc(100% - 4px);aspect-ratio:1;border-radius:50%;object-fit:cover;object-position:50% 12%;background:#1E2945;margin-left:-12px;border:2px solid rgba(255,255,255,.25)}
  .eq.der li .ph{order:9;margin-left:0;margin-right:-12px}
`,
    C: `body{background:linear-gradient(180deg,#0B0B10,#141018)}
  .hd h1 span{color:#F2C94C}
  .dt{border-color:#4A3D12;background:#17140A;color:#E8D28A}
  .row{border-radius:22px;padding:14px 22px;border:1px solid rgba(255,255,255,.08);
    background:linear-gradient(90deg,color-mix(in srgb,var(--a) 55%,#08080B) 0%,color-mix(in srgb,var(--a) 30%,#08080B) 49.8%,color-mix(in srgb,var(--b) 30%,#08080B) 50.2%,color-mix(in srgb,var(--b) 55%,#08080B) 100%)}
  .tag{font-size:32px;color:#fff;text-shadow:0 2px 0 rgba(0,0,0,.35)}
  .mid{width:132px}
  .mid b{background:#F2C94C;color:#111;border-radius:999px;padding:10px 16px;font-size:26px;box-shadow:0 6px 18px rgba(0,0,0,.45)}
  .mid span{color:rgba(255,255,255,.7)}
  u{flex:none;text-decoration:none;font-size:13px;font-weight:900;letter-spacing:.06em;padding:3px 8px;border-radius:7px}
  u.baja{background:#E5484D;color:#fff}u.dudoso{background:#F59E1B;color:#111}
  li em{color:rgba(255,255,255,.72)}
  li.ok,li.mas{color:rgba(255,255,255,.6)}`,
  }[estilo];
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${c.FUENTES}
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{width:1080px;height:1350px;color:#fff;font-family:'Inter',sans-serif;overflow:hidden}
  .cap{position:relative;width:1080px;height:1350px}
  .bar{position:absolute;left:0;right:0;top:0;height:12px;background:linear-gradient(90deg,#E5484D 0 25%,#F59E1B 25% 50%,#F2C94C 50% 75%,#2FB86B 75%)}
  .hd{display:flex;align-items:center;gap:22px;height:176px;padding:44px 46px 22px}
  .hd svg{flex:none;width:96px;height:96px}
  .hd h1{flex:1;font-family:'Archivo Black','Inter',sans-serif;font-size:62px;line-height:.92;letter-spacing:-.02em;text-transform:uppercase;white-space:nowrap}
  .dt{flex:none;padding:12px 20px;border:1px solid #1F1F24;border-radius:16px;text-align:right;font-size:16px;font-weight:800;letter-spacing:.08em;line-height:1.5;text-transform:uppercase;color:#9CA3AF}
  .dt b{color:#fff}
  .list{display:flex;flex-direction:column;gap:${sep}px;padding:4px 46px 0}
  .row{display:flex;align-items:stretch}
  .eq{flex:1;min-width:0}.eq.der{text-align:right}
  .top{display:flex;align-items:center;height:46px}.eq.der .top{justify-content:flex-end}
  .tag{font-family:'Archivo Black',sans-serif;font-weight:400;font-size:30px}
  ul{list-style:none;margin-top:6px}
  li{display:flex;align-items:center;gap:10px;height:${porLinea}px;font-size:${fs}px;font-weight:700;white-space:nowrap}
  .eq.der li{flex-direction:row-reverse}
  li span{overflow:hidden;text-overflow:ellipsis}
  li em{font-style:normal;font-weight:600;color:#9CA3AF}
  li i{flex:none;width:12px;height:12px;border-radius:50%}
  li i.baja{background:#E5484D}li i.dudoso{background:#F59E1B}
  li.ok{color:#8B93A1;font-weight:600}li.mas{color:#8B93A1}
  .mid{flex:none;width:150px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px}
  .mid b{font-family:'Archivo Black',sans-serif;font-weight:400;font-size:30px}
  .mid span{font-size:14px;font-weight:900;color:#6B7280;letter-spacing:.1em}
  .ley{position:absolute;left:46px;bottom:66px;display:flex;gap:26px;font-size:17px;font-weight:700;color:#C4C9D4}
  .ley i{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:8px;vertical-align:middle}
  .ft{position:absolute;left:46px;right:46px;bottom:28px;display:flex;justify-content:space-between;font-size:16px;font-weight:800;letter-spacing:.06em;color:#8B93A1;white-space:nowrap}
  .ft b{color:#fff}
  ${css}
</style></head><body><div class="cap"><div class="bar"></div>
  <div class="hd">${c.logoMarca(96)}<h1>Bajas clave<br><span>de hoy</span></h1>
    <div class="dt"><b>${esc(c.fechaLarga(fecha))}</b><br>${totPartidos} partido${totPartidos === 1 ? '' : 's'}${pag} · hora Chile${tot ? `<br>${tot}` : ''}</div></div>
  <div class="list">${ps.map(fila).join('')}</div>
  <div class="ley">${estilo === 'B'
    ? `<span><b class="p b">Jugador</b>Fuera</span><span><b class="p d">DUDA</b>En duda</span>`
    : '<span><i style="background:#E5484D"></i>Baja (fuera)</span><span><i style="background:#F59E1B"></i>Duda</span>'}</div>
  <div class="ft"><span><b>MANZANA NBA</b> · manzanabasket.com</span><span>Telegram Manzana · ESPN · @manzanaNBA</span></div>
</div></body></html>`;
}

// info: { completo, pag, paginas, partidos, bajas, dudas } (opcional) → «+N más», «1/3» y totales del día
function tarjetaLesiones(ps, porEquipo, fecha, info = {}) {
  // Estilo por defecto: B (cabecera roja, colores de equipo); ESTILO_LES=clasico vuelve al anterior
  const estilo = process.env.ESTILO_LES || 'B';
  if (['A', 'B', 'C'].includes(estilo)) return tarjetaLesionesColor(ps, porEquipo, fecha, info, estilo);
  const n = ps.length;
  const filas = (t) => (porEquipo[t.abr] || []).length + (info.completo && (info.completo[t.abr] || []).length > (porEquipo[t.abr] || []).length ? 1 : 0);
  const lineas = ps.map((p) => Math.max(1, filas(p.visita), filas(p.local)));
  const total = lineas.reduce((a, b) => a + b, 0);
  // Alto útil: desde la lista (y≈180) hasta sobre la leyenda (y≈1250); cada fila gasta ~80 px fijos (borde, relleno y nombre del equipo)
  const disp = 1066 - 12 * (n - 1);
  const porLinea = Math.max(22, Math.min(64, Math.floor((disp - n * 80) / total)));
  const totPartidos = info.partidos || n;
  const pag = info.paginas > 1 ? ` · ${info.pag}/${info.paginas}` : '';
  const tot = info.bajas != null ? `<br>${info.bajas} baja${info.bajas === 1 ? '' : 's'}${info.dudas ? ` · ${info.dudas} duda${info.dudas === 1 ? '' : 's'}` : ''}` : '';
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${c.FUENTES}
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{width:1080px;height:1350px;background:#000;color:#fff;font-family:'Inter',sans-serif;overflow:hidden}
  .cap{position:relative;width:1080px;height:1350px}
  .bar{position:absolute;left:0;right:0;top:0;height:12px;background:linear-gradient(90deg,#E5484D 0 25%,#F59E1B 25% 50%,#F2C94C 50% 75%,#2FB86B 75%)}
  .hd{display:flex;align-items:center;gap:22px;height:176px;padding:44px 46px 22px}
  .hd svg{flex:none;width:96px;height:96px}
  .hd h1{flex:1;font-family:'Archivo Black','Inter',sans-serif;font-size:62px;line-height:.92;letter-spacing:-.02em;text-transform:uppercase;white-space:nowrap}
  .hd h1 span{color:#E5484D}
  .dt{flex:none;padding:12px 20px;border:1px solid #1F1F24;border-radius:16px;background:#0E0E11;text-align:right;font-size:16px;font-weight:800;letter-spacing:.08em;line-height:1.5;text-transform:uppercase;color:#9CA3AF}
  .dt b{color:#fff}
  .list{display:flex;flex-direction:column;gap:12px;padding:4px 46px 0}
  .row{display:flex;align-items:stretch;border:1px solid #1F1F24;border-radius:20px;background:#0E0E11;padding:14px 22px}
  .eq{flex:1;min-width:0}
  .eq.der{text-align:right}
  .top{display:flex;align-items:center;gap:12px;height:44px}
  .eq.der .top{flex-direction:row-reverse}
  .lg{width:44px;height:44px;display:flex;align-items:center;justify-content:center}.lg img{width:100%;height:100%;object-fit:contain}
  .top b{font-family:'Archivo Black',sans-serif;font-weight:400;font-size:30px}
  ul{list-style:none;margin-top:6px}
  li{display:flex;align-items:center;gap:10px;height:${porLinea}px;font-size:${Math.min(26, Math.round(porLinea * 0.6))}px;font-weight:700;white-space:nowrap}
  .eq.der li{flex-direction:row-reverse}
  li span{overflow:hidden;text-overflow:ellipsis}
  li em{font-style:normal;font-weight:600;color:#9CA3AF}
  li i{flex:none;width:12px;height:12px;border-radius:50%}
  li i.baja{background:#E5484D}li i.dudoso{background:#F59E1B}
  li.ok{color:#6B7280;font-weight:600}
  li.mas{color:#6B7280;font-weight:700}
  .mid{flex:none;width:150px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}
  .mid b{font-family:'Archivo Black',sans-serif;font-weight:400;font-size:30px}
  .mid span{font-size:14px;font-weight:900;color:#4B5563}
  .ley{position:absolute;left:46px;bottom:66px;display:flex;gap:26px;font-size:17px;font-weight:700;color:#9CA3AF}
  .ley i{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:8px;vertical-align:middle}
  .ft{position:absolute;left:46px;right:46px;bottom:28px;display:flex;justify-content:space-between;font-size:16px;font-weight:800;letter-spacing:.06em;color:#6B7280;white-space:nowrap}
  .ft b{color:#fff}
</style></head><body><div class="cap"><div class="bar"></div>
  <div class="hd">${c.logoMarca(96)}<h1>Bajas clave<br><span>de hoy</span></h1>
    <div class="dt"><b>${esc(c.fechaLarga(fecha))}</b><br>${totPartidos} partido${totPartidos === 1 ? '' : 's'}${pag} · hora Chile${tot}</div></div>
  <div class="list">${ps.map((p) => filaLes(p, porEquipo, info.completo)).join('')}</div>
  <div class="ley"><span><i style="background:#E5484D"></i>Baja</span><span><i style="background:#F59E1B"></i>Dudoso</span></div>
  <div class="ft"><span><b>MANZANA NBA</b> · manzanabasket.com</span><span>Telegram Manzana · ESPN · @manzanaNBA</span></div>
</div></body></html>`;
}

function textoLesiones(ps, porEquipo, fecha) {
  const cab = `🚑 Bajas clave NBA · ${c.fechaCorta(fecha)} (hora Chile)`;
  const pie = '\n\n📲 Reporte completo en nuestro Telegram (link en la bio)';
  const apellido = (n) => n.split(' ').slice(1).join(' ') || n;
  const linea = (p, soloBajas, max = 9) => {
    const js = [...(porEquipo[p.visita.abr] || []), ...(porEquipo[p.local.abr] || [])].filter((r) => !soloBajas || r.estado === 'baja')
      .sort((x, y) => y.pts - x.pts).slice(0, max);
    return `• ${p.visita.abr} @ ${p.local.abr} ${p.hora}${js.length ? ': ' + js.map((r) => `${apellido(r.nombre)}${r.estado === 'dudoso' ? ' (duda)' : ''}`).join(', ') : ''}`;
  };
  return c.primeroQueQuepa([
    `${cab}\n\n${ps.map((p) => linea(p)).join('\n')}${pie}`,
    `${cab}\n\n${ps.map((p) => linea(p, true)).join('\n')}${pie}`,
    `${cab}\n\n${ps.map((p) => linea(p, true, 2)).join('\n')}${pie}`,
    `${cab}\n\n${ps.map((p) => linea(p, true, 1)).join('\n')}${pie}`,
    `${cab}\n\n${ps.map((p) => `• ${p.visita.abr} @ ${p.local.abr} ${p.hora}`).join('\n')}\n\nBajas en la imagen 👇${pie}`,
    `${cab}: ${ps.length} partidos, desde las ${ps[0].hora}. Bajas en la imagen 👇${pie}`,
  ]);
}

// ---------------- Telegram ----------------
// Bajas con detalle + proyecciones + encuestas «¿Quién gana?» de los partidos más atractivos
const ENCUESTAS = Math.max(0, Math.min(10, Number(process.env.TELEGRAM_ENCUESTAS ?? 4)));
const pctVictorias = (rec) => { const [g, p] = String(rec || '').split('-').map(Number); return g + p > 0 ? g / (g + p) : 0.5; };

// Reporte de bajas para Telegram → { cab, bloques, pie }. Va completo: si no cabe en el pie de foto (1024),
// la foto lleva solo la cabecera y el detalle sale en mensajes aparte.
function partesLesionesTelegram(ps, porEquipo, fecha) {
  const eq = (t) => {
    const ls = porEquipo[t.abr] || [];
    return ls.length ? ls.map((r) => `${r.estado === 'baja' ? '🔴' : '🟠'} ${tg.escH(r.nombre)}${r.parte ? ` <i>(${tg.escH(r.parte)})</i>` : ''}`).join(', ') : '✅ sin bajas importantes';
  };
  return {
    cab: `🚑 <b>Bajas clave NBA · ${c.fechaCorta(fecha)}</b> (hora Chile)\n🔴 baja · 🟠 duda`,
    bloques: ps.map((p) => `🕘 <b>${tg.escH(p.hora)} · ${tg.escH(p.visita.abr)} @ ${tg.escH(p.local.abr)}</b>\n${tg.escH(p.visita.abr)}: ${eq(p.visita)}\n${tg.escH(p.local.abr)}: ${eq(p.local)}`),
    pie: '🔮 Abajo: proyecciones y encuestas ¿Quién gana? 👇',
  };
}
function textoLesionesTelegram(ps, porEquipo, fecha) {
  const { cab, bloques, pie } = partesLesionesTelegram(ps, porEquipo, fecha);
  return [cab, ...bloques, pie].join('\n\n');
}
// Totales del día (todos los partidos, lista completa)
function conteoBajas(ps, completo) {
  const rs = ps.flatMap((p) => [...(completo[p.visita.abr] || []), ...(completo[p.local.abr] || [])]);
  return { partidos: ps.length, bajas: rs.filter((r) => r.estado === 'baja').length, dudas: rs.filter((r) => r.estado === 'dudoso').length };
}
// Parte del día: la imagen ya trae el detalle, así que el texto va corto (un solo pie de foto)
function textoParteTelegram(ps, completo, fecha) {
  const { partidos, bajas, dudas } = conteoBajas(ps, completo);
  const rs = ps.flatMap((p) => [p.visita, p.local].flatMap((t) => (completo[t.abr] || []).map((r) => ({ ...r, abr: t.abr }))));
  const nom = (r) => `${tg.escH(corto(r.nombre))} (${tg.escH(r.abr)})`;
  const fig = rs.filter((r) => r.estado === 'baja' && r.pts > 0).sort((a, b) => b.pts - a.pts).slice(0, 5);
  const dud = rs.filter((r) => r.estado === 'dudoso').sort((a, b) => b.pts - a.pts).slice(0, 6);
  return [
    `🚑 <b>Parte de bajas NBA · ${c.fechaCorta(fecha)}</b>`,
    `${partidos} partido${partidos === 1 ? '' : 's'} · 🔴 ${bajas} baja${bajas === 1 ? '' : 's'}${dudas ? ` · 🟠 ${dudas} duda${dudas === 1 ? '' : 's'}` : ''} · hora Chile`,
    fig.length ? `\n⭐ <b>Figuras fuera:</b> ${fig.map(nom).join(', ')}` : '',
    dud.length ? `🟠 <b>En duda:</b> ${dud.map(nom).join(', ')}` : '',
    '\n⚡ Cambios de última hora: alerta al instante en este canal',
    '🔮 Abajo: proyecciones y encuestas 👇',
  ].filter(Boolean).join('\n');
}
// Mensajes a enviar: [pie de foto, ...mensajes de detalle] (cada mensaje ≤ 3800 caracteres)
function mensajesLesionesTelegram(ps, porEquipo, fecha) {
  const { cab, bloques, pie } = partesLesionesTelegram(ps, porEquipo, fecha);
  const todo = [cab, ...bloques, pie].join('\n\n');
  if (todo.length <= 1024) return [todo];
  const msgs = [];
  let act = '';
  for (const b of [...bloques, pie]) {
    if (act && (act + '\n\n' + b).length > 3800) { msgs.push(act); act = ''; }
    act = act ? act + '\n\n' + b : b;
  }
  if (act) msgs.push(act);
  return [`${cab}\n\n📋 Detalle por partido aquí abajo 👇`, ...msgs];
}

// Grupo de la comunidad: pronósticos del día + encuesta pública del partido de la noche
function textoGrupoPrevia(ps, fecha) {
  const lin = ps.filter((p) => p.estado === 'pre').map((p) => `🕘 ${p.hora} · ${tg.escH(p.visita.abr)} @ ${tg.escH(p.local.abr)}`);
  return `🔮 <b>PRONÓSTICOS DE HOY · ${c.fechaCorta(fecha)}</b>\n\n${lin.join('\n')}\n<i>(hora Chile)</i>\n\n`
    + `✍️ Responde con tus ganadores y el marcador del partido que más te guste.\nMañana vemos quién acertó 👀`;
}
// Telegram admite 10 opciones: si hay más partidos, quedan los 10 de mejor récord combinado (en orden de hora)
const partidoDeLaNoche = (ps) => ps.filter((p) => p.estado === 'pre')
  .map((p, i) => ({ p, i, n: pctVictorias(p.visita.record) + pctVictorias(p.local.record) }))
  .sort((a, b) => b.n - a.n).slice(0, 10).sort((a, b) => a.i - b.i)
  .map(({ p }) => `${p.visita.abr} @ ${p.local.abr} (${p.hora})`);

async function publicarTelegram(ps, porEquipo, fecha, imgLes, imgProy) {
  // TG_DETALLE=1 vuelve al detalle por partido en texto (varios mensajes)
  const lesMsgs = process.env.TG_DETALLE === '1' ? mensajesLesionesTelegram(ps, porEquipo, fecha) : [textoParteTelegram(ps, porEquipo, fecha)];
  console.log(`\n--- Telegram (previa)\n${lesMsgs.join('\n\n[siguiente mensaje]\n')}\n`);
  console.log(`--- Grupo (previa)\n${textoGrupoPrevia(ps, fecha)}\nEncuesta pública: ${partidoDeLaNoche(ps).join(' | ')}\n`);
  await tg.seguro('previa', async () => {
    await tg.fotos(imgLes, lesMsgs[0]);
    for (const m of lesMsgs.slice(1)) await tg.mensaje(m, { silencio: true });
    await tg.fotos(imgProy, tg.escH(pr.texto(ps, fecha).replace(/\n*#\S+(\s+#\S+)*\s*$/, '')) + await tg.invitacionBot(), { silencio: true });
    const top = ps.filter((p) => p.estado === 'pre')
      .sort((a, b) => (pctVictorias(b.visita.record) + pctVictorias(b.local.record)) - (pctVictorias(a.visita.record) + pctVictorias(a.local.record)))
      .slice(0, ENCUESTAS).sort((a, b) => a.fecha.localeCompare(b.fecha));
    for (const [i, p] of top.entries()) {
      const op = (t) => `${t.nombre}${t.record ? ` (${t.record})` : ''}`;
      await tg.encuesta(`🔮 ¿Quién gana? ${p.visita.abr} @ ${p.local.abr} · ${p.hora} (Chile)`, [op(p.visita), op(p.local)], { silencio: i > 0 });
    }
  }, `previa-${fecha}`);
  await tg.enGrupo('pronósticos', async (chat) => {
    await tg.mensaje(textoGrupoPrevia(ps, fecha), { chat });
    const ops = partidoDeLaNoche(ps);
    if (ops.length >= 2) await tg.encuesta('🔥 ¿Cuál será el partido de la noche?', ops, { chat, anonima: false, silencio: true });
  }, `previa-${fecha}`);
}

async function main() {
  const fecha = process.env.FECHA || c.hoyNY(0);
  const titulo = `Previa NBA ${fecha}`;
  const ps = pr.partidosHoy(await c.scoreboard(fecha));
  console.log(`Previa ${fecha} · ${ps.length} partidos · modo: ${c.SOLO_IMAGEN ? 'solo imagen' : c.MODO}${c.FORZAR ? ' · manual' : ''}`);
  if (!ps.length) { console.log('Hoy no hay partidos.'); return c.marcar(false); }
  const primero = new Date(ps[0].fecha), objetivo = new Date(primero.getTime() - ANTES), ahora = new Date();
  console.log(`Primer partido: ${ps[0].visita.abr} @ ${ps[0].local.abr} a las ${ps[0].hora} (Chile) · publicar a las ${c.horaCL(objetivo.toISOString())}`);

  if (!c.FORZAR && !c.SOLO_IMAGEN) {
    // Con X en pausa, lo ya publicado se sabe por el registro de Telegram
    const ya = c.X_ACTIVO ? await c.buscarBorrador(titulo) : (tg.yaPublicado(`previa-${fecha}`) ? { status: 'telegram' } : null);
    if (ya) {
      // Si cambió la hora del primer partido, se mueve la publicación
      if (ya.status === 'scheduled' && ya.scheduled_date && Math.abs(new Date(ya.scheduled_date) - objetivo) > 2 * 60e3 && objetivo > new Date(ahora.getTime() + 3 * 60e3)) {
        await c.reprogramar(ya.id, objetivo.toISOString());
        console.log(`Cambió el horario: la previa se reprogramó de ${c.horaCL(ya.scheduled_date)} a ${c.horaCL(objetivo.toISOString())}.`);
      } else console.log(`La previa ya está creada (${ya.status}).`);
      return c.marcar(false);
    }
    if (ps[0].estado !== 'pre' || ahora >= primero) { console.log('El primer partido ya empezó: no se publica la previa.'); return c.marcar(false); }
    if (ahora < new Date(objetivo.getTime() - PREPARA)) { console.log('Todavía es temprano.'); return c.marcar(false); }
  }
  if (c.CHEQUEAR) return c.marcar(true);

  const [datos, les, espn, st] = await Promise.all([c.datosNBA(), c.lesiones(), c.lesionesESPN(), c.posiciones()]);
  if (!espn) console.warn('No pude leer el reporte de lesiones de ESPN: se usa solo el canal de Telegram.');
  const temporada = (datos && datos.jugadores) || [];
  const rep = reporteLesiones(ps, les, espn, temporada);
  if (FOTOS_LES) await ponerFotos(ps, rep.completo);
  pr.claves(ps, temporada, rep.estado, pr.factoresDefensa(st));

  const tam = Math.ceil(ps.length / Math.min(4, Math.ceil(ps.length / pr.POR_IMAGEN)));
  const gProy = [];
  for (let i = 0; i < ps.length; i += tam) gProy.push(ps.slice(i, i + tam));
  // Lesiones: hasta 5 partidos por imagen (más se ven apretados en el celular)
  const tamL = Math.ceil(ps.length / Math.min(4, Math.ceil(ps.length / 5)));
  const gLes = [];
  for (let i = 0; i < ps.length; i += tamL) gLes.push(ps.slice(i, i + tamL));
  const imgs = await c.renderizar([
    ...gLes.map((g, i) => ({ html: tarjetaLesiones(g, rep.porEquipo, fecha, { completo: rep.completo, pag: i + 1, paginas: gLes.length, ...conteoBajas(ps, rep.completo) }), nombre: `lesiones_${fecha}_${i + 1}.png` })),
    ...gProy.map((g, i) => ({ html: pr.tarjeta(g, fecha, i + 1, gProy.length), nombre: `proyecciones_${fecha}_${i + 1}.png` })),
  ]);
  const posts = [
    { texto: textoLesiones(ps, rep.porEquipo, fecha), imagenes: imgs.slice(0, gLes.length),
      alt: `Bajas clave NBA del ${c.fechaLarga(fecha)}: ` + ps.map((p) => `${p.visita.nombre} en ${p.local.nombre} ${p.hora}`).join('; ') },
    { texto: pr.texto(ps, fecha), imagenes: imgs.slice(gLes.length),
      alt: `Proyecciones NBA del ${c.fechaLarga(fecha)}` },
  ];
  // Telegram se publica aunque falle X (p. ej. límite de Typefully); el error de X se informa al final
  let errorX = null;
  try { await c.publicar(titulo, posts, c.FORZAR ? null : objetivo.toISOString()); } catch (e) { errorX = e; console.error(`X: ${e.message}`); }
  await publicarTelegram(ps, rep.completo, fecha, imgs.slice(0, gLes.length), imgs.slice(gLes.length));
  if (errorX) throw errorX;
}

if (require.main === module) main().catch((e) => { console.error(e.message || e); process.exit(1); });
module.exports = { reporteLesiones, textoGrupoPrevia, partidoDeLaNoche, mensajesLesionesTelegram };
