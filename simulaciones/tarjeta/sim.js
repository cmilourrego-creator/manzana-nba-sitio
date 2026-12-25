// Simulación botón «Tarjeta»: A (barra de abajo, 6 botones) y C (aviso a todo el ancho en Inicio). No toca el repo.
const { chromium } = require('playwright');
const { execFile } = require('child_process');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const DIR = __dirname;
const ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm2 12v2h2v-2H7zm4-4v6h2v-6h-2zm4-4v10h2V7h-2z"/></svg>';
const CSS_C = `.mztj-add{display:flex;align-items:center;gap:10px;width:100%;min-height:var(--mz-h-main);margin-top:8px;padding:6px 12px;border-radius:var(--mz-r-ctl);background:#0E0E11;border:1px solid #2A2A30;color:#F4F7FB;text-align:left;font-family:inherit}
.mztj-add .ic{flex:none;width:30px;height:30px;border-radius:9px;display:grid;place-items:center;background:linear-gradient(135deg,#E5484D,#F59E1B 40%,#F2C94C 70%,#2FB86B)}
.mztj-add .ic svg{width:18px;height:18px;color:#0B0B0B}
.mztj-add .tx{flex:1;min-width:0}.mztj-add b{display:block;font-size:13.5px;font-weight:800}.mztj-add small{display:block;font-size:11.5px;color:#A7B0C0}
.mztj-add .go{flex:none;font-size:12px;font-weight:800;padding:6px 12px;border-radius:99px;background:#F59E1B;color:#1A1100}`;
(async () => {
  const b = await chromium.launch();
  for (const [w, h, nom] of [[360, 780, 'chico'], [390, 844, 'normal']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'es-CL', timezoneId: 'America/Santiago' });
    await ctx.route(/manzanabasket\.com\/api\//, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"ok":true,"votos":{}}' }));
    await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com/, async (r) => { try { const u = r.request().url(); const body = await curl(u);
      await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner/.test(u) ? 'image/png' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body }); } catch (e) { r.abort(); } });
    await ctx.addInitScript(() => { localStorage.setItem('mz_push_ask', 'no'); });
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto('http://localhost:8768/'); await p.waitForTimeout(7000);
    await p.screenshot({ path: `${DIR}/${nom}-1-hoy.png` });
    // A: sexto botón en la barra
    await p.evaluate((icon) => { const row = document.querySelector('.tb-row'); const bt = row.querySelector('[data-tb="dest"]').cloneNode(true);
      bt.dataset.tb = 'card'; bt.className = 'card'; bt.removeAttribute('onclick'); bt.querySelector('.tbc').innerHTML = icon; bt.querySelector('.tbl').textContent = 'Tarjeta';
      row.querySelector('[data-tb="inj"]').after(bt); row.querySelector('[data-tb="fav"] .tbl').textContent = 'Equipos'; row.style.gridTemplateColumns = 'repeat(6, minmax(0, 1fr))'; }, ICON);
    await p.waitForTimeout(300); await p.screenshot({ path: `${DIR}/${nom}-2-A.png` });
    await p.evaluate(() => { const row = document.querySelector('.tb-row'); row.querySelector('[data-tb="card"]').remove(); row.querySelector('[data-tb="fav"] .tbl').textContent = 'Mis equipos'; row.style.gridTemplateColumns = ''; });
    // C: aviso a todo el ancho en Inicio
    await p.addStyleTag({ content: CSS_C });
    await p.evaluate((icon) => { const ref = document.getElementById('mzfav-strip'); const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'mztj-add';
      bt.innerHTML = `<span class="ic">${icon}</span><span class="tx"><b>Crea la tarjeta de un jugador</b><small>Sus percentiles, listos para compartir</small></span><span class="go">Crear</span>`; ref.after(bt); }, ICON);
    await p.waitForTimeout(300); await p.screenshot({ path: `${DIR}/${nom}-3-C.png` });
    // Al tocar (sin jugador visto): buscador listo con Populares
    await p.evaluate(() => { const inp = document.getElementById('player-search-input'); inp.scrollIntoView({ block: 'center' }); inp.placeholder = 'Busca un jugador para crear su tarjeta'; inp.focus(); });
    await p.waitForTimeout(1500); await p.screenshot({ path: `${DIR}/${nom}-4-toque.png` });
    console.log(nom, 'errores', errs.length, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close();
})();
