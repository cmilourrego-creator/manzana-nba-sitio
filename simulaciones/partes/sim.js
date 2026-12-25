// Simulación: partes del cuerpo mal traducidas en Lesiones (antes v215 / después v216). Agrega 1 reporte de ejemplo con «director».
const { chromium } = require('playwright');
const { execFile } = require('child_process');
const fs = require('fs');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const DIR = __dirname, PORT = process.argv[2], TAG = process.argv[3];
const LES = JSON.parse(fs.readFileSync(DIR + '/../les.json'));
LES.items.push({ id: 999001, t: new Date(Date.now() - 36e5).toISOString().slice(0, 19) + 'Z', tipo: 'jugador', jugador: 'Moses Moody', parte: 'director', estado: 'cuestionable', dia: 'viernes', detalle: 'Moody (director) en duda para el viernes. EJEMPLO DE SIMULACIÓN', equipo: 'Warriors', k: '999001' });
const NOMBRES = ['Nate Ament', 'Moses Moody', 'Karlo Matkovic', 'Zion Williamson', 'Jonathan Kuminga'];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'es-CL', timezoneId: 'America/Santiago' });
  await ctx.route(/manzanabasket\.com\/api\//, (r) => r.fulfill({ status: 404, body: 'no' }));
  await ctx.route(/manzana-nba-datos\/main\/lesiones\.json/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(LES) }));
  await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com\/(?!.*lesiones\.json)/, async (r) => { try { const u = r.request().url(); const body = await curl(u);
    await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner/.test(u) ? 'image/png' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body }); } catch (e) { r.abort(); } });
  await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); localStorage.setItem('mz_ch_filter', 'all'); });
  const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(`http://localhost:${PORT}/`); await p.waitForTimeout(5000);
  await p.evaluate(() => openManzanaHub('inj')); await p.waitForTimeout(6000);
  // ver todos los equipos (incluidos los que no juegan hoy)
  await p.evaluate(() => { [...document.querySelectorAll('button')].filter((x) => /Ver los \d+|Ver todos|Otros equipos/.test(x.textContent)).forEach((x) => x.click()); }); await p.waitForTimeout(800);
  const res = {};
  for (const n of NOMBRES) res[n] = await p.evaluate((n) => { const a = [...document.querySelectorAll('.mz-ic')].find((x) => x.querySelector('b')?.textContent.includes(n)); return a ? a.querySelector('.mz-sb').innerText.replace(/\n/g, ' ').replace(/\s+/g, ' ') + (a.querySelector('em') ? ' | ' + a.querySelector('em').innerText.slice(0, 50) : '') : 'no está'; }, n);
  // capturas: una por jugador, recortada a su fila
  const shots = [];
  for (const n of NOMBRES) {
    const el = await p.evaluateHandle((n) => [...document.querySelectorAll('.mz-ic')].find((x) => x.querySelector('b')?.textContent.includes(n)) || null, n);
    if (await el.evaluate((x) => !!x)) { await el.evaluate((x) => x.scrollIntoView({ block: 'center' })); await p.waitForTimeout(300); const f = `${DIR}/${TAG}-${n.split(' ')[1]}.png`; await el.asElement().screenshot({ path: f }); shots.push(f); }
  }
  console.log(TAG, JSON.stringify(res, null, 0), 'errores', errs.length, errs.slice(0, 2).join(' | '));
  await b.close();
})();
