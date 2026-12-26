const { chromium } = require('playwright');
const { execFile, execSync } = require('child_process');
const fs = require('fs');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', '--compressed', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const R0 = '/tmp/claude-0/s/248823189911/scratchpad/rapido/';
const R = R0; const poner = (d) => execSync(`ln -sfn ${R}${d} ${R}sitio`);
const cache = {};
const ver = (p) => p.evaluate(() => document.getElementById('app-ver')?.textContent);
async function nuevoCtx(b, datos) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-CL', timezoneId: 'America/Santiago' });
  if (!datos) { await ctx.route(/^https?:\/\/(?!localhost)/, (r) => r.abort()); await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); }); return ctx; }
  await ctx.route(/cdnjs|jsdelivr|cloudflareinsights/, (r) => r.abort());
  await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com|fonts\.googleapis\.com|fonts\.gstatic\.com|manzanabasket\.com/, async (r) => {
    const u = r.request().url();
    try { const body = cache[u] || (cache[u] = await curl(u)); await new Promise((ok) => setTimeout(ok, 300));
      await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner|i\?img/.test(u) ? 'image/png' : /\.css|css2/.test(u) ? 'text/css' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body });
    } catch (e) { r.abort(); } });
  await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); localStorage.setItem('mz_ch_banner', '1'); });
  return ctx;
}
(async () => {
  const b = await chromium.launch();
  for (const [tag, port] of [['antes', 8791], ['despues', 8792]]) {
    const ctx = await nuevoCtx(b, true);
    let p = await ctx.newPage(); await p.goto(`http://localhost:${port}/`); await p.waitForTimeout(8000); await p.reload(); await p.waitForTimeout(5000); await p.close();
    p = await ctx.newPage(); await p.goto('about:blank');
    p.goto(`http://localhost:${port}/`).catch(() => {}); const t0 = Date.now();
    const reales = []; for (const ms of [150, 500, 900, 1400]) { await p.waitForTimeout(Math.max(0, ms - (Date.now() - t0))); const a = Date.now() - t0; await p.screenshot({ path: `f-${tag}-${reales.length}.png`, animations: 'allow', caret: 'initial', scale: 'css' }); reales.push(a); }
    require('fs').writeFileSync(`t-${tag}.json`, JSON.stringify(reales)); console.log(tag, reales);
    await ctx.close();
  }
  await b.close();
})();
