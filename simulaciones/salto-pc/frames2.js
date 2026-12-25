const { chromium } = require('playwright');
const { execFile } = require('child_process');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const [URL0, TAG, W, H] = [process.argv[2], process.argv[3], +(process.argv[4] || 1366), +(process.argv[5] || 768)];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, locale: 'es-CL', timezoneId: 'America/Santiago' });
  await ctx.route(/manzanabasket\.com\/api\/(?!defpos)/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"votos":{}}' }));
  await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com/, async (r) => { try { const u = r.request().url(); const body = await curl(u);
    await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner/.test(u) ? 'image/png' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body }); } catch (e) { r.abort(); } });
  await ctx.route(/app\.js/, async (r) => { await new Promise((ok) => setTimeout(ok, 700)); r.continue(); });
  await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); });
  const p = await ctx.newPage();
  p.goto(URL0).catch(() => {});
  const t0 = Date.now();
  for (const ms of [400, 800, 1100, 4000]) { await p.waitForTimeout(ms - (Date.now() - t0)); try { await p.screenshot({ path: `${__dirname}/${TAG}-${ms}.png` }); } catch (e) {} }
  await b.close();
})();
