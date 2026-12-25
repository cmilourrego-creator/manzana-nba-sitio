// Simulación: 1) tendencia de minutos y 2) cómo defiende el rival de hoy su posición. Se agrega bajo la tarjeta del jugador.
const { chromium } = require('playwright');
const { execFile } = require('child_process');
const fs = require('fs');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const DIR = __dirname, DATOS = JSON.parse(fs.readFileSync(DIR + '/sim-datos.json'));
const CSS = `.mzctx{margin:0 0 14px;padding:14px;border-radius:18px;background:#0E0E11;border:1px solid #23232A;color:#F4F7FB}
.mzctx h3{font-family:'Bebas Neue',sans-serif;font-size:22px;letter-spacing:.5px;margin:0;line-height:1}
.mzctx .sub{font-size:12px;color:#A7B0C0;margin:2px 0 10px}
.mzctx .sec{margin-top:12px;padding-top:12px;border-top:1px solid #1E1E24}
.mzctx .sec:first-of-type{margin-top:0;padding-top:0;border-top:0}
.mzctx .lb{font-size:12.5px;font-weight:800;margin-bottom:8px;display:flex;justify-content:space-between;gap:8px}
.mzctx .lb small{font-weight:600;color:#A7B0C0}
.mzm{display:flex;align-items:flex-end;gap:14px}
.mzm .n b{display:block;font-size:24px;font-weight:900;line-height:1}.mzm .n span{font-size:11px;color:#A7B0C0}
.mzm .tr{margin-left:auto;font-size:12.5px;font-weight:800;padding:4px 10px;border-radius:99px}
.mzm .tr.up{background:rgba(47,184,107,.15);color:#4ADE80}.mzm .tr.dn{background:rgba(229,72,77,.15);color:#F87171}.mzm .tr.eq{background:#1C1C22;color:#D4D8E0}
.mzbars{display:flex;align-items:flex-end;gap:5px;height:46px;margin-top:24px}
.mzbars i{flex:1;border-radius:5px 5px 2px 2px;background:#2A2A33;position:relative;font-style:normal}
.mzbars i.l5{background:#F59E1B}
.mzbars i em{position:absolute;top:-15px;left:0;right:0;text-align:center;font-size:10px;font-style:normal;color:#D4D8E0;font-weight:700}
.mzbars-lg{display:flex;justify-content:space-between;font-size:10.5px;color:#7C8494;margin-top:6px}
.mzdg{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
.mzdg>div{background:#141419;border:1px solid #23232A;border-radius:12px;padding:8px}
.mzdg b{display:block;font-size:18px;font-weight:900;line-height:1.1}.mzdg span{display:block;font-size:10.5px;color:#A7B0C0}
.mzdg .lg{font-size:10px;color:#7C8494;margin-top:2px}
.mzdg .pz{display:inline-block;margin-top:6px;font-size:10.5px;font-weight:800;padding:2px 7px;border-radius:99px;color:#0B0B0B}
.pz.r{background:#E5484D;color:#fff}.pz.o{background:#F59E1B}.pz.y{background:#F2C94C}.pz.g{background:#2FB86B}
.mzctx .nt{font-size:10.5px;color:#7C8494;margin:8px 0 0;line-height:1.35}`;
function html(d) {
  const m = d.min, l5 = m.slice(-5), avg = (a) => a.reduce((s, x) => s + x, 0) / a.length;
  const a5 = avg(l5), aT = avg(m), df = a5 - aT, f = (x) => x.toFixed(1).replace('.', ',');
  const tr = Math.abs(df) < 1 ? ['eq', '= estable'] : df > 0 ? ['up', `▲ +${f(df)} min`] : ['dn', `▼ ${f(df)} min`];
  const l10 = m.slice(-10), mx = Math.max(...l10, 40);
  const bars = l10.map((x, i) => `<i class="${i >= l10.length - 5 ? 'l5' : ''}" style="height:${Math.round((x / mx) * 100)}%"><em>${Math.round(x)}</em></i>`).join('');
  const POS = { G: 'bases y escoltas', F: 'aleros', C: 'pívots' }[d.pos];
  const cls = (r) => (r <= 8 ? ['r', 'difícil'] : r <= 15 ? ['o', ''] : r <= 23 ? ['y', ''] : ['g', 'favorable']);
  const tile = (k, lb) => { const [v, r] = d.def[k], c = cls(r); return `<div><b>${f(v)}</b><span>${lb}</span><span class="lg">liga ${f(d.liga[k])}</span><span class="pz ${c[0]}">${r}.º de 30</span></div>`; };
  return `<section class="mzctx" id="mzctx">
  <div class="sec"><div class="lb">Minutos <small>últimos 10 partidos</small></div>
    <div class="mzm"><div class="n"><b>${f(a5)}</b><span>últimos 5</span></div><div class="n"><b style="color:#A7B0C0">${f(aT)}</b><span>temporada</span></div><span class="tr ${tr[0]}">${tr[1]}</span></div>
    <div class="mzbars">${bars}</div><div class="mzbars-lg"><span>más antiguo</span><span style="color:#F59E1B">■ últimos 5</span><span>último</span></div></div>
  <div class="sec"><div class="lb">Cómo defiende ${d.rival} a los ${POS} <small>${d.txt}</small></div>
    <div class="mzdg">${tile('pts', 'puntos')}${tile('reb', 'rebotes')}${tile('ast', 'asistencias')}${tile('tp', 'triples')}${tile('stl', 'robos')}${tile('blk', 'tapones')}</div>
    <p class="nt">Lo que ${d.rival} permite a los ${POS} rivales cada 48 minutos, esta temporada. 1.º = el que menos permite (rojo: le cuesta más; verde: le resulta más fácil).</p></div>
</section>`;
}
(async () => {
  const b = await chromium.launch();
  for (const [w, h, nom, id] of [[360, 780, 'chico-sga', '4278073'], [390, 844, 'normal-sga', '4278073'], [390, 844, 'normal-giannis', '3032977']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'es-CL', timezoneId: 'America/Santiago' });
    await ctx.route(/manzanabasket\.com\/api\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"votos":{}}' }));
    await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com/, async (r) => { try { const u = r.request().url(); const body = await curl(u);
      await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner/.test(u) ? 'image/png' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body }); } catch (e) { r.abort(); } });
    await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:8768/?j=${id}`); await p.waitForTimeout(9000);
    await p.addStyleTag({ content: CSS });
    const ok = await p.evaluate((hh) => { const an = document.getElementById('apply-pick-to-card-btn')?.closest('.rounded-2xl'); if (!an) return 'sin analizador';
      an.insertAdjacentHTML('beforebegin', hh); return 'ok'; }, html(DATOS[id]));
    await p.waitForTimeout(500);
    await p.evaluate(() => { const s = document.getElementById('mzctx'); window.scrollTo(0, s.getBoundingClientRect().top + scrollY - 70); });
    await p.waitForTimeout(800); await p.screenshot({ path: `${DIR}/ctx-${nom}.png` });
    const ancho = await p.evaluate(() => { const s = document.getElementById('mzctx'); return [Math.round(s.getBoundingClientRect().width), s.scrollWidth > s.clientWidth]; });
    console.log(nom, ok, 'ancho', JSON.stringify(ancho), 'errores', errs.length, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close();
})();
