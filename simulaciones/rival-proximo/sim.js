// Simulación 3 (fila «vs rival» en Promedios) y 4 (próximo partido arriba de la ficha). Sobre v214, sin tocar el repo.
const { chromium } = require('playwright');
const { execFile } = require('child_process');
const curl = (u) => new Promise((ok, ko) => execFile('curl', ['-s', '-m', '25', u], { maxBuffer: 80e6, encoding: 'buffer' }, (e, out) => (e ? ko(e) : ok(out))));
const DIR = __dirname;
const CSS = `.mznx{display:flex;align-items:center;gap:10px;width:100%;max-width:560px;margin:0 0 10px;padding:8px 12px;border-radius:14px;background:#0E0E11;border:1px solid #2A2A30;color:#F4F7FB;font-family:inherit;text-align:left;cursor:pointer}
.mznx .k{flex:none;font-size:11px;font-weight:800;color:#A7B0C0}
.mznx .m{flex:1;min-width:0;display:flex;align-items:center;gap:6px;font-size:14px;font-weight:900;white-space:nowrap}
.mznx .m img{width:22px;height:22px}
.mznx .m small{font-size:13px;font-weight:700;color:#A7B0C0;overflow:hidden;text-overflow:ellipsis}
.mznx .go{flex:none;font-size:12px;font-weight:800;padding:5px 10px;border-radius:99px;background:#F59E1B;color:#1A1100}
tr.mzvs td{background:rgba(245,158,27,.08)}tr.mzvs td:first-child{color:#F59E1B!important}`;
(async () => {
  const b = await chromium.launch();
  for (const [w, h, nom, id] of [[360, 780, 'chico-sga', '4278073'], [390, 844, 'jokic', '3112335'], [390, 844, 'giannis', '3032977']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'es-CL', timezoneId: 'America/Santiago' });
    await ctx.route(/manzanabasket\.com\/api\//, (r) => r.fulfill({ status: 404, body: 'no' }));
    await ctx.route(/espn\.com|espncdn\.com|raw\.githubusercontent\.com/, async (r) => { try { const u = r.request().url(); const body = await curl(u);
      await r.fulfill({ status: 200, contentType: /\.png|\.jpg|combiner/.test(u) ? 'image/png' : 'application/json', headers: { 'access-control-allow-origin': '*' }, body }); } catch (e) { r.abort(); } });
    await ctx.addInitScript(() => localStorage.setItem('mz_push_ask', 'no'));
    const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(e.message));
    await p.goto(`http://localhost:8768/?j=${id}`); await p.waitForTimeout(9000);
    await p.addStyleTag({ content: CSS });
    const info = await p.evaluate(async () => {
      const ab = propTeamAbbr();
      const d = await fetch(`${MZ_API}/teams/${ab.toLowerCase()}/schedule`).then((r) => r.json());
      const ev = (d.events || []).filter((e) => !e.competitions[0].status?.type?.completed && Date.parse(e.date) > Date.now() - 108e5).sort((x, y) => Date.parse(x.date) - Date.parse(y.date))[0];
      const cs = ev.competitions[0].competitors, me = cs.find((x) => x.team.abbreviation === ab), op = cs.find((x) => x !== me);
      const opAb = op.team.abbreviation, lg = (a) => `https://a.espncdn.com/i/teamlogos/nba/500/${a.toLowerCase()}.png`;
      // 4. Próximo partido, arriba de la ficha (fuera de la imagen que se descarga)
      const bar = document.createElement('button'); bar.type = 'button'; bar.className = 'mznx';
      bar.innerHTML = `<span class="m"><img src="${lg(ab)}" alt="">${me.homeAway === 'home' ? 'vs' : '@'}<img src="${lg(opAb)}" alt="">${opAb}<small>· ${mzCuando(ev.date)}</small></span><span class="go">Previa</span>`;
      document.getElementById('card-inj').before(bar);
      // 3. Fila «vs rival» en Promedios
      const gs = ensureRecentGamesArray().filter((g) => propOppAbbr(g) === opAb);
      const tb = document.getElementById('splits-summary-tbody');
      const n = gs.length, av = (k) => (n ? (gs.reduce((s, g) => s + (Number(g[k]) || 0), 0) / n).toFixed(1) : '—');
      const tr = document.createElement('tr'); tr.className = 'mzvs';
      tr.innerHTML = n ? `<td class="font-bold text-white">vs ${opAb} · próximo rival</td><td class="text-slate-400">${n}</td><td>${av('min')}</td><td class="text-emerald-400 font-black">${av('pts')}</td><td>${av('reb')}</td><td>${av('ast')}</td><td class="text-amber-300 font-black">${n ? (+av('pts') + +av('reb') + +av('ast')).toFixed(1) : '—'}</td><td>${av('tpm')}</td><td class="text-amber-300">${av('stl')}</td><td class="text-amber-300">${av('blk')}</td><td>—</td><td>—</td>`
        : `<td class="font-bold text-white">vs ${opAb}</td><td class="text-slate-400">0</td><td colspan="10" class="text-slate-500">Primer partido contra ${opAb} esta temporada</td>`;
      tb.appendChild(tr);
      return { ab, opAb, n, ev: ev.id };
    });
    await p.waitForTimeout(800);
    await p.evaluate(() => { const b2 = document.querySelector('.mznx'); window.scrollTo(0, b2.getBoundingClientRect().top + scrollY - 80); });
    await p.waitForTimeout(600); await p.screenshot({ path: `${DIR}/${nom}-4.png` });
    await p.evaluate(() => { const t = document.getElementById('splits-summary-tbody').closest('.rounded-2xl') || document.getElementById('splits-summary-tbody'); t.scrollIntoView({ block: 'center' }); });
    await p.waitForTimeout(600); await p.screenshot({ path: `${DIR}/${nom}-3.png` });
    await p.click('.mznx'); await p.waitForTimeout(200);
    await p.evaluate((ev) => openGameBoxscoreModal(ev), info.ev); await p.waitForTimeout(4000);
    await p.screenshot({ path: `${DIR}/${nom}-4b.png` });
    console.log(nom, JSON.stringify(info), 'errores', errs.length, errs.slice(0, 2).join(' | '));
    await ctx.close();
  }
  await b.close();
})();
