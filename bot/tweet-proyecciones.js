// Post diario «Proyecciones NBA» para @manzanaNBA (vía Typefully):
// los partidos de hoy con la hora de Chile y, por equipo, el jugador clave con su proyección.
//
// Proyección de puntos = promedio de la temporada (datos_nba.json de Manzana NBA)
//   × (puntos que permite el rival por partido / promedio de la liga).
// Rebotes y asistencias: promedio de la temporada. Se omiten los jugadores reportados de baja
// en el canal de lesiones de las últimas 36 h; los dudosos llevan (duda).
//
// Variables: TYPEFULLY_API_KEY, TYPEFULLY_SOCIAL_SET, MODO, FECHA (por defecto hoy en Nueva York)
// Opciones:  --solo-imagen · --datos carpeta

const c = require('./comun');
const { esc } = c;
const POR_IMAGEN = 6;

function partidosHoy(sb) {
  return (sb.events || []).map((ev) => {
    const comp = ev.competitions?.[0];
    if (!comp) return null;
    const eq = (lado) => {
      const t = comp.competitors.find((x) => x.homeAway === lado);
      return {
        abr: t.team.abbreviation, nombre: t.team.shortDisplayName || t.team.abbreviation, completo: t.team.displayName || '',
        logo: t.team.logo || c.logoEquipo(t.team.abbreviation), color: '#' + (t.team.color || '333333'), color2: '#' + (t.team.alternateColor || 'cccccc'),
        record: t.records?.find((r) => r.type === 'total' || r.name === 'overall')?.summary || '',
      };
    };
    return { id: ev.id, estado: comp.status?.type?.state || 'pre', fecha: ev.date, hora: c.horaCL(ev.date), visita: eq('away'), local: eq('home'), tv: (comp.broadcasts || []).flatMap((b) => b.names || [])[0] || '' };
  }).filter(Boolean).sort((a, b) => a.fecha.localeCompare(b.fecha));
}

function factoresDefensa(st) {
  const m = {};
  const visitar = (n) => {
    for (const e of (n && n.standings && n.standings.entries) || []) {
      const s = (e.stats || []).find((x) => x.name === 'avgPointsAgainst');
      if (s && e.team) m[e.team.abbreviation] = Number(s.value);
    }
    (n && n.children || []).forEach(visitar);
  };
  visitar(st);
  const vals = Object.values(m).filter((v) => v > 0);
  const liga = vals.reduce((a, b) => a + b, 0) / (vals.length || 1);
  return (abr) => (m[abr] && liga ? m[abr] / liga : 1);
}

function claves(ps, temporada, estado, defensa) {
  const porEquipo = {};
  for (const j of temporada || []) {
    if ((j.pj || 0) < 5 || !j.stats || !j.stats.PTS) continue;
    const e = c.aEspn(j.equipo);
    (porEquipo[e] = porEquipo[e] || []).push(j);
  }
  const elegir = (abr, rival) => {
    const lista = (porEquipo[abr] || []).filter((j) => estado(j.nombre) !== 'baja').sort((a, b) => b.stats.PTS.valor - a.stats.PTS.valor);
    const j = lista[0];
    if (!j) return null;
    const f = defensa(rival);
    const est = estado(j.nombre);
    return {
      nombre: j.nombre, equipo: abr, rival,
      pts: +(j.stats.PTS.valor * f).toFixed(1), base: j.stats.PTS.valor,
      reb: j.stats.REB ? j.stats.REB.valor : 0, ast: j.stats.AST ? j.stats.AST.valor : 0,
      pct: j.stats.PTS.pct, duda: ['dudoso', 'cuestionable', 'gtd'].includes(est), factor: f,
    };
  };
  for (const p of ps) { p.visita.clave = elegir(p.visita.abr, p.local.abr); p.local.clave = elegir(p.local.abr, p.visita.abr); }
}

const corto = (n) => n.replace(/^(\S)\S*\s/, '$1. ');

function fila(p) {
  const lado = (t, der) => {
    const k = t.clave;
    const flecha = k ? (k.factor >= 1.02 ? '<s class="up">▲</s>' : k.factor <= 0.98 ? '<s class="dn">▼</s>' : '') : '';
    return `<div class="eq ${der ? 'der' : ''}">
      <div class="lg" style="background:radial-gradient(circle at 50% 40%, ${t.color}55, transparent 70%)"><img src="${esc(t.logo)}"></div>
      <div class="tx"><b>${esc(t.abr)} <i>${esc(t.record)}</i></b>
        ${k ? `<u>${esc(corto(k.nombre))}${k.duda ? ' <em>(duda)</em>' : ''}</u>
        <span><strong>${k.pts.toFixed(1)}</strong> PTS ${flecha} · ${k.reb.toFixed(1)} REB · ${k.ast.toFixed(1)} AST</span>` : '<u>—</u>'}</div>
    </div>`;
  };
  return `<div class="row">${lado(p.visita, false)}<div class="mid"><b>${esc(p.hora)}</b><span>${esc(p.tv || 'HORA CHILE')}</span></div>${lado(p.local, true)}</div>`;
}

// ---- Estilo B: cabecera roja-naranja, mitades con el color de cada equipo, escudo y foto del jugador clave ----
function filaB(p, h) {
  const lado = (t, der) => {
    const k = t.clave, col = c.colorVivo(t);
    const flecha = k ? (k.factor >= 1.02 ? '<s class="up">▲</s>' : k.factor <= 0.98 ? '<s class="dn">▼</s>' : '') : '';
    const foto = c.ESCUDOS && k ? c.fotoDe(t.abr, k.nombre) : '';
    const esc2 = c.ESCUDOS && t.logo;
    return `<div class="eq ${der ? 'der' : ''}" style="--c:${col};--t:${c.tinta(col)}">${esc2 ? `<img class="wm" src="${esc(t.logo)}">` : ''}
      <div class="top">${esc2 ? `<img class="lgo" src="${esc(t.logo)}">` : ''}<b>${esc(t.abr)}</b><i>${esc(t.record)}</i></div>
      <div class="bd">${foto ? `<img class="ph" src="${esc(foto)}">` : ''}<div class="tx">${k
        ? `<u>${k.duda ? '<em>DUDA</em>' : ''}${esc(corto(k.nombre))}</u><span><strong>${k.pts.toFixed(1)}</strong> PTS ${flecha}</span><small>${k.reb.toFixed(1)} REB · ${k.ast.toFixed(1)} AST</small>`
        : '<u>—</u>'}</div></div></div>`;
  };
  return `<div class="row" style="height:${h}px">${lado(p.visita, false)}<div class="mid"><b class="pill">${esc(p.hora)}</b><span>${esc(p.tv || 'HORA CHILE')}</span></div>${lado(p.local, true)}</div>`;
}
function tarjetaB(ps, fecha, pag, pags) {
  const n = ps.length, h = Math.min(220, Math.floor((1000 - 14 * (n - 1)) / Math.max(n, 1)));
  const cuerpo = h - 52, ph = Math.min(120, cuerpo - 14);
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${c.FUENTES}
<style>${c.CSS_B}
  .list{display:flex;flex-direction:column;gap:14px;padding:20px 46px 0}
  .row{display:flex;border-radius:22px;background:#121A30;border:1px solid #22305A;overflow:hidden}
  .eq{position:relative;flex:1;min-width:0;overflow:hidden;background:linear-gradient(180deg,color-mix(in srgb,var(--c) 22%,#121A30),#121A30 80%)}
  .top,.bd{position:relative;z-index:1}
  .top{display:flex;align-items:center;gap:12px;height:50px;padding:0 18px;background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 40%,#121A30))}
  .der .top{flex-direction:row-reverse;background:linear-gradient(270deg,var(--c),color-mix(in srgb,var(--c) 40%,#121A30))}
  .top b{font-family:'Archivo Black',sans-serif;font-weight:400;font-size:28px;color:var(--t)}
  .top i{font-style:normal;font-size:16px;font-weight:800;color:var(--t);opacity:.75}
  .bd{display:flex;align-items:center;gap:14px;height:${cuerpo}px;padding:0 18px}
  .der .bd{flex-direction:row-reverse;text-align:right}
  .ph{flex:none;width:${ph}px;height:${ph}px;border-radius:50%;object-fit:cover;object-position:50% 12%;background:#1E2945;border:3px solid var(--c)}
  .tx{min-width:0}
  .tx u{display:block;text-decoration:none;font-size:${Math.min(24, Math.round(cuerpo * 0.2))}px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .tx u em{font-style:normal;font-size:.6em;font-weight:900;letter-spacing:.06em;padding:3px 7px;border-radius:6px;background:#FFB020;color:#111;margin-right:8px;vertical-align:middle}
  .tx span{display:block;font-size:16px;font-weight:800;color:#C7D2FE;white-space:nowrap}
  .tx strong{font-family:'Archivo Black',sans-serif;font-weight:400;font-size:${Math.min(40, Math.round(cuerpo * 0.3))}px;color:#F2C94C}
  .tx small{display:block;font-size:15px;font-weight:700;color:#9CA3AF;white-space:nowrap}
  .tx s{text-decoration:none;font-size:14px}.tx s.up{color:#2FB86B}.tx s.dn{color:#FF5A60}
  .mid{flex:none;width:150px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:#0A0F1F;border-left:1px solid #22305A;border-right:1px solid #22305A}
  .mid .pill{font-size:25px}
  .mid span{font-size:12px;font-weight:900;letter-spacing:.1em;color:#F2C94C;text-transform:uppercase;text-align:center;padding:0 6px}
  .nota{position:absolute;left:46px;right:46px;bottom:66px;font-size:16px;font-weight:600;color:#8B93A1;line-height:1.4}
  .nota b{color:#C4C9D4}
</style></head><body><div class="cap">
  ${c.cabeceraB('Proyecciones', `de hoy${pags > 1 ? ` ${pag}/${pags}` : ''}`, `<b>${esc(c.fechaLarga(fecha))}</b><br>${n} partido${n === 1 ? '' : 's'} · hora Chile`)}
  <div class="list">${ps.map((p) => filaB(p, h)).join('')}</div>
  <div class="nota"><b>Proyección de puntos:</b> promedio de temporada ajustado por la defensa del rival (<span style="color:#2FB86B">▲</span> rival permisivo · <span style="color:#FF5A60">▼</span> rival fuerte). Sin jugadores de baja.</div>
  <div class="ft"><span><b>MANZANA NBA</b> · manzanabasket.com</span><span>NBA.com · ESPN · @manzanaNBA</span></div>
</div></body></html>`;
}

function tarjeta(ps, fecha, pag, pags) {
  if (c.ESTILO_B) return tarjetaB(ps, fecha, pag, pags);
  const n = ps.length, h = Math.min(185, Math.floor((1040 - 12 * (n - 1)) / Math.max(n, 1)));
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${c.FUENTES}
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{width:1080px;height:1350px;background:#050506;color:#fff;font-family:'Inter',sans-serif;overflow:hidden}
  .cap{position:relative;width:1080px;height:1350px}
  .hd{display:flex;align-items:center;gap:22px;height:176px;padding:40px 46px 26px}
  .hd svg{flex:none;width:100px;height:100px}
  .hd h1{flex:1;font-family:'Archivo Black','Inter',sans-serif;font-size:62px;line-height:.92;letter-spacing:-.02em;text-transform:uppercase;white-space:nowrap}
  .hd h1 span{background:linear-gradient(90deg,#E5484D,#F59E1B,#F2C94C,#2FB86B);-webkit-background-clip:text;background-clip:text;color:transparent}
  .dt{flex:none;padding:12px 20px;border:1px solid #23232A;border-radius:16px;background:#121216;text-align:right;font-size:16px;font-weight:800;letter-spacing:.08em;line-height:1.5;text-transform:uppercase;color:#9CA3AF}
  .dt b{color:#fff}
  .list{display:flex;flex-direction:column;gap:12px;padding:6px 46px 0}
  .row{display:flex;align-items:center;height:${h}px;border:1px solid #1C1C22;border-radius:20px;background:linear-gradient(90deg,#101014,#0B0B0E 50%,#101014);padding:0 20px}
  .eq{flex:1;display:flex;align-items:center;gap:14px;min-width:0}
  .eq.der{flex-direction:row-reverse;text-align:right}
  .lg{flex:none;width:${Math.round(h * 0.6)}px;height:${Math.round(h * 0.6)}px;border-radius:50%;display:flex;align-items:center;justify-content:center}
  .lg img{width:84%;height:84%;object-fit:contain}
  .tx{min-width:0}
  .tx b{display:block;font-family:'Archivo Black',sans-serif;font-size:${Math.round(Math.min(30, h * 0.22))}px}
  .tx b i{font-family:'Inter';font-style:normal;font-size:15px;font-weight:600;color:#6B7280}
  .tx u{display:block;text-decoration:none;font-size:${Math.round(Math.min(22, h * 0.17))}px;font-weight:800;color:#E5E7EB;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .tx u em{font-style:normal;color:#F2C94C;font-size:15px}
  .tx span{display:block;font-size:15px;font-weight:700;color:#9CA3AF;white-space:nowrap}
  .tx strong{font-family:'Archivo Black',sans-serif;font-weight:400;font-size:${Math.round(Math.min(28, h * 0.21))}px;color:#F59E1B}
  .tx s{text-decoration:none;font-size:13px}.tx s.up{color:#2FB86B}.tx s.dn{color:#E5484D}
  .mid{flex:none;width:170px;text-align:center;display:flex;flex-direction:column;gap:4px}
  .mid b{font-family:'Archivo Black',sans-serif;font-weight:400;font-size:30px}
  .mid span{font-size:13px;font-weight:900;letter-spacing:.12em;color:#F59E1B;text-transform:uppercase}
  .nota{position:absolute;left:46px;right:46px;bottom:70px;font-size:16px;font-weight:600;color:#6B7280;line-height:1.4}
  .nota b{color:#9CA3AF}
  .ft{position:absolute;left:46px;right:46px;bottom:28px;display:flex;justify-content:space-between;font-size:16px;font-weight:800;letter-spacing:.06em;color:#6B7280;white-space:nowrap}
  .ft b{color:#fff}
</style></head><body><div class="cap">
  <div class="hd">${c.logoMarca(100)}<h1>Proyecciones<br><span>de hoy${pags > 1 ? ` ${pag}/${pags}` : ''}</span></h1>
    <div class="dt"><b>${esc(c.fechaLarga(fecha))}</b><br>${n} partido${n === 1 ? '' : 's'} · hora Chile</div></div>
  <div class="list">${ps.map(fila).join('')}</div>
  <div class="nota"><b>Proyección de puntos:</b> promedio de temporada ajustado por la defensa del rival (<span style="color:#2FB86B">▲</span> rival permisivo · <span style="color:#E5484D">▼</span> rival fuerte). Sin jugadores de baja.</div>
  <div class="ft"><span><b>MANZANA NBA</b> · manzanabasket.com</span><span>NBA.com · ESPN · @manzanaNBA</span></div>
</div></body></html>`;
}

function texto(ps, fecha) {
  const top = ps.flatMap((p) => [p.visita.clave && { ...p.visita.clave, vs: p.local.abr, at: '@' }, p.local.clave && { ...p.local.clave, vs: p.visita.abr, at: 'vs' }])
    .filter(Boolean).sort((a, b) => b.pts - a.pts).slice(0, 5);
  const cab = `🔮 Proyecciones NBA · ${c.fechaCorta(fecha)}`;
  const pie = '\n\n📊 Más datos en la web (link en la bio)\n#NBA #NBAenEspañol';
  const juegos = ps.map((p) => `${p.visita.abr} @ ${p.local.abr} ${p.hora}`);
  const tops = (n, f) => top.slice(0, n).map((k, i) => `${i + 1}. ${f(k.nombre)} (${k.at} ${k.vs}) ${k.pts.toFixed(1)}`).join('\n');
  return c.primeroQueQuepa([
    `${cab} (${ps.length} partidos, hora Chile)\n\n🎯 Máximos anotadores proyectados:\n${tops(5, (x) => x)}\n\nTodos los partidos en la imagen 👇${pie}`,
    `${cab} (${ps.length} partidos)\n\n🎯 Anotadores proyectados:\n${tops(5, corto)}${pie}`,
    `${cab}\n\n🎯 Anotadores proyectados:\n${tops(3, corto)}${pie}`,
    `${cab}\n\n${juegos.slice(0, 6).join('\n')}${pie}`,
  ]);
}

async function main() {
  const fecha = process.env.FECHA || c.hoyNY(0);
  console.log(`Proyecciones: ${fecha} · modo: ${c.SOLO_IMAGEN ? 'solo imagen' : c.MODO}`);
  const ps = partidosHoy(await c.scoreboard(fecha));
  if (!ps.length) { console.log('Hoy no hay partidos: no se publica nada.'); return; }
  const [datos, les, st] = await Promise.all([c.datosNBA(), c.lesiones(), c.posiciones()]);
  if (!datos || !datos.jugadores) throw new Error('No pude leer datos_nba.json');
  claves(ps, datos.jugadores, c.estadosLesion(les), factoresDefensa(st));
  if (c.ESTILO_B && c.ESCUDOS) await c.fotosPlanteles(ps.flatMap((p) => [p.visita.abr, p.local.abr]));

  const nimg = Math.min(4, Math.ceil(ps.length / POR_IMAGEN)), tam = Math.ceil(ps.length / nimg);
  const grupos = [];
  for (let i = 0; i < ps.length; i += tam) grupos.push(ps.slice(i, i + tam));
  const imgs = await c.renderizar(grupos.map((g, i) => ({ html: tarjeta(g, fecha, i + 1, grupos.length), nombre: `proyecciones_${fecha}_${i + 1}.png` })));
  await c.publicar(`Proyecciones NBA ${fecha}`, [{
    texto: texto(ps, fecha), imagenes: imgs,
    alt: `Proyecciones NBA del ${c.fechaLarga(fecha)}: ` + ps.map((p) => `${p.visita.nombre} en ${p.local.nombre} ${p.hora}`).join('; '),
  }]);
}

module.exports = { partidosHoy, factoresDefensa, claves, tarjeta, texto, POR_IMAGEN };
if (require.main === module) main().catch((e) => { console.error(e.message || e); process.exit(1); });
