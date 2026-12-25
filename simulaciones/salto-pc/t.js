const { chromium } = require('playwright');
const { execFile } = require('child_process');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const PORT = process.argv[2], TAG = process.argv[3] || 'x';
(async () => {
  const b = await chromium.launch();
  for (const [w, h, nom, id] of [[1366, 768, 'pc-sga', '4278073'], [1920, 1080, 'pc-grande-jokic', '3112335'], [1366, 768, 'pc-inicio', ''], [390, 844, 'movil-sga', '4278073']]) {
    const mob = w < 500;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: mob, hasTouch: mob, deviceScaleFactor: 1, locale: 'es-CL', timezoneId: 'America/Santiago' });
    await ctx.route(/manzanabasket\.com\/api\/(?!defpos)/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"votos":{}}' }));
    await ctx.route(/manzanabasket\.com\/api\/defpos/, (r) => r.fulfill({ status: 404, body: 'no' }));
    await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com/, async (r) => { try { const u = r.request().url(); const body = await curl(u);
      await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner/.test(u) ? 'image/png' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body }); } catch (e) { r.abort(); } });
    await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) { window.__cls += e.value; (window.__ls = window.__ls || []).push([Math.round(performance.now()), +e.value.toFixed(4), (e.sources || []).map((q) => (q.node ? ((q.node.id ? '#' + q.node.id : '') || (q.node.nodeName + '.' + String(q.node.className || '').slice(0, 50))) : '?') + ' ' + Math.round(q.previousRect.top) + '>' + Math.round(q.currentRect.top) + ' x' + Math.round(q.previousRect.left) + '>' + Math.round(q.currentRect.left) + ' h' + Math.round(q.previousRect.height) + '>' + Math.round(q.currentRect.height)).join(' | ')]); } }).observe({ type: 'layout-shift', buffered: true }); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/${id ? '?j=' + id : ''}`); await p.waitForTimeout(10000);
    await p.screenshot({ path: `${__dirname}/${TAG}-${nom}.png` });
    console.log(nom, 'CLS', (await p.evaluate(() => window.__cls)).toFixed(4), 'errores', errs.length, errs.slice(0, 1).join(''));
    for (const s of (await p.evaluate(() => window.__ls)) || []) console.log('   ', JSON.stringify(s));
    await ctx.close();
  }
  await b.close();
})();
