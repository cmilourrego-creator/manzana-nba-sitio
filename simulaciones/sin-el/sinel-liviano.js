(function () {
  const S = window.__SINEL, J = S.j;
  const nk = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.'\u2019]/g, '').replace(/ (jr|sr|ii|iii|iv)$/, '').trim();
  const por = {}; Object.entries(J).forEach(([id, v]) => { por[nk(v.n)] = { id, ...v }; });
  const f1 = (x) => String(x).replace('.', ',');
  const MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
  const dia = (s) => `${+s.slice(8, 10)} ${MES[+s.slice(5, 7) - 1]}`;
  const rec = (r) => `${r[0]}-${r[1]}`;
  const bajasHoy = new Set([...document.querySelectorAll('#mz-inj .mz-ic')].filter((a) => a.querySelector('.mz-st.r')).map((a) => nk(a.querySelector('.mz-icm b')?.textContent)));
  const panel = (v) => {
    const sinN = v.sin.r[0] + v.sin.r[1];
    const tir = v.tiran.map((t) => ({ ...t, fuera: bajasHoy.has(nk(t.n)) })).filter((t) => !t.fuera);   // liviano: los que hoy también son baja no se muestran
    return `<div class="mzse-p"><div class="mzse-v"><div><small>Con él</small><b>${rec(v.con.r)}</b><em>${f1(v.con.pf)} a favor<br>${f1(v.con.pc)} en contra</em></div>`
      + `<div class="s"><small>Sin él</small><b>${rec(v.sin.r)}</b><em>${f1(v.sin.pf)} a favor<br>${f1(v.sin.pc)} en contra</em></div></div>`
      + (sinN < 5 ? `<p class="mzse-mc">⚠️ Muestra chica: solo ${sinN} partidos sin él.</p>` : '')
      + (tir.length ? `<p class="mzse-h">Quién asume más tiros sin él</p>` + tir.slice(0, 2).map((t) => `<div class="mzse-t${t.fuera ? ' fuera' : ''}"><img src="https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${t.id}.png&w=96&h=70" alt="" onerror="this.replaceWith(Object.assign(document.createElement('i'),{className:'ph'}))">`
        + `<span><b>${t.n}</b><em>${f1(t.con)} → ${f1(t.sin)} tiros · ${t.pj} PJ sin él${t.fuera ? ' · hoy también es baja' : ''}</em></span><strong>+${f1(t.d)}<small>tiros/partido</small></strong></div>`).join('') : '')
      + `<p class="mzse-n">Récord de su equipo esta temporada. También influyen los rivales y otras bajas.</p></div>`;
  };
  document.querySelectorAll('#mz-inj .mz-ic').forEach((a) => {
    if (!a.querySelector('.mz-st.r')) return;
    const n = a.querySelector('.mz-icm b')?.textContent.replace('★', '').trim(), v = por[nk(n)];
    if (!v || v.ppg < 15 || (a.nextElementSibling && a.nextElementSibling.classList.contains('mzse'))) return;
    const row = document.createElement('div'); row.className = 'mzse'; row.dataset.n = n;
    const pct = (r) => r[0] / Math.max(1, r[0] + r[1]), peor = pct(v.sin.r) < pct(v.con.r) - 0.10, mejor = pct(v.sin.r) > pct(v.con.r) + 0.10;
    row.innerHTML = `<span>Sin él <b class="${peor ? 'p' : mejor ? 'g' : ''}">${rec(v.sin.r)}</b> <i>·</i> con él ${rec(v.con.r)}</span><button type="button" aria-expanded="false">Ver ▾</button>`;
    row.querySelector('button').onclick = () => {
      const ab = row.classList.toggle('on'); row.querySelector('button').setAttribute('aria-expanded', ab); row.querySelector('button').textContent = ab ? 'Cerrar ▴' : 'Ver ▾';
      if (ab) row.insertAdjacentHTML('afterend', panel(v)); else row.nextElementSibling?.classList.contains('mzse-p') && row.nextElementSibling.remove();
    };
    a.after(row);
  });
})();
