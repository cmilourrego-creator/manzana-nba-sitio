const { chromium } = require('playwright');
const { execFile } = require('child_process');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', '--compressed', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const [, , port, lat, kbps, veces = '3'] = process.argv;
const cache = {};
(async () => {
  const b = await chromium.launch();
  const res = [];
  for (let k = 0; k < +veces; k++) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-CL', timezoneId: 'America/Santiago' });
    await ctx.route(/cdnjs|jsdelivr|cloudflareinsights/, (r) => r.abort());
    await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|manzanabasket\.com/, async (r) => {
      const u = r.request().url();
      try { const body = cache[u] || (cache[u] = await curl(u));
        await new Promise((ok) => setTimeout(ok, +lat + Math.min(body.length, 400000) * 8 / (+kbps) * 0.3));
        await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner|i\?img/.test(u) ? 'image/png' : /\.css|css2/.test(u) ? 'text/css' : /\.woff2/.test(u) ? 'font/woff2' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body });
      } catch (e) { r.abort(); }
    });
    await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); localStorage.setItem('mz_ch_banner', '1');
      window.__m = {}; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') window.__m.fcp = e.startTime; }).observe({ type: 'paint', buffered: true });
      const t = setInterval(() => { if (typeof openManzanaHub === 'function' && !window.__m.app) { window.__m.app = performance.now(); clearInterval(t); } }, 20); });
    const p1 = await ctx.newPage(); await p1.goto(`http://localhost:${port}/`); await p1.waitForTimeout(9000);
    await p1.evaluate(() => navigator.serviceWorker.ready); await p1.reload(); await p1.waitForTimeout(6000); await p1.close();
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${port}/`, { waitUntil: 'commit' }); await p.waitForTimeout(8000);
    const m = await p.evaluate(() => { const n = performance.getEntriesByType('navigation')[0]; return { html: Math.round(n.responseEnd), fcp: Math.round(window.__m.fcp || -1), app: Math.round(window.__m.app || -1), ver: document.getElementById('app-ver')?.textContent, sw: !!navigator.serviceWorker.controller }; });
    const css = await p.evaluate(() => { const e = performance.getEntriesByType('resource').find((x) => /tailwind\.css/.test(x.name)); return e ? Math.round(e.responseEnd) : -1; });
    res.push({ ...m, css, errs: errs.length });
    if (k === 0 && process.env.FOTO) await p.screenshot({ path: process.env.FOTO });
    await ctx.close();
  }
  const med = (f) => res.map((r) => r[f]).sort((a, b) => a - b)[Math.floor(res.length / 2)];
  console.log(JSON.stringify({ html: med('html'), css: med('css'), fcp: med('fcp'), app: med('app'), ver: res[0].ver, sw: res[0].sw, errores: res.reduce((a, r) => a + r.errs, 0) }), JSON.stringify(res.map((r) => r.fcp)));
  await b.close();
})();
