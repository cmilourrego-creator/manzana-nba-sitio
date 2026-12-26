// Simulación «Sin él» en Lesiones: antes (página real) y después (con la fila «Sin él» y una abierta), en 3 teléfonos
const { chromium } = require('playwright');
const { execFile } = require('child_process');
const fs = require('fs');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const DIR = __dirname;
const SINEL = JSON.parse(fs.readFileSync(DIR + '/../bot/sinel.json', 'utf8'));
const CSS = fs.readFileSync(DIR + '/sinel-liviano.css', 'utf8'), JS = fs.readFileSync(DIR + '/sinel-liviano.js', 'utf8');
(async () => {
  const b = await chromium.launch();
  for (const [w, h, nom] of [[360, 780, 'chico'], [390, 844, 'normal'], [430, 932, 'grande']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'es-CL', timezoneId: 'America/Santiago' });
    await ctx.route(/manzanabasket\.com\/api\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"votos":{}}' }));
    await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com/, async (r) => { try { const u = r.request().url(); const body = await curl(u);
      await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner/.test(u) ? 'image/png' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body }); } catch (e) { r.abort(); } });
    await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); localStorage.setItem('mz_ch_banner', '1'); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8768/'); await p.waitForTimeout(5000);
    await p.evaluate(() => openManzanaHub('inj')); await p.waitForTimeout(7000);
    // Ir a la tarjeta de un equipo con una baja que tiene «Sin él»
    const ir = async () => p.evaluate((nombres) => { const ic = [...document.querySelectorAll('#mz-inj .mz-ic')].find((a) => nombres.includes(a.querySelector('.mz-icm b')?.textContent.trim()));
      if (!ic) return null; const card = ic.closest('.mz-card') || ic; const sc = document.getElementById('mz-body'); sc.scrollTop += card.getBoundingClientRect().top - 120; return ic.querySelector('.mz-icm b').textContent; }, ['Stephen Curry', 'Anthony Davis', 'Damian Lillard', 'Luka Doncic']);
    const quien = await ir(); await p.waitForTimeout(1500);
    await p.screenshot({ path: `${DIR}/l-antes-${nom}.png` });
    await p.addStyleTag({ content: CSS });
    await p.evaluate(([js, datos]) => { window.__SINEL = datos; (0, eval)(js); }, [JS, SINEL]);
    await p.waitForTimeout(400);
    await ir(); await p.waitForTimeout(500); await p.screenshot({ path: `${DIR}/l-cerrado-${nom}.png` });
    await p.evaluate((q) => { const r = [...document.querySelectorAll('.mzse')].find((x) => x.dataset.n === q); r && r.querySelector('button').click(); }, quien);
    await p.waitForTimeout(1200); await p.evaluate(() => { const r = document.querySelector('.mzse.on'); const pr = r && r.previousElementSibling; const sc = document.getElementById('mz-body'); if (pr) sc.scrollTop += pr.getBoundingClientRect().top - 150; }); await p.waitForTimeout(800);
    await p.screenshot({ path: `${DIR}/l-despues-${nom}.png` });
    // segunda captura: el panel abierto completo
    await p.evaluate(() => { const pn = document.querySelector('.mzse-p'); if (pn) { const sc = document.getElementById('mz-body'); sc.scrollTop += pn.getBoundingClientRect().top - 90; } });
    await p.waitForTimeout(800); await p.screenshot({ path: `${DIR}/l-panel-${nom}.png` });
    const cls = await p.evaluate(() => document.querySelectorAll('.mzse').length);
    console.log('liviano', nom, w, 'jugador', quien, 'filas Sin él', cls, 'errores', errs.length, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close();
})();
