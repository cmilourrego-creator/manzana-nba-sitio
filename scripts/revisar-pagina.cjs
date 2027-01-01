// Revisión (v292): abre manzanabasket.com como un celular y compara los partidos de la portada con los de Lesiones
// («Partidos de hoy»). Una línea: ✅ coinciden / ⚠️ no coinciden. La usa scripts/revision-diaria.sh.
const { chromium } = require('playwright');
(async () => {
  let b;
  try {
    b = await chromium.launch();
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'America/Santiago' });
    // no cuenta como visita ni como error de la gente
    await ctx.route(/cloudflareinsights|manzanabasket\.com\/api\/(visita|uso|err)/, (x) => x.fulfill({ status: 204, body: '' }));
    const p = await ctx.newPage();
    await p.goto('https://manzanabasket.com/?revision=' + Date.now(), { timeout: 45000 }); await p.waitForTimeout(8000);
    const portada = await p.evaluate(() => [...new Set([...document.querySelectorAll('.sbc[data-ev]')].map((e) => e.dataset.ev))]);
    await p.evaluate(() => openManzanaHub('inj')); await p.waitForTimeout(8000);
    const les = await p.evaluate(() => (mzTodayEvents() || []).map((e) => ({ id: String(e.id), n: e.shortName })));
    const faltan = les.filter((x) => !portada.includes(x.id)).map((x) => x.n), sobran = portada.length - les.filter((x) => portada.includes(x.id)).length;
    if (!portada.length && !les.length) console.log('· portada y Lesiones: hoy no hay partidos');
    else if (!faltan.length && !sobran) console.log(`✅ portada y Lesiones muestran los mismos ${les.length} partidos`);
    else console.log(`⚠️ portada (${portada.length}) y Lesiones (${les.length}) no muestran los mismos partidos${faltan.length ? ' · solo en Lesiones: ' + faltan.join(', ') : ''}`);
  } catch (e) { console.log('⚠️ revisión de la página en el navegador no pudo correr:', String(e.message || e).split('\n')[0].slice(0, 120)); }
  finally { if (b) await b.close(); }
})();
