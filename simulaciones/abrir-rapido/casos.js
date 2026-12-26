const { chromium } = require('playwright');
const { execFile, execSync } = require('child_process');
const fs = require('fs');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', '--compressed', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const R = '/tmp/claude-0/s/248823189911/scratchpad/rapido/';
const poner = (d) => execSync(`ln -sfn ${R}${d} ${R}sitio`);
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
const U = 'http://localhost:8793/';
(async () => {
  const b = await chromium.launch();
  const errs = [];
  execSync(`cd ${R} && cp despues/index.html despues/sw.js nueva/ && cd nueva && sed -i "s/const VERSION = 'v220'/const VERSION = 'v221'/" sw.js && sed -i 's/id="app-ver">v220/id="app-ver">v221/; s/app\\.js?v=v220/app.js?v=v221/g' index.html`);
  console.log('inicio:', execSync(`grep -o "VERSION = 'v22[0-9]'" ${R}nueva/sw.js; grep -o 'app-ver">v22[0-9]' ${R}nueva/index.html`).toString().replace(/\n/g, ' '));
  // A) Hoy el teléfono tiene la v220 con el SW actual. Publicamos el SW nuevo (v221).
  poner('antes'); let ctx = await nuevoCtx(b); let p = await ctx.newPage(); p.on('pageerror', (e) => errs.push('A ' + e.message));
  await p.goto(U); await p.waitForTimeout(8000); await p.close();
  poner('nueva');
  p = await ctx.newPage(); p.on('pageerror', (e) => errs.push('A ' + e.message));
  const t0 = Date.now(); await p.goto(U); const v1 = await ver(p);
  await p.waitForSelector('#mz-upd', { timeout: 30000 }).catch(() => null); const tb = Date.now() - t0; const cartel = !!(await p.$('#mz-upd'));
  await p.screenshot({ path: 'cartel.png' });
  await Promise.all([p.waitForNavigation(), p.click('#mz-upd-go')]); await p.waitForTimeout(3000); const v2 = await ver(p);
  console.log('A paso a SW nuevo: abre en', v1, '· cartel', cartel, 'a los', tb, 'ms · tras Actualizar', v2);
  await p.close();
  // A2) siguiente apertura con el SW nuevo: instantánea y v221
  p = await ctx.newPage(); await p.goto(U, { waitUntil: 'commit' }); await p.waitForTimeout(4000);
  console.log('A2 siguiente apertura:', await ver(p), 'html', await p.evaluate(() => Math.round(performance.getEntriesByType('navigation')[0].responseEnd)), 'ms');
  await p.close();
  // B) publicamos otra versión (v222) estando en v221 con SW nuevo: abre la guardada y luego cartel
  execSync(`cd ${R}nueva && sed -i "s/const VERSION = 'v221'/const VERSION = 'v222'/" sw.js && sed -i 's/id="app-ver">v221/id="app-ver">v222/; s/app\\.js?v=v221/app.js?v=v222/g' index.html`);
  p = await ctx.newPage(); p.on('pageerror', (e) => errs.push('B ' + e.message));
  const t1 = Date.now(); await p.goto(U); const w1 = await ver(p);
  await p.waitForSelector('#mz-upd', { timeout: 30000 }).catch(() => null); const tb2 = Date.now() - t1;
  if (await p.$('#mz-upd')) { await Promise.all([p.waitForNavigation(), p.click('#mz-upd-go')]); await p.waitForTimeout(3000); }
  console.log('B versión siguiente: abre en', w1, '· cartel a los', tb2, 'ms · tras Actualizar', await ver(p));
  await p.close();
  // C) sin internet
  await ctx.setOffline(true); p = await ctx.newPage(); p.on('pageerror', (e) => errs.push('C ' + e.message));
  await p.goto(U).catch((e) => errs.push('C goto ' + e.message)); await p.waitForTimeout(2500);
  console.log('C sin internet:', await ver(p), '· título', await p.title()); await p.close(); await ctx.setOffline(false);
  // E) copia de más de 3 días: debe ir a la red primero
  p = await ctx.newPage(); await p.goto(U); await p.waitForTimeout(2000);
  await p.evaluate(async () => { const ks = await caches.keys(); const c = await caches.open(ks.find((k) => k.startsWith('manzana-core'))); const r = await c.match('./'); const h = new Headers(r.headers); h.set('x-mz-guardada', String(Date.now() - 4 * 86400e3)); await c.put('./', new Response(await r.blob(), { headers: h })); });
  await p.close(); p = await ctx.newPage(); await p.goto(U, { waitUntil: 'commit' }); await p.waitForTimeout(3000);
  const e1 = await p.evaluate(() => Math.round(performance.getEntriesByType('navigation')[0].responseEnd));
  const edad = await p.evaluate(async () => { const ks = await caches.keys(); const c = await caches.open(ks.find((k) => k.startsWith('manzana-core'))); const r = await c.match('./'); return Math.round((Date.now() - +r.headers.get('x-mz-guardada')) / 1000); });
  console.log('E copia vieja: html en', e1, 'ms (red) · copia renovada hace', edad, 's');
  await ctx.close();
  // D) enlace ?j= (Jokic) abierto desde la copia guardada, con datos reales
  poner('nueva'); ctx = await nuevoCtx(b, true); p = await ctx.newPage(); await p.goto(U); await p.waitForTimeout(8000); await p.close();
  p = await ctx.newPage(); p.on('pageerror', (e) => errs.push('D ' + e.message));
  await p.goto(U + '?j=3112335', { waitUntil: 'commit' }); await p.waitForTimeout(9000);
  console.log('D enlace ?j=:', await ver(p), '· html', await p.evaluate(() => Math.round(performance.getEntriesByType('navigation')[0].responseEnd)), 'ms · tarjeta:', await p.evaluate(() => (document.querySelector('#card-player-name, #player-name')?.textContent || '').trim().slice(0, 30)));
  await p.screenshot({ path: 'enlace.png' }); await ctx.close();
  console.log('errores', errs.length, errs.slice(0, 3).join(' | '));
  await b.close();
})();
