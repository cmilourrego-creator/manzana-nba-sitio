// Tarjeta, ronda 2: A = una sola fila compartida con «Equipos favoritos»; B = aviso debajo de los partidos.
const { chromium } = require('playwright');
const { execFile } = require('child_process');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const DIR = __dirname;
const CSS_A = `.mzrow2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.mzrow2>button{margin:0!important;min-width:0;padding:6px 8px!important;gap:7px!important}
.mzrow2 .mzfav-add .tx small,.mzrow2 .mztj-add .tx small{display:none!important}
.mzrow2 .mzfav-add .go,.mzrow2 .mztj-add .go{display:none!important}
.mzrow2 b{font-size:12.5px!important;line-height:1.15;white-space:normal}
.mzrow2 .mzfav-add .st{font-size:18px!important}
.mzrow2 .mztj-add .ic{width:26px;height:26px}`;
(async () => {
  const b = await chromium.launch();
  for (const [w, h, nom] of [[360, 780, 'chico'], [390, 844, 'normal']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'es-CL', timezoneId: 'America/Santiago' });
    await ctx.route(/manzanabasket\.com\/api\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"votos":{}}' }));
    await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com/, async (r) => { try { const u = r.request().url(); const body = await curl(u);
      await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner/.test(u) ? 'image/png' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body }); } catch (e) { r.abort(); } });
    await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8768/'); await p.waitForTimeout(8000);
    const top = () => p.evaluate(() => Math.round(document.getElementById('scoreboard-games-strip').getBoundingClientRect().top));
    const t0 = await top();
    await p.screenshot({ path: `${DIR}/r2-${nom}-1-v212.png` });
    // A
    await p.addStyleTag({ content: CSS_A });
    await p.evaluate(() => { const f = document.getElementById('mzfav-add'), t = document.getElementById('mztj-add'); const row = document.createElement('div'); row.className = 'mzrow2'; row.id = 'mzrow2';
      f.before(row); row.append(f, t); f.querySelector('b').textContent = 'Elige tus equipos'; t.querySelector('b').textContent = 'Crea la tarjeta de un jugador'; });
    await p.waitForTimeout(400); const tA = await top(); await p.screenshot({ path: `${DIR}/r2-${nom}-2-A.png` });
    // B: vuelve la fila de favoritos sola y el aviso pasa debajo de los partidos
    await p.evaluate(() => { const row = document.getElementById('mzrow2'), f = document.getElementById('mzfav-add'), t = document.getElementById('mztj-add');
      row.before(f); row.remove(); f.querySelector('b').textContent = 'Elige tus equipos favoritos'; t.querySelector('b').textContent = 'Crea la tarjeta de un jugador';
      document.getElementById('scoreboard-games-strip').after(t); t.style.marginTop = '12px'; });
    await p.waitForTimeout(400); const tB = await top(); await p.screenshot({ path: `${DIR}/r2-${nom}-3-B.png` });
    await p.evaluate(() => document.getElementById('mztj-add').scrollIntoView({ block: 'center' })); await p.waitForTimeout(800);
    await p.screenshot({ path: `${DIR}/r2-${nom}-4-B-abajo.png` });
    console.log(nom, 'partidos empiezan en px: v212', t0, '| A', tA, '| B', tB, '| errores', errs.length);
    await ctx.close();
  }
  await b.close();
})();
