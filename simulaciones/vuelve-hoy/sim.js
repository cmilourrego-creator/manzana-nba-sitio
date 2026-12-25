const { chromium } = require('playwright');
const { execFile } = require('child_process');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const DIR = __dirname, PORT = process.argv[2], TAG = process.argv[3];
(async () => {
  const b = await chromium.launch();
  for (const [w, h, nom] of [[360, 780, 'chico'], [390, 844, 'normal']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'es-CL', timezoneId: 'America/Santiago' });
    await ctx.route(/manzanabasket\.com\/api\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"votos":{}}' }));
    await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com/, async (r) => { try { const u = r.request().url(); const body = await curl(u);
      await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner/.test(u) ? 'image/png' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body }); } catch (e) { r.abort(); } });
    await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); localStorage.setItem('mz_ch_filter', 'all'); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/`); await p.waitForTimeout(5000);
    await p.evaluate(() => openManzanaHub('inj')); await p.waitForTimeout(6000);
    const res = {};
    for (const n of ['Donte DiVincenzo', 'Draymond Green', 'Jordan Clarkson']) {
      res[n] = await p.evaluate((n) => { const a = [...document.querySelectorAll('.mz-ic')].find((x) => x.querySelector('b')?.textContent.includes(n)); return a ? a.querySelector('.mz-st').textContent + ' | ' + (a.querySelector('em')?.textContent || '') : 'no está'; }, n);
    }
    const chips = await p.evaluate(() => [...document.querySelectorAll('.mz-chips button')].map((x) => x.textContent.trim()).join(' / '));
    await p.evaluate(() => { const a = [...document.querySelectorAll('.mz-ic')].find((x) => x.textContent.includes('DiVincenzo')); a && a.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(1500); await p.screenshot({ path: `${DIR}/${TAG}-${nom}-min.png` });
    await p.evaluate(() => { const a = [...document.querySelectorAll('.mz-ic')].find((x) => x.textContent.includes('Draymond')); a && a.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(1500); await p.screenshot({ path: `${DIR}/${TAG}-${nom}-gsw.png` });
    console.log(TAG, nom, JSON.stringify(res), '\n  chips:', chips, '\n  errores', errs.length, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close();
})();
