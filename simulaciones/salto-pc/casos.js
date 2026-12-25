const { chromium } = require('playwright');
const { execFile } = require('child_process');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const PORT = process.argv[2];
const OBS = () => { localStorage.setItem('mz_push_ask', 'no'); window.__cls = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value; }).observe({ type: 'layout-shift', buffered: true }); };
async function nuevo(b, w, falla) {
  const mob = w < 500;
  const ctx = await b.newContext({ viewport: { width: w, height: mob ? 844 : 768 }, isMobile: mob, hasTouch: mob, locale: 'es-CL', timezoneId: 'America/Santiago' });
  await ctx.route(/manzanabasket\.com\/api\/(?!defpos)/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"votos":{}}' }));
  await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com/, async (r) => { const u = r.request().url();
    if (falla && falla.test(u)) return r.fulfill({ status: 500, body: 'x' });
    try { const body = await curl(u); await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner/.test(u) ? 'image/png' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body }); } catch (e) { r.abort(); } });
  await ctx.addInitScript(OBS);
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); return { ctx, p, errs };
}
const estado = (p) => p.evaluate(() => { const B = document.body, main = document.querySelector('body > main'), sec = document.getElementById('scoreboard-games-strip')?.closest('body > section');
  const nombre = document.querySelector('#stat-card-capture')?.innerText.match(/[A-ZÁÉÍÓÚ][A-ZÁÉÍÓÚ' .-]{6,}/)?.[0];
  return { clases: ['welcome', 'mz-link', 'mz-pf', 'mz-cargando'].filter((k) => B.classList.contains(k)).join(' ') || '-', fichaArriba: !!(main.compareDocumentPosition(sec) & 4), jugador: nombre, mzctx: document.getElementById('mzctx').hidden ? 'oculto' : (document.getElementById('mzctx').querySelector('.lb b')?.textContent || 'vacío'), nx: document.getElementById('mznx')?.innerText.replace(/\s+/g, ' ').slice(0, 30), cls: +window.__cls.toFixed(4) }; });
(async () => {
  const b = await chromium.launch();
  for (const w of [1366, 390]) {
    console.log(`==== ancho ${w}`);
    // 1) vuelve alguien que ya vio a Jokic y abre un enlace de Shai
    let { ctx, p, errs } = await nuevo(b, w);
    await p.goto(`http://localhost:${PORT}/?j=3112335`); await p.waitForTimeout(6000);
    await p.goto(`http://localhost:${PORT}/?j=4278073`);
    const muestras = []; for (let i = 0; i < 8; i++) { await p.waitForTimeout(150); const e = await p.evaluate(() => document.getElementById('mzctx').innerText.slice(0, 60).replace(/\n/g, ' ')); muestras.push(e); }
    await p.waitForTimeout(5000);
    console.log('1 historial + enlace:', JSON.stringify(await estado(p)), 'errores', errs.length);
    console.log('   minutos mientras carga:', [...new Set(muestras)].map((x) => x || '(reservado)').join(' → '));
    // 3) cierra la ficha
    await p.evaluate(() => { try { mzCloseCard(); } catch (e) { document.title = 'ERR ' + e.message; } }); await p.waitForTimeout(800);
    console.log('3 cerrar ficha:', JSON.stringify(await estado(p)));
    // 4) busca otro jugador
    await p.evaluate(() => loadLivePlayerFromESPN('3032977', { displayName: 'Giannis' })); await p.waitForTimeout(5000);
    console.log('4 buscar Giannis:', JSON.stringify(await estado(p)), 'errores', errs.length);
    // 5) Inicio con historial (sin enlace)
    await p.goto(`http://localhost:${PORT}/`); await p.waitForTimeout(5000);
    console.log('5 inicio con historial:', JSON.stringify(await estado(p)), 'errores', errs.length);
    await ctx.close();
    // 2) primera visita con enlace y ESPN falla → «Volver»
    ({ ctx, p, errs } = await nuevo(b, w, /athletes\/4278073/));
    await p.goto(`http://localhost:${PORT}/?j=4278073`); await p.waitForTimeout(4000);
    const err = await p.evaluate(() => document.querySelector('#card-sk.err')?.innerText.replace(/\n/g, ' ').slice(0, 60));
    await p.evaluate(() => document.querySelector('#card-sk .csk-back')?.click()); await p.waitForTimeout(800);
    console.log('2 enlace con ESPN caído:', err, '→ Volver:', JSON.stringify(await estado(p)), 'errores', errs.length);
    await ctx.close();
    // 6) primera visita a Inicio
    ({ ctx, p, errs } = await nuevo(b, w));
    await p.goto(`http://localhost:${PORT}/`); await p.waitForTimeout(5000);
    console.log('6 inicio primera vez:', JSON.stringify(await estado(p)), 'errores', errs.length);
    await ctx.close();
  }
  await b.close();
})();
