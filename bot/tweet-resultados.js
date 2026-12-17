// Hilo diario en X para @manzanaNBA (vía Typefully):
//   Post 1: tarjeta «Resultados NBA» con todos los marcadores de la jornada.
//   Respuestas: tarjetas «Destacado» (mismo diseño que el botón Destacado de manzanabasket.com),
//           una por partido con su jugador más destacado, de 4 en 4 (máximo de imágenes por post en X).
//
// Variables: TYPEFULLY_API_KEY, TYPEFULLY_SOCIAL_SET, MODO (publicar|cola|borrador),
//            FECHA (YYYY-MM-DD, por defecto ayer en Nueva York), DESTACADOS (por-juego | N | 0)
// Opciones:  --solo-imagen (no publica) · --datos carpeta (usa JSON guardados en vez de descargarlos)

const c = require('./comun');
const tg = require('./telegram');
const { esc } = c;

const POR_IMAGEN = 7;
// DESTACADOS: «por-juego» (por defecto: el mejor jugador de cada partido) · un número N (los N mejores de la noche) · 0 (ninguno)
const DEST = String(process.env.DESTACADOS || 'por-juego').trim().toLowerCase();
const POR_JUEGO = DEST === 'por-juego' || DEST === 'juego';
const N_DEST = POR_JUEGO ? Infinity : Math.max(0, Number(DEST) || 0);

// ---------------- Datos ----------------
function lider(comp, cat) {
  const l = (comp.leaders || []).find((x) => x.name === cat);
  const a = l && l.leaders && l.leaders[0];
  return a ? { nombre: a.athlete?.displayName || '', corto: a.athlete?.shortName || a.athlete?.displayName || '', valor: Number(a.value ?? parseFloat(a.displayValue)) || 0 } : null;
}

// Espera dentro del chequeo: si lo que falta ya va en el 3.er cuarto o después, se revisa ESPN cada
// ESPERA_PASO_S segundos (120) hasta ESPERA_MIN minutos (50) y se publica apenas termina el último partido
const ESPERA_MIN = Math.max(0, Number(process.env.ESPERA_MIN ?? 50));
const ESPERA_PASO_S = Math.max(5, Number(process.env.ESPERA_PASO_S ?? 120));
function casiTermina(sb) {
  const faltan = (sb.events || []).map((ev) => ev.competitions?.[0]?.status || {}).filter((s) => {
    const t = s.type || {};
    return !(t.completed || t.state === 'post' || /POSTPONED|CANCELED|SUSPENDED/.test(t.name || ''));
  });
  return faltan.length > 0 && faltan.every((s) => s.type?.state === 'in' && Number(s.period) >= 3);
}

// ¿Terminó la jornada? (todos los partidos finalizados, suspendidos o aplazados)
function jornadaTerminada(sb) {
  const evs = sb.events || [];
  const fin = (ev) => { const t = ev.competitions?.[0]?.status?.type || {}; return t.completed || t.state === 'post' || /POSTPONED|CANCELED|SUSPENDED/.test(t.name || ''); };
  return { total: evs.length, terminados: evs.filter(fin).length };
}

function partidos(sb) {
  return (sb.events || []).map((ev) => {
    const comp = ev.competitions?.[0];
    if (!comp || !comp.status?.type?.completed) return null;
    const eq = (lado) => {
      const t = comp.competitors.find((x) => x.homeAway === lado);
      return {
        abr: t.team.abbreviation,
        nombre: t.team.shortDisplayName || t.team.name || t.team.abbreviation,
        logo: t.team.logo || c.logoEquipo(t.team.abbreviation),
        color: '#' + (t.team.color || '333333'),
        pts: Number(t.score),
        record: t.records?.find((r) => r.type === 'total' || r.name === 'overall')?.summary || '',
        gana: !!t.winner,
        pts_lider: lider(t, 'points'),
        reb_lider: lider(t, 'rebounds'),
        ast_lider: lider(t, 'assists'),
      };
    };
    const visita = eq('away'), local = eq('home');
    if (!visita.gana && !local.gana) (visita.pts > local.pts ? visita : local).gana = true;
    const det = comp.status.type.shortDetail || comp.status.type.detail || 'Final';
    const ot = /OT/i.test(det) ? det.replace(/^Final\/?/i, '').trim() || 'OT' : '';
    return { id: ev.id, visita, local, ot };
  }).filter(Boolean);
}

// Líneas de estadística de cada jugador a partir del boxscore de ESPN
function jugadoresDe(sum, p) {
  const out = [];
  for (const eqp of sum?.boxscore?.players || []) {
    const abr = eqp.team?.abbreviation;
    const yo = p.visita.abr === abr ? p.visita : p.local;
    const rival = yo === p.visita ? p.local : p.visita;
    for (const st of eqp.statistics || []) {
      const lab = (st.labels || st.names || []).map((x) => String(x).toUpperCase());
      const ix = (k) => lab.indexOf(k);
      for (const a of st.athletes || []) {
        if (a.didNotPlay || !a.stats || !a.stats.length) continue;
        const v = (k) => { const i = ix(k); return i < 0 ? 0 : parseInt(a.stats[i], 10) || 0; };
        const tres = ix('3PT') >= 0 ? parseInt(String(a.stats[ix('3PT')]).split('-')[0], 10) || 0 : 0;
        const id = a.athlete?.id;
        out.push({
          nombre: a.athlete?.displayName || '', id, equipo: abr, logo: eqp.team?.logo || c.logoEquipo(abr),
          headshot: a.athlete?.headshot?.href || (id ? `https://a.espncdn.com/i/headshots/nba/players/full/${id}.png` : ''),
          min: v('MIN'), pts: v('PTS'), reb: v('REB'), ast: v('AST'), stl: v('STL'), blk: v('BLK'), tov: v('TO'), tpm: tres,
          gana: yo.gana, local: yo === p.local, rival: rival.abr, marcador: `${yo.pts}-${rival.pts}`, ot: p.ot,
        });
      }
    }
  }
  return out;
}

const dobles = (j) => ['pts', 'reb', 'ast', 'stl', 'blk'].filter((k) => j[k] >= 10).length;
function nota(j) {
  const d = dobles(j);
  return j.pts + 1.2 * j.reb + 1.5 * j.ast + 2.5 * j.stl + 2.5 * j.blk + j.tpm - j.tov
    + (d >= 3 ? 15 : d === 2 ? 5 : 0) + (j.pts >= 40 ? 6 : 0) + (j.gana ? 3 : 0);
}

// ---------------- Tarjeta de resultados ----------------
// Partido de la noche: el más reñido (mismo criterio que el resumen de Telegram). Solo con 2 o más partidos.
function partidoDeLaNoche(ps) {
  if (ps.length < 2) return null;
  const m = ps.map((p) => {
    const dif = Math.abs(p.visita.pts - p.local.pts), total = p.visita.pts + p.local.pts;
    return { id: p.id, dif, total, nota: Math.max(0, 25 - dif) + Math.min(10, Math.max(0, (total - 200) / 4)) };
  }).sort((a, b) => b.nota - a.nota || b.total - a.total)[0];
  if (m.dif > 10 && m.total < 235) return null;      // ningún partido fue reñido ni de muchos puntos: no se inventa un destacado
  const motivo = m.dif <= 3 ? `Final apretado: ${m.dif} punto${m.dif === 1 ? '' : 's'}`
    : m.dif <= 8 ? `Duelo parejo: ${m.dif} puntos`
    : m.total >= 240 ? `Muchos puntos: ${m.total} en total` : `El más reñido: ${m.dif} puntos`;
  return { id: m.id, motivo };
}

function filaHTML(p, alto, estrella, hb) {
  const alta = alto >= 190;     // con pocos partidos la fila es alta y muestra los líderes de cada equipo
  const star = estrella && estrella.id === p.id;
  const lado = (t, der) => `
    <div class="eq ${t.gana ? 'w' : 'l'} ${der ? 'der' : ''}">
      <div class="lg"><img src="${esc(t.logo)}"></div>
      <div class="tx"><b>${esc(t.abr)}</b><i>${esc(t.record)}</i></div>
      <div class="pt">${t.pts}</div>
    </div>`;
  const top = [p.visita, p.local].filter((t) => t.pts_lider).sort((a, b) => b.pts_lider.valor - a.pts_lider.valor)[0];
  const lideres = (t) => [['PTS', t.pts_lider], ['REB', t.reb_lider], ['AST', t.ast_lider]].filter((x) => x[1])
    .map(([k, l]) => `<div class="ld"><b>${l.valor}</b><u>${k}</u><span>${esc(l.corto)}</span></div>`).join('');
  const centro = `<span class="fi">${p.ot ? 'FINAL · ' + esc(p.ot) : 'FINAL'}</span>${!alta && top && !star ? `<em>${esc(top.pts_lider.corto)} ${top.pts_lider.valor} PTS</em>` : ''}${star ? `<strong>★ PARTIDO DE LA NOCHE</strong>${alta ? `<small>${esc(estrella.motivo)}</small>` : `<em>${esc(estrella.motivo)}</em>`}` : ''}`;
  const main = `<div class="main">${lado(p.visita, false)}<div class="mid">${centro}</div>${lado(p.local, true)}</div>`;
  if (!alta) return `<div class="row ${star ? 'star' : ''}" style="height:${alto}px">${main}</div>`;
  return `<div class="row alta ${star ? 'star' : ''}" style="height:${alto}px">${main}
    <div class="lds"><div class="lc">${lideres(p.visita)}</div><div class="lc der">${lideres(p.local)}</div></div>
  </div>`;
}

// ---- Estilo B: cabecera roja-naranja, mitades con el color de cada equipo, escudos y fotos de los líderes ----
function filaResB(p, h, estrella) {
  const star = estrella && estrella.id === p.id;
  const alta = h >= 230;            // con pocos partidos se muestran los 3 líderes de cada equipo
  const lider = (t, l, k) => {
    const f = c.ESCUDOS ? c.fotoDe(t.abr, l.nombre) : '';
    const nom = alta && l.corto.length > 11 ? l.corto.replace(/^\S+\s/, '') : l.corto;   // «V. Wembanyama» → «Wembanyama»
    return `<div class="ld">${f ? `<img class="ph" src="${esc(f)}">` : ''}<div><u>${esc(nom)}</u><span><b>${l.valor}</b> ${k}</span></div></div>`;
  };
  const lado = (t, der) => {
    const col = c.colorVivo(t), esc2 = c.ESCUDOS && t.logo;
    const lds = alta ? [['PTS', t.pts_lider], ['REB', t.reb_lider], ['AST', t.ast_lider]].filter((x) => x[1]).map(([k, l]) => lider(t, l, k)).join('')
      : t.pts_lider ? lider(t, t.pts_lider, 'PTS') : '';
    return `<div class="eq ${t.gana ? 'w' : 'l'} ${der ? 'der' : ''}" style="--c:${col};--t:${c.tinta(col)}">${esc2 ? `<img class="wm" src="${esc(t.logo)}">` : ''}
      <div class="top">${esc2 ? `<img class="lgo" src="${esc(t.logo)}">` : ''}<b>${esc(t.abr)}</b><i>${esc(t.record)}</i></div>
      <div class="bd"><div class="lds">${lds}</div><div class="pt">${t.pts}</div></div></div>`;
  };
  const centro = `<b class="pill">${p.ot ? 'FINAL · ' + esc(p.ot) : 'FINAL'}</b>${star ? `<strong>PARTIDO DE<br>LA NOCHE</strong><em>${esc(estrella.motivo)}</em>` : ''}`;
  return `<div class="row ${star ? 'star' : ''} ${alta ? 'alta' : ''}" style="height:${h}px">${lado(p.visita, false)}<div class="mid">${centro}</div>${lado(p.local, true)}</div>`;
}
function tarjetaResultadosB(ps, fecha, pagina, paginas, estrella) {
  const n = ps.length, h = Math.min(n <= 2 ? 470 : 330, Math.floor((1040 - 14 * (n - 1)) / Math.max(n, 1)));
  const cuerpo = h - 50, alta = h >= 230;
  const ph = alta ? (h >= 400 ? 92 : 64) : Math.min(64, cuerpo - 18);
  const pt = Math.min(alta ? (h >= 400 ? 130 : 104) : 96, Math.round(cuerpo * (alta ? 0.4 : 0.78)));
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${c.FUENTES}
<style>${c.CSS_B}
  .list{display:flex;flex-direction:column;justify-content:${n <= 3 ? 'center' : 'flex-start'};gap:14px;padding:20px 46px 0;height:1100px}
  .row{flex:none;display:flex;border-radius:22px;background:#121A30;border:1px solid #22305A;overflow:hidden}
  .row.star{border:3px solid #F2C94C;box-shadow:0 0 24px rgba(242,201,76,.35)}
  .eq{position:relative;flex:1;min-width:0;overflow:hidden;background:linear-gradient(180deg,color-mix(in srgb,var(--c) 22%,#121A30),#121A30 85%)}
  .top,.bd{position:relative;z-index:1}
  .top{display:flex;align-items:center;gap:12px;height:50px;padding:0 18px;background:linear-gradient(90deg,var(--c),color-mix(in srgb,var(--c) 40%,#121A30))}
  .der .top{flex-direction:row-reverse;background:linear-gradient(270deg,var(--c),color-mix(in srgb,var(--c) 40%,#121A30))}
  .top b{font-family:'Archivo Black',sans-serif;font-weight:400;font-size:28px;color:var(--t)}
  .top i{font-style:normal;font-size:16px;font-weight:800;color:var(--t);opacity:.75}
  .bd{display:flex;align-items:center;gap:12px;height:${cuerpo}px;padding:0 18px}
  .der .bd{flex-direction:row-reverse;text-align:right}
  .lds{flex:1;min-width:0;display:flex;flex-direction:column;gap:6px}
  .der .lds{align-items:flex-end}
  .ld{display:flex;align-items:center;gap:10px;min-width:0;max-width:100%}
  .der .ld{flex-direction:row-reverse}
  .ld div{min-width:0}
  .ph{flex:none;width:${ph}px;height:${ph}px;border-radius:50%;object-fit:cover;object-position:50% 12%;background:#1E2945;border:2px solid var(--c)}
  .ld u{display:block;text-decoration:none;font-size:${alta ? 19 : 17}px;font-weight:800;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .ld span{display:block;font-size:15px;font-weight:800;color:#C7D2FE;white-space:nowrap}
  .ld span b{font-family:'Archivo Black',sans-serif;font-weight:400;font-size:${alta ? 22 : 20}px;color:#F2C94C}
  .pt{flex:none;font-family:'Archivo Black',sans-serif;font-size:${pt}px;line-height:1;font-variant-numeric:tabular-nums}
  .eq.l .pt{color:#5B6B90}
  .eq.w .pt{color:#fff;text-shadow:0 4px 18px rgba(0,0,0,.4)}
  .row.star .eq.w .pt{color:#F2C94C}
  .alta .bd,.alta .der .bd{flex-direction:column;justify-content:center;gap:14px}
  .alta .bd{align-items:flex-end}.alta .der .bd{align-items:flex-start}
  .alta .pt{order:-1}
  .alta .lds,.alta .der .lds{flex:none;width:100%;flex-direction:row;gap:8px;align-items:flex-start}
  .alta .ld,.alta .der .ld{flex:1;flex-direction:column;text-align:center;gap:4px}
  .alta .ld div{width:100%}
  .alta .ld u{font-size:17px;letter-spacing:-.01em}
  .mid{flex:none;width:150px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;background:#0A0F1F;border-left:1px solid #22305A;border-right:1px solid #22305A;text-align:center;padding:0 8px}
  .mid .pill{font-size:${n >= 6 ? 20 : 23}px;white-space:nowrap}
  .mid strong{font-size:13px;font-weight:900;letter-spacing:.08em;line-height:1.2;color:#F2C94C}
  .mid em{font-style:normal;font-size:12px;font-weight:700;color:#C4C9D4;line-height:1.2}
</style></head><body><div class="cap">
  ${c.cabeceraB('Resultados', `NBA${paginas > 1 ? ` ${pagina}/${paginas}` : ''}`, `<b>${esc(c.fechaLarga(fecha))}</b><br>${n} partido${n === 1 ? '' : 's'} · final`)}
  <div class="list">${ps.map((p) => filaResB(p, h, estrella)).join('')}</div>
  <div class="ft"><span><b>MANZANA NBA</b> · manzanabasket.com</span><span>ESPN · @manzanaNBA</span></div>
</div></body></html>`;
}

// Estilo de los posts de Instagram de Manzana NBA: fondo azul noche, Barlow Condensed en cursiva,
// franja de 4 colores, líneas de cancha, pie con degradado de marca.
function tarjetaResultados(ps, fecha, pagina, paginas, estrella) {
  if (c.ESTILO_B) return tarjetaResultadosB(ps, fecha, pagina, paginas, estrella);
  const n = ps.length;
  const compacto = n >= 6;                       // con muchos partidos el título va en una sola línea
  const top = compacto ? 330 : 440, fondo = 1180;
  const tope = n <= 2 ? 330 : n === 3 ? 236 : n <= 5 ? 176 : 150;
  const h = Math.min(tope, Math.floor((fondo - top - 10 * (n - 1)) / Math.max(n, 1)));
  const hf = h >= 190 ? Math.round(h * 0.56) : h;        // alto de la franja del marcador
  const hb = Math.min(hf, 124);                          // tamaño base de logos y cifras
  const sufijo = paginas > 1 && !compacto ? ` ${pagina}/${paginas}` : '';
  const pag = paginas > 1 && compacto ? ` · ${pagina}/${paginas}` : '';
  const titulo = compacto
    ? `<div class="big one"><span>Resultados</span><span class="l2">NBA${sufijo}</span></div>`
    : `<div class="big"><span>Resultados</span><span class="l2">NBA${sufijo}</span></div>`;
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${c.FUENTES}
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@0,500;0,600;0,700;0,800;1,800;1,900&display=swap" rel="stylesheet">
<style>
  :root{--bg:#0B1220;--line:#1A2744;--muted:#8A99B8;--red:#E5484D;--orange:#F59E1B;--yellow:#F2C94C;--green:#2FB86B;--text:#F3F7FF}
  *{box-sizing:border-box;margin:0;padding:0}
  body{width:1080px;height:1350px;background:var(--bg);color:var(--text);font-family:'Inter',sans-serif;overflow:hidden}
  .cap{position:relative;width:1080px;height:1350px;overflow:hidden}
  .bc,.big,.tag,.date,.fi,.tx b,.pt,.ft,.mid strong,.mid small,.ld b,.ld u{font-family:'Barlow Condensed','Arial Narrow',Arial,sans-serif}
  .court{position:absolute;inset:0;width:100%;height:100%}
  .slash{position:absolute;left:80px;top:74px;display:flex;transform:skewX(-24deg);transform-origin:left top}
  .slash i{display:block;width:34px;height:16px}
  .slash i:nth-child(1){background:var(--red)}.slash i:nth-child(2){background:var(--orange)}
  .slash i:nth-child(3){background:var(--yellow)}.slash i:nth-child(4){background:var(--green)}
  .tag{position:absolute;left:290px;top:62px;font-weight:700;font-size:30px;letter-spacing:6px;color:var(--yellow);text-transform:uppercase}
  .date{position:absolute;right:80px;top:62px;font-weight:600;font-size:30px;letter-spacing:3px;color:var(--muted);text-transform:uppercase;text-align:right}
  .big{position:absolute;left:70px;top:${compacto ? 130 : 150}px;font-weight:900;font-style:italic;line-height:.84;letter-spacing:-2px;font-size:${compacto ? 132 : 190}px;text-transform:uppercase;white-space:nowrap}
  .big span{display:block}
  .big .l2{color:transparent;-webkit-text-stroke:4px var(--text)}
  .big.one span{display:inline-block;margin-right:28px}
  .list{position:absolute;left:80px;right:80px;top:${top}px;bottom:${1350 - fondo}px;display:flex;flex-direction:column;justify-content:${n <= 5 ? 'center' : 'flex-start'};gap:10px}
  .row{position:relative;display:flex;flex-direction:column;justify-content:center;border-top:2px solid var(--line)}
  .row:last-child{border-bottom:2px solid var(--line)}
  .main{display:flex;align-items:center;height:${hf}px}
  .row:not(.alta) .main{height:100%}
  .eq{flex:1;display:flex;align-items:center;gap:14px;min-width:0}
  .eq.der{flex-direction:row-reverse;text-align:right}
  .lg{flex:none;width:${Math.round(hb * 0.62)}px;height:${Math.round(hb * 0.62)}px;display:flex;align-items:center;justify-content:center}
  .lg img{width:100%;height:100%;object-fit:contain}
  .tx b{display:block;font-weight:800;font-size:${Math.round(hb * 0.5)}px;line-height:.95;text-transform:uppercase;letter-spacing:.5px}
  .tx i{font-style:normal;font-size:${Math.max(17, Math.round(hb * 0.17))}px;font-weight:600;color:var(--muted)}
  .pt{margin:0 4px 0 auto;font-weight:900;font-style:italic;font-size:${Math.round(hb * 0.72)}px;line-height:1;font-variant-numeric:tabular-nums}
  .eq.der .pt{margin:0 auto 0 4px}
  .eq.l .pt,.eq.l .tx b{color:#46567a}
  .eq.w .tx b{color:var(--text)}
  .mid{flex:none;width:236px;text-align:center;display:flex;flex-direction:column;gap:4px}
  .mid .fi{font-weight:700;font-size:26px;letter-spacing:5px;color:var(--orange)}
  .mid em{font-style:normal;font-size:16px;font-weight:600;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .row:not(.alta) .mid strong{font-size:19px;letter-spacing:1px}
  .mid strong{font-weight:800;font-size:22px;letter-spacing:2px;color:var(--yellow);white-space:nowrap}
  .mid small{font-weight:600;font-size:20px;letter-spacing:1px;color:#B8A35A;white-space:nowrap}
  .row.star{border-top-color:var(--yellow);background:linear-gradient(90deg,#1c1a12,#111827 50%,#1c1a12)}
  .row.star .eq.w .pt{color:var(--yellow)}
  .lds{display:flex;gap:18px;height:${h - hf}px;padding:14px 4px 10px;border-top:2px solid var(--line)}
  .lc{flex:1;display:flex;flex-direction:column;gap:6px;min-width:0}
  .lc.der{align-items:flex-end;text-align:right}
  .ld{display:flex;align-items:baseline;gap:10px;font-size:22px;font-weight:600;color:#C9D3E8;white-space:nowrap;max-width:100%}
  .lc.der .ld{flex-direction:row-reverse}
  .ld b{font-weight:900;font-style:italic;font-size:36px;color:var(--text);min-width:44px;text-align:center;line-height:1}
  .ld u{text-decoration:none;font-weight:700;font-size:19px;letter-spacing:3px;color:var(--orange)}
  .ld span{overflow:hidden;text-overflow:ellipsis}
  .ft{position:absolute;left:80px;right:80px;bottom:56px;display:flex;align-items:center;gap:22px}
  .ft .lg2{width:64px;height:64px}
  .ft b{display:block;font-size:34px;font-weight:800;letter-spacing:1px;text-transform:uppercase;line-height:1}
  .ft span{color:var(--muted);font-size:24px;font-weight:600}
  .ft .url{margin-left:auto;font-weight:700;font-size:27px;letter-spacing:.5px}
  .ft:before{content:"";position:absolute;left:0;right:0;top:-30px;height:3px;background:linear-gradient(90deg,var(--red) 0 25%,var(--orange) 25% 50%,var(--yellow) 50% 75%,var(--green) 75%)}
</style></head><body><div class="cap">
  <svg class="court" viewBox="0 0 1080 1350" fill="none" stroke="#1A2744" stroke-width="3">
    <circle cx="1080" cy="0" r="420"/><circle cx="1080" cy="0" r="760"/>
  </svg>
  <div class="slash"><i></i><i></i><i></i><i></i></div>
  <div class="tag">La jornada</div>
  <div class="date">${esc(c.fechaLarga(fecha))} · ${n} partido${n === 1 ? '' : 's'}${pag}</div>
  ${titulo}
  <div class="list">${ps.map((p) => filaHTML(p, h, estrella, hb)).join('')}</div>
  <div class="ft"><div class="lg2">${c.logoMarca(64, 'mkbF')}</div><div><b>Manzana NBA</b><span>@manzanaNBA · ESPN</span></div><div class="url">manzanabasket.com</div></div>
</div></body></html>`;
}

// ---------------- Tarjeta Destacado (copia del diseño hl-capture del sitio) ----------------
const HL = {
  pts: { label: 'PTS', color: '#F59E1B', key: 'PTS', es: 'puntos' },
  reb: { label: 'REB', color: '#F2C94C', key: 'REB', es: 'rebotes' },
  ast: { label: 'AST', color: '#2FB86B', key: 'AST', es: 'asistencias' },
  tpm: { label: '3PT', color: '#E5484D', key: null, es: 'triples' },
  stl: { label: 'ROB', color: '#59B7FF', key: 'STL', es: 'robos' },
  blk: { label: 'BLQ', color: '#B79CFF', key: 'BLK', es: 'bloqueos' },
};
function autoTitle(j) {
  const d = dobles(j);
  if (d >= 4) return 'CUÁDRUPLE-DOBLE';
  if (d === 3) return 'TRIPLE-DOBLE';
  if (d === 2) return 'DOBLE-DOBLE';
  if (j.pts >= 40) return 'NOCHE DE 40+';
  if (j.pts >= 30) return 'NOCHE DE 30+';
  return 'NOCHE DESTACADA';
}
function datoHtml(j, keys, temporada) {
  const p = temporada && temporada.find((x) => c.norm(x.nombre) === c.norm(j.nombre));
  if (!p) return '';
  let best = null;
  for (const k of keys) {
    const s = HL[k].key && p.stats && p.stats[HL[k].key];
    if (!s || s.pct == null) continue;
    if (!best || s.pct > best.p) best = { p: Math.max(1, Math.min(99, Math.round(s.pct))), display: Number(s.valor).toFixed(1), es: HL[k].es };
  }
  return best ? `<div class="hl-dato"><small>DATO MANZANA</small><div>Promedia ${esc(best.display)} ${esc(best.es)} esta temporada: Percentil ${best.p} de la liga</div></div>` : '';
}
const HL_EXTRA = [['blk', 'BLOQUEOS', 3], ['stl', 'ROBOS', 3], ['tpm', 'TRIPLES', 4]];
function extrasHtml(j, keys) {
  const ex = HL_EXTRA.filter(([k, , min]) => !keys.includes(k) && j[k] >= min).sort((a, b) => j[b[0]] / b[2] - j[a[0]] / a[2]);
  if (ex.length < 2) return '';
  return `<div class="hl-dato hl-extra"><small>TAMBIÉN DESTACÓ</small><div class="hl-ex-cols">${ex.map(([k, lab]) => `<div class="hl-ex"><b>${j[k]}</b><span>${lab}</span></div>`).join('')}</div></div>`;
}
// Las 3 cifras grandes: PTS, REB, AST salvo que robos/bloqueos/triples pesen más que la menor
function tresCifras(j) {
  const keys = ['pts', 'reb', 'ast'];
  const alt = [['blk', 5], ['stl', 5], ['tpm', 7]].filter(([k, min]) => j[k] >= min).sort((a, b) => j[b[0]] - j[a[0]]);
  if (alt.length) {
    const menor = j.reb <= j.ast ? 'reb' : 'ast';
    if (j[alt[0][0]] > j[menor]) keys[keys.indexOf(menor)] = alt[0][0];
  }
  return keys;
}

function tarjetaDestacado(j, fecha, temporada) {
  const keys = tresCifras(j);
  const partes = j.nombre.split(' ');
  const first = partes.length > 1 ? partes[0] : '', last = partes.length > 1 ? partes.slice(1).join(' ') : partes[0];
  const lastSize = last.length > 13 ? 92 : last.length > 10 ? 108 : 128;
  const sub = [`${j.local ? 'vs' : '@'} ${j.rival}`, `${j.gana ? 'Ganó' : 'Perdió'} ${j.marcador}${j.ot ? ' ' + j.ot : ''}`, c.fechaCorta(fecha).padStart(6, '0')].map(esc).join(' · ');
  const foto = j.id ? `https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${j.id}.png&w=700&h=508` : j.headshot;
  const stats = keys.map((k) => `<div class="hl-stat"><div class="hl-num">${j[k]}</div><div class="hl-lab" style="color:${HL[k].color}"><i style="background:${HL[k].color}"></i>${HL[k].label}</div></div>`).join('');
  return `<!DOCTYPE html><html><head><meta charset="utf-8">${c.FUENTES}
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{width:1080px;height:1350px;overflow:hidden;background:#000}
#hl-capture{width:1080px;height:1350px;position:relative;overflow:hidden;color:#fff;font-family:'Inter',system-ui,sans-serif;
 background:radial-gradient(900px 760px at 88% 38%,rgba(245,158,27,.30),transparent 66%),radial-gradient(760px 520px at 0% 100%,rgba(47,184,107,.20),transparent 62%),linear-gradient(180deg,#0A0A0C 0%,#000000 100%)}
.hl-bar{position:absolute;left:0;right:0;top:0;height:16px;background:linear-gradient(90deg,#E5484D 0 25%,#F59E1B 25% 50%,#F2C94C 50% 75%,#2FB86B 75%)}
.hl-photo{position:absolute;right:-90px;top:390px;width:880px;height:639px;z-index:1;object-fit:contain;object-position:center bottom;-webkit-mask-image:linear-gradient(to bottom,#000 70%,transparent 100%);mask-image:linear-gradient(to bottom,#000 70%,transparent 100%)}
.hl-brand{position:absolute;z-index:3;left:60px;top:52px;display:flex;align-items:center;gap:20px}
.hl-brand b{font-family:'Archivo Black','Inter',sans-serif;font-weight:400;font-size:40px;letter-spacing:.01em;display:block;line-height:1}
.hl-brand span{font-size:22px;color:#93A1BC;letter-spacing:.12em;font-weight:600}
.hl-tag{position:absolute;z-index:3;right:60px;top:60px;background:#F59E1B;color:#050506;font-family:'Archivo Black','Inter',sans-serif;font-size:34px;padding:12px 26px;border-radius:999px;letter-spacing:.02em}
.hl-name{position:absolute;left:60px;top:190px;width:960px;z-index:3}
.hl-first{font-size:40px;font-weight:700;color:#93A1BC;letter-spacing:.08em;text-transform:uppercase}
.hl-last{font-family:'Archivo Black','Inter',sans-serif;line-height:1;text-transform:uppercase;margin-top:2px;white-space:nowrap}
.hl-sub{margin-top:14px;font-size:34px;color:#C9D3E6;font-weight:600}
.hl-stats{position:absolute;left:60px;top:430px;width:520px;z-index:3}
.hl-stat{height:212px;position:relative}
.hl-num{font-family:'Archivo Black','Inter',sans-serif;font-size:186px;line-height:1;letter-spacing:-.02em;text-shadow:0 6px 0 rgba(0,0,0,.35),0 0 40px rgba(0,0,0,.45)}
.hl-lab{position:absolute;left:6px;top:166px;font-family:'Archivo Black','Inter',sans-serif;font-size:40px;line-height:1;letter-spacing:.08em}
.hl-lab i{display:inline-block;width:46px;height:8px;border-radius:4px;vertical-align:middle;margin-right:14px}
.hl-team{position:absolute;z-index:3;right:60px;bottom:70px;width:200px;height:158px;background:#0E0E11;border:2px solid #1F1F24;border-radius:22px;display:flex;align-items:center;justify-content:center}
.hl-team img{width:120px;height:120px;object-fit:contain}
.hl-dato{position:absolute;left:60px;bottom:70px;width:720px;z-index:3;background:rgba(14,14,17,.92);border:2px solid #1F1F24;border-radius:22px;padding:20px 26px}
.hl-dato small{display:block;font-size:22px;letter-spacing:.14em;color:#F59E1B;font-weight:800;margin-bottom:6px}
.hl-dato div{font-size:32px;font-weight:700;line-height:1.2}
.hl-extra{height:158px;padding:20px 26px}
.hl-ex-cols{display:flex;margin-top:12px}
.hl-ex{flex:1}
.hl-ex+.hl-ex{border-left:2px solid #1F1F24;padding-left:26px}
.hl-ex b{display:block;font-family:'Archivo Black','Inter',sans-serif;font-weight:400;font-size:60px;line-height:1;letter-spacing:-.02em}
.hl-ex span{display:block;font-size:21px;font-weight:700;letter-spacing:.14em;color:#93A1BC;margin-top:6px;line-height:1.2}
.hl-url{position:absolute;left:60px;bottom:22px;font-size:24px;color:#93A1BC;font-weight:600}
</style></head><body><div id="hl-capture">
  <div class="hl-bar"></div>
  <img class="hl-photo" src="${esc(foto)}" alt="">
  <div class="hl-brand">${c.logoMarca(92, 'mkhl')}<div><b>MANZANA NBA</b><span>ESTADÍSTICAS · LESIONES</span></div></div>
  <div class="hl-tag">${esc(autoTitle(j))}</div>
  <div class="hl-name"><div class="hl-first">${esc(first)}</div><div class="hl-last" data-fit="940" style="font-size:${lastSize}px">${esc(last)}</div><div class="hl-sub">${sub}</div></div>
  <div class="hl-stats">${stats}</div>
  ${extrasHtml(j, keys) || datoHtml(j, keys, temporada)}
  <div class="hl-url">manzanabasket.com</div>
  <div class="hl-team"><img src="${esc(j.logo)}" alt=""></div>
</div></body></html>`;
}

// ---------------- Textos ----------------
function textoResultados(ps, fecha, top) {
  const conCheck = ps.map((p) => `${p.visita.gana ? '✅' : '▫️'} ${p.visita.abr} ${p.visita.pts}-${p.local.pts} ${p.local.abr} ${p.local.gana ? '✅' : '▫️'}${p.ot ? ` (${p.ot})` : ''}`);
  const simple = ps.map((p) => `${p.visita.abr} ${p.visita.pts}-${p.local.pts} ${p.local.abr}${p.ot ? ` (${p.ot})` : ''}`);
  const cab = `🏀 Resultados NBA · ${c.fechaCorta(fecha)}`;
  const mvp = top ? `\n\n🔥 ${top.nombre}: ${top.pts} PTS` : '';
  const pie = '\n\n📊 Más datos en la web (link en la bio)\n#NBA #NBAenEspañol';
  const voto = tg.configurado() ? '\n\n🗳️ Vota el MVP de la noche en nuestro Telegram (link en la bio)' : '';
  return c.primeroQueQuepa([
    `${cab}\n\n${conCheck.join('\n')}${mvp}${voto}${pie}`,
    `${cab}\n\n${simple.join('\n')}${mvp}${voto}${pie}`,
    `${cab}\n\n${conCheck.join('\n')}${mvp}${pie}`,
    `${cab}\n\n${simple.join('\n')}${mvp}${pie}`,
    `${cab}\n\n${simple.join('\n')}${pie}`,
    `${cab} (${ps.length} partidos)${mvp}\n\nTodos los marcadores en la imagen 👇${pie}`,
  ]);
}
function lineaJugador(j, corto) {
  const keys = tresCifras(j);
  const n = corto ? j.nombre.replace(/^(\S)\S*\s/, '$1. ') : j.nombre;
  const TXT = { tpm: 'TRIPLES', stl: 'ROB', blk: 'BLQ' };
  return `${n} (${j.equipo}): ${keys.map((k) => `${j[k]} ${TXT[k] || HL[k].label}`).join(' · ')}`;
}
function textoDestacados(ds, parte, partes) {
  const ico = (j) => (dobles(j) >= 3 || j.pts >= 40 ? '🔥' : '⭐');
  const cab = `⭐ ${POR_JUEGO ? 'Destacado de cada partido' : 'Destacados de la noche'}${partes > 1 ? ` (${parte}/${partes})` : ''}`;
  const pie = '\n\n#NBA #NBAenEspañol #ManzanaNBA';
  const vs = (j) => (POR_JUEGO ? ` ${j.local ? 'vs' : '@'} ${j.rival}` : '');
  const linea = (j, corto) => lineaJugador(j, corto).replace(`(${j.equipo})`, `(${j.equipo}${vs(j)})`);
  return c.primeroQueQuepa([
    `${cab}\n\n${ds.map((j) => `${ico(j)} ${linea(j)}`).join('\n')}${pie}`,
    `${cab}\n\n${ds.map((j) => `${ico(j)} ${linea(j, true)}`).join('\n')}${pie}`,
    `${cab}\n\n${ds.map((j) => `${ico(j)} ${lineaJugador(j, true)}`).join('\n')}`,
  ]);
}

// ---------------- Telegram ----------------
// Canal: como máximo 2 mensajes por jornada, sea de 2 o de 13 partidos (antes eran 3 y crecían con cada partido).
//   1) Imagen(es) de resultados con un texto corto (los marcadores ya están en la imagen). Es el único que suena.
//   2) Las 3 mejores actuaciones de la noche (álbum de 3 tarjetas), en silencio.
// La encuesta «MVP de la noche» queda apagada (casi nadie votaba); TG_ENCUESTA=1 la vuelve a activar.
const TG_TOP = 3;
const TG_ENCUESTA = process.env.TG_ENCUESTA === '1';
function textoTelegram(ps, fecha, top, estrella, mejor) {
  const n = ps.length;
  const cab = `🏀 <b>Resultados NBA · ${c.fechaCorta(fecha)}</b> · ${n} partido${n === 1 ? '' : 's'}`;
  const fig = mejor ? `\n\n🔥 Figura: <b>${tg.escH(mejor.nombre)}</b> (${tg.escH(mejor.equipo)}) · ${tg.escH(lineaJugador(mejor).replace(/^.*?\):\s*/, ''))}`
    : top ? `\n\n🔥 Máximo anotador: <b>${tg.escH(top.nombre)}</b> (${top.pts} PTS)` : '';
  const pe = estrella && ps.find((p) => p.id === estrella.id);
  const pdn = pe ? `\n⭐ Partido de la noche: ${tg.escH(pe.visita.abr)} ${pe.visita.pts}-${pe.local.pts} ${tg.escH(pe.local.abr)}${pe.ot ? ' (' + tg.escH(pe.ot) + ')' : ''} · ${tg.escH(estrella.motivo)}` : '';
  return `${cab}${fig}${pdn}\n\n📊 Boxscores y mapas de tiros en manzanabasket.com`;
}
function textoDestacadosTelegram(ds) {
  const med = ['🥇', '🥈', '🥉'];
  return `⭐ <b>Top ${ds.length} de la noche</b>\n\n`
    + ds.map((j, i) => `${med[i] || '⭐'} ${tg.escH(lineaJugador(j, true).replace(`(${j.equipo})`, `(${j.equipo} ${j.local ? 'vs' : '@'} ${j.rival})`))}`).join('\n');
}
// Candidatos al MVP: los destacados y, si son pocos, los siguientes mejores de la noche (de 4 a 10)
function candidatosMVP(ds, jugadores) {
  const out = [];
  for (const j of [...ds, ...jugadores]) {
    if (out.length >= 10 || (out.length >= 4 && !ds.includes(j))) break;
    if (!out.includes(j)) out.push(j);
  }
  return out.sort((a, b) => nota(b) - nota(a));
}
// Grupo de la comunidad: resultados en corto y pregunta para conversar
function textoGrupoResultados(ps, fecha) {
  const lin = ps.map((p) => {
    const [g, q] = p.visita.gana ? [p.visita, p.local] : [p.local, p.visita];
    return `🏀 <b>${tg.escH(g.abr)} ${g.pts}</b>-${q.pts} ${tg.escH(q.abr)}${p.ot ? ' (' + tg.escH(p.ot) + ')' : ''}`;
  });
  return `🗣️ <b>¿QUÉ TE PARECIÓ LA NOCHE? · ${c.fechaCorta(fecha)}</b>\n\n${lin.join('\n')}\n\n`
    + `💬 ¿Quién fue tu figura? ¿Acertaste tus pronósticos?\nLo mejor y lo peor de la jornada, aquí abajo 👇`;
}

async function publicarTelegram({ ps, fecha, maxPts, ds, jugadores, imgRes, imgDest }) {
  // Las 3 mejores actuaciones (una por partido, ya ordenadas por nota) y sus tarjetas
  const top = ds.slice(0, TG_TOP), imgTop = imgDest.slice(0, TG_TOP);
  const estrella = partidoDeLaNoche(ps);
  // Se deja en el registro todo lo que irá a Telegram, para poder revisarlo en un ensayo (modo borrador)
  console.log(`\n--- Telegram (resultados) · ${imgRes.length} imagen(es)\n${textoTelegram(ps, fecha, maxPts, estrella, top[0])}\n\n--- Telegram (destacados, en silencio) · ${imgTop.length} tarjeta(s)\n${textoDestacadosTelegram(top)}\n${TG_ENCUESTA ? `\nEncuesta MVP:\n${candidatosMVP(ds, jugadores).map((j) => '  · ' + lineaJugador(j, true)).join('\n')}\n` : '\n(sin encuesta MVP)\n'}`);
  console.log('Partidos: ' + ps.map((p) => `${p.visita.abr} ${p.visita.pts}-${p.local.pts} ${p.local.abr}${p.ot ? ' ' + p.ot : ''} (gana ${(p.visita.gana ? p.visita : p.local).abr})`).join(' | '));
  await tg.seguro('resultados', async () => {
    await tg.fotos(imgRes, textoTelegram(ps, fecha, maxPts, estrella, top[0]));
    if (imgTop.length) await tg.fotos(imgTop, textoDestacadosTelegram(top), { silencio: true });
    if (TG_ENCUESTA) {
      const cand = candidatosMVP(ds, jugadores);
      await tg.encuesta(`🏆 ¿Quién fue el MVP de la noche? (${c.fechaCorta(fecha)})`, cand.map((j) => lineaJugador(j, true)), { silencio: true });
    }
  }, `resultados-${fecha}`);
  console.log(`\n--- Grupo (resultados)\n${textoGrupoResultados(ps, fecha)}\n`);
  await tg.enGrupo('conversación de resultados', (chat) => tg.mensaje(textoGrupoResultados(ps, fecha), { chat }), `resultados-${fecha}`);
}

async function main() {
  // Jornada = fecha de Nueva York de hace 10 h (de noche es la de hoy; a las 10:00 de Chile, la de ayer)
  const fecha = process.env.FECHA || new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(Date.now() - 10 * 3600e3));
  const titulo = `Resultados NBA ${fecha}`;
  console.log(`Jornada: ${fecha} · modo: ${c.SOLO_IMAGEN ? 'solo imagen' : c.MODO} · destacados: ${DEST}${c.FORZAR ? ' · manual' : ''}`);
  let sb = await c.scoreboard(fecha);
  // Chequeo: si el último partido está por terminar, se espera aquí en vez de dejarlo para la próxima revisión (1 h)
  if (c.CHEQUEAR && !c.FORZAR && ESPERA_MIN > 0 && casiTermina(sb)) {
    const hasta = Date.now() + ESPERA_MIN * 60e3;
    while (casiTermina(sb) && Date.now() < hasta) {
      const { total, terminados } = jornadaTerminada(sb);
      console.log(`Esperando el final del último partido (${terminados}/${total} terminados)…`);
      await new Promise((r) => setTimeout(r, ESPERA_PASO_S * 1000));
      sb = await c.scoreboard(fecha).catch(() => sb);
    }
  }
  const ps = partidos(sb);
  if (!ps.length) { console.log('No hubo partidos terminados esa jornada: no se publica nada.'); return c.marcar(false); }
  if (!c.FORZAR && !c.SOLO_IMAGEN) {
    if (c.X_ACTIVO ? await c.buscarBorrador(titulo) : tg.yaPublicado(`resultados-${fecha}`)) { console.log('Los resultados de esta jornada ya están publicados.'); return c.marcar(false); }
    const { total, terminados } = jornadaTerminada(sb);
    // Respaldo: entre las 9:00 y las 12:00 de Chile se publica con lo que haya terminado
    const h = c.horaChile();
    if (terminados < total && !(h >= 9 && h < 12)) { console.log(`Aún no termina la jornada (${terminados}/${total} partidos).`); return c.marcar(false); }
  }
  if (c.CHEQUEAR) return c.marcar(true);

  // Boxscores → jugadores destacados
  let jugadores = [];
  const mejorDe = [];
  if (N_DEST) {
    for (const p of ps) {
      try {
        const js = jugadoresDe(await c.resumen(p.id), p).sort((a, b) => nota(b) - nota(a));
        jugadores.push(...js);
        if (js[0]) mejorDe.push(js[0]);
      } catch (e) { console.warn(`Sin boxscore de ${p.visita.abr}-${p.local.abr}: ${e.message}`); }
    }
  }
  jugadores.sort((a, b) => nota(b) - nota(a));
  const ds = POR_JUEGO ? mejorDe.sort((a, b) => nota(b) - nota(a)) : jugadores.slice(0, N_DEST);
  const maxPts = jugadores.slice().sort((a, b) => b.pts - a.pts)[0]
    || ps.flatMap((p) => [p.visita.pts_lider, p.local.pts_lider]).filter(Boolean).sort((a, b) => b.valor - a.valor).map((l) => ({ nombre: l.nombre, pts: l.valor }))[0];

  const temporada = ds.length ? ((await c.datosNBA()) || {}).jugadores : null;

  const nimg = Math.min(4, Math.ceil(ps.length / POR_IMAGEN)), tam = Math.ceil(ps.length / nimg);
  const estrella = partidoDeLaNoche(ps);
  if (c.ESTILO_B && c.ESCUDOS) await c.fotosPlanteles(ps.flatMap((p) => [p.visita.abr, p.local.abr]));
  const grupos = [];
  for (let i = 0; i < ps.length; i += tam) grupos.push(ps.slice(i, i + tam));
  const paginas = [
    ...grupos.map((g, i) => ({ html: tarjetaResultados(g, fecha, i + 1, grupos.length, estrella), nombre: `resultados_${fecha}_${i + 1}.png` })),
    ...ds.map((j, i) => ({ html: tarjetaDestacado(j, fecha, temporada), nombre: `destacado_${fecha}_${i + 1}_${c.norm(j.nombre).replace(/ /g, '_')}.png` })),
  ];
  const imgs = await c.renderizar(paginas);
  const imgRes = imgs.slice(0, grupos.length), imgDest = imgs.slice(grupos.length);

  const posts = [{
    texto: textoResultados(ps, fecha, maxPts),
    imagenes: imgRes,
    alt: `Resultados NBA del ${c.fechaLarga(fecha)}: ` + ps.map((p) => `${p.visita.nombre} ${p.visita.pts}, ${p.local.nombre} ${p.local.pts}`).join('; '),
  }];
  // X admite hasta 4 imágenes por post: las tarjetas van en respuestas de 4 en 4
  const partes = Math.ceil(ds.length / 4);
  for (let i = 0; i < ds.length; i += 4) {
    const grupo = ds.slice(i, i + 4);
    posts.push({ texto: textoDestacados(grupo, i / 4 + 1, partes), imagenes: imgDest.slice(i, i + 4), alt: 'Destacados: ' + grupo.map((j) => lineaJugador(j)).join('; ') });
  }
  // Telegram se publica aunque falle X (p. ej. límite de Typefully); el error de X se informa al final
  let errorX = null;
  try { await c.publicar(titulo, posts); } catch (e) { errorX = e; console.error(`X: ${e.message}`); }
  await publicarTelegram({ ps, fecha, maxPts, ds, jugadores, imgRes, imgDest });
  if (errorX) throw errorX;
}

if (require.main === module) main().catch((e) => { console.error(e.message || e); process.exit(1); });
module.exports = { textoGrupoResultados };
