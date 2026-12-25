const { chromium } = require('playwright');
const { execFile } = require('child_process');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const DIR = __dirname, PORT = process.argv[2] || 8776;
(async () => {
  const b = await chromium.launch();
  for (const [w, h, nom, id] of [[360, 780, 'chico-sga', '4278073'], [390, 844, 'jokic', '3112335'], [390, 844, 'giannis', '3032977'], [430, 932, 'grande-wemby', '5104157'], [390, 844, 'inicio', '']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'es-CL', timezoneId: 'America/Santiago' });
    await ctx.route(/manzanabasket\.com\/api\//, (r) => r.fulfill({ status: 404, body: 'no' }));
    await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com/, async (r) => { try { const u = r.request().url(); const body = await curl(u);
      await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner/.test(u) ? 'image/png' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body }); } catch (e) { r.abort(); } });
    await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:${PORT}/${id ? '?j=' + id : ''}`); await p.waitForTimeout(10000);
    const r = await p.evaluate(() => { const nx = document.getElementById('mznx'), row = document.querySelector('#splits-summary-tbody tr.mzvs');
      return { barra: nx.hidden ? 'oculta' : nx.innerText.replace(/\n/g, ' '), alto: nx.offsetHeight, fila: row ? row.innerText.replace(/\s+/g, ' ').slice(0, 70) : 'sin fila', ctx: !document.getElementById('mzctx').hidden }; });
    const cls = (await p.evaluate(() => window.__cls)).toFixed(4);
    let modal = '';
    if (id) {
      await p.evaluate(() => { const nx = document.getElementById('mznx'); window.scrollTo(0, nx.getBoundingClientRect().top + scrollY - 80); }); await p.waitForTimeout(600);
      await p.screenshot({ path: `${DIR}/v215-${nom}-barra.png` });
      await p.evaluate(() => document.querySelector('#splits-summary-tbody tr.mzvs')?.scrollIntoView({ block: 'center' })); await p.waitForTimeout(600);
      await p.screenshot({ path: `${DIR}/v215-${nom}-fila.png` });
      await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(300);
      await p.click('#mznx'); await p.waitForTimeout(4000);
      modal = await p.evaluate(() => { const m = [...document.querySelectorAll('[role=dialog], .bx-modal, #bx-overlay, .bxm')].find((x) => x.offsetParent); return m ? 'abre previa' : (document.body.innerText.includes('¿A quién apoyas?') ? 'abre previa' : 'no abrió'); });
      await p.screenshot({ path: `${DIR}/v215-${nom}-previa.png` });
    }
    console.log(nom, JSON.stringify(r), modal, 'CLS', cls, 'errores', errs.length, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close();
})();
