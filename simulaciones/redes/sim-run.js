const { chromium } = require('playwright');
const fs = require('fs');
const { execFile } = require('child_process');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const L = '/tmp/claude-0/s/248823189911/scratchpad/libs/node_modules/';
const D = __dirname + '/';
const [id = '3936299', tag = 'murray', extra = ''] = process.argv.slice(2);
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'es-CL', timezoneId: 'America/Santiago' });
  await ctx.route(/manzanabasket\.com\/api\/(?!defpos)/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"votos":{}}' }));
  await ctx.route(/cdn\.jsdelivr\.net\/npm\/html-to-image/, (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(L + 'html-to-image/dist/html-to-image.js') }));
  await ctx.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/html2canvas/, (r) => r.fulfill({ status: 200, contentType: 'application/javascript', body: fs.readFileSync(L + 'html2canvas/dist/html2canvas.min.js') }));
  await ctx.route(/cloudflareinsights/, (r) => r.abort());
  await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com/, async (r) => { try { const u = r.request().url(); const body = await curl(u);
    await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner/.test(u) ? 'image/png' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body }); } catch (e) { r.abort(); } });
  await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); localStorage.setItem('mz_ch_banner', '1'); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push('consola: ' + m.text().slice(0, 120)));
  await p.goto(`http://localhost:8795/?j=${id}`); await p.waitForTimeout(9000);
  await p.addStyleTag({ content: fs.readFileSync(D + 'sim.css', 'utf8') });
  await p.addScriptTag({ content: fs.readFileSync(D + 'sim.js', 'utf8') });
  await p.evaluate(() => document.getElementById('hl-open-btn').click()); await p.waitForTimeout(2500);
  if (extra === 'foto') await p.setInputFiles('#hl-foto', process.env.FOTO);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${D}modal-${tag}.png` });
  const info = await p.evaluate(() => ({ juego: document.getElementById('hl-game').selectedOptions[0]?.textContent, cls: document.getElementById('hl-capture').className, desb: (() => { const c = document.getElementById('hl-capture'); const r = c.getBoundingClientRect(); return [...c.querySelectorAll('*')].filter((e) => { const q = e.getBoundingClientRect(); return e.scrollWidth > e.clientWidth + 2 && getComputedStyle(e).overflow !== 'hidden' && !e.matches('svg,svg *,img'); }).map((e) => e.className).slice(0, 5); })() }));
  const url = await p.evaluate(async () => {
    const sc = document.getElementById('hl-scale'); const pv = sc.style.transform; sc.style.transform = 'none';
    try { await window.mzLibsPNG(); await document.fonts.ready; return await htmlToImage.toPng(document.getElementById('hl-capture'), { pixelRatio: 1, cacheBust: true, backgroundColor: '#050506', filter: (n) => !(n.tagName === 'IMG' && !n.getAttribute('src')) }); }
    catch (e) { return 'ERR ' + e.message; } finally { sc.style.transform = pv; } });
  if (url.startsWith('data:image/png')) fs.writeFileSync(`${D}redes-${tag}.png`, Buffer.from(url.split(',')[1], 'base64'));
  console.log(tag, JSON.stringify(info), 'png', url.slice(0, 22), 'errores', errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
})();
