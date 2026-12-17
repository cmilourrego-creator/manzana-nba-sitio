// Aviso de traspasos oficiales en el canal de Telegram (imagen + texto).
// Lee el registro oficial de movimientos de la NBA (ESPN), toma solo los traspasos de los últimos días
// y publica cada uno una sola vez (registro en estado/telegram). No toca el bot rápido de la VM:
// ese sigue avisando al minuto; esto es la confirmación oficial con imagen.
//
// Uso:  node bot/telegram-traspasos.js [--solo-imagen] [--desde AAAA-MM-DD] [--datos carpeta-con-transactions.json]

const fs = require('fs');
const path = require('path');
const c = require('./comun');
const tg = require('./telegram');

const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
const esc = c.esc;
const DESDE = c.opt('--desde') || c.hoyNY(-2);   // por defecto: traspasos de los últimos 2 días (nunca el historial viejo)
const FIXT = c.opt('--datos');

// ---------- Traducción (la misma de la página, pestaña Traspasos) ----------
const NUM = { two: 'dos', three: 'tres', four: 'cuatro' };
function lista(s) {
  return String(s || '').replace(/\b(?:Gs|Fs|Cs)\.?\s+/g, '').replace(/\b(?:guard|forward|center)\s+(?=[A-Z])/g, '')
    .replace(/\b(?:PG|SG|SF|PF|G|F|C|G-F|F-G|F-C|C-F)\s+(?=[A-Z])/g, '')
    .replace(/\ba (?:future )?second-round pick swap\b/gi, 'un intercambio de segundas rondas').replace(/\ba (?:future )?first-round pick swap\b/gi, 'un intercambio de primeras rondas')
    .replace(/\bcash considerations\b/gi, 'dinero').replace(/\bdraft considerations?\b/gi, 'consideraciones de draft')
    .replace(/\ba (\d{4}) (first|second)-round pick\b/gi, (m, y, r) => `una ${r.toLowerCase() === 'first' ? 'primera' : 'segunda'} ronda de ${y}`)
    .replace(/\b(two|three|four) (\d{4}) (first|second)-round picks\b/gi, (m, n, y, r) => `${NUM[n.toLowerCase()]} ${r.toLowerCase() === 'first' ? 'primeras' : 'segundas'} rondas de ${y}`)
    .replace(/\ba future first-round pick\b/gi, 'una primera ronda futura').replace(/\ba future second-round pick\b/gi, 'una segunda ronda futura')
    .replace(/\b(a|two|three|four) (?:future )?second-round picks?\b/gi, (m, n) => (n.toLowerCase() === 'a' ? 'una segunda ronda' : `${NUM[n.toLowerCase()]} segundas rondas`))
    .replace(/\b(a|two|three|four) (?:future )?first-round picks?\b/gi, (m, n) => (n.toLowerCase() === 'a' ? 'una primera ronda' : `${NUM[n.toLowerCase()]} primeras rondas`))
    .replace(/\bthe rights to\b/gi, 'los derechos de').replace(/,? and /g, ' y ').replace(/\s+/g, ' ').trim();
}
const partes = (s) => String(s || '').split(/, | y /).map((x) => x.trim()).filter(Boolean);
const esJugador = (x) => !/ronda|dinero|draft|derechos/i.test(x);

let EQUIPOS = [];   // [{abr, nombre, ciudad, color, color2}]
function equipo(s) {
  const k = c.norm(s);
  if (!k) return null;
  return EQUIPOS.find((t) => c.norm(t.abr) === k || c.norm(t.nombre) === k || c.norm(`${t.ciudad} ${t.nombre}`) === k)
    || EQUIPOS.find((t) => k.endsWith(' ' + c.norm(t.nombre)) || k === c.norm(t.nombre).split(' ').pop())
    || EQUIPOS.find((t) => t.ciudad !== 'Los Angeles' && (k === c.norm(t.ciudad) || k.startsWith(c.norm(t.ciudad) + ' ')))
    || (/^l ?a clippers/.test(k) ? EQUIPOS.find((t) => t.nombre === 'Clippers') : null);
}

// Partes de traspaso de un movimiento: [{ a: equipo que recibe, recibe, de: equipo que entrega }]
function traspasos(x) {
  const yo = equipo(x.team.abbreviation);
  const out = [];
  for (const s0 of String(x.description || '').split(/(?<=[a-z0-9)]\.)\s+(?=[A-Z])/)) {
    const s = s0.replace(/\.$/, '').trim();
    let m;
    if ((m = s.match(/^Acquired (.+?) in an? (?:three|four|3|4)-team (?:trade|deal)(?: that sent (.+?) to (?:the )?(.+))?$/i))) {
      const p = m[1].split(/ from (?:the )?([A-Z][A-Za-z.' ]*?)(?=,? and |, |$)/);
      for (let i = 0; i + 1 < p.length; i += 2) { const r = lista(p[i].replace(/^,?\s*(?:and\s+)?/, '')); if (r) out.push({ a: yo, recibe: r, de: equipo(p[i + 1]) }); }
      if (m[2]) out.push({ a: equipo(m[3]), recibe: lista(m[2]), de: yo });
    } else if ((m = s.match(/^Acquired (.+?) from (?:the )?(.+?)(?: (?:in exchange for|for) (.+))?$/i))) {
      const o = equipo(m[2]);
      out.push({ a: yo, recibe: lista(m[1]), de: o });
      if (m[3]) out.push({ a: o, recibe: lista(m[3]), de: yo });
    } else if ((m = s.match(/^Traded (.+?) to (?:the )?(.+?)(?: (?:in exchange for|for) (.+))?$/i))) {
      const o = equipo(m[2]);
      out.push({ a: o, recibe: lista(m[1]), de: yo });
      if (m[3]) out.push({ a: yo, recibe: lista(m[3]), de: o });
    }
  }
  return out.filter((p) => p.a && p.recibe);
}

// Junta las dos versiones de un mismo traspaso (ESPN lo registra una vez por equipo) y descarta repetidos
function operaciones(movs) {
  const ops = [];
  for (const x of movs) {
    const f = String(x.date || '').slice(0, 10);
    if (f < DESDE) continue;
    const ps = traspasos(x);
    if (!ps.length) continue;
    const eqs = [...new Set(ps.flatMap((p) => [p.a.abr, p.de && p.de.abr]).filter(Boolean))].sort();
    const firma = (p) => `${p.a.abr}<${c.norm(p.recibe)}`;
    const dup = ops.find((o) => Math.abs(Date.parse(o.f) - Date.parse(f)) <= 3 * 864e5 && o.eqs.join() === eqs.join()
      && ps.every((p) => o.ps.some((q) => q.a.abr === p.a.abr && (q.recibe === p.recibe || !p.recibe || !q.recibe))));
    if (dup) { ps.forEach((p) => { if (!dup.ps.some((q) => firma(q) === firma(p))) dup.ps.push(p); }); continue; }
    ops.push({ f, eqs, ps });
  }
  return ops;
}

// Traspasos acordados que el registro oficial aún no incluye: noticias de ESPN «The Nuggets are trading A to the Clippers for B»
function acordados(news) {
  const ops = [];
  for (const a of (news && news.articles) || []) {
    const d = String(a.description || '').trim().replace(/\.$/, '');
    let m, da, rec, va, vuelve;
    if ((m = d.match(/^The ([A-Z][A-Za-z0-9. ]+?) (?:are|have agreed to|agreed to|will be) (?:trading|trade|sending|send) (.+?) to the ([A-Z][A-Za-z0-9. ]+?) (?:for|in exchange for) (.+)$/))) { da = m[1]; va = m[2]; rec = m[3]; vuelve = m[4]; }
    else if ((m = d.match(/^The ([A-Z][A-Za-z0-9. ]+?) (?:are|have agreed to|agreed to|will be) (?:acquiring|acquire) (.+?) from the ([A-Z][A-Za-z0-9. ]+?) (?:for|in exchange for) (.+)$/))) { rec = m[1]; va = m[2]; da = m[3]; vuelve = m[4]; }
    else continue;
    const tDa = equipo(da), tRec = equipo(rec);
    if (!tDa || !tRec || tDa.abr === tRec.abr || /\b(?:three|four)-team\b/i.test(d)) continue;
    const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(a.published || 0));
    if (!(f >= DESDE)) continue;
    const eqs = [tDa.abr, tRec.abr].sort();
    if (ops.some((o) => o.eqs.join() === eqs.join())) continue;
    ops.push({ f, eqs, acordado: true, ps: [{ a: tRec, recibe: lista(va), de: tDa }, { a: tDa, recibe: lista(vuelve), de: tRec }] });
  }
  return ops;
}

// Clave por equipos y día. Un traspaso ya avisado (como acordado u oficial) entre esos equipos en ±10 días no se repite.
const clave = (o, f = o.f) => `traspaso-${o.eqs.join('-')}-${f}`;
function yaAvisado(o) {
  for (let i = -10; i <= 10; i++) {
    const d = new Date(o.f + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i);
    if (tg.yaPublicado(clave(o, d.toISOString().slice(0, 10)))) return true;
  }
  return false;
}

// ---------- Imagen (estilo B del canal: cabecera roja-naranja, colores de equipo, escudos y fotos) ----------
function tarjeta(o) {
  // Un bloque por equipo que recibe
  const porEq = [];
  o.ps.forEach((p) => { let b = porEq.find((x) => x.t.abr === p.a.abr); if (!b) porEq.push(b = { t: p.a, items: [] }); partes(p.recibe).forEach((n) => b.items.push({ n, de: p.de })); });
  const n = porEq.length, alto = Math.floor((1040 - 26 * (n - 1)) / n);
  const foto = (it, t) => c.fotoDe(c.aEspn(t.abr), it.n) || (it.de && c.fotoDe(c.aEspn(it.de.abr), it.n)) || '';
  const bloque = (b) => {
    const col = c.colorVivo(b.t), ti = c.tinta(col);
    const jug = b.items.filter((it) => esJugador(it.n)), ext = b.items.filter((it) => !esJugador(it.n));
    const ph = jug.length <= 2 ? 150 : jug.length <= 3 ? 120 : 92;
    return `<div class="blk" style="--c:${col};--t:${ti};height:${alto}px">
      <img class="wm" src="${c.logoEquipo(c.aEspn(b.t.abr))}">
      <div class="top"><img class="lgo" src="${c.logoEquipo(c.aEspn(b.t.abr))}"><b>${esc(b.t.nombre)}</b><i>RECIBE${n > 2 ? '' : 'N'}</i></div>
      <div class="bd">
        <div class="jg">${jug.map((it) => { const f = foto(it, b.t); return `<div class="j" style="width:${Math.max(160, ph + 40)}px">${f ? `<img class="ph" style="width:${ph}px;height:${ph}px" src="${esc(f)}">` : `<div class="ph ini" style="width:${ph}px;height:${ph}px">${esc(it.n.split(' ').map((w) => w[0]).join('').slice(0, 2))}</div>`}<u>${esc(it.n)}</u>${it.de ? `<span>desde ${esc(it.de.nombre)}</span>` : ''}</div>`; }).join('')}</div>
        ${ext.length ? `<div class="ex">${ext.map((it) => `<span class="pill">+ ${esc(it.n)}</span>`).join('')}</div>` : ''}
      </div></div>`;
  };
  const [y, m, d] = o.f.split('-');
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${c.FUENTES}
<style>${c.CSS_B}
  .list{display:flex;flex-direction:column;gap:26px;padding:22px 46px 0;height:1100px;position:relative}
  .blk{position:relative;flex:none;border-radius:24px;background:linear-gradient(180deg,color-mix(in srgb,var(--c) 24%,#121A30),#121A30 80%);border:1px solid #22305A;overflow:hidden;display:flex;flex-direction:column}
  .top{position:relative;z-index:1;display:flex;align-items:center;gap:14px;height:76px;padding:0 24px;background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 35%,#121A30))}
  .top .lgo{width:54px;height:54px}
  .top b{font-family:'Archivo Black',sans-serif;font-weight:400;font-size:40px;color:var(--t);text-transform:uppercase;letter-spacing:-.01em}
  .top i{margin-left:auto;font-style:normal;font-size:20px;font-weight:900;letter-spacing:.14em;color:var(--t);opacity:.8}
  .bd{position:relative;z-index:1;flex:1;display:flex;flex-direction:column;justify-content:center;gap:18px;padding:10px 24px 18px}
  .jg{display:flex;flex-wrap:wrap;justify-content:center;gap:10px 18px}
  .j{display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px}
  .ph{border-radius:50%;object-fit:cover;object-position:50% 12%;background:#1E2945;border:4px solid var(--c);box-shadow:0 8px 24px rgba(0,0,0,.4)}
  .ini{display:grid;place-items:center;font-family:'Archivo Black',sans-serif;font-size:40px;color:#C7D2FE}
  .j u{text-decoration:none;font-size:26px;font-weight:900;line-height:1.1}
  .j span{font-size:16px;font-weight:700;color:#AAB4CF}
  .ex{display:flex;flex-wrap:wrap;justify-content:center;gap:10px}
  .ex .pill{font-size:20px;padding:8px 16px}
  .wm{width:330px;height:330px;right:-60px;bottom:-90px;opacity:.1}
  .sw{position:absolute;left:50%;top:${22 + alto + 13}px;transform:translate(-50%,-50%);z-index:3;width:74px;height:74px;border-radius:50%;background:#F2C94C;color:#111;display:${n === 2 ? 'grid' : 'none'};place-items:center;font-size:40px;font-weight:900;box-shadow:0 6px 20px rgba(0,0,0,.5);border:5px solid #0A0F1F}
</style></head><body><div class="cap">
  ${c.cabeceraB('Traspaso', o.acordado ? 'acordado' : 'oficial', `<b>${esc(c.fechaLarga(o.f))}</b><br>${o.acordado ? 'fuente ESPN' : 'registro NBA'}`)}
  <div class="list">${porEq.map(bloque).join('')}<div class="sw">⇅</div></div>
  <div class="ft"><span><b>MANZANA NBA</b> · manzanabasket.com</span><span>${o.acordado ? 'Noticia ESPN' : 'Registro oficial NBA vía ESPN'} · @manzanaNBA</span></div>
</div></body></html>`;
}

function texto(o) {
  const porEq = [];
  o.ps.forEach((p) => { let b = porEq.find((x) => x.t.abr === p.a.abr); if (!b) porEq.push(b = { t: p.a, r: [] }); b.r.push(p.recibe); });
  return `${o.acordado ? '🤝 <b>TRASPASO ACORDADO</b>' : '🔁 <b>TRASPASO OFICIAL</b>'}${porEq.length > 2 ? ` · ${porEq.length} equipos` : ''}\n\n`
    + porEq.map((b) => `🏀 <b>${tg.escH(b.t.nombre)}</b> recibe${porEq.length === 2 ? 'n' : ''}: ${tg.escH(b.r.join(' y '))}`).join('\n')
    + (o.acordado ? `\n\n📰 Anunciado por ESPN · ${c.fechaCorta(o.f)}. Falta que la NBA lo registre como oficial.` : `\n\n📋 Confirmado en el registro oficial de la NBA · ${c.fechaCorta(o.f)}`)
    + `\n👉 Todos los traspasos de la temporada en manzanabasket.com (Lesiones → Traspasos)`;
}

(async () => {
  const tms = await c.getJSON(`${ESPN}/teams`);
  EQUIPOS = (tms.sports[0].leagues[0].teams || []).map(({ team: t }) => ({ abr: t.abbreviation, nombre: t.name || t.shortDisplayName, ciudad: t.location, color: '#' + (t.color || '333333'), color2: '#' + (t.alternateColor || '9CA3AF') }));
  const hasta = c.hoyNY().replace(/-/g, '');
  const d = FIXT ? JSON.parse(fs.readFileSync(path.join(FIXT, 'transactions.json'), 'utf8'))
    : await c.getJSON(`${ESPN}/transactions?dates=${DESDE.replace(/-/g, '')}-${hasta}&limit=200`);
  const news = FIXT ? (fs.existsSync(path.join(FIXT, 'news.json')) ? JSON.parse(fs.readFileSync(path.join(FIXT, 'news.json'), 'utf8')) : null)
    : await c.getJSON(`${ESPN}/news?limit=50`).catch(() => null);
  const ofi = operaciones(d.transactions || []);
  // Un acordado solo si el registro oficial aún no trae un traspaso entre esos dos equipos
  const acu = acordados(news).filter((a) => !ofi.some((o) => a.eqs.every((e) => o.eqs.includes(e)) && Math.abs(Date.parse(o.f) - Date.parse(a.f)) <= 10 * 864e5));
  const ops = [...ofi, ...acu].sort((a, b) => (a.f < b.f ? -1 : 1));
  console.log(`Traspasos desde ${DESDE}: ${ofi.length} oficiales, ${acu.length} acordados`);
  ops.forEach((o) => { o.clave = clave(o); });
  const pend = ops.filter((o) => c.SOLO_IMAGEN || process.env.TELEGRAM_REPETIR === '1' || !yaAvisado(o));
  ops.filter((o) => !pend.includes(o)).forEach((o) => console.log(`Ya avisado: ${o.clave}`));
  // --chequear: solo dice si hay algo nuevo (así el workflow no instala el navegador si no hace falta)
  if (c.CHEQUEAR) { console.log(`Traspasos nuevos por avisar: ${pend.length}`); return c.marcar(pend.length > 0); }
  for (const o of pend) {
    await c.fotosPlanteles(o.eqs.map(c.aEspn));
    const [img] = await c.renderizar([{ html: tarjeta(o), nombre: `${o.clave}.png` }]);
    const txt = texto(o);
    console.log(`\n${img}\n${txt}\n`);
    await tg.seguro(`traspaso ${o.eqs.join('-')}`, () => tg.fotos([img], txt), o.clave);
  }
})().catch((e) => { console.error(e); process.exit(1); });
