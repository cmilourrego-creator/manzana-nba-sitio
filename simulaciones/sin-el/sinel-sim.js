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
    const tir = v.tiran.map((t) => ({ ...t, fuera: bajasHoy.has(nk(t.n)) })).sort((a, b) => a.fuera - b.fuera);
    return `<div class="mzse-p"><div class="mzse-v"><div><small>Con él</small><b>${rec(v.con.r)}</b><em>${f1(v.con.pf)} a favor<br>${f1(v.con.pc)} en contra</em></div>`
      + `<div class="s"><small>Sin él</small><b>${rec(v.sin.r)}</b><em>${f1(v.sin.pf)} a favor<br>${f1(v.sin.pc)} en contra</em></div></div>`
      + (sinN < 5 ? `<p class="mzse-mc">⚠️ Muestra chica: solo ${sinN} partidos sin él.</p>` : '')
      + (tir.length ? `<p class="mzse-h">Quién asume más tiros sin él</p>` + tir.map((t) => `<div class="mzse-t${t.fuera ? ' fuera' : ''}"><img src="https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${t.id}.png&w=96&h=70" alt="" onerror="this.replaceWith(Object.assign(document.createElement('i'),{className:'ph'}))">`
        + `<span><b>${t.n}</b><em>${f1(t.con)} → ${f1(t.sin)} tiros · ${t.pj} PJ sin él${t.fuera ? ' · hoy también es baja' : ''}</em></span><strong>+${f1(t.d)}<small>tiros/partido</small></strong></div>`).join('') : '')
      + `<p class="mzse-h">Últimos partidos sin él</p><div class="mzse-u">${v.ult.map((u) => `<span class="${u[0] ? 'g' : 'p'}">${u[0] ? 'G' : 'P'} ${u[1]}-${u[2]} ${u[4] ? 'vs' : '@'} ${u[3]} · ${dia(u[5])}</span>`).join('')}</div>`
      + `<p class="mzse-n">Temporada desde el ${dia(S.desde)}. Tiros = tiros de campo intentados. El récord sin él también depende de los rivales y de otras bajas.</p></div>`;
  };
  document.querySelectorAll('#mz-inj .mz-ic').forEach((a) => {
    if (!a.querySelector('.mz-st.r, .mz-st.o')) return;
    const n = a.querySelector('.mz-icm b')?.textContent.replace('★', '').trim(), v = por[nk(n)];
    if (!v || (a.nextElementSibling && a.nextElementSibling.classList.contains('mzse'))) return;
    const row = document.createElement('div'); row.className = 'mzse'; row.dataset.n = n;
    row.innerHTML = `<span>Sin él <b>${rec(v.sin.r)}</b> <i>·</i> con él ${rec(v.con.r)}</span><button type="button" aria-expanded="false">Ver ▾</button>`;
    row.querySelector('button').onclick = () => {
      const ab = row.classList.toggle('on'); row.querySelector('button').setAttribute('aria-expanded', ab); row.querySelector('button').textContent = ab ? 'Cerrar ▴' : 'Ver ▾';
      if (ab) row.insertAdjacentHTML('afterend', panel(v)); else row.nextElementSibling?.classList.contains('mzse-p') && row.nextElementSibling.remove();
    };
    a.after(row);
  });
})();
