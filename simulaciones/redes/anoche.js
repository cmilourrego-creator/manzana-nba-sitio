const { chromium } = require('playwright');
const fs = require('fs');
const { execFile } = require('child_process');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const port = process.argv[2] || '8795';
(async () => {
  const b = await chromium.launch();
  for (const [tag, id, w, h] of [['murray-390', '3936299', 390, 844], ['wemby-360', '5104157', 360, 780], ['murray-pc', '3936299', 1366, 900]]) {
    const mob = w < 500;
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: mob, hasTouch: mob, locale: 'es-CL', timezoneId: 'America/Santiago' });
    await ctx.route(/manzanabasket\.com\/api\/(?!defpos)/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"votos":{}}' }));
    await ctx.route(/cdnjs|jsdelivr|cloudflareinsights/, (r) => r.abort());
    await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com|manzanabasket\.com\/api\/defpos/, async (r) => { try { const u = r.request().url(); const body = await curl(u);
      await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner/.test(u) ? 'image/png' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body }); } catch (e) { r.abort(); } });
    await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${port}/?j=${id}`); await p.waitForTimeout(11000);
    const cls = await p.evaluate(() => +window.__cls.toFixed(4));
    const info = await p.evaluate(() => { const s = document.querySelector('.mzan'); if (!s) return null; s.scrollIntoView({ block: 'center' });
      return { t: s.querySelector('.lb').textContent.trim(), nums: [...s.querySelectorAll('.mzan-c .mzan-k')].map((c) => c.textContent.trim()).join(' | '), alto: Math.round(s.getBoundingClientRect().height + 12), caja: Math.round(document.getElementById('mzctx').getBoundingClientRect().height), ancho: [...s.querySelectorAll('*')].filter((e) => e.scrollWidth > e.clientWidth + 1 && !e.matches('small,b')).length }; });
    await p.waitForTimeout(600); await p.screenshot({ path: `an-${tag}.png` });
    let modal = null;
    if (info) { await p.click('.mzan-img'); await p.waitForTimeout(800); modal = await p.evaluate(() => document.getElementById('hl-modal').classList.contains('hl-open')); }
    console.log(tag, 'CLS', cls, JSON.stringify(info), 'abre imagen', modal, 'errores', errs.length, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close();
})();
