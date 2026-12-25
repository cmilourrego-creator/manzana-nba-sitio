const { chromium } = require('playwright');
const { execFile } = require('child_process');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const DIR = __dirname;
(async () => {
  const b = await chromium.launch();
  for (const [w, h, nom, id] of [[360, 780, 'chico-sga', '4278073'], [390, 844, 'giannis', '3032977'], [390, 844, 'jokic', '3112335'], [390, 844, 'wemby', '5104157'], [390, 844, 'inicio', '']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'es-CL', timezoneId: 'America/Santiago' });
    await ctx.route(/manzanabasket\.com\/api\/defpos/, (r) => r.fulfill({ status: 404, body: 'no' }));
    await ctx.route(/manzanabasket\.com\/api\/(?!defpos)/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"votos":{}}' }));
    await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com/, async (r) => { try { const u = r.request().url(); const body = await curl(u);
      await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner/.test(u) ? 'image/png' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body }); } catch (e) { r.abort(); } });
    await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:8774/${id ? '?j=' + id : ''}`); await p.waitForTimeout(10000);
    const r = await p.evaluate(() => { const s = document.getElementById('mzctx'); if (!s) return 'sin sección';
      return { visible: !s.hidden && !!s.offsetParent, min: s.querySelector('.mzm')?.innerText.replace(/\n/g, ' '), def: s.querySelectorAll('.sec')[1]?.querySelector('.lb')?.innerText.replace(/\n/g, ' '), tiles: s.querySelectorAll('.mzdg > div').length, sobra: s.scrollWidth > s.clientWidth }; });
    if (id) { await p.evaluate(() => { const s = document.getElementById('mzctx'); window.scrollTo(0, s.getBoundingClientRect().top + scrollY - 70); }); await p.waitForTimeout(800); }
    await p.screenshot({ path: `${DIR}/v214-${nom}.png` });
    console.log(nom, JSON.stringify(r), 'CLS', (await p.evaluate(() => window.__cls)).toFixed(4), 'errores', errs.length, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close();
})();
