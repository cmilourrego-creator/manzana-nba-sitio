// Revisión de secciones (2027-01-01): abre manzanabasket.com como un celular y prueba lo que más usa la gente:
// buscador, ficha de un jugador, un partido de ayer, Destacados, Líderes (promedio y total) y «Mi liga».
// Una línea por sección: ✅ funciona / ⚠️ falla (con el motivo). La usa scripts/revision-diaria.sh.
// No cuenta como visita ni manda errores de la gente (las llamadas a /api/visita, /api/uso y /api/err se cortan aquí).
const { chromium } = require('playwright');
const URL = process.argv[2] || 'https://manzanabasket.com/';
const espera = (p, ms) => p.waitForTimeout(ms);
async function hasta(p, fn, arg, ms = 15000) {   // espera a que fn(arg) en la página dé algo verdadero
  const t0 = Date.now();
  while (Date.now() - t0 < ms) { const v = await p.evaluate(fn, arg).catch(() => null); if (v) return v; await espera(p, 500); }
  return null;
}
(async () => {
  let b; const out = [];
  const ok = (t) => out.push('✅ ' + t), mal = (t) => out.push('⚠️ ' + t);
  try {
    b = await chromium.launch();
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, timezoneId: 'America/Santiago' });
    await ctx.route(/cloudflareinsights|manzanabasket\.com\/api\/(visita|uso|err)/, (x) => x.fulfill({ status: 204, body: '' }));
    await ctx.addInitScript(() => { try { localStorage.setItem('mzVisto', JSON.stringify({ aviso: 1, lider: 1 })); } catch (e) { /* nada */ } });
    const p = await ctx.newPage();
    const errs = []; p.on('pageerror', (e) => errs.push(String(e.message || e).split('\n')[0].slice(0, 90)));
    await p.goto(URL + '?revision=' + Date.now(), { timeout: 45000 }); await espera(p, 6000);

    // 1) Buscador
    try {
      await p.fill('#player-search-input', 'curry'); await espera(p, 300);
      const n = await hasta(p, () => { const d = document.getElementById('search-results-dropdown'); return d && !d.classList.contains('hidden') && /curry/i.test(d.innerText) ? 1 : 0; }, null, 10000);
      n ? ok('buscador: «curry» encuentra a Stephen Curry') : mal('buscador: «curry» no mostró resultados');
      await p.fill('#player-search-input', ''); await p.keyboard.press('Escape').catch(() => {});
    } catch (e) { mal('buscador: ' + String(e.message).slice(0, 80)); }

    // 2) Ficha de un jugador (Stephen Curry, id ESPN 3975)
    try {
      await p.evaluate(() => loadLivePlayerFromESPN('3975', { displayName: 'Stephen Curry' }));
      const r = await hasta(p, () => { const sk = document.getElementById('card-sk'); if (sk && !sk.hidden && sk.className === 'err') return 'error'; return String(window.currentCardData?.id || (typeof currentCardData !== 'undefined' && currentCardData?.id) || '') === '3975' && (!sk || sk.hidden) ? 'ok' : null; }, null, 25000);
      r === 'ok' ? ok('ficha del jugador abre (Stephen Curry)') : mal('ficha del jugador: ' + (r === 'error' ? 'mostró «No pudimos cargar»' : 'no terminó de abrir en 25 s'));
    } catch (e) { mal('ficha del jugador: ' + String(e.message).slice(0, 80)); }

    // 3) Un partido terminado de ayer (o el último con datos)
    try {
      const ev = await p.evaluate(async () => {
        for (let d = 1; d <= 4; d++) {
          const t = new Date(Date.now() - d * 864e5 - 5 * 36e5), ymd = t.toISOString().slice(0, 10).replace(/-/g, '');
          const j = await (await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=' + ymd)).json().catch(() => null);
          const e = (j?.events || []).find((x) => x.status?.type?.state === 'post'); if (e) return { id: e.id, n: e.shortName };
        }
        return null;
      });
      if (!ev) out.push('· partido: no hubo partidos terminados en los últimos 4 días');
      else {
        await p.evaluate((id) => openGameBoxscoreModal(id), ev.id);
        const r = await hasta(p, () => { const b = document.getElementById('boxscore-modal-body'); if (!b) return null; if (b.querySelector('.bxerr, .mz-err')) return 'error'; return b.querySelector('.bx-head') ? 'ok' : null; }, null, 20000);
        if (r === 'ok') {
          await p.locator('#boxscore-modal-body .bx-tabs button').nth(1).click(); await espera(p, 1200);
          const filas = await p.locator('#boxscore-modal-body .bx-r, #boxscore-modal-body .bx-tr, #boxscore-modal-body .bx-sx').count();
          filas >= 5 ? ok(`partido abre con sus jugadores (${ev.n}, ${filas} jugadores)`) : mal(`partido ${ev.n}: abrió pero sin lista de jugadores (${filas})`);
        } else mal(`partido ${ev.n}: ` + (r === 'error' ? 'mostró «No se pudo cargar el partido»' : 'no abrió en 20 s'));
        await p.keyboard.press('Escape').catch(() => {}); await espera(p, 500);
      }
    } catch (e) { mal('partido: ' + String(e.message).slice(0, 80)); }

    // 4) Destacados
    try {
      await p.evaluate(() => openManzanaHub('dest'));
      const r = await hasta(p, () => { const l = document.getElementById('mz-dest-list'); if (!l) return null; if (l.querySelector('.mzd')) return 'ok:' + l.querySelectorAll('.mzd').length; const e = l.querySelector('.mz-err, .mz-empty'); return e ? 'vacio:' + e.innerText.replace(/\s+/g, ' ').slice(0, 60) : null; }, null, 25000);
      if (r && r.startsWith('ok')) ok(`Destacados: ${r.split(':')[1]} tarjetas`);
      else if (r && /No hay partidos terminados|ninguna actuación/.test(r)) out.push('· Destacados: ' + r.split(':').slice(1).join(':'));
      else mal('Destacados: ' + (r ? r.split(':').slice(1).join(':') : 'no cargó en 25 s'));
    } catch (e) { mal('Destacados: ' + String(e.message).slice(0, 80)); }

    // 5) Líderes: promedio y total
    try {
      await p.evaluate(() => { mzLeadView = 'stats'; mzLeaderKey = 'PTS'; mzLeadModo = 'avg'; openManzanaHub('lead'); });
      const a = await hasta(p, () => { const n = document.querySelectorAll('#mz-lead .mzt').length; return n >= 10 ? n : null; }, null, 20000);
      await p.evaluate(() => mzSetLeadModo('tot'));
      const t = await hasta(p, () => { const l = document.getElementById('mz-lead'); if (!l) return null; if (l.querySelector('.mz-empty, .mz-err')) return 'error'; const v = l.querySelector('.mzt .mzt-v'); return l.querySelectorAll('.mzt').length >= 10 && v ? parseInt(v.textContent.replace(/\D/g, ''), 10) || 'error' : null; }, null, 20000);
      await p.evaluate(() => mzSetLeadModo('avg'));
      if (a && typeof t === 'number' && t > 0) ok(`Líderes: promedio (${a}) y total (líder en puntos: ${t})`);
      else mal('Líderes: ' + (!a ? 'el promedio no cargó' : 'el total no cargó'));
    } catch (e) { mal('Líderes: ' + String(e.message).slice(0, 80)); }

    // 6) «Mi liga» en Inicio (posiciones)
    try {
      await p.evaluate(() => { try { closeManzanaHub(); } catch (e) { /* nada */ } mzlView = 'pos'; mzLigaDraw(); });
      const r = await hasta(p, () => { const b = document.getElementById('mzl-body'); if (!b) return 'sin'; if (b.querySelector('.mz-empty, .mz-err')) return 'error'; const n = b.querySelectorAll('.mzp-r').length; return n >= 6 ? 'ok' : null; }, null, 20000);
      r === 'ok' ? ok('«Mi liga»: tabla de posiciones') : r === 'sin' ? out.push('· «Mi liga»: la sección no está en la página') : mal('«Mi liga»: ' + (r === 'error' ? 'mostró «No pudimos cargar»' : 'no cargó en 20 s'));
    } catch (e) { mal('«Mi liga»: ' + String(e.message).slice(0, 80)); }

    const propios = errs.filter((m) => !/ResizeObserver|Script error/i.test(m));
    propios.length ? mal('errores de código en la página: ' + [...new Set(propios)].slice(0, 2).join(' | ')) : ok('sin errores de código en la página');
  } catch (e) { out.push('⚠️ revisión de secciones no pudo correr: ' + String(e.message || e).split('\n')[0].slice(0, 120)); }
  finally { if (b) await b.close(); console.log(out.join('\n')); }
})();
