// «Foto grande»: estilo nuevo del Destacado para redes (simulación encima del generador actual)
(function () {
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = (v) => (v === null || v === undefined || isNaN(Number(v)) ? 0 : Math.round(Number(v)));
  const NIV = [[80, '#2FB86B'], [60, '#F2C94C'], [40, '#F59E1B'], [0, '#E5484D']];
  const ST = { pts: ['PTS', (g) => g.pts], reb: ['REB', (g) => g.reb], ast: ['AST', (g) => g.ast], tpm: ['3PT', (g) => g.tpm], stl: ['ROB', (g) => g.stl], blk: ['BLQ', (g) => g.blk] };
  let estilo = 'foto', foto = null, fotoCubre = false;
  // Controles: estilo y foto propia
  const prev = $('hl-preview');
  prev.insertAdjacentHTML('beforebegin', `<div class="hl-row"><label>Estilo</label><div class="hl-seg" id="hl-estilo"><button type="button" data-e="clasico">Clásico</button><button type="button" data-e="foto" class="on">Foto grande</button></div></div>
    <div class="hl-row" id="hl-foto-row"><label>Foto del jugador (opcional)</label><div class="hl-foto-in"><label class="hl-fbtn" for="hl-foto">📷 Elegir foto</label><input id="hl-foto" type="file" accept="image/*" hidden><small>PNG recortado o foto de acción. Si no eliges, va la de ESPN.</small></div></div>`);
  $('hl-estilo').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; estilo = b.dataset.e; [...$('hl-estilo').children].forEach((x) => x.classList.toggle('on', x === b)); $('hl-foto-row').hidden = estilo !== 'foto'; pintar(); });
  $('hl-foto').addEventListener('change', (e) => { const f = e.target.files && e.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { foto = r.result; fotoCubre = !/png/i.test(f.type); pintar(); }; r.readAsDataURL(f); });
  // En qué parte de su temporada cae este partido (mejor que el X % de sus partidos)
  function pctPartido(games, get, v) {
    const vs = games.map(get).map(Number).filter((x) => !isNaN(x)); if (vs.length < 8) return null;
    const menos = vs.filter((x) => x < v).length, igual = vs.filter((x) => x === v).length;
    return { p: Math.round(((menos + igual / 2) / vs.length) * 100), max: v >= Math.max(...vs) && v > 0, n: vs.length };
  }
  function fechaNY(g) {
    if (!g.timestamp) return g.date || '';
    try { return new Date(g.timestamp).toLocaleDateString('es-CL', { timeZone: 'America/New_York', weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(',', ''); } catch (e) { return g.date || ''; }
  }
  function equipo() {
    const ab = (String(currentCardData.teamLogo || '').match(/\/(\w+)\.png/) || [])[1] || '';
    const tm = MZ_TEAMS.find((t) => t[3] === ab.toLowerCase());
    return { tm, col: (tm && CX_COL[tm[0]]) || ['#F59E1B', '#F59E1B'], ab: tm ? (tm[2].split(' ').find((x) => x.length === 3) || tm[2].split(' ')[0]) : ab.toUpperCase() };
  }
  function pintar() {
    const cap = $('hl-capture'); if (!cap) return;
    if (estilo !== 'foto') { cap.classList.remove('v2'); return; }   // el clásico ya lo dibujó el generador
    const games = currentCardData.recentGames || []; if (!games.length) return;
    const g = games[Number($('hl-game').value) || 0];
    const keys = [$('hl-s1').value, $('hl-s2').value, $('hl-s3').value];
    const eq = equipo();
    const rm = String(g.result || '').match(/^([WL])\s*(\d+)\s*-\s*(\d+)/);
    const gano = rm && rm[1] === 'W', a = rm ? (gano ? Math.max(+rm[2], +rm[3]) : Math.min(+rm[2], +rm[3])) : '', b = rm ? (gano ? Math.min(+rm[2], +rm[3]) : Math.max(+rm[2], +rm[3])) : '';
    const rival = String(g.opp || '').replace(/^(vs|@)\s*/, ''), enCasa = !/^@/.test(String(g.opp || ''));
    const marc = rm ? `${esc(eq.ab)} ${a} – ${b} ${esc(rival)}` : esc(g.result || '');
    const titulo = ($('hl-title').value || '').trim().toUpperCase() || (cap.querySelector('.hl-tag')?.textContent || 'NOCHE DESTACADA');
    const stats = keys.map((k) => {
      const [lab, get] = ST[k]; const v = num(get(g)); const pc = pctPartido(games, get, v);
      const col = pc && pc.p >= 50 ? NIV.find(([m]) => pc.p >= m)[1] : '#F4F7FB';   // bajo su nivel: número blanco, sin texto
      const lit = pc ? NIV.length - NIV.findIndex(([m]) => pc.p >= m) : 0;
      const txt = !pc ? '' : pc.max ? 'Su mejor marca de la temporada' : pc.p >= 50 ? `Mejor que el ${pc.p} % de sus partidos` : '';
      return `<div class="v2-s"><b style="color:${col}">${v}</b><div class="lb">${lab}</div>${pc ? `<div class="v2-pb">${[0, 1, 2, 3].map((i) => `<i${i < lit ? ` style="background:${NIV[3 - i][1]}"` : ''}></i>`).join('')}</div><small style="color:${col}">${txt || '&nbsp;'}</small>` : ''}</div>`;
    }).join('');
    const pm = g.plusMinus == null ? '—' : (g.plusMinus > 0 ? '+' : '') + g.plusMinus;
    const mini = [['MIN', num(g.min)], ['TC', g.fga != null ? `${g.fgm}-${g.fga}` : '—'], ['3P', `${num(g.tpm)}-${num(g.tpa)}`], ['TL', `${num(g.ftm)}-${num(g.fta)}`], ['+/-', pm]]
      .map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('');
    const logo = (document.getElementById('card-default-apple-svg')?.outerHTML || '').replace(/id="card-default-apple-svg"/, '').replace(/mkb52/g, 'mkv2').replace(/width="\d+"/, 'width="78"').replace(/height="\d+"/, 'height="78"');
    const src = foto || String(currentCardData.headshot || '').replace(/w=\d+&h=\d+/, 'w=1040&h=760');
    cap.className = 'v2';
    cap.style.setProperty('--tc', eq.col[0]); cap.style.setProperty('--tc2', eq.col[0]);
    cap.innerHTML = `<div class="v2-glow"></div>${eq.tm ? `<img class="v2-wm" crossorigin="anonymous" src="${esc(currentCardData.teamLogo)}" alt="">` : ''}
      <div class="v2-bar"><i style="background:#E5484D"></i><i style="background:#F59E1B"></i><i style="background:#F2C94C"></i><i style="background:#2FB86B"></i></div>
      <img class="v2-foto${foto && fotoCubre ? ' cubre' : ''}" crossorigin="anonymous" src="${esc(src)}" alt=""><div class="v2-fade"></div>
      <div class="v2-brand">${logo}<div><b>MANZANA NBA</b><span>ESTADÍSTICAS · LESIONES</span></div></div>
      <div class="v2-tag">${esc(titulo)}</div>
      <div class="v2-card"><div class="v2-top"><div class="v2-nm"><small>${esc(currentCardData.firstName)}</small><b>${esc(currentCardData.lastName)}</b></div>${eq.tm ? `<img class="v2-lg" crossorigin="anonymous" src="${esc(currentCardData.teamLogo)}" alt="">` : ''}</div>
        <div class="v2-res">${rm ? `<em class="${gano ? 'g' : 'p'}">${gano ? 'GANÓ' : 'PERDIÓ'}</em>` : ''}<b>${marc}</b><span>· ${enCasa ? 'en casa' : 'de visita'} · ${esc(fechaNY(g))}</span></div>
        <div class="v2-st">${stats}</div><div class="v2-mini">${mini}</div></div>
      <div class="v2-ft"><span>manzanabasket.com</span><span>@manzanaNBA</span></div>`;
    const nm = cap.querySelector('.v2-nm b'); let sz = 82; while (nm.scrollWidth > nm.clientWidth && sz > 50) { sz -= 4; nm.style.fontSize = sz + 'px'; }
  }
  // Se dibuja después del generador original cada vez que cambia algo
  ['hl-game', 'hl-s1', 'hl-s2', 'hl-s3', 'hl-dato-on'].forEach((id) => $(id).addEventListener('change', () => setTimeout(pintar, 0)));
  $('hl-title').addEventListener('input', () => setTimeout(pintar, 0));
  $('hl-open-btn').addEventListener('click', () => setTimeout(pintar, 0));
  window.__pintarV2 = pintar;
})();
