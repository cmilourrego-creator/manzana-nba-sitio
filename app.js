/* Manzana NBA · código de la página (antes iba dentro de index.html). Se guarda en el teléfono y solo se revalida. */
    // v276: respaldo de ESPN. Si el teléfono no logra conectarse con ESPN (su red, su DNS o un bloqueador), se pide lo mismo
    // por manzanabasket.com/api/espn/ (worker/espn.js). Después de una falla, por 5 minutos va directo por el respaldo.
    (function () {
      if (!window.fetch) return;
      const nat = window.fetch.bind(window);
      const base = (/(^|\.)manzanabasket\.com$/.test(location.hostname) ? '' : 'https://manzanabasket.com') + '/api/espn/';
      // v281: si el teléfono tuvo que usar el respaldo, se recuerda 20 min (también al volver a abrir la página)
      let hasta = 0, avisado = false;
      try { const h = Number(localStorage.getItem('mzEspnAlt')) || 0; if (h > Date.now() && h < Date.now() + 1500000) hasta = h; } catch (e) { /* nada */ }
      const usarRespaldo = () => { hasta = Date.now() + 1200000; try { localStorage.setItem('mzEspnAlt', String(hasta)); } catch (e) { /* nada */ } };
      // v278: si llega la COPIA GUARDADA (ESPN entero no responde), aviso arriba una vez: «datos guardados de hace X min»
      let copiaAvisada = false;
      const avisoCopia = (t) => {
        if (copiaAvisada || !document.body) return; copiaAvisada = true;
        const min = Math.max(1, Math.round((Date.now() - t) / 60000));
        const hace = min < 60 ? `${min} min` : min < 1440 ? `${Math.round(min / 60)} h` : `${Math.round(min / 1440)} días`;
        const d = document.createElement('div'); d.className = 'mz-copia'; d.setAttribute('role', 'status');
        d.innerHTML = `<span><b>Datos guardados de hace ${hace}.</b> Se actualizan solos apenas vuelva la conexión.</span><button type="button" aria-label="Cerrar aviso">×</button>`;
        d.querySelector('button').onclick = () => d.remove();
        document.body.appendChild(d);
        try { if (typeof mzErrMide === 'function') mzErrMide('red: ESPN caído, copia guardada'); } catch (e) { /* nada */ }
      };
      const alt = (m, init, lento) => nat(base + (m[1] === 'site.api' ? 's/' : 'w/') + m[2], init && init.signal ? { signal: init.signal } : undefined)
        .then((r) => {
          const c = Number(r.headers.get('X-Mz-Copia') || 0);
          if (c) { try { avisoCopia(c); } catch (e) { /* nada */ } }
          // v279: «lento» = ESPN no contestó en 4 s; «por respaldo» = el teléfono no llegó a ESPN
          else if (!avisado && r.ok) { avisado = true; try { if (typeof mzErrMide === 'function') mzErrMide(lento ? 'red: ESPN lento, respaldo' : 'red: ESPN por respaldo'); } catch (e) { /* nada */ } }
          return r;
        });
      window.fetch = function (input, init) {
        const u = typeof input === 'string' ? input : (input && input.url) || '';
        const m = /^https:\/\/(site\.api|site\.web\.api)\.espn\.com\/(apis\/.*)$/.exec(u);
        if (!m || (init && init.method && String(init.method).toUpperCase() !== 'GET')) return nat(input, init);
        if (Date.now() < hasta) return alt(m, init).catch(() => nat(input, init));
        // v277/v281: si ESPN no contesta en 4 s (red lenta o colgada), se prueba el respaldo en paralelo y gana el primero que responda bien
        return new Promise((ok, ko) => {
          let listo = false, pend = 1, err0 = null, altIniciado = false, malo = null;
          const fin = (r) => { if (!listo) { listo = true; clearTimeout(t); ok(r); } };
          // si todo falla y ESPN había contestado con error (5xx), se entrega esa respuesta como antes
          const falla = (e) => { err0 = err0 || e; if (--pend === 0 && !listo) { listo = true; clearTimeout(t); if (malo) ok(malo); else ko(err0); } };
          const probarAlt = (lento) => { if (listo || altIniciado) return; altIniciado = true; pend++; usarRespaldo(); alt(m, init, lento === true).then((r) => (r.ok ? fin(r) : falla(new Error('respaldo ' + r.status)))).catch(falla); };
          const t = setTimeout(() => probarAlt(true), 4000);   // v281: 4 s (antes 6)
          nat(input, init).then((r) => {
            // v280: se espera el contenido completo, no solo el «aquí voy»: si ESPN manda el partido gota a gota,
            // a los 6 s igual entra el respaldo en paralelo (antes la página se quedaba esperando a ESPN)
            if (r.status < 500) return r.status === 204 || r.status === 304 ? fin(r) : r.arrayBuffer().then((b) => fin(new Response(b, { status: r.status, statusText: r.statusText, headers: r.headers })));
            malo = r; probarAlt(); falla(new Error('ESPN ' + r.status));   // v278: ESPN caído (5xx): se prueba el respaldo / la copia
          }).catch((e) => {
            usarRespaldo();
            if (!(init && init.signal && init.signal.aborted)) probarAlt();   // si se acabó el tiempo, la próxima ya va por el respaldo
            falla(e);
          });
        });
      };
    })();
    /*************************************************************************
     * 1. STAT_DISTRIBUTIONS (22-BAR HISTOGRAMS & NBA LEAGUE NORMAL CURVES)
     * Explicitly defined first so no ReferenceError can ever happen.
     *************************************************************************/
    const STAT_DISTRIBUTIONS = {
      PTS: {
        label: 'PTS',
        mean: 11.4,
        std: 6.8,
        isPercent: false,
        bins: [22, 34, 48, 62, 76, 88, 95, 84, 72, 60, 50, 42, 35, 29, 24, 20, 17, 14, 12, 10, 8, 6]
      },
      REB: {
        label: 'REB',
        mean: 4.3,
        std: 2.5,
        isPercent: false,
        bins: [25, 42, 64, 86, 96, 82, 68, 55, 46, 38, 32, 26, 22, 18, 15, 13, 11, 9, 8, 7, 6, 5]
      },
      AST: {
        label: 'AST',
        mean: 2.6,
        std: 2.1,
        isPercent: false,
        bins: [38, 66, 92, 96, 78, 62, 48, 39, 31, 25, 20, 17, 14, 12, 10, 9, 8, 7, 6, 5, 5, 4]
      },
      BLQ: {
        label: 'BLQ',
        mean: 0.48,
        std: 0.42,
        isPercent: false,
        bins: [54, 88, 96, 74, 56, 42, 32, 25, 19, 15, 12, 10, 8, 7, 6, 5, 5, 4, 4, 3, 3, 3]
      },
      ROB: {
        label: 'ROB',
        mean: 0.78,
        std: 0.38,
        isPercent: false,
        bins: [18, 32, 52, 74, 92, 96, 84, 68, 52, 40, 30, 22, 17, 13, 10, 8, 7, 6, 5, 4, 4, 3]
      },
      TC: {
        label: 'TC',
        mean: 56.5,
        std: 5.5,
        isPercent: true,
        bins: [8, 12, 18, 26, 38, 52, 68, 82, 94, 98, 92, 80, 64, 48, 35, 24, 16, 11, 8, 6, 5, 4]
      },
      '3P': {
        label: '3P',
        mean: 35.4,
        std: 5.2,
        isPercent: true,
        bins: [10, 14, 20, 30, 44, 60, 76, 90, 98, 94, 82, 66, 50, 36, 25, 17, 12, 9, 7, 5, 4, 4]
      },
      '3PA': {
        label: '3PA',
        mean: 3.8,
        std: 2.4,
        isPercent: false,
        bins: [28, 44, 62, 78, 90, 96, 86, 74, 62, 50, 40, 32, 25, 20, 16, 13, 10, 8, 7, 6, 5, 4]
      },
      FTM: {
        label: 'FTM',
        mean: 1.65,
        std: 1.45,
        isPercent: false,
        bins: [44, 72, 94, 88, 72, 58, 46, 36, 28, 22, 18, 15, 12, 10, 8, 7, 6, 5, 5, 4, 4, 3]
      },
      PLUS_MINUS: {
        label: '+/-\nen cancha',
        mean: 0.0,
        std: 6.2,
        isPercent: false,
        bins: [8, 12, 18, 26, 38, 52, 68, 84, 94, 98, 94, 84, 68, 52, 38, 26, 18, 12, 8, 6, 5, 4]
      }
    };

    /*************************************************************************
     * 2. PRESET_PLAYERS (COMPLETE NBA STARS + REALISTIC GAME LOGS)
     * Explicitly defined so local search, game logs, and startup work 100%.
     *************************************************************************/
    const PRESET_PLAYERS = [
      {
        id: '4437244',
        espnId: '4437244',
        firstName: 'JALEN',
        lastName: 'GREEN',
        pos: 'G',
        secondaryPill: '11.8 PPG',
        age: 'Edad 24',
        height: '6\'4"',
        weight: '186 lbs',
        salary: '$36.3M',
        season: '2026-27',
        totalPlayers: 273,
        avatarBg: '#fae1d3',
        headshot: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/4437244.png&w=350&h=254',
        teamLogo: 'https://a.espncdn.com/i/teamlogos/nba/500/phx.png',
        sourceText: 'Datos vía NBA.com',
        stats: [
          { key: 'PTS', display: '11.8', percentile: 57 },
          { key: 'REB', display: '3.3', percentile: 35 },
          { key: 'AST', display: '3.4', percentile: 69 },
          { key: 'BLQ', display: '0.6', percentile: 67 },
          { key: 'ROB', display: '0.6', percentile: 29 },
          { key: 'TC', display: '49.2%', percentile: 13 },
          { key: '3P', display: '27.3%', percentile: 19 },
          { key: '3PA', display: '3.3', percentile: 41 },
          { key: 'FTM', display: '1.7', percentile: 53 },
          { key: 'PLUS_MINUS', display: '-23.2', percentile: 3 }
        ],
        recentGames: [
          { date: '11 Nov', opp: 'vs LAL', isHome: true, result: 'L 108-119', min: 31, pts: 14, reb: 4, ast: 4, tpm: 1, tpa: 4, fgPct: '50.0%', plusMinus: -18 },
          { date: '09 Nov', opp: '@ OKC', isHome: false, result: 'L 101-122', min: 28, pts: 9, reb: 3, ast: 2, tpm: 1, tpa: 5, fgPct: '36.4%', plusMinus: -27 },
          { date: '07 Nov', opp: 'vs SAC', isHome: true, result: 'W 116-112', min: 34, pts: 18, reb: 5, ast: 5, tpm: 2, tpa: 6, fgPct: '58.3%', plusMinus: +4 },
          { date: '05 Nov', opp: '@ DEN', isHome: false, result: 'L 104-125', min: 27, pts: 11, reb: 2, ast: 3, tpm: 0, tpa: 3, fgPct: '44.4%', plusMinus: -29 },
          { date: '03 Nov', opp: 'vs MIA', isHome: true, result: 'L 99-111', min: 29, pts: 7, reb: 3, ast: 3, tpm: 1, tpa: 4, fgPct: '33.3%', plusMinus: -21 },
          { date: '01 Nov', opp: '@ LAC', isHome: false, result: 'W 119-114', min: 35, pts: 24, reb: 4, ast: 5, tpm: 3, tpa: 7, fgPct: '56.3%', plusMinus: +8 },
          { date: '29 Oct', opp: 'vs GSW', isHome: true, result: 'L 105-118', min: 32, pts: 13, reb: 3, ast: 4, tpm: 1, tpa: 5, fgPct: '45.5%', plusMinus: -16 }
        ]
      },
      {
        id: '3112335',
        espnId: '3112335',
        firstName: 'NIKOLA',
        lastName: 'JOKIĆ',
        pos: 'C',
        secondaryPill: '29.6 PPG',
        age: 'Edad 31',
        height: '6\'11"',
        weight: '284 lbs',
        salary: '$55.2M',
        season: '2026-27',
        totalPlayers: 273,
        avatarBg: '#fef08a',
        headshot: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/3112335.png&w=350&h=254',
        teamLogo: 'https://a.espncdn.com/i/teamlogos/nba/500/den.png',
        sourceText: 'Datos vía NBA.com',
        stats: [
          { key: 'PTS', display: '29.6', percentile: 98 },
          { key: 'REB', display: '12.8', percentile: 99 },
          { key: 'AST', display: '10.2', percentile: 99 },
          { key: 'BLQ', display: '0.9', percentile: 81 },
          { key: 'ROB', display: '1.4', percentile: 91 },
          { key: 'TC', display: '65.4%', percentile: 95 },
          { key: '3P', display: '41.2%', percentile: 87 },
          { key: '3PA', display: '4.1', percentile: 56 },
          { key: 'FTM', display: '5.1', percentile: 95 },
          { key: 'PLUS_MINUS', display: '+14.8', percentile: 99 }
        ],
        recentGames: [
          { date: '11 Nov', opp: 'vs DAL', isHome: true, result: 'W 122-120', min: 38, pts: 37, reb: 18, ast: 15, tpm: 3, tpa: 3, fgPct: '61.9%', plusMinus: +13 },
          { date: '09 Nov', opp: 'vs MIA', isHome: true, result: 'W 135-122', min: 36, pts: 30, reb: 11, ast: 14, tpm: 1, tpa: 2, fgPct: '84.6%', plusMinus: +19 },
          { date: '07 Nov', opp: 'vs OKC', isHome: true, result: 'W 124-122', min: 39, pts: 23, reb: 20, ast: 16, tpm: 1, tpa: 3, fgPct: '45.0%', plusMinus: +9 },
          { date: '05 Nov', opp: 'vs TOR', isHome: true, result: 'W 121-119', min: 38, pts: 28, reb: 14, ast: 13, tpm: 1, tpa: 5, fgPct: '45.5%', plusMinus: +11 },
          { date: '03 Nov', opp: '@ MIN', isHome: false, result: 'L 116-119', min: 39, pts: 26, reb: 9, ast: 13, tpm: 2, tpa: 3, fgPct: '50.0%', plusMinus: -4 },
          { date: '01 Nov', opp: '@ BKN', isHome: false, result: 'W 144-139', min: 41, pts: 29, reb: 18, ast: 16, tpm: 0, tpa: 2, fgPct: '52.9%', plusMinus: +15 },
          { date: '29 Oct', opp: '@ TOR', isHome: false, result: 'W 127-125', min: 43, pts: 40, reb: 10, ast: 4, tpm: 3, tpa: 5, fgPct: '66.7%', plusMinus: +9 }
        ]
      },
      {
        id: '3945274',
        espnId: '3945274',
        firstName: 'LUKA',
        lastName: 'DONČIĆ',
        pos: 'G',
        secondaryPill: '31.4 PPG',
        age: 'Edad 27',
        height: '6\'6"',
        weight: '230 lbs',
        salary: '$46.0M',
        season: '2026-27',
        totalPlayers: 273,
        avatarBg: '#fef08a',
        headshot: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/3945274.png&w=350&h=254',
        teamLogo: 'https://a.espncdn.com/i/teamlogos/nba/500/lal.png',
        sourceText: 'Datos vía NBA.com',
        stats: [
          { key: 'PTS', display: '31.4', percentile: 99 },
          { key: 'REB', display: '8.7', percentile: 91 },
          { key: 'AST', display: '9.1', percentile: 98 },
          { key: 'BLQ', display: '0.5', percentile: 58 },
          { key: 'ROB', display: '1.5', percentile: 94 },
          { key: 'TC', display: '59.8%', percentile: 74 },
          { key: '3P', display: '37.8%', percentile: 69 },
          { key: '3PA', display: '9.8', percentile: 99 },
          { key: 'FTM', display: '6.4', percentile: 98 },
          { key: 'PLUS_MINUS', display: '+8.4', percentile: 92 }
        ],
        recentGames: [
          { date: '11 Nov', opp: '@ PHX', isHome: false, result: 'W 119-108', min: 37, pts: 34, reb: 9, ast: 11, tpm: 4, tpa: 10, fgPct: '52.2%', plusMinus: +14 },
          { date: '09 Nov', opp: 'vs MEM', isHome: true, result: 'W 128-118', min: 36, pts: 31, reb: 8, ast: 10, tpm: 3, tpa: 9, fgPct: '50.0%', plusMinus: +11 },
          { date: '07 Nov', opp: 'vs PHI', isHome: true, result: 'W 116-106', min: 35, pts: 27, reb: 10, ast: 8, tpm: 3, tpa: 8, fgPct: '47.6%', plusMinus: +12 },
          { date: '05 Nov', opp: '@ DET', isHome: false, result: 'L 103-115', min: 38, pts: 35, reb: 7, ast: 9, tpm: 5, tpa: 12, fgPct: '48.0%', plusMinus: -6 },
          { date: '03 Nov', opp: 'vs TOR', isHome: true, result: 'W 131-125', min: 36, pts: 29, reb: 9, ast: 7, tpm: 4, tpa: 11, fgPct: '50.0%', plusMinus: +8 }
        ]
      },
      {
        id: '4278073',
        espnId: '4278073',
        firstName: 'SHAI',
        lastName: 'GILGEOUS-ALEXANDER',
        pos: 'G',
        secondaryPill: '31.1 PPG',
        age: 'Edad 28',
        height: '6\'6"',
        weight: '195 lbs',
        salary: '$38.3M',
        season: '2026-27',
        totalPlayers: 273,
        avatarBg: '#bae6fd',
        headshot: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/4278073.png&w=350&h=254',
        teamLogo: 'https://a.espncdn.com/i/teamlogos/nba/500/okc.png',
        sourceText: 'Datos vía NBA.com',
        stats: [
          { key: 'PTS', display: '31.1', percentile: 99 },
          { key: 'REB', display: '5.5', percentile: 68 },
          { key: 'AST', display: '6.4', percentile: 92 },
          { key: 'BLQ', display: '1.0', percentile: 85 },
          { key: 'ROB', display: '2.1', percentile: 99 },
          { key: 'TC', display: '63.6%', percentile: 91 },
          { key: '3P', display: '36.5%', percentile: 59 },
          { key: '3PA', display: '4.6', percentile: 64 },
          { key: 'FTM', display: '7.6', percentile: 99 },
          { key: 'PLUS_MINUS', display: '+12.5', percentile: 98 }
        ],
        recentGames: [
          { date: '11 Nov', opp: 'vs LAC', isHome: true, result: 'W 134-128', min: 35, pts: 45, reb: 3, ast: 9, tpm: 4, tpa: 8, fgPct: '61.9%', plusMinus: +12 },
          { date: '09 Nov', opp: 'vs PHX', isHome: true, result: 'W 122-101', min: 32, pts: 28, reb: 6, ast: 7, tpm: 2, tpa: 5, fgPct: '57.9%', plusMinus: +19 },
          { date: '07 Nov', opp: '@ DEN', isHome: false, result: 'L 122-124', min: 36, pts: 29, reb: 5, ast: 6, tpm: 2, tpa: 4, fgPct: '52.6%', plusMinus: -2 },
          { date: '05 Nov', opp: 'vs ORL', isHome: true, result: 'W 102-86', min: 31, pts: 25, reb: 6, ast: 5, tpm: 1, tpa: 4, fgPct: '55.6%', plusMinus: +16 },
          { date: '03 Nov', opp: '@ POR', isHome: false, result: 'W 137-114', min: 30, pts: 30, reb: 7, ast: 6, tpm: 2, tpa: 5, fgPct: '66.7%', plusMinus: +15 }
        ]
      },
      {
        id: '5104157',
        espnId: '5104157',
        firstName: 'VICTOR',
        lastName: 'WEMBANYAMA',
        pos: 'C',
        secondaryPill: '25.4 PPG',
        age: 'Edad 22',
        height: '7\'3"',
        weight: '235 lbs',
        salary: '$13.4M',
        season: '2026-27',
        totalPlayers: 273,
        avatarBg: '#e2e8f0',
        headshot: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/5104157.png&w=350&h=254',
        teamLogo: 'https://a.espncdn.com/i/teamlogos/nba/500/sas.png',
        sourceText: 'Datos vía NBA.com',
        stats: [
          { key: 'PTS', display: '25.4', percentile: 95 },
          { key: 'REB', display: '10.8', percentile: 97 },
          { key: 'AST', display: '3.9', percentile: 76 },
          { key: 'BLQ', display: '3.7', percentile: 99 },
          { key: 'ROB', display: '1.2', percentile: 84 },
          { key: 'TC', display: '59.1%', percentile: 70 },
          { key: '3P', display: '35.2%', percentile: 49 },
          { key: '3PA', display: '7.8', percentile: 94 },
          { key: 'FTM', display: '4.2', percentile: 91 },
          { key: 'PLUS_MINUS', display: '+7.9', percentile: 90 }
        ],
        recentGames: [
          { date: '11 Nov', opp: 'vs SAC', isHome: true, result: 'W 116-96', min: 34, pts: 34, reb: 14, ast: 6, tpm: 6, tpa: 12, fgPct: '59.1%', plusMinus: +24 },
          { date: '09 Nov', opp: 'vs UTA', isHome: true, result: 'L 110-111', min: 33, pts: 24, reb: 16, ast: 2, tpm: 6, tpa: 9, fgPct: '53.3%', plusMinus: +3 },
          { date: '07 Nov', opp: 'vs POR', isHome: true, result: 'W 118-105', min: 31, pts: 21, reb: 9, ast: 4, tpm: 2, tpa: 6, fgPct: '50.0%', plusMinus: +11 },
          { date: '05 Nov', opp: '@ HOU', isHome: false, result: 'L 100-127', min: 29, pts: 19, reb: 8, ast: 3, tpm: 1, tpa: 5, fgPct: '43.8%', plusMinus: -12 },
          { date: '03 Nov', opp: 'vs MIN', isHome: true, result: 'W 113-103', min: 32, pts: 29, reb: 9, ast: 4, tpm: 3, tpa: 7, fgPct: '58.8%', plusMinus: +14 }
        ]
      },
      {
        id: '3975',
        espnId: '3975',
        firstName: 'STEPHEN',
        lastName: 'CURRY',
        pos: 'G',
        secondaryPill: '26.8 PPG',
        age: 'Edad 38',
        height: '6\'2"',
        weight: '185 lbs',
        salary: '$59.6M',
        season: '2026-27',
        totalPlayers: 273,
        avatarBg: '#fde68a',
        headshot: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/3975.png&w=350&h=254',
        teamLogo: 'https://a.espncdn.com/i/teamlogos/nba/500/gs.png',
        sourceText: 'Datos vía NBA.com',
        stats: [
          { key: 'PTS', display: '26.8', percentile: 96 },
          { key: 'REB', display: '4.5', percentile: 54 },
          { key: 'AST', display: '6.1', percentile: 90 },
          { key: 'BLQ', display: '0.4', percentile: 45 },
          { key: 'ROB', display: '1.0', percentile: 72 },
          { key: 'TC', display: '62.8%', percentile: 88 },
          { key: '3P', display: '41.4%', percentile: 88 },
          { key: '3PA', display: '11.4', percentile: 99 },
          { key: 'FTM', display: '4.3', percentile: 92 },
          { key: 'PLUS_MINUS', display: '+6.8', percentile: 86 }
        ],
        recentGames: [
          { date: '11 Nov', opp: 'vs DAL', isHome: true, result: 'W 120-117', min: 35, pts: 37, reb: 6, ast: 9, tpm: 5, tpa: 12, fgPct: '51.9%', plusMinus: +24 },
          { date: '09 Nov', opp: '@ OKC', isHome: false, result: 'W 127-116', min: 36, pts: 36, reb: 5, ast: 7, tpm: 7, tpa: 13, fgPct: '56.5%', plusMinus: +21 },
          { date: '07 Nov', opp: '@ CLE', isHome: false, result: 'L 117-136', min: 29, pts: 18, reb: 3, ast: 4, tpm: 2, tpa: 8, fgPct: '42.9%', plusMinus: -15 },
          { date: '05 Nov', opp: '@ BOS', isHome: false, result: 'W 118-112', min: 34, pts: 27, reb: 7, ast: 9, tpm: 4, tpa: 9, fgPct: '52.9%', plusMinus: +9 },
          { date: '03 Nov', opp: '@ WAS', isHome: false, result: 'W 125-112', min: 28, pts: 24, reb: 3, ast: 6, tpm: 4, tpa: 9, fgPct: '46.7%', plusMinus: +8 }
        ]
      },
      {
        id: '4065648',
        espnId: '4065648',
        firstName: 'JAYSON',
        lastName: 'TATUM',
        pos: 'F',
        secondaryPill: '28.2 PPG',
        age: 'Edad 28',
        height: '6\'8"',
        weight: '210 lbs',
        salary: '$54.1M',
        season: '2026-27',
        totalPlayers: 273,
        avatarBg: '#bbf7d0',
        headshot: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/4065648.png&w=350&h=254',
        teamLogo: 'https://a.espncdn.com/i/teamlogos/nba/500/bos.png',
        sourceText: 'Datos vía NBA.com',
        stats: [
          { key: 'PTS', display: '28.2', percentile: 97 },
          { key: 'REB', display: '8.6', percentile: 90 },
          { key: 'AST', display: '5.6', percentile: 88 },
          { key: 'BLQ', display: '0.6', percentile: 67 },
          { key: 'ROB', display: '1.2', percentile: 83 },
          { key: 'TC', display: '60.4%', percentile: 78 },
          { key: '3P', display: '37.6%', percentile: 67 },
          { key: '3PA', display: '9.4', percentile: 98 },
          { key: 'FTM', display: '5.5', percentile: 96 },
          { key: 'PLUS_MINUS', display: '+10.6', percentile: 96 }
        ],
        recentGames: [
          { date: '11 Nov', opp: '@ MIL', isHome: false, result: 'W 113-107', min: 39, pts: 31, reb: 12, ast: 6, tpm: 4, tpa: 12, fgPct: '45.0%', plusMinus: +9 },
          { date: '09 Nov', opp: 'vs BKN', isHome: true, result: 'W 108-104', min: 41, pts: 33, reb: 9, ast: 6, tpm: 5, tpa: 13, fgPct: '48.0%', plusMinus: +12 },
          { date: '07 Nov', opp: 'vs GSW', isHome: true, result: 'L 112-118', min: 37, pts: 32, reb: 4, ast: 2, tpm: 5, tpa: 10, fgPct: '50.0%', plusMinus: -5 },
          { date: '05 Nov', opp: '@ ATL', isHome: false, result: 'W 123-93', min: 31, pts: 28, reb: 6, ast: 9, tpm: 6, tpa: 14, fgPct: '47.6%', plusMinus: +22 },
          { date: '03 Nov', opp: '@ CHA', isHome: false, result: 'W 113-103', min: 35, pts: 29, reb: 7, ast: 3, tpm: 3, tpa: 9, fgPct: '46.7%', plusMinus: +14 }
        ]
      },
      {
        id: '1966',
        espnId: '1966',
        firstName: 'LEBRON',
        lastName: 'JAMES',
        pos: 'F',
        secondaryPill: '24.3 PPG',
        age: 'Edad 41',
        height: '6\'9"',
        weight: '250 lbs',
        salary: '$48.7M',
        season: '2026-27',
        totalPlayers: 273,
        avatarBg: '#fef08a',
        headshot: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/1966.png&w=350&h=254',
        teamLogo: 'https://a.espncdn.com/i/teamlogos/nba/500/lal.png',
        sourceText: 'Datos vía NBA.com',
        stats: [
          { key: 'PTS', display: '24.3', percentile: 93 },
          { key: 'REB', display: '8.1', percentile: 88 },
          { key: 'AST', display: '9.4', percentile: 98 },
          { key: 'BLQ', display: '0.6', percentile: 67 },
          { key: 'ROB', display: '1.1', percentile: 78 },
          { key: 'TC', display: '51.8%', percentile: 30 },
          { key: '3P', display: '39.5%', percentile: 79 },
          { key: '3PA', display: '5.4', percentile: 75 },
          { key: 'FTM', display: '3.8', percentile: 88 },
          { key: 'PLUS_MINUS', display: '+5.4', percentile: 81 }
        ],
        recentGames: [
          { date: '11 Nov', opp: 'vs TOR', isHome: true, result: 'W 123-103', min: 33, pts: 19, reb: 10, ast: 16, tpm: 0, tpa: 3, fgPct: '42.9%', ft: '7-8', plusMinus: +13 },
          { date: '08 Nov', opp: 'vs PHI', isHome: true, result: 'W 116-106', min: 34, pts: 21, reb: 12, ast: 13, tpm: 2, tpa: 4, fgPct: '64.3%', ft: '1-1', plusMinus: +12 },
          { date: '06 Nov', opp: '@ MEM', isHome: false, result: 'L 114-131', min: 35, pts: 39, reb: 7, ast: 6, tpm: 6, tpa: 11, fgPct: '62.5%', ft: '3-4', plusMinus: -21 },
          { date: '04 Nov', opp: '@ DET', isHome: false, result: 'L 103-115', min: 40, pts: 20, reb: 8, ast: 11, tpm: 1, tpa: 2, fgPct: '43.8%', ft: '5-5', plusMinus: -16 },
          { date: '01 Nov', opp: '@ TOR', isHome: false, result: 'W 131-125', min: 36, pts: 27, reb: 6, ast: 10, tpm: 5, tpa: 8, fgPct: '52.9%', ft: '4-6', plusMinus: +11 }
        ]
      },
      {
        id: '4594268',
        espnId: '4594268',
        firstName: 'ANTHONY',
        lastName: 'EDWARDS',
        pos: 'G',
        secondaryPill: '28.1 PPG',
        age: 'Edad 25',
        height: '6\'4"',
        weight: '225 lbs',
        salary: '$42.2M',
        season: '2026-27',
        totalPlayers: 273,
        avatarBg: '#bae6fd',
        headshot: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/4594268.png&w=350&h=254',
        teamLogo: 'https://a.espncdn.com/i/teamlogos/nba/500/min.png',
        sourceText: 'Datos vía NBA.com',
        stats: [
          { key: 'PTS', display: '28.1', percentile: 97 },
          { key: 'REB', display: '5.4', percentile: 67 },
          { key: 'AST', display: '4.1', percentile: 78 },
          { key: 'BLQ', display: '0.6', percentile: 67 },
          { key: 'ROB', display: '1.3', percentile: 88 },
          { key: 'TC', display: '47.6%', percentile: 11 },
          { key: '3P', display: '41.8%', percentile: 89 },
          { key: '3PA', display: '10.6', percentile: 99 },
          { key: 'FTM', display: '4.4', percentile: 92 },
          { key: 'PLUS_MINUS', display: '+6.2', percentile: 84 }
        ],
        recentGames: [
          { date: '11 Nov', opp: 'vs MIA', isHome: true, result: 'L 94-95', min: 38, pts: 22, reb: 5, ast: 6, tpm: 4, tpa: 14, fgPct: '33.3%', ft: '2-2', plusMinus: +3 },
          { date: '08 Nov', opp: 'vs POR', isHome: true, result: 'W 127-102', min: 30, pts: 37, reb: 6, ast: 5, tpm: 9, tpa: 15, fgPct: '54.5%', ft: '4-4', plusMinus: +22 },
          { date: '07 Nov', opp: '@ CHI', isHome: false, result: 'W 135-119', min: 34, pts: 33, reb: 8, ast: 6, tpm: 5, tpa: 9, fgPct: '56.5%', ft: '2-2', plusMinus: +14 },
          { date: '04 Nov', opp: 'vs CHA', isHome: true, result: 'W 114-93', min: 31, pts: 21, reb: 5, ast: 2, tpm: 4, tpa: 8, fgPct: '50.0%', ft: '3-4', plusMinus: +19 },
          { date: '03 Nov', opp: '@ SAS', isHome: false, result: 'L 103-113', min: 33, pts: 21, reb: 5, ast: 2, tpm: 3, tpa: 9, fgPct: '43.8%', ft: '4-5', plusMinus: -12 }
        ]
      },
      {
        id: '3032977',
        espnId: '3032977',
        firstName: 'GIANNIS',
        lastName: 'ANTETOKOUNMPO',
        pos: 'F',
        secondaryPill: '31.6 PPG',
        age: 'Edad 31',
        height: '6\'11"',
        weight: '243 lbs',
        salary: '$48.8M',
        season: '2026-27',
        totalPlayers: 273,
        avatarBg: '#bbf7d0',
        headshot: 'https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/3032977.png&w=350&h=254',
        teamLogo: 'https://a.espncdn.com/i/teamlogos/nba/500/mil.png',
        sourceText: 'Datos vía NBA.com',
        stats: [
          { key: 'PTS', display: '31.6', percentile: 99 },
          { key: 'REB', display: '12.3', percentile: 99 },
          { key: 'AST', display: '6.1', percentile: 90 },
          { key: 'BLQ', display: '1.3', percentile: 92 },
          { key: 'ROB', display: '0.8', percentile: 53 },
          { key: 'TC', display: '61.2%', percentile: 81 },
          { key: '3P', display: '23.1%', percentile: 8 },
          { key: '3PA', display: '0.9', percentile: 12 },
          { key: 'FTM', display: '6.8', percentile: 99 },
          { key: 'PLUS_MINUS', display: '+4.9', percentile: 79 }
        ],
        recentGames: [
          { date: '11 Nov', opp: 'vs TOR', isHome: true, result: 'W 99-85', min: 33, pts: 23, reb: 4, ast: 7, tpm: 0, tpa: 1, fgPct: '75.0%', ft: '5-8', plusMinus: +18 },
          { date: '10 Nov', opp: 'vs BOS', isHome: true, result: 'L 107-113', min: 39, pts: 43, reb: 13, ast: 5, tpm: 1, tpa: 2, fgPct: '62.1%', ft: '6-10', plusMinus: -4 },
          { date: '08 Nov', opp: '@ NYK', isHome: false, result: 'L 94-116', min: 32, pts: 24, reb: 12, ast: 2, tpm: 0, tpa: 1, fgPct: '52.4%', ft: '2-6', plusMinus: -19 },
          { date: '07 Nov', opp: 'vs UTA', isHome: true, result: 'W 123-100', min: 30, pts: 31, reb: 16, ast: 2, tpm: 0, tpa: 0, fgPct: '52.4%', ft: '9-12', plusMinus: +24 },
          { date: '02 Nov', opp: 'vs CLE', isHome: true, result: 'L 113-114', min: 39, pts: 34, reb: 16, ast: 9, tpm: 0, tpa: 0, fgPct: '55.6%', ft: '4-7', plusMinus: +6 }
        ]
      }
    ];

    const TEAM_PASTEL_COLORS = {
      ATL: '#fecaca', BOS: '#bbf7d0', BKN: '#e2e8f0', CHA: '#bae6fd', CHI: '#fecdd3',
      CLE: '#fde68a', DAL: '#bfdbfe', DEN: '#fef08a', DET: '#bfdbfe', GS: '#fde68a',
      GSW: '#fde68a', HOU: '#fecaca', IND: '#fef08a', LAC: '#bfdbfe', LAL: '#fef08a',
      MEM: '#bae6fd', MIA: '#fecdd3', MIL: '#bbf7d0', MIN: '#bae6fd', NO: '#fde68a',
      NOP: '#fde68a', NY: '#fed7aa', NYK: '#fed7aa', OKC: '#bae6fd', ORL: '#bfdbfe',
      PHI: '#bfdbfe', PHX: '#fae1d3', POR: '#fecaca', SAC: '#e9d5ff', SA: '#e2e8f0',
      SAS: '#e2e8f0', TOR: '#fecaca', UTA: '#fef08a', WAS: '#bfdbfe'
    };

    /*************************************************************************
     * 3. STATE MANAGEMENT & LOCALSTORAGE RECENT HISTORY
     *************************************************************************/
    const RECENT_STORAGE_KEY = 'manzana_nba_recent_players_v2';
    const MAX_RECENT_PLAYERS = 10;

    let recentPlayersHistory = [];
    let currentCardData = JSON.parse(JSON.stringify(PRESET_PLAYERS[0]));
    let labelPrefixMode = 'Percentil'; // 'Puesto' or 'Percentil'

    let brandConfig = {
      pillBrand: 'Manzana\nNBA',
      logoTitle: 'MANZANA NBA',
      logoSubtitle: 'ESTADÍSTICAS · LESIONES',
      sourceSuffix: 'Datos: ESPN y NBA.com'
    };

    function loadRecentHistoryFromStorage() {
      try {
        const raw = localStorage.getItem(RECENT_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].stats) {
            recentPlayersHistory = parsed;
            return;
          }
        }
      } catch (e) {
        console.warn('Could not read localStorage history:', e);
      }
      // Primera visita (o historial vacío): no se muestra ningún jugador de ejemplo; se ve la pantalla de bienvenida
      recentPlayersHistory = [];
    }
    // Pantalla de bienvenida: se oculta apenas se carga cualquier jugador
    function exitWelcome() {
      if (!document.body.classList.contains('welcome')) return;
      document.body.classList.remove('welcome');
      [60, 350].forEach((ms) => setTimeout(() => { try { handleResponsiveCardScale(); } catch (e) { /* sin tarjeta aún */ } }, ms));
    }
    // El jugador que acabas de buscar va arriba (justo bajo los botones) y la Jornada queda debajo.
    // Al abrir la página, la Jornada va primero como siempre; al cerrar la tarjeta, vuelve a ese orden.
    function mzPlayerFirst(on) {
      const main = document.querySelector('body > main'), sec = document.getElementById('scoreboard-games-strip')?.closest('body > section');
      if (!main || !sec) return;
      const isFirst = !!(main.compareDocumentPosition(sec) & Node.DOCUMENT_POSITION_FOLLOWING);
      if (on && !isFirst) sec.before(main); else if (!on && isFirst) sec.after(main);
      document.body.classList.remove('mz-link');   // v217: el orden ya es el real (lo había adelantado el CSS)
      document.body.classList.toggle('mz-pf', !!on);
      try { mzCardTools(); } catch (e) { /* solo reordena botones */ }
      if (on) {
        const ci = document.getElementById('card-inj'), card = ci && !ci.hidden ? ci : document.getElementById('stat-card-capture'), r = card && card.getBoundingClientRect();
        if (r && (r.top < 0 || r.top > innerHeight * 0.6)) setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150);
      }
    }
    // v199: en el celular, cuando la jornada está arriba, los botones de la tarjeta (Destacado, Descargar, Percentil,
    // Logo, Editar, Enlace, Revisados recientemente) bajan junto con la tarjeta. Son los mismos elementos: solo cambian de lugar.
    const mzCtMq = window.matchMedia ? window.matchMedia('(max-width: 639px)') : null;
    let mzCtHome = null;   // dónde estaban en la cabecera, para devolverlos
    function mzCardTools() {
      const u = document.getElementById('util-btns'), r = document.getElementById('header-bottom-row'), main = document.querySelector('body > main');
      if (!u || !r || !main) return;
      if (!mzCtHome) mzCtHome = { u: [u.parentNode, u.nextSibling], r: [r.parentNode, r.nextSibling] };
      const abajo = !!(mzCtMq && mzCtMq.matches) && !document.body.classList.contains('mz-pf') && !document.body.classList.contains('welcome');
      let box = document.getElementById('mz-card-tools');
      if (abajo) {
        if (!box) { box = document.createElement('div'); box.id = 'mz-card-tools'; main.prepend(box); }
        if (u.parentNode !== box) { box.append(u, r); }
      } else if (u.parentNode !== mzCtHome.u[0]) {
        mzCtHome.u[0].insertBefore(u, mzCtHome.u[1] && mzCtHome.u[1].parentNode === mzCtHome.u[0] ? mzCtHome.u[1] : null);
        mzCtHome.r[0].insertBefore(r, mzCtHome.r[1] && mzCtHome.r[1].parentNode === mzCtHome.r[0] ? mzCtHome.r[1] : null);
        if (box) box.remove();
      }
    }
    // v284: menú «Más» de la tarjeta (celular). Se cierra al elegir una opción, al tocar fuera o con Escape.
    (function mzMas() {
      const b = document.getElementById('ub-mas-btn'), m = document.getElementById('ub-mas');
      if (!b || !m) return;
      const poner = (on) => { m.classList.toggle('abierto', on); b.setAttribute('aria-expanded', on ? 'true' : 'false'); };
      b.addEventListener('click', (e) => { e.stopPropagation(); const on = !m.classList.contains('abierto'); poner(on); if (on) { const f = [...m.children].find((x) => !x.hidden); f && f.focus && f.focus({ preventScroll: true }); } });
      m.addEventListener('click', (e) => { if (e.target.closest('#ub-mas > *')) setTimeout(() => poner(false), 0); });
      document.addEventListener('click', (e) => { if (m.classList.contains('abierto') && !m.contains(e.target) && e.target !== b) poner(false); });
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && m.classList.contains('abierto')) { poner(false); b.focus(); } });
    })();
    if (mzCtMq) { try { mzCtMq.addEventListener('change', () => { try { mzCardTools(); } catch (e) { /* nada */ } }); } catch (e) { /* navegador viejo */ } }
    // cualquier cambio de estado (tarjeta arriba, bienvenida) vuelve a ubicar los botones
    try { let mzCtPend = false; new MutationObserver(() => { if (mzCtPend) return; mzCtPend = true; requestAnimationFrame(() => { mzCtPend = false; try { mzCardTools(); } catch (e) { /* nada */ } }); }).observe(document.body, { attributes: true, attributeFilter: ['class'] }); } catch (e) { /* sin observador: quedan en la cabecera */ }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => { try { mzCardTools(); } catch (e) { /* nada */ } }); else { try { mzCardTools(); } catch (e) { /* nada */ } }
    // Cierra la tarjeta del jugador y vuelve al inicio. Queda guardado: al abrir de nuevo no reaparece sola.
    function mzCloseCard() {
      try { mzPlayerFirst(false); } catch (e) { /* no afecta al cierre */ }
      document.body.classList.add('welcome');
      try { mzCardTools(); } catch (e) { /* idem */ }
      try { localStorage.setItem('manzana_card_closed', '1'); } catch (e) { /* sin almacenamiento */ }
      try { if (location.search) history.replaceState(history.state, '', location.pathname); } catch (e) { /* idem */ }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function pickWelcomePlayer(id, name) {
      if (typeof loadLivePlayerFromESPN === 'function') loadLivePlayerFromESPN(String(id), { displayName: name });
    }

    function saveRecentHistoryToStorage() {
      try {
        localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(recentPlayersHistory));
      } catch (e) {
        console.warn('Could not save localStorage history:', e);
      }
    }

    function addPlayerToRecentHistory(playerCardObj) {
      if (!playerCardObj || !playerCardObj.firstName) return;
      try { localStorage.removeItem('manzana_card_closed'); } catch (e) { /* sin almacenamiento */ }
      exitWelcome();
      if (playerCardObj === currentCardData) mzSetPlayerUrl();   // la dirección queda con el enlace del jugador abierto
      const copy = JSON.parse(JSON.stringify(playerCardObj));
      copy.viewedAt = Date.now();

      recentPlayersHistory = recentPlayersHistory.filter(
        (item) => String(item.id) !== String(copy.id)
      );

      recentPlayersHistory.unshift(copy);

      if (recentPlayersHistory.length > MAX_RECENT_PLAYERS) {
        recentPlayersHistory = recentPlayersHistory.slice(0, MAX_RECENT_PLAYERS);
      }

      saveRecentHistoryToStorage();
      renderRecentPlayersBar();
    }

    /*************************************************************************
     * 4. COLOR & PERCENTILE ENGINE (HANDLES MISSING DATA CLEANLY)
     *************************************************************************/
    function normalCDF(x, mean, std) {
      const z = (x - mean) / std;
      const t = 1 / (1 + 0.2315419 * Math.abs(z));
      const d = 0.3989423 * Math.exp(-z * z / 2);
      const prob = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
      const cdf = z > 0 ? 1 - prob : prob;
      return Math.max(1, Math.min(99, Math.round(cdf * 100)));
    }

    function computePercentileFromValue(statKey, rawValueStr) {
      if (rawValueStr === null || rawValueStr === undefined) return null;
      const cleaned = String(rawValueStr).trim();
      if (cleaned === '' || cleaned === '—' || cleaned === '-') return null;
      const dist = STAT_DISTRIBUTIONS[statKey];
      if (!dist) return null;
      const num = parseFloat(cleaned.replace('%', '').replace('+', ''));
      if (isNaN(num)) return null;
      return normalCDF(num, dist.mean, dist.std);
    }

    /*************************************************************************
     * 5. RENDERING THE STAT CARD
     *************************************************************************/
    // ===== Diseño v2: niveles de color y textos en español =====
    // Color según el percentil: único lugar con los cortes (25 / 50 / 75). «Élite» (90+) es etiqueta, no otro color.
    const PCT_COLORES = ['#E5484D', '#F59E1B', '#F2C94C', '#2FB86B'];   // rojo, naranja, amarillo, verde
    function colorPercentil(pct) {
      const i = pct >= 75 ? 3 : pct >= 50 ? 2 : pct >= 25 ? 1 : 0;
      return { i, color: PCT_COLORES[i], texto: i ? '#050506' : '#fff' };
    }
    function esElite(pct) { return pct >= 90; }
    const mzPctDe = (p, k) => { const o = p?.stats?.[k]; return o && typeof o.pct === 'number' ? o.pct : null; };

    // v238: barra de percentil única (tarjeta, «Anoche» e imagen para redes): la escala completa en tono suave,
    // el tramo del jugador encendido y una marca blanca justo en su percentil
    function mzBarra(p, cls) {
      const lvl = p == null ? -1 : colorPercentil(p).i;
      let h = '';
      for (let t = 0; t < 4; t++) h += '<i class="' + (t === lvl ? 'on' : '') + '" style="--c:' + PCT_COLORES[t] + '"></i>';
      if (p != null) h += '<em style="left:' + Math.max(1, Math.min(99, p)) + '%"></em>';
      return '<div class="mzpb ' + (cls || '') + '" aria-hidden="true">' + h + '</div>';
    }
    // Accesos rápidos de Inicio
    // v211: «Crear» del aviso de Inicio: abre el buscador listo para elegir jugador (con Populares)
    function mzTarjeta() {
      const inp = document.getElementById('player-search-input');
      if (!inp) return;
      inp.placeholder = 'Elige un jugador';
      // Sin animación: al desplazarse, la página cierra la lista de Populares (y el mismo toque también),
      // así que primero se sube y después se enfoca
      const r = inp.getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) inp.scrollIntoView({ block: 'center' });
      setTimeout(() => { inp.focus(); inp.dispatchEvent(new Event('focus')); }, 150);
    }
    function mzQuick(k) {
      mzUso({ anl: 'analizador', cmp: 'comparador', pos: 'posiciones', hot: 'calientes' }[k]);
      if (k === 'anl') {
        const anl = document.getElementById('apply-pick-to-card-btn')?.closest('.rounded-2xl');
        if (!document.body.classList.contains('welcome') && anl && anl.offsetParent) { anl.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
        const inp = document.getElementById('player-search-input');
        if (inp) { inp.scrollIntoView({ behavior: 'smooth', block: 'center' }); inp.placeholder = 'Busca un jugador para analizar sus últimos partidos'; inp.focus(); }
        return;
      }
      openManzanaHub('lead');
      mzSetLeadView(k);
    }
    const STAT_LABELS_ES = { PTS: 'Puntos', REB: 'Rebotes', AST: 'Asistencias', BLQ: 'Bloqueos', ROB: 'Robos', TC: 'Tiros de campo', '3P': 'Triples (%)', '3PA': 'Triples intentados', FTM: 'Libres convertidos', PLUS_MINUS: '+/- en cancha' };
    // v292: jugadores que ESPN registra con una posición que no es la que juegan (Wembanyama: ESPN «F», juega de pívot).
    // Misma lista en bot/sin-el.mjs (defensa por posición). Se agregan por id de ESPN.
    const MZ_POS_FIJA = { '5104157': 'C' };
    const POS_ES = { G: 'Guardia', F: 'Alero', C: 'Pívot', PG: 'Base', SG: 'Escolta', SF: 'Alero', PF: 'Ala-pívot' };
    function fmtPos(v) { const s = String(v || '').trim(); return POS_ES[s.toUpperCase()] || s || '—'; }
    function fmtPpg(v) { const s = String(v || '').trim(); return s ? s.replace(/\s*PPG/i, ' pts por partido') : '—'; }
    function fmtAge(v) { const m = String(v || '').match(/(\d+)/); return m ? m[1] + ' años' : (v || '—'); }
    function fmtHeight(v) { const m = String(v || '').match(/(\d+)\s*'\s*(\d+)/); if (!m) return v || '—'; return (((+m[1]) * 12 + (+m[2])) * 0.0254).toFixed(2) + ' m'; }
    function fmtWeight(v) { const m = String(v || '').match(/(\d+)\s*lbs?/i); return m ? Math.round(+m[1] * 0.4536) + ' kg' : (v || '—'); }
    function fmtExp(v) { const s = String(v || '').trim(); const m = s.match(/Exp:?\s*(\d+)/i); if (m) return m[1] + '.ª temporada'; if (/rookie/i.test(s)) return 'Novato'; return s || '—'; }

    // ===== Percentiles reales (NBA.com vía datos_nba.json) =====
    const NBA_KEY = { PTS: 'PTS', REB: 'REB', AST: 'AST', BLQ: 'BLK', ROB: 'STL', TC: 'FG_PCT', '3P': 'FG3_PCT', '3PA': 'FG3A', FTM: 'FTM', PLUS_MINUS: 'PLUS_MINUS' };
    function currentNbaPlayer() {
      return getNbaPlayer(`${currentCardData.firstName || ''} ${currentCardData.lastName || ''}`);
    }
    // Devuelve copia del stat con el percentil real; si el jugador casi no tira (percentaje), marca _few
    function withRealPercentile(statItem) {
      const p = currentNbaPlayer();
      const k = NBA_KEY[statItem.key];
      const e = p && p.stats && k ? p.stats[k] : null;
      if (!e || e.pct === undefined) return statItem;
      if (e.pct === null) return Object.assign({}, statItem, { percentile: null, _few: true });
      // El numero mostrado puede venir de ESPN (en vivo) y el JSON de NBA.com se actualiza 1 vez al dia:
      // el percentil se calcula sobre el numero que se ve, para que siempre sea coherente.
      const shown = parseFloat(String(statItem.display == null ? '' : statItem.display).replace('+', '').replace(',', '.'));
      if (isFinite(shown) && NBA_POOL_LIST.length > 50) {
        const vals = [];
        NBA_POOL_LIST.forEach((x) => {
          const s = x.stats && x.stats[k];
          if (s && s.pct !== null && s.pct !== undefined && isFinite(Number(s.valor))) vals.push(Number(s.valor));
        });
        if (vals.length > 50) {
          const pct = Math.round(100 * vals.filter((v) => v <= shown + 1e-9).length / vals.length);
          return Object.assign({}, statItem, { percentile: pct });
        }
      }
      return Object.assign({}, statItem, { percentile: e.pct });
    }
    function poolSize() {
      return (NBA_POOL && currentNbaPlayer()) ? NBA_POOL : (currentCardData.totalPlayers || 273);
    }

    // ===== v262: Totales de la temporada (ESPN /stats) con el puesto entre los jugadores comparados =====
    const MZ_TOT = { modo: 'prom', c: {} };
    function mzTotDatos(id) {
      if (MZ_TOT.c[id]) return MZ_TOT.c[id];
      const p = fetch(`https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${id}/stats?_cb=${Math.floor(Date.now() / 600000)}`)
        .then((r) => (r.ok ? r.json() : null)).then((d) => {
          const cats = (d && d.categories) || [];
          const cat = (n) => cats.find((c) => c.name === n);
          const tot = cat('totals'), avg = cat('averages'), misc = cat('miscellaneous');
          if (!tot || !avg || !(tot.statistics || []).length) return null;
          const anio = Math.max(...tot.statistics.map((s) => s.season?.year || 0));
          // Filas de esta temporada. v264: si cambió de equipo, ESPN manda una por equipo y otra con el total
          // («2026-27 Totals», sin equipo): se usa solo la del total (antes se sumaban todas y salía el doble)
          const filas = (c) => { const xs = ((c && c.statistics) || []).filter((s) => s.season?.year === anio), t = xs.filter((s) => !s.teamId); return t.length ? t : xs; };
          const col = (c, lab) => c.labels.indexOf(lab);
          const num = (v) => { const n = parseFloat(String(v).replace(/,/g, '')); return isFinite(n) ? n : 0; };
          const made = (v) => num(String(v).split('-')[0]), att = (v) => num(String(v).split('-')[1]);
          const o = { anio, temporada: filas(tot)[0]?.season?.displayName || '', PTS: 0, REB: 0, AST: 0, BLK: 0, STL: 0, FG3M: 0, FG3A: 0, FTM: 0, GP: 0, MIN: 0, DD2: 0, TD3: 0 };
          filas(tot).forEach((f) => {
            const g = (lab) => f.stats[col(tot, lab)];
            o.PTS += num(g('PTS')); o.REB += num(g('REB')); o.AST += num(g('AST')); o.BLK += num(g('BLK')); o.STL += num(g('STL'));
            o.FG3M += made(g('3PT')); o.FG3A += att(g('3PT')); o.FTM += made(g('FT'));
          });
          filas(avg).forEach((f) => { const gp = num(f.stats[col(avg, 'GP')]); o.GP += gp; o.MIN += gp * num(f.stats[col(avg, 'MIN')]); });
          if (misc) filas(misc).forEach((f) => { o.DD2 += num(f.stats[col(misc, 'DD2')]); o.TD3 += num(f.stats[col(misc, 'TD3')]); });
          o.MIN = Math.round(o.MIN);
          return o.GP > 0 ? o : null;
        }).catch(() => null);
      MZ_TOT.c[id] = p;
      p.then((v) => { if (!v && MZ_TOT.c[id] === p) delete MZ_TOT.c[id]; });
      return p;
    }
    // Total aproximado de otro jugador con sus promedios de NBA.com (promedio × partidos)
    const MZ_TOT_K = [
      ['PTS', 'Puntos', (x) => x.stats?.PTS?.valor * x.pj],
      ['REB', 'Rebotes', (x) => x.stats?.REB?.valor * x.pj],
      ['AST', 'Asistencias', (x) => x.stats?.AST?.valor * x.pj],
      ['BLK', 'Bloqueos', (x) => x.stats?.BLK?.valor * x.pj],
      ['STL', 'Robos', (x) => x.stats?.STL?.valor * x.pj],
      ['MIN', 'Minutos', (x) => x.min * x.pj],
      ['FG3M', 'Triples anotados', (x) => x.stats?.FG3A?.valor * (x.stats?.FG3_PCT?.valor || 0) / 100 * x.pj],
      ['FG3A', 'Triples intentados', (x) => x.stats?.FG3A?.valor * x.pj],
      ['FTM', 'Libres convertidos', (x) => x.stats?.FTM?.valor * x.pj],
      ['PM', '+/- en cancha', (x) => x.stats?.PLUS_MINUS?.valor * x.pj]
    ];
    function mzTotPuesto(i, val) {
      const yo = currentNbaPlayer(), f = MZ_TOT_K[i][2];
      const vals = (NBA_POOL_LIST || []).filter((x) => x !== yo).map(f).filter((v) => isFinite(v));
      if (vals.length < 50) return null;
      const puesto = 1 + vals.filter((v) => v > val + 0.5).length, n = vals.length + 1;
      return { puesto, n, pct: Math.max(1, Math.min(99, Math.round(100 * (n - puesto) / (n - 1)))) };
    }
    function mzTotModo(m) {
      if (m === 'tot') mzUso('totales');
      MZ_TOT.modo = m === 'tot' ? 'tot' : 'prom';
      document.querySelectorAll('.mc-modo button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === MZ_TOT.modo)));
      if (MZ_TOT.modo === 'prom') { renderCard(); return; }
      mzTotPintar();
    }
    async function mzTotPintar() {
      document.querySelectorAll('.mc-modo button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.m === MZ_TOT.modo)));
      const notaEl = document.querySelector('#stat-card-capture .mc-note span');
      if (notaEl && !notaEl.dataset.prom) notaEl.dataset.prom = notaEl.textContent;
      if (MZ_TOT.modo !== 'tot') { if (notaEl) notaEl.textContent = notaEl.dataset.prom; return; }
      const id = String(currentCardData?.id || ''), grid = document.getElementById('stats-grid-container');
      if (!id || !grid) return;
      const d = await mzTotDatos(id);
      if (MZ_TOT.modo !== 'tot' || String(currentCardData?.id || '') !== id) return;
      const sub = document.getElementById('card-comparison-subtitle'), nota = document.querySelector('#stat-card-capture .mc-note span');
      if (!d) { if (sub) sub.textContent = 'Totales no disponibles ahora'; return; }
      const pmProm = parseFloat(String((currentCardData.stats || []).find((s) => s.key === 'PLUS_MINUS')?.display || '').replace('+', '').replace(',', '.'));
      const val = { PTS: d.PTS, REB: d.REB, AST: d.AST, BLK: d.BLK, STL: d.STL, MIN: d.MIN, FG3M: d.FG3M, FG3A: d.FG3A, FTM: d.FTM, PM: isFinite(pmProm) ? Math.round(pmProm * d.GP) : null };
      const fmt = (v) => Math.round(v).toLocaleString('es-CL');
      let n = 0;
      grid.innerHTML = MZ_TOT_K.map(([k, lab], i) => {
        const v = val[k], r = v == null ? null : mzTotPuesto(i, v); if (r) n = r.n;
        const lvl = r ? colorPercentil(r.pct) : null;
        const txt = v == null ? '—' : (k === 'PM' && v > 0 ? '+' : '') + fmt(v) + (k === 'FG3M' ? `<span class="mc-de">de ${fmt(d.FG3A)}</span>` : '');
        return `<div class="mc-tile${r && r.puesto <= 10 ? ' elite' : ''}" tabindex="0" aria-label="${lab}: ${v == null ? 'sin dato' : fmt(v)}${r ? `, puesto ${r.puesto} de ${r.n}` : ''}">
          <div class="mc-val ${String(v == null ? '' : fmt(v)).length >= 5 ? 'long' : ''}">${txt}</div>
          <div class="mc-lab">${lab}</div>
          ${mzBarra(r ? r.pct : null, 'mc-track')}
          <div class="mc-chip" style="background:${lvl ? lvl.color : '#1E1E1E'};color:${lvl ? lvl.texto : '#93A1BC'}">${r ? `Puesto <b>${r.puesto}</b>` : 'Sin dato'}</div></div>`;
      }).join('');
      if (sub) sub.textContent = `Suma de ${d.GP} partidos${d.DD2 ? ` · ${d.DD2} ${d.DD2 === 1 ? 'doble‑doble' : 'dobles‑dobles'}` : ''}${d.TD3 ? ` · ${d.TD3} ${d.TD3 === 1 ? 'triple‑doble' : 'triples‑dobles'}` : ''}`;
      if (nota) nota.textContent = `Puesto 1 = el que más acumula entre los ${n || poolSize()} jugadores comparados.`;
    }

    function renderCard() {
      try { if (window.mzShareReset) window.mzShareReset(); } catch (e) { /* idem */ }
      try { mzCardInjYa(); } catch (e) { /* la franja de lesión no afecta a la tarjeta */ }
      setTimeout(() => { try { mzCardInj(); } catch (e) { /* la franja de lesión no afecta a la tarjeta */ } }, 0);
      // Avatar & Team Logo
      document.getElementById('card-avatar-bg').style.backgroundColor = currentCardData.avatarBg || '#fae1d3';

      const playerImg = document.getElementById('card-player-img');
      // En la bienvenida la tarjeta está oculta: sus imágenes esperan (lazy). Con una tarjeta a la vista, se cargan al tiro (también para exportar)
      if (!document.body.classList.contains('welcome')) ['card-player-img', 'card-team-logo', 'kalshi-team-logo'].forEach((id) => { const im = document.getElementById(id); if (im) im.loading = 'eager'; });
      playerImg.onerror = function () {
        this.onerror = null;
        this.src = `https://placehold.co/300x300/fae1d3/1e293b?text=${encodeURIComponent(currentCardData.firstName.charAt(0) + currentCardData.lastName.charAt(0))}`;
      };
      playerImg.src = currentCardData.headshot;

      const teamLogoImg = document.getElementById('card-team-logo');
      const kalshiLogoImg = document.getElementById('kalshi-team-logo');
      const fallbackLogo = 'https://a.espncdn.com/i/teamlogos/nba/500/nba.png';
      teamLogoImg.onerror = function () { this.onerror = null; this.src = fallbackLogo; };
      kalshiLogoImg.onerror = function () { this.onerror = null; this.src = fallbackLogo; };
      teamLogoImg.src = currentCardData.teamLogo || fallbackLogo;
      kalshiLogoImg.src = currentCardData.teamLogo || fallbackLogo;
      // v266: agente libre: logo de la NBA en vez del de su último equipo
      if (currentCardData.libre) { teamLogoImg.src = fallbackLogo; kalshiLogoImg.src = fallbackLogo; }

      // Dynamic Font Size for Long Names
      const firstNameEl = document.getElementById('card-first-name');
      const lastNameEl = document.getElementById('card-last-name');
      firstNameEl.textContent = currentCardData.firstName;
      lastNameEl.textContent = currentCardData.lastName;

      const maxLen = Math.max(currentCardData.firstName.length, currentCardData.lastName.length);
      lastNameEl.style.fontSize = maxLen > 14 ? '27px' : maxLen > 10 ? '34px' : '40px';

      // 6 Bio Pills
      document.getElementById('pill-pos').textContent = fmtPos(currentCardData.pos);
      document.getElementById('pill-secondary').textContent = currentCardData.libre
        ? `Sin equipo${currentCardData.ultimoEquipo ? ` · último: ${currentCardData.ultimoEquipo}` : ''}` : fmtPpg(currentCardData.secondaryPill);
      document.getElementById('pill-age').textContent = fmtAge(currentCardData.age);
      document.getElementById('pill-height').textContent = fmtHeight(currentCardData.height);
      document.getElementById('pill-weight').textContent = fmtWeight(currentCardData.weight);
      document.getElementById('pill-salary').textContent = fmtExp(currentCardData.salary);

      // Subheader
      document.getElementById('card-season-label').textContent = currentCardData.season || '2026-27';
      document.getElementById('card-comparison-subtitle').textContent =
        `Promedios por partido, comparados con ${poolSize()} jugadores`;

      // Footer & Branding
      document.getElementById('card-source-label').textContent =
        currentCardData.sourceText ? String(currentCardData.sourceText).replace(/Datos vía\s*/i, 'Datos: ') : brandConfig.sourceSuffix;
      // v292: si alguien cambió cifras o partidos a mano, la tarjeta (y la imagen descargada) lo dice: nadie puede hacer pasar
      // datos inventados como oficiales de Manzana NBA
      { const cap = document.getElementById('stat-card-capture'); let ed = document.getElementById('mc-editada');
        if (currentCardData.editada) {
          if (!ed && cap) { ed = document.createElement('div'); ed.id = 'mc-editada'; ed.className = 'mc-editada'; cap.appendChild(ed); }
          if (ed) ed.textContent = '✎ Tarjeta editada a mano: algunas cifras no son los datos oficiales de ESPN y NBA.com';
        } else if (ed) ed.remove(); }

      const pillBrandEl = document.getElementById('card-pill-brand');
      if (pillBrandEl) {
        pillBrandEl.innerHTML = (brandConfig.pillBrand || 'Manzana\nNBA').replace('\n', '<br/>');
      }

      document.getElementById('card-logo-title').textContent = brandConfig.logoTitle;
      document.getElementById('card-logo-subtitle').textContent = brandConfig.logoSubtitle;

      const customTip = currentCardData.customTipText;
      const pickPill = document.getElementById('card-pick-pill');
      if (customTip && String(customTip).trim().length > 0) {
        document.getElementById('kalshi-playoff-text').innerHTML = `<small>Dato Manzana NBA</small><strong>${String(customTip)}</strong>`;
        pickPill.classList.remove('hidden');
      } else {
        pickPill.classList.add('hidden');
      }

      // Render 10 Stat Tiles
      const gridContainer = document.getElementById('stats-grid-container');
      gridContainer.innerHTML = '';

      const pctsNota = [];
      currentCardData.stats.forEach((statItemRaw, idx) => {
        const statItem = withRealPercentile(statItemRaw);
        const fewShots = statItem._few === true;
        const dist = STAT_DISTRIBUTIONS[statItem.key] || STAT_DISTRIBUTIONS.PTS;
        const hasValidData =
          statItem.display !== null &&
          statItem.display !== undefined &&
          String(statItem.display).trim() !== '' &&
          String(statItem.display).trim() !== '—' &&
          statItem.percentile !== null &&
          statItem.percentile !== undefined &&
          !isNaN(statItem.percentile);

        const pct = hasValidData ? Math.max(1, Math.min(99, Math.round(statItem.percentile))) : null;
        const lvl = hasValidData ? colorPercentil(pct) : null;
        const labelText = STAT_LABELS_ES[statItem.key] || String(dist.label).replace('\n', ' ');
        const displayValText = (hasValidData || fewShots) ? statItem.display : '—';
        const bannerText = hasValidData
          ? (labelPrefixMode === 'Puesto' ? `Puesto <b>${pct}.°</b>` : `Percentil <b>${pct}</b>`)
          : (fewShots ? 'Pocos tiros' : 'Sin dato');

        const cardEl = document.createElement('div');
        cardEl.className = 'mc-tile' + (hasValidData && labelPrefixMode !== 'Puesto' && esElite(pct) ? ' elite' : '');
        cardEl.title = hasValidData
          ? 'Clic para editar esta estadística'
          : 'Dato no reportado por ESPN · Haz clic para ingresarlo manualmente';
        cardEl.onclick = () => openEditorModal(idx);
        // Accesibilidad: el lector de pantalla lee la estadística completa y se puede abrir con el teclado
        cardEl.tabIndex = 0; cardEl.setAttribute('role', 'button');
        cardEl.setAttribute('aria-label', hasValidData
          ? `${labelText}: ${displayValText}. ${labelPrefixMode === 'Puesto' ? `Puesto ${pct}` : `Percentil ${pct}: supera al ${pct} % de los jugadores de la liga`}. Toca para editar`
          : `${labelText}: ${fewShots ? displayValText + ', pocos tiros para calcular el percentil' : 'dato no disponible'}. Toca para editar`);
        cardEl.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openEditorModal(idx); } };
        cardEl.innerHTML = `
          <div class="mc-val ${(hasValidData || fewShots) ? '' : 'nodata'} ${String(displayValText).length >= 6 ? 'long' : ''}">${displayValText}</div>
          <div class="mc-lab">${labelText}</div>
          ${mzBarra(hasValidData ? pct : null, 'mc-track')}
          <div class="mc-chip" style="background:${lvl ? lvl.color : '#1E1E1E'};color:${lvl ? lvl.texto : '#93A1BC'}">${bannerText}</div>
        `;

        gridContainer.appendChild(cardEl);
        if (hasValidData && labelPrefixMode !== 'Puesto') pctsNota.push(pct);
      });
      // v291: la nota usa un percentil que sí está en la tarjeta (antes siempre decía 79, aunque ninguna casilla lo tuviera)
      try {
        const notaEl = document.querySelector('#stat-card-capture .mc-note span');
        if (notaEl) {
          const ej = pctsNota.length ? pctsNota.slice().sort((x, y) => Math.abs(x - 75) - Math.abs(y - 75))[0] : null;
          const txt = labelPrefixMode === 'Puesto' ? 'Puesto 1.° = el mejor de la liga en esa estadística.'
            : ej ? `Percentil ${ej} = mejor que el ${ej} % de los jugadores en esa estadística.` : 'Percentil = cuántos jugadores de la liga supera, en %, en esa estadística.';
          notaEl.textContent = txt; notaEl.dataset.prom = txt;
        }
      } catch (e) { /* la nota no debe romper la tarjeta */ }

      // v262: vista de totales de la temporada (si está elegida)
      mzTotPintar();
      // Render embedded Last 5 Games inside the card (if toggled) and Right Column Game Log Suite
      renderEmbeddedCardGameLog();
      renderGameLogSuite();
      maybeRefreshLiveLineOnPlayerChange();
      setTimeout(handleResponsiveCardScale, 20);
    }

    /*************************************************************************
     * 5B. GAME LOG, SPLITS Y ANALISIS DE RENDIMIENTO
     *************************************************************************/
    function ensureRecentGamesArray() {
      if (!Array.isArray(currentCardData.recentGames)) {
        currentCardData.recentGames = [];
      }
      return currentCardData.recentGames;
    }

    const PROP_LABELS = {
      PTS: 'PTS', REB: 'REB', AST: 'AST', PRA: 'PRA', PR: 'P+R', PA: 'P+A', RA: 'R+A',
      TPM: '3PM', STL: 'STL', BLK: 'BLK', STK: 'STL+BLK', MIN: 'MIN', TOV: 'PÉRD'
    };

    // true solo si ESPN (o el usuario) entregó un número real para ese partido
    function hasDefensiveStat(game, key) {
      if (!game) return false;
      const v = game[key];
      return v !== undefined && v !== null && v !== '' && !isNaN(Number(v));
    }

    // Promedio de una stat ignorando partidos sin dato (NaN si no hay ninguno)
    function avgDefFromGames(games, key) {
      const valid = (games || []).filter((g) => hasDefensiveStat(g, key));
      if (!valid.length) return NaN;
      return valid.reduce((acc, g) => acc + Number(g[key]), 0) / valid.length;
    }

    // TC% de un grupo de partidos: suma de convertidos / suma de intentados.
    // Si algun partido no trae tiros (ej. editado a mano), usa el promedio de los % disponibles.
    function aggFgPct(games) {
      let made = 0, att = 0, allHaveShots = true;
      const pcts = [];
      (games || []).forEach((g) => {
        const hasShots = g.fgm !== null && g.fgm !== undefined && g.fga !== null && g.fga !== undefined
          && !isNaN(Number(g.fgm)) && !isNaN(Number(g.fga));
        if (hasShots) { made += Number(g.fgm); att += Number(g.fga); } else { allHaveShots = false; }
        const p = parseFloat(String(g.fgPct || '').replace('%', ''));
        if (!isNaN(p)) pcts.push(p);
      });
      if (allHaveShots && att > 0) return `${((made / att) * 100).toFixed(1)}%`;
      if (pcts.length) return `${(pcts.reduce((a, b) => a + b, 0) / pcts.length).toFixed(1)}%`;
      return '—';
    }

    // ---- Datos oficiales de NBA.com (datos_nba.json, generado con nba_api) ----
    // Si el archivo no existe, la pagina sigue funcionando solo con ESPN.
    function nbaNorm(s) {
      return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    }
    const NBA_INDEX = {};
    let NBA_POOL = null;
    let NBA_TEMPORADA = null;
    let NBA_POOL_LIST = [];
    // Fuente principal: GitHub (se actualiza solo cada dia, sin gastar publicaciones de Netlify).
    // Respaldo: el datos_nba.json publicado junto a la pagina.
    const NBA_DATA_URL = 'https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-datos/main/datos_nba.json';
    function fetchNbaData() {
      const tryUrl = (u) => fetch(u)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => (d && Array.isArray(d.jugadores) ? d : null))
        .catch(() => null);
      const bucket = Math.floor(Date.now() / 300000); // GitHub cachea ~5 min
      return tryUrl(`${NBA_DATA_URL}?v=${bucket}`).then((d) => d || tryUrl(`datos_nba.json?_cb=${Date.now()}`));
    }
    function setDataFreshness(iso) {
      const el = document.getElementById('data-freshness');
      const t = iso ? new Date(iso) : null;
      if (!el || !t || isNaN(t.getTime())) return;
      const txt = t.toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      const old = (Date.now() - t.getTime()) / 36e5 > 36;
      el.innerHTML = `Datos actualizados: <b>${txt}</b>` + (old ? ' <span class="text-amber-400">· datos con más de un día</span>' : '');
      mzFreshT = t; mzFreshPaint();
    }
    let mzFreshT = null;
    function mzHace(t) {
      const m = Math.max(0, Math.round((Date.now() - t.getTime()) / 60000));
      if (m < 1) return 'recién';
      if (m < 60) return `hace ${m} min`;
      const h = Math.round(m / 60);
      if (h < 24) return `hace ${h} h`;
      return t.toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    }
    function mzFreshPaint() {
      const tbd = document.getElementById('tb-data-txt');
      if (!tbd || !mzFreshT) return;
      const abs = mzFreshT.toLocaleString('es-CL', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
      tbd.innerHTML = `Estadísticas de temporada: <b>${mzHace(mzFreshT)}</b>`;
      tbd.parentElement.title = `Estadísticas de la temporada actualizadas el ${abs}`;
    }
    setInterval(() => { try { mzFreshPaint(); } catch (e) { /* nada */ } }, 60000);
    // Carrera al MVP: los 6 mejores según un índice propio (producción + impacto en el marcador)
    function mzMvpRank(n) {
      const J = Object.values(NBA_INDEX);
      const maxPj = J.reduce((m, p) => Math.max(m, p.pj || 0), 0);
      const v = (p, k) => Number(p.stats?.[k]?.valor) || 0;
      const seen = new Set();
      return J.filter((p) => (p.pj || 0) >= maxPj * 0.6 && (p.min || 0) >= 28 && !seen.has(p.nombre) && seen.add(p.nombre))
        .map((p) => ({ p, s: v(p, 'PTS') + 1.2 * v(p, 'REB') + 1.5 * v(p, 'AST') + 2 * (v(p, 'STL') + v(p, 'BLK')) + 0.6 * v(p, 'PLUS_MINUS') }))
        .sort((a, b) => b.s - a.s).slice(0, n).map((x) => x.p);
    }
    function mzEspnId(name) {
      let c = {}; try { c = JSON.parse(localStorage.getItem('mzIdCache') || '{}'); } catch (e) { /* sin almacenamiento */ }
      const k = nbaNorm(name);
      if (c[k] && c[k].d > Date.now() - 30 * 864e5) return Promise.resolve(c[k].id);
      return fetch(`https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(name)}&limit=5&type=player&sport=basketball&league=nba`)
        .then((r) => (r.ok ? r.json() : null)).then((d) => {
          const it = (d?.items || []).find((x) => nbaNorm(x.displayName) === k);
          if (it?.id) { c[k] = { id: String(it.id), d: Date.now() }; try { localStorage.setItem('mzIdCache', JSON.stringify(c)); } catch (e) { /* sin almacenamiento */ } }
          return it?.id ? String(it.id) : null;
        }).catch(() => null);
    }
    async function mzMvpRace() {
      const box = document.querySelector('#welcome-panel .wl-chips');
      if (!box) return;
      const top = mzMvpRank(6);
      if (top.length < 6) return;
      const seed = {};
      box.querySelectorAll('.wlp').forEach((b) => { const m = (b.getAttribute('onclick') || '').match(/'(\d+)','([^']+)'/); if (m) seed[nbaNorm(m[2])] = m[1]; });
      const ids = await Promise.all(top.map((p) => seed[nbaNorm(p.nombre)] || mzEspnId(p.nombre)));
      if (ids.some((x) => !x)) return; // si falta alguno, quedan los jugadores populares
      const f1 = (p, k) => { const x = Number(p.stats?.[k]?.valor); return isNaN(x) ? '–' : x.toFixed(1); };
      box.innerHTML = top.map((p, i) => {
        const parts = p.nombre.split(' '), c = ttColor(p.equipo);
        const last = parts.slice(1).join(' ') || p.nombre;
        return `<button type="button" class="wlp" data-tm="${bxEsc(p.equipo)}" style="--tcx:${mlMix(c, 92, '#101010')};--tcx2:${mlMix(c, 45, '#101010')}" onclick="pickWelcomePlayer('${ids[i]}','${bxEsc(p.nombre).replace(/'/g, '&#39;')}')">${mzWmSm(p.equipo, 'wlp-wm', 160)}<span class="wlp-rk">${i + 1}</span><img class="wlp-ph" src="https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${ids[i]}.png&w=110&h=80" alt="" loading="lazy" onerror="this.onerror=null;this.src='https://a.espncdn.com/i/headshots/nba/players/full/${ids[i]}.png'"><span class="wlp-n"><small>${bxEsc(parts[0])}</small><b>${bxEsc(last)}</b><em title="Puntos / rebotes / asistencias por partido">${['PTS', 'REB', 'AST'].map((k) => `<span class="st"><i>${f1(p, k)}</i><u>${k}</u></span>`).join('')}</em></span></button>`;
      }).join('');
      document.getElementById('welcome-panel')?.classList.add('mvp');
      try { mzFitNames(); } catch (e) { /* solo ajusta el tamaño de los nombres */ }
    }
    const nbaDataReady = fetchNbaData()
      .then((d) => {
        if (d && Array.isArray(d.jugadores)) {
          setDataFreshness(d.actualizado);
          NBA_TEMPORADA = d.temporada || null;
          d.jugadores.forEach((p) => { NBA_INDEX[nbaNorm(p.nombre)] = p; });
          NBA_POOL = d.pool || null;
          const maxPj = d.jugadores.reduce((m, p) => Math.max(m, p.pj || 0), 0);
          NBA_POOL_LIST = d.jugadores.filter((p) => (p.pj || 0) >= Math.max(3, maxPj * 0.3) && (p.min || 0) >= 15);
          window.NBA_ACTUALIZADO = d.actualizado || null;
          window.NBA_MIN_PJ = Math.ceil(Math.max(3, maxPj * 0.3));
          try { renderCard(); } catch (e) { console.warn('re-render tras cargar datos NBA:', e); }
          setTimeout(() => { mzMvpRace().catch(() => {}); }, 0);
        }
      })
      .catch(() => {});
    // Apodos o nombres cortos que usan los reportes -> nombre oficial de NBA.com (en minúsculas, sin acentos). Se pueden agregar más líneas.
    const NBA_NICK = {
      'deuce mcbride': 'miles mcbride', 'moe wagner': 'moritz wagner', 'mo wagner': 'moritz wagner', 'bub carrington': 'carlton carrington',
      'bones hyland': 'nahshon hyland', 'herb jones': 'herbert jones', 'nic claxton': 'nicolas claxton', 'cam thomas': 'cameron thomas',
      'cam johnson': 'cameron johnson', 'kj martin': 'kenyon martin jr', 'ronald holland': 'ron holland', 'ron holland ii': 'ron holland',
      'nick smith': 'nick smith jr', 'wendell moore': 'wendell moore jr', 'jabari smith': 'jabari smith jr', 'trey jemison': 'trey jemison iii'
    };
    // Clave sin espacios ni sufijos (Jr., II, III...) para encontrar "PJ Washington" = "P.J. Washington", "GG Jackson" = "GG Jackson II"
    const nbaSqKey = (n) => nbaNorm(n).replace(/\b(jr|sr|ii|iii|iv)\b/g, '').replace(/\s+/g, '');
    let _nbaSqIdx = null, _nbaSqCount = -1;
    function getNbaPlayer(name) {
      const k = nbaNorm(name);
      if (NBA_INDEX[k]) return NBA_INDEX[k];
      if (NBA_NICK[k] && NBA_INDEX[NBA_NICK[k]]) return NBA_INDEX[NBA_NICK[k]];
      const keys = Object.keys(NBA_INDEX);
      if (!keys.length) return null;
      if (_nbaSqCount !== keys.length) {
        _nbaSqIdx = {};
        keys.forEach((kk) => { const sq = nbaSqKey(kk); _nbaSqIdx[sq] = _nbaSqIdx[sq] === undefined ? NBA_INDEX[kk] : null; });
        _nbaSqCount = keys.length;
      }
      return _nbaSqIdx[nbaSqKey(name)] || null;
    }
    const NBA_ET_FMT = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit' });
    // Completa +/- y tiros de campo de cada partido cruzando por fecha (un jugador juega 1 partido por dia)
    async function enrichGamesWithNbaData(games, name) {
      await nbaDataReady;
      const p = getNbaPlayer(name);
      if (!p || !Array.isArray(p.juegos) || !games || !games.length) return;
      const byDate = {};
      p.juegos.forEach((j) => { byDate[j.f] = j; });
      games.forEach((g) => {
        if (!g.timestamp) return;
        const j = byDate[NBA_ET_FMT.format(new Date(g.timestamp))];
        if (!j) return;
        if (!hasDefensiveStat(g, 'plusMinus') && hasDefensiveStat(j, 'pm')) g.plusMinus = Number(j.pm);
        if ((g.fga === null || g.fga === undefined) && hasDefensiveStat(j, 'fga') && hasDefensiveStat(j, 'fgm')) {
          g.fgm = Number(j.fgm);
          g.fga = Number(j.fga);
        }
      });
    }

    // Ventana de 20 partidos y rendimiento contra el rival
    let propSide = 'over';
    let propRival = null; // null = automático (próximo rival), '' = sin filtro, 'MIA' = rival elegido
    function propHit(val, line) { return propSide === 'under' ? val < line : val > line; }
    function setPropSide(s) { propSide = s === 'under' ? 'under' : 'over'; renderGameLogSuite(); }
    function setPropRival(v) { propRival = v; renderGameLogSuite(); }
    // v281: «Sin compañero» (idea de Gabriel Wade, FB): solo los partidos en que no jugó un compañero elegido (hasta 2).
    // Se lee el registro de partidos del compañero en ESPN: los partidos del jugador que no están ahí son «sin él».
    // Si el compañero llegó al equipo a mitad de temporada, se cuentan solo los partidos desde que llegó.
    let propSin = [], propSinDe = '';
    const propSinMem = {}, propPlantel = {};
    function propSinJug() { return String(currentCardData?.espnId || currentCardData?.id || ''); }
    function propSinPlantel() {
      const slug = (/teamlogos\/nba\/500\/([a-z]+)\.png/i.exec(currentCardData?.teamLogo || '') || [])[1];
      if (!slug || currentCardData?.libre) return Promise.resolve(null);
      if (!propPlantel[slug]) {
        propPlantel[slug] = fetch(`${MZ_API}/teams/${slug.toLowerCase()}/roster`).then((r) => (r.ok ? r.json() : null)).then((d) => {
          if (!d) throw new Error('plantel');
          const out = [];
          const add = (a) => { if (a && a.id && a.displayName) out.push({ id: String(a.id), n: a.displayName, les: (a.injuries || []).length > 0 }); };
          (d.athletes || []).forEach((a) => (Array.isArray(a.items) ? a.items.forEach(add) : add(a)));
          return { team: String(d.team?.id || ''), jug: out };
        }).catch(() => { delete propPlantel[slug]; return null; });
      }
      return propPlantel[slug];
    }
    function propSinCargar(c, team) {
      const k = c.id + ':' + team;
      if (!propSinMem[k]) {
        propSinMem[k] = { cargando: true };
        fetch(`https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${c.id}/gamelog`).then((r) => (r.ok ? r.json() : Promise.reject(new Error('gamelog')))).then((d) => {
          const ev = d.events || {}, jugo = new Set();
          let otro = 0, primero = Infinity;
          (d.seasonTypes || []).filter((st) => !/preseason|pretemporada/i.test(String(st.displayName || ''))).forEach((st) => (st.categories || []).forEach((cat) => (cat.events || []).forEach((row) => {
            const m = ev[String(row.eventId)] || {}, t = Date.parse(m.gameDate || '') || 0;
            if (String(m.team?.id || '') === team) { jugo.add(String(row.eventId)); primero = Math.min(primero, t); } else otro = Math.max(otro, t);
          })));
          // llegó de otro equipo esta temporada: se cuenta desde su primer partido aquí (o desde su último partido allá)
          const desde = otro ? (Number.isFinite(primero) ? primero : otro + 1) : 0;
          propSinMem[k] = { jugo, desde };
        }).catch(() => { propSinMem[k] = { error: true }; }).finally(() => { try { renderGameLogSuite(); } catch (e) { /* nada */ } });
      }
      return propSinMem[k];
    }
    function propSinAgregar(id) {
      const sel = document.getElementById('prop-sin-select'); if (sel) sel.value = '';
      if (!id || propSin.some((c) => c.id === id) || propSin.length >= 2) return;
      propSinPlantel().then((p) => {
        const c = p && p.jug.find((x) => x.id === id); if (!c) return;
        propSin.push({ id: c.id, n: c.n }); propSinDe = propSinJug(); mzUso('sincomp'); renderGameLogSuite();
      });
    }
    function propSinQuitar(id) { propSin = id ? propSin.filter((c) => c.id !== id) : []; renderGameLogSuite(); }
    // Devuelve { filtro, nota, cargando } para los partidos del jugador
    function propSinEstado(games) {
      if (propSinDe !== propSinJug()) { propSin = []; propSinDe = propSinJug(); }
      const wrap = document.getElementById('prop-sin-wrap');
      if (wrap) wrap.hidden = !propSinJug() || !!currentCardData?.libre;
      propSinPlantel().then((p) => {
        const sel = document.getElementById('prop-sin-select'); if (!sel) return;
        const me = propSinJug(), lista = p ? p.jug.filter((x) => x.id !== me && !propSin.some((c) => c.id === x.id)) : [];
        const les = lista.filter((x) => x.les), otros = lista.filter((x) => !x.les).sort((a, b) => a.n.localeCompare(b.n));
        const op = (x) => `<option value="${x.id}">${escapeHtml(x.n)}</option>`;
        const html = `<option value="">${p ? (propSin.length >= 2 ? 'Máximo 2 compañeros' : 'Elegir compañero…') : 'Plantel no disponible'}</option>`
          + (les.length ? `<optgroup label="Con lesión hoy">${les.map(op).join('')}</optgroup>` : '') + (otros.length ? `<optgroup label="Plantel">${otros.map(op).join('')}</optgroup>` : '');
        if (sel.dataset.h !== html) { sel.innerHTML = html; sel.dataset.h = html; }
        sel.disabled = !p || propSin.length >= 2;
      });
      const chips = document.getElementById('prop-sin-chips');
      if (chips) chips.innerHTML = propSin.map((c) => `<button type="button" class="mza-chip" onclick="propSinQuitar('${c.id}')" aria-label="Quitar ${escapeHtml(c.n)}">Sin ${escapeHtml(c.n)} <span aria-hidden="true">×</span></button>`).join('')
        + (propSin.length > 1 ? '<button type="button" class="mza-chip mza-chip-x" onclick="propSinQuitar()">Limpiar</button>' : '');
      const nota = document.getElementById('prop-sin-nota');
      if (!propSin.length) { if (nota) nota.hidden = true; return { filtro: null }; }
      const team = games.find((g) => g.teamId)?.teamId || '';
      const est = propSin.map((c) => ({ c, e: propSinCargar(c, team || 'x') }));
      const nombres = propSin.map((c) => c.n.split(' ').slice(-1)[0]).join(' y ');
      if (est.some((x) => x.e.cargando)) { if (nota) { nota.hidden = false; nota.textContent = `Buscando los partidos sin ${nombres}…`; } return { filtro: null, cargando: true, nombres }; }
      if (est.some((x) => x.e.error)) { if (nota) { nota.hidden = false; nota.textContent = 'No pudimos traer los partidos del compañero. Prueba de nuevo en un rato.'; } return { filtro: null, nombres }; }
      const sinE = (e) => (g) => (!g.teamId || !team || g.teamId === team) && (g.timestamp || 0) >= e.desde && !e.jugo.has(String(g.eventId));
      const filtro = (g) => est.every(({ e }) => sinE(e)(g));
      const n = games.filter(filtro).length;
      // v284: con dos compañeros cuenta los partidos en que faltaron los dos; si no hay, dice cuántos faltó cada uno
      const pp = (k) => `${k} ${k === 1 ? 'partido' : 'partidos'}`;
      let vacio = `${nombres} jugó todos los partidos: no hay partidos sin él.`;
      if (est.length > 1) {
        const cada = est.map(({ c, e }) => ({ n: c.n.split(' ').slice(-1)[0], k: games.filter(sinE(e)).length }));
        vacio = `No hay partidos en que faltaran ${nombres} a la vez. ` + cada.map((x) => (x.k ? `Sin ${x.n}: ${pp(x.k)}` : `${x.n} jugó todos`)).join(' · ') + (cada.some((x) => x.k) ? '. Quita uno para verlos.' : '.');
      }
      if (nota) { nota.hidden = false; nota.textContent = n ? `${pp(n)} de ${games.length} sin ${nombres}${est.length > 1 ? ' (faltaron los dos)' : ''}. Pocos partidos dicen poco: míralo como una pista.` : vacio; }
      return { filtro, nombres, n };
    }
    // Período del gráfico (5, 10, 20 o 0 = temporada) y lugar ('' todos, 'casa', 'visita')
    let propWin = 10, propVenue = '';
    function propIsHome(g) { return typeof g.isHome === 'boolean' ? g.isHome : String(g.opp || '').toLowerCase().startsWith('vs'); }
    function propOppAbbr(g) { return String(g.opp || '').replace(/^(vs|@)\s*/i, '').trim().toUpperCase(); }
    function propTeamAbbr() {
      if (currentCardData?.libre) return '';   // v266: sin equipo, sin próximo partido ni rival
      const m = /teamlogos\/nba\/500\/([a-z]+)\.png/i.exec(currentCardData?.teamLogo || '');
      return m ? m[1].toUpperCase() : '';
    }
    function propNextOpponent() {
      const mine = propTeamAbbr();
      if (!mine) return '';
      for (const ev of (lastScoreboardEvents || [])) {
        if (ev.status?.type?.state === 'post') continue;
        const cs = ev.competitions?.[0]?.competitors || [];
        const me = cs.find((c) => String(c.team?.abbreviation || '').toUpperCase() === mine);
        if (me) {
          const op = cs.find((c) => c !== me);
          return String(op?.team?.abbreviation || '').toUpperCase();
        }
      }
      return '';
    }
    // v214: «Minutos» (últimos 5 contra la temporada) y «Cómo defiende el rival a su posición» (defpos.json, ver bot/)
    // Solo estadística: lo que el rival permite cada 48 minutos a esa posición, con su puesto de 30. Sin líneas ni cuotas.
    let mzDefPos = null, mzDefPosP = null;
    const mzSchedCache = {};
    function mzDefPosLoad() {
      if (mzDefPos) return Promise.resolve(mzDefPos);
      if (!mzDefPosP) {
        const get = (u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        mzDefPosP = get('https://manzanabasket.com/api/defpos.json')
          .then((d) => (d && d.equipos ? d : get('defpos.json')))
          .then((d) => { mzDefPos = d && d.equipos ? d : null; if (!mzDefPos) mzDefPosP = null; return mzDefPos; });
      }
      return mzDefPosP;
    }
    // v308: «Defensa por posición» (idea de un seguidor): lo que cada equipo permite cada 48 minutos a los bases y escoltas,
    // aleros y pívots rivales (defpos.json, el mismo de la ficha). Solo estadística: 1.º de 30 = el que menos permite.
    const MZ_DP_POS = [['G', 'Bases y escoltas', 'bases y escoltas'], ['F', 'Aleros', 'aleros'], ['C', 'Pívots', 'pívots']];
    const MZ_DP_ST = [['pts', 'Puntos'], ['reb', 'Rebotes'], ['ast', 'Asistencias'], ['tp', 'Triples'], ['stl', 'Robos'], ['blk', 'Tapones']];
    let mzDpPos = 'G', mzDpSt = 'pts';
    const mzDpCls = (r) => (r <= 8 ? 'r' : r <= 15 ? 'o' : r <= 23 ? 'y' : 'g');
    const mzDpF = (x) => (Math.round(x * 10) / 10).toFixed(1);
    function mzDpSet(pos, st) { if (pos) mzDpPos = pos; if (st) mzDpSt = st; const b = document.getElementById('mzp-view'); if (b) mzRenderDefPos(b); }
    function mzDpAbrir(pos) { mzEquipoCerrar(); mzLeadView = 'pos'; mzPosConf = 'D'; if (pos) mzDpPos = pos; openManzanaHub('lead'); }
    function mzRenderDefPos(box) {
      const seg = mzPosSeg();
      box.innerHTML = seg + mzSk('Cargando la defensa por posición…', 8);
      mzDefPosLoad().then((dp) => {
        if (mzTab !== 'lead' || mzLeadView !== 'pos' || mzPosConf !== 'D') return;
        if (!dp || !dp.liga || !dp.liga[mzDpPos]) { box.innerHTML = seg + mzErrHtml('la defensa por posición', 'mzDpSet()'); return; }
        mzUso('defpos');
        const lg = dp.liga[mzDpPos][mzDpSt], pn = MZ_DP_POS.find((x) => x[0] === mzDpPos), sn = MZ_DP_ST.find((x) => x[0] === mzDpSt);
        const filas = Object.entries(dp.equipos).map(([ab, e]) => ({ ab, v: e[mzDpPos] && e[mzDpPos][mzDpSt] })).filter((x) => x.v).sort((a, b) => b.v[1] - a.v[1] || b.v[0] - a.v[0]);   // por su puesto de 30 (los empates ya vienen resueltos)
        const chipsP = MZ_DP_POS.map(([k, l]) => `<button type="button" class="${k === mzDpPos ? 'on' : ''}" onclick="mzDpSet('${k}')">${l}</button>`).join('');
        const chipsS = MZ_DP_ST.map(([k, l]) => `<button type="button" class="${k === mzDpSt ? 'on' : ''}" onclick="mzDpSet(null,'${k}')">${l}</button>`).join('');
        const fila = (x) => { const t = mzTeam(x.ab), d = x.v[0] - lg;
          return `<button type="button" class="mzdp-r" onclick="mzEquipoAbrir('${t ? t[0] : ''}')"><span class="mzdp-n">${x.v[1]}</span>${mlLogo(x.ab, 26)}<b>${bxEsc(t ? t[1] : x.ab)}</b><em class="${d >= 0 ? 'mas' : 'men'}">${d >= 0 ? '+' : '−'}${mzDpF(Math.abs(d))}</em><i class="${mzDpCls(x.v[1])}">${mzDpF(x.v[0])}</i></button>`; };
        box.innerHTML = seg + `<div class="mz-chips mzdp-c">${chipsP}</div><div class="mz-chips mzdp-c">${chipsS}</div>
          <p class="mzdp-h">${sn[1]} que permite cada equipo a los <b>${pn[2]}</b> rivales, cada 48 minutos. Arriba, los que más permiten. Promedio de la liga: <b>${mzDpF(lg)}</b>.</p>
          <div class="mzdp-l">${filas.map(fila).join('')}</div>
          <p class="mzdp-nt">El número de la izquierda es su puesto de 30 (1.º = el que menos permite). Color: rojo, le cuesta más al atacante; verde, le resulta más fácil. Con ${dp.partidos || 'los'} partidos de esta temporada, según la posición que ESPN da a cada jugador. Toca un equipo para ver su ficha.</p>
          <div class="ml-act"><button type="button" class="mz-btn ml-b2" style="--c:#2FB86B" onclick="mlOpen('dp')">Crear imagen para compartir</button></div><div id="ml-prev"></div>`;
      });
    }
    // Bloque de la ficha del equipo: sus tres posiciones en cuatro números
    function mzDefPosEquipoHtml(dp, ab) {
      const e = dp && dp.equipos && dp.equipos[ab]; if (!e) return '';
      const col = [['pts', 'Puntos'], ['reb', 'Rebotes'], ['ast', 'Asist.'], ['tp', 'Triples']];
      const rows = MZ_DP_POS.map(([k, l]) => `<div class="mzdp-er"><span>${l}</span>${col.map(([c]) => { const v = e[k] && e[k][c]; return v ? `<b class="${mzDpCls(v[1])}">${mzDpF(v[0])}<small>${v[1]}.º</small></b>` : '<b>–</b>'; }).join('')}</div>`).join('');
      return `<div class="eq-h">Cómo defiende a cada posición</div><div class="mzdp-e"><div class="mzdp-er mzdp-eh"><span></span>${col.map(([, l]) => `<b>${l}</b>`).join('')}</div>${rows}</div>
        <p class="mzdp-nt">Lo que permite cada 48 minutos a los rivales de esa posición, con su puesto de 30 (1.º = el que menos permite). <button type="button" class="mzdp-ver" onclick="mzDpAbrir()">Ver a los 30 equipos</button></p>`;
    }
    // Próximo partido del equipo (hoy o el siguiente), desde el calendario de ESPN; se guarda por equipo 30 min
    function mzNextGame(ab) {
      const c = mzSchedCache[ab];
      if (c && Date.now() - c.t < 18e5) return c.p;
      const p = fetch(`${MZ_API}/teams/${ab.toLowerCase()}/schedule`).then((r) => (r.ok ? r.json() : null)).then((d) => {
        const now = Date.now() - 3 * 36e5;   // un partido en curso todavía cuenta
        const ev = (d?.events || []).filter((e) => !e.competitions?.[0]?.status?.type?.completed && Date.parse(e.date) > now).sort((x, y) => Date.parse(x.date) - Date.parse(y.date))[0];
        if (!ev) return null;
        const cs = ev.competitions[0].competitors || [];
        const me = cs.find((x) => String(x.team?.abbreviation || '').toUpperCase() === ab);
        const op = cs.find((x) => x !== me);
        return me && op ? { id: String(ev.id), op: String(op.team.abbreviation).toUpperCase(), home: me.homeAway === 'home', date: ev.date } : null;
      }).catch(() => { delete mzSchedCache[ab]; return null; });
      mzSchedCache[ab] = { t: Date.now(), p };
      return p;
    }
    function mzPosGrupo(pos) {
      const p = String(pos || '').toUpperCase();
      if (/^(PG|SG|G)/.test(p)) return 'G';
      if (/^(SF|PF|F)/.test(p)) return 'F';
      if (/^C/.test(p)) return 'C';
      return '';
    }
    function mzCuando(iso) {
      const d = new Date(iso), hoy = new Date(), man = new Date(Date.now() + 864e5);
      const dia = (x) => x.toLocaleDateString('es-CL', { year: 'numeric', month: 'numeric', day: 'numeric' });
      const h = d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false });
      if (dia(d) === dia(hoy)) return `hoy ${h}`;
      if (dia(d) === dia(man)) return `mañana ${h}`;
      return `${d.toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '')} ${h}`;
    }
    let mzCtxTok = 0, mzCtxId = '', mzCtxT0 = 0, mzCtxTimer = 0;
    let mzBuildSplitRow = null;
    // v215: barra del próximo partido (arriba de la ficha) y fila «vs próximo rival» en Promedios
    function mzNxPaint(ng, ab) {
      const nx = document.getElementById('mznx');
      if (!nx) return;
      if (!ng) { nx.hidden = true; nx.classList.remove('sk'); nx.innerHTML = ''; return; }
      const lg = (a) => `https://a.espncdn.com/i/teamlogos/nba/500/${bxEsc(a.toLowerCase())}.png`;
      nx.classList.remove('sk');
      nx.innerHTML = `<span class="m"><img src="${lg(ab)}" alt="${bxEsc(ab)}" width="22" height="22">${ng.home ? 'vs' : '@'}<img src="${lg(ng.op)}" alt="" width="22" height="22">${bxEsc(ng.op)}<small>· ${bxEsc(mzCuando(ng.date))}</small></span><span class="go">Previa</span>`;
      nx.setAttribute('aria-label', `Próximo partido: ${ng.home ? 'vs' : '@'} ${ng.op}, ${mzCuando(ng.date)}. Abrir la previa`);
      nx.onclick = () => { try { openGameBoxscoreModal(ng.id); } catch (e) { /* nada */ } };
      nx.hidden = false;
    }
    function mzVsRow(ng) {
      const tb = document.getElementById('splits-summary-tbody');
      if (!tb) return;
      tb.querySelector('tr.mzvs')?.remove();
      if (!ng || !mzBuildSplitRow) return;
      const gs = ensureRecentGamesArray().filter((g) => propOppAbbr(g) === ng.op);
      const op = bxEsc(ng.op);
      const html = gs.length ? mzBuildSplitRow(`vs ${op} · próximo rival`, gs, 'mzvs')
        : `<tr class="mzvs"><td class="font-bold text-white">vs ${op}</td><td class="text-slate-400">0</td><td colspan="10" class="text-slate-500">Primer partido contra ${op} esta temporada</td></tr>`;
      tb.insertAdjacentHTML('beforeend', html);
    }
    function mzAnocheHtml(jug) {
      if (!jug.length) return '';
      const g = jug.slice().sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0))[0];
      const ny = (t) => new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
      const hoyNY = ny(Date.now()), ayerNY = ny(Date.now() - 864e5), dNY = g.timestamp ? ny(g.timestamp) : '';
      const titulo = dNY && (dNY === ayerNY || dNY === hoyNY) ? 'Anoche' : 'Último partido';
      const fecha = g.timestamp ? new Date(g.timestamp).toLocaleDateString('es-CL', { timeZone: 'America/New_York', weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(',', '') : (g.date || '');
      const rm = String(g.result || '').match(/^([WL])\s*(\d+)\s*-\s*(\d+)/);
      const gano = rm && rm[1] === 'W', a = rm ? (gano ? Math.max(+rm[2], +rm[3]) : Math.min(+rm[2], +rm[3])) : 0, b = rm ? (gano ? Math.min(+rm[2], +rm[3]) : Math.max(+rm[2], +rm[3])) : 0;
      const res = rm ? `<em class="${gano ? 'g' : 'p'}">${gano ? 'Ganó' : 'Perdió'} ${a}-${b}</em>` : '';
      const pct = (get, v) => { const vs = jug.map(get).map(Number).filter((x) => !isNaN(x)); if (vs.length < 8) return null;
        return { p: Math.round(((vs.filter((x) => x < v).length + vs.filter((x) => x === v).length / 2) / vs.length) * 100), max: v > 0 && v >= Math.max(...vs) }; };
      const n = (v) => Math.round(Number(v) || 0);
      const cel = [['PTS', (x) => x.pts], ['REB', (x) => x.reb], ['AST', (x) => x.ast]].map(([lb, get]) => {
        const v = n(get(g)), pc = pct(get, v), nv = pc ? colorPercentil(pc.p) : null, lit = nv ? nv.i + 1 : 0;
        return `<div class="mzan-k"><b style="${nv ? `color:${nv.color}` : ''}">${v}</b><span>${lb}</span>${mzBarra(pc ? pc.p : null, 'mzan-pb')}`
          + `<small>${!pc ? '' : pc.max ? 'su mejor del año' : `Percentil ${Math.max(1, Math.min(99, pc.p))}`}</small></div>`;
      }).join('');
      const pm = g.plusMinus == null ? '—' : (g.plusMinus > 0 ? '+' : '') + g.plusMinus;
      const linea = [['MIN', n(g.min)], ['TC', g.fga != null ? `${g.fgm}-${g.fga}` : '—'], ['3P', `${n(g.tpm)}-${n(g.tpa)}`], ['TL', `${n(g.ftm)}-${n(g.fta)}`], ['+/-', pm]].map(([k, v]) => `<span><small>${k}</small>${bxEsc(v)}</span>`).join('');
      return `<div class="sec mzan"><div class="lb"><b>${titulo}</b><small>${bxEsc(fecha)}, ${bxEsc(String(g.opp || '').replace(/^@ ?/, 'en ').replace(/^vs\.? ?/, 'ante '))}</small></div>`
        + `<div class="mzan-r">${res}<button type="button" class="mzan-img" onclick="document.getElementById('hl-open-btn')?.click()">Imagen para redes</button></div>`
        + `<div class="mzan-c">${cel}</div><div class="mzan-l">${linea}</div><p class="mzan-n">Percentil frente a sus propios partidos del año</p></div>`;
    }
    /* v229: «La clave» — el dato que más explica al jugador, con sus propios partidos de la temporada (ESPN).
       Solo estadística: se compara con él mismo (gana/pierde, casa/visita, últimos 10). Sin líneas, cuotas ni simulaciones. */
    const mzKRv = {};   // cuadro del rival ya armado, por jugador
    const MZ_K_ST = [['pts', 'puntos', 'punto', 'anota', 3], ['reb', 'rebotes', 'rebote', 'toma', 1.5], ['ast', 'asistencias', 'asistencia', 'reparte', 1.5], ['tpm', 'triples', 'triple', 'mete', 0.8]];
    const MZ_K_SING = new Set(['Heat', 'Magic', 'Jazz', 'Thunder']);
    function mzKf(x) { const s = (Math.round(x * 10) / 10).toFixed(1).replace('.', ','); return s; }
    function mzKn(x) { const r = Math.round(x * 10) / 10; return Number.isInteger(r) ? String(r) : mzKf(r); }
    function mzKavg(gs, k) { const v = gs.map((g) => Number(g[k])).filter((x) => !isNaN(x)); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; }
    function mzKwin(g) { return /^W/i.test(String(g.result || '')); }
    function mzKlose(g) { return /^L/i.test(String(g.result || '')); }
    function mzKdato(jug) {
      const W = jug.filter(mzKwin), L = jug.filter(mzKlose), H = jug.filter((g) => g.isHome === true), A = jug.filter((g) => g.isHome === false);
      let best = null;
      const prueba = (tipo, a, b) => {
        if (a.length < 4 || b.length < 4) return;
        MZ_K_ST.forEach(([k, pl, sg, vrb, min]) => {
          const va = mzKavg(a, k), vb2 = mzKavg(b, k), tot = mzKavg(jug, k);
          if (va == null || vb2 == null || tot == null) return;
          const d = va - vb2;
          if (Math.abs(d) < min) return;
          const sc = Math.abs(d) / Math.max(tot, 1);
          if (!best || sc > best.sc) best = { tipo, k, pl, sg, vrb, sc, d, va, vb: vb2, na: a.length, nb: b.length };
        });
      };
      prueba('wl', W, L);
      prueba('ha', H, A);
      return best;
    }
    // v255: «Zonas de tiro vs. la defensa» (zonas.json, bot/sin-el.mjs): acierto del jugador por zona frente a la liga
    // y lo que el próximo rival permite en cada zona, con su puesto de 30. Solo estadística.
    let mzZonas = null, mzZonasP = null;
    function mzZonasLoad() {
      if (mzZonas) return Promise.resolve(mzZonas);
      if (!mzZonasP) {
        const get = (u) => fetch(u).then((r) => (r.ok ? r.json() : null)).catch(() => null);
        mzZonasP = get('https://manzanabasket.com/api/zonas.json')
          .then((d) => (d && d.eq ? d : get('zonas.json')))
          .then((d) => { mzZonas = d && d.eq && d.j ? d : null; if (!mzZonas) mzZonasP = null; return mzZonas; });
      }
      return mzZonasP;
    }
    let mzZtCtx = null;
    // v257: elegir cualquier rival en «Zonas de tiro» (la cancha es del jugador y no cambia; cambian la frase, la columna del rival y los puestos)
    function mzZtAbrir(b) {
      const p = document.getElementById('zt-eqs'); if (!p) return;
      const abre = p.hidden; p.hidden = !abre; b.setAttribute('aria-expanded', String(abre));
      if (abre) { const on = p.querySelector('.on') || p.querySelector('button'); if (on) on.focus({ preventScroll: true }); }
    }
    function mzZtSel(t) {
      const z = document.querySelector('.zt'); if (!z || !mzZtCtx) return;
      const tm = mzTeam(t), nom = bxEsc(tm ? bxShort(tm[1]) : t);
      const h = mzZonasHtml(mzZtCtx.zn, mzZtCtx.pid, t, nom, tm ? MZ_K_SING.has(bxShort(tm[1])) : false, mzZtCtx.prox);
      if (!h) return;
      const y = z.getBoundingClientRect().top;
      z.outerHTML = h;
      const n = document.querySelector('.zt'); if (!n) return;
      const d = n.getBoundingClientRect().top - y; if (Math.abs(d) > 1) window.scrollBy(0, d);   // que no salte la página
      const sel = n.querySelector('.zt-sel'); if (sel) sel.focus({ preventScroll: true });
      const rv = document.getElementById('mzk-rv'), cid = String(currentCardData?.id || ''); if (rv && cid && typeof mzKRv !== 'undefined' && !rv.classList.contains('mzk-rvsk')) mzKRv[cid] = rv.innerHTML;   // v295: el «Buscando…» no se guarda   // que un redibujo no vuelva al próximo rival
    }
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return; const p = document.getElementById('zt-eqs');
      if (p && !p.hidden) { p.hidden = true; const b = document.querySelector('.zt-sel'); if (b) { b.setAttribute('aria-expanded', 'false'); b.focus(); } }
    });
    const MZ_ZN = [['ra', 'Bajo el aro', 'bajo el aro'], ['pin', 'Pintura', 'en la pintura'], ['med', 'Media distancia', 'de media distancia'], ['c3', 'Triple de esquina', 'de triple de esquina'], ['f3', 'Triple frontal', 'de triple frontal']];
    function mzZonasHtml(zn, pid, op, nomRival, sing, prox) {
      mzZtCtx = { zn, pid, prox: prox || op };
      const j = zn && zn.j && zn.j[pid], o = zn && zn.eq && zn.eq[op];
      if (!j || !o || !zn.liga) return '';
      const tot = MZ_ZN.reduce((t, [z]) => t + j[z][0], 0);
      if (tot < 40) return '';
      const pct = (a) => (a && a[0] ? a[1] / a[0] : null);
      const f1 = (v) => (v * 100).toFixed(1).replace('.', ',') + ' %', f0 = (v) => Math.round(v * 100) + ' %';
      const eqs = Object.keys(zn.eq);
      const rk = (z) => 1 + eqs.filter((t) => pct(zn.eq[t][z]) < pct(o[z])).length;
      const colJ = (d) => (d <= -4 ? '#E5484D' : d < 0 ? '#F59E1B' : d < 4 ? '#F2C94C' : '#2FB86B');
      const colR = (r) => (r <= 8 ? '#E5484D' : r <= 15 ? '#F59E1B' : r <= 23 ? '#F2C94C' : '#2FB86B');   // igual que «El rival»
      const Z = {};
      MZ_ZN.forEach(([z]) => { const p = pct(j[z]), poco = j[z][0] < 15; Z[z] = { p, poco, n: j[z][0], pg: j[z][0] / Math.max(j.g, 1), sh: j[z][0] / tot, col: poco ? '#5B6472' : colJ((p - pct(zn.liga[z])) * 100), r: rk(z), po: pct(o[z]) }; });
      const ape0 = String(currentCardData?.lastName || currentCardData?.name || 'El jugador');
      const ape = bxEsc(ape0 === ape0.toUpperCase() ? ape0.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : ape0);
      // La clave (v258): la zona más interesante, no la de más tiros. Entre las zonas donde tira bastante (25 tiros y 15 % de los suyos),
      // pesa cuánto se aleja su acierto del de la liga (por el volumen) y qué tan extremo es el rival ahí. Así no sale siempre el triple frontal.
      const LOC = { ra: 'bajo el aro', pin: 'en la pintura', med: 'en la media distancia', c3: 'en el triple de esquina', f3: 'en el triple frontal' };
      const cands = MZ_ZN.map(([z]) => z).filter((z) => Z[z].n >= 25 && Z[z].sh >= 0.15);
      const sc = (z) => (Math.abs((Z[z].p - pct(zn.liga[z])) * 100) / 6) * Math.sqrt(Z[z].sh / 0.2) + Math.abs(Z[z].r - 15.5) / 14.5;
      const kz = cands.length ? cands.sort((a, b) => sc(b) - sc(a))[0] : MZ_ZN.map(([z]) => z).sort((a, b) => Z[b].n - Z[a].n)[0];
      const T = Z[kz], lg = pct(zn.liga[kz]), d = (T.p - lg) * 100, sh = Math.round(T.sh * 100);
      const fuerte = d >= 3, flojo = d <= -3;
      const p1 = fuerte ? `${ape} es fuerte ${LOC[kz]}: acierta ${f1(T.p)} (la liga, ${f1(lg)}) y ahí va el ${sh} % de sus tiros.`
        : flojo ? `A ${ape} le cuesta tirar ${LOC[kz]}: acierta ${f1(T.p)} (la liga, ${f1(lg)}), con el ${sh} % de sus tiros.`
        : `${ape} hace el ${sh} % de sus tiros ${LOC[kz]} y acierta ${f1(T.p)}, casi igual que la liga (${f1(lg)}).`;
      const Los = sing ? 'El' : 'Los', son = sing ? 'es' : 'son', esta = sing ? 'está' : 'están';
      const n2 = T.r <= 8 ? T.r : 31 - T.r, ord = n2 === 1 ? 'la defensa' : `la ${n2}.ª defensa`;
      const et = T.r <= 8 ? (fuerte ? 'Choque: ' : flojo ? 'Más difícil aún: ' : '') : T.r >= 23 ? (fuerte ? 'Ventaja: ' : flojo ? 'A su favor: ' : '') : '';
      const p2 = T.r <= 8 || T.r >= 23
        ? `<em style="color:${colR(T.r)}">${et}${et ? Los.toLowerCase() : Los} ${nomRival} ${son} ${ord} que ${T.r <= 8 ? 'menos' : 'más'} permite ahí.</em>`
        : `${Los} ${nomRival} ${esta} en la mitad: ${T.r}.º de 30 (permite${sing ? '' : 'n'} ${f1(T.po)}).`;
      const clave = `${p1} ${p2}`;
      // Cancha (pies; aro en 25,0; fondo en -5,25). Números en etiquetas sobre el eje central
      const k = 23.75, cy = Math.sqrt(k * k - 22 * 22).toFixed(2), arc = `M3 -5.25 V${cy} A${k} ${k} 0 0 0 47 ${cy} V-5.25`;
      const capa = (z, d, op2) => `<path d="${d}" fill="#0B0B0E"/><path d="${d}" fill="${Z[z].col}" fill-opacity="${op2}"/>`;
      // v256: los números van como texto HTML encima de la cancha (mismo tamaño y letra que la tabla), no dentro del SVG que se estira
      const pill = (z, y) => `<span class="zt-l${Z[z].poco ? ' mu' : ''}" style="top:${(((y + 5.75) / 36.5) * 100).toFixed(1)}%"><i style="background:${Z[z].col}"></i><b>${Z[z].poco ? '—' : `${Math.round(Z[z].p * 100)}<small>%</small>`}</b></span>`;
      const svg = `<svg viewBox="-0.5 -5.75 51 36.5" class="zt-c" role="img" aria-label="Zonas de tiro de ${ape}">
        <rect x="0" y="-5.25" width="50" height="35.5" fill="${Z.f3.col}" fill-opacity=".28"/>
        <rect x="0" y="-5.25" width="3" height="${(+cy + 5.25).toFixed(2)}" fill="#0B0B0E"/><rect x="47" y="-5.25" width="3" height="${(+cy + 5.25).toFixed(2)}" fill="#0B0B0E"/>
        <rect x="0" y="-5.25" width="3" height="${(+cy + 5.25).toFixed(2)}" fill="${Z.c3.col}" fill-opacity=".28"/><rect x="47" y="-5.25" width="3" height="${(+cy + 5.25).toFixed(2)}" fill="${Z.c3.col}" fill-opacity=".28"/>
        ${capa('med', arc + ' Z', '.28')}${capa('pin', 'M17 -5.25 H33 V13.75 H17 Z', '.32')}${capa('ra', 'M21 -5.25 V0 A4 4 0 0 0 29 0 V-5.25 Z', '.5')}
        <g fill="none" stroke="#3A3A3A" stroke-width=".3"><rect x="0" y="-5.25" width="50" height="35.5"/><path d="${arc}"/><rect x="17" y="-5.25" width="16" height="19"/><circle cx="25" cy="13.75" r="6"/><path d="M21 0 A4 4 0 0 0 29 0"/></g>
        <line x1="22" y1="-1.25" x2="28" y2="-1.25" stroke="#8A8F98" stroke-width=".4"/><circle cx="25" cy="0" r=".75" fill="none" stroke="#F59E1B" stroke-width=".35"/>
        </svg>`;
      const etiquetas = `${pill('ra', -3.4)}${pill('pin', 8.6)}${pill('med', 21.6)}${pill('f3', 27.4)}`;
      const fila = ([z, nm]) => { const x = Z[z]; return `<div class="zt-r"><span class="zt-zn"><i style="background:${x.col}"></i>${nm}</span>
        <span class="zt-v"><b>${x.poco ? '—' : f1(x.p)}</b><small>${x.poco ? `solo ${x.n} tiro${x.n === 1 ? '' : 's'}` : `${mzKf(x.pg)} por partido`}</small></span>
        <span class="zt-v"><b style="color:${colR(x.r)}">${x.r}.º</b><small>permite ${f1(x.po)}</small></span></div>`; };
      return `<div class="zt"><div class="zt-h"><b>Zonas de tiro vs. la defensa</b><button type="button" class="zt-sel" aria-expanded="false" aria-controls="zt-eqs" onclick="mzZtAbrir(this)" aria-label="Cambiar equipo rival (ahora ${nomRival})"><img src="https://a.espncdn.com/i/teamlogos/nba/500/${bxEsc(op.toLowerCase())}.png" alt="" width="20" height="20" loading="lazy">${nomRival}<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></div><p class="zt-sub">${op === (prox || op) ? 'Próximo partido' : `Elegido por ti · <button type="button" class="zt-vol" onclick="mzZtSel('${bxEsc(prox)}')">Volver al próximo rival</button>`}</p><div class="zt-eqs" id="zt-eqs" hidden>${Object.keys(zn.eq).map((t) => [t, mzTeam(t)]).sort((x, y) => (x[1] ? bxShort(x[1][1]) : x[0]).localeCompare(y[1] ? bxShort(y[1][1]) : y[0], 'es')).map(([t, tm]) => `<button type="button" class="${t === op ? 'on' : ''}" onclick="mzZtSel('${bxEsc(t)}')" aria-pressed="${t === op}"><img src="https://a.espncdn.com/i/teamlogos/nba/500/${bxEsc(t.toLowerCase())}.png" alt="" width="26" height="26" loading="lazy"><span>${bxEsc(tm ? bxShort(tm[1]) : t)}</span>${t === (prox || op) ? '<em>Próximo</em>' : ''}</button>`).join('')}</div><p class="zt-k">${clave}</p><div class="zt-cw">${svg}${etiquetas}</div>
        <div class="zt-ley"><span>Acierto de ${ape} frente a la liga:</span><span><i style="background:#E5484D"></i>Bajo</span><span><i style="background:#F59E1B"></i>Medio</span><span><i style="background:#F2C94C"></i>Bueno</span><span><i style="background:#2FB86B"></i>Muy bueno</span></div>
        <div class="zt-t"><div class="zt-r zt-hd"><span>Zona</span><span>${ape0.length > 11 ? 'Jugador' : ape}</span><span>${nomRival}</span></div>${MZ_ZN.map(fila).join('')}</div>
        <p class="zt-pie">Puesto de 30 (1.º = el que menos acierto permite): rojo, le cuesta más; verde, más fácil. Tiros de campo de la temporada, ubicación oficial de ESPN.</p></div>`;
    }
    // v294: «Contra este rival»: sus partidos contra el próximo rival comparados con su promedio de esta temporada.
    // Si todavía no lo enfrenta, se muestran los de la temporada pasada (un pedido a ESPN, solo en ese caso y una vez por jugador).
    const mzVsPrevMem = {};
    function mzVsPrev(id) {
      if (!id) return Promise.resolve(null);
      if (!mzVsPrevMem[id]) {
        const d = new Date(), tempo = d.getMonth() >= 8 ? d.getFullYear() + 1 : d.getFullYear();   // 2026-27 = 2027 en ESPN
        mzVsPrevMem[id] = fetch(`https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${id}/gamelog?season=${tempo - 1}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((x) => (x ? parseESPNGameLogPayload({ ...x, seasonTypes: (x.seasonTypes || []).filter((st) => /regular/i.test(String(st.displayName || ''))) }) : null))
          .catch(() => null);
        mzVsPrevMem[id].then((v) => { if (!v) delete mzVsPrevMem[id]; });
      }
      return mzVsPrevMem[id];
    }
    function mzVsHtml(ng, jug, quien, prev) {
      const vs = jug.filter((g) => propOppAbbr(g) === ng.op), esta = vs.length > 0;
      const gs = (esta ? vs : (prev || []).filter((g) => propOppAbbr(g) === ng.op)).slice().sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      if (!gs.length) return `<div class="mzk-vs"><div class="lb"><b>Contra ${quien}</b></div><p class="mzk-sin">Primer partido contra ellos esta temporada${prev ? '. La temporada pasada tampoco los enfrentó' : ''}.</p></div>`;
      const sum = (a, k) => a.reduce((t, g) => t + (Number(g[k]) || 0), 0);
      const pctTc = (a) => { const fa = sum(a.filter((g) => g.fga != null), 'fga'); return fa ? (sum(a.filter((g) => g.fga != null), 'fgm') / fa) * 100 : null; };
      const cel = (v, a, nm, fmt, tol) => {
        if (v == null) return '';
        const c = a == null || Math.abs(v - a) < tol ? 'mu' : v > a ? 'g' : 'r';
        return `<div><b class="${c}">${fmt(v)}</b><span>${nm}</span>${a == null ? '' : `<em>promedio ${fmt(a)}</em>`}</div>`;
      };
      const pc = (x) => Math.round(x) + '%';
      const tiles = cel(mzKavg(gs, 'pts'), mzKavg(jug, 'pts'), 'puntos', mzKf, 0.5) + cel(mzKavg(gs, 'reb'), mzKavg(jug, 'reb'), 'rebotes', mzKf, 0.5)
        + cel(mzKavg(gs, 'ast'), mzKavg(jug, 'ast'), 'asistencias', mzKf, 0.5) + cel(pctTc(gs), pctTc(jug), 'en tiros', pc, 2);
      const fch = (g) => (g.timestamp ? new Date(g.timestamp).toLocaleDateString('es-CL', { timeZone: 'America/New_York', day: 'numeric', month: 'short', ...(esta ? {} : { year: 'numeric' }) }).replace(/\./g, '').replace(/ de /g, ' ') : g.date || '');
      const lista = gs.slice(0, 4).map((g) => {
        const rm = String(g.result || '').match(/^([WL])\s*(.*)$/), gano = rm && rm[1] === 'W';
        return `<li><span>${bxEsc(fch(g))}</span><span>${bxEsc(String(g.opp || ''))}</span><em class="${gano ? 'g' : 'r'}">${rm ? `${gano ? 'G' : 'P'} ${bxEsc(rm[2])}` : ''}</em><b>${Math.round(g.pts || 0)} pts · ${Math.round(g.reb || 0)} reb · ${Math.round(g.ast || 0)} ast<small>${Math.round(g.min || 0)} min</small></b></li>`;
      }).join('');
      const n = gs.length;
      const nota = (esta ? '' : 'Todavía no los enfrenta esta temporada: son los partidos de la pasada. ')
        + (mzKavg(gs, 'min') != null && mzKavg(jug, 'min') && mzKavg(gs, 'min') < mzKavg(jug, 'min') * 0.8 ? `Ojo: en esos partidos jugó ${Math.round(mzKavg(gs, 'min'))} minutos en promedio (esta temporada, ${Math.round(mzKavg(jug, 'min'))}). ` : '')
        + 'Verde = mejor que su promedio de esta temporada; rojo = peor.' + (n <= 2 ? ' Son pocos partidos: sirve como referencia.' : '');
      return `<div class="mzk-vs"><div class="lb"><b>Contra ${quien}</b><small>${esta ? 'esta temporada' : 'temporada pasada'} · ${n} ${n === 1 ? 'partido' : 'partidos'}</small></div>
        <div class="mzk-vsg">${tiles}</div><ul class="mzk-vsl">${lista}</ul><p class="mzk-dn">${nota}</p></div>`;
    }
    function mzKrival(ng, jug, grp, dp, zn, se, prev) {
      const lg = (a) => `https://a.espncdn.com/i/teamlogos/nba/500/${bxEsc(a.toLowerCase())}.png`;
      if (se) return se + mzKrival(ng, jug, grp, dp, zn, null, prev);
      if (!ng) return currentCardData?.libre ? '<p class="mzk-sin">Sin equipo por ahora: no tiene próximo partido.</p>' : '<p class="mzk-sin">Sin próximo partido en el calendario.</p>';
      const op = bxEsc(ng.op), tm = mzTeam(ng.op), nom = bxEsc(tm ? bxShort(tm[1]) : ng.op);
      const POS = { G: 'bases y escoltas', F: 'aleros', C: 'pívots' }[grp];
      const t = dp && grp && dp.equipos[ng.op] && dp.equipos[ng.op][grp];
      let ring = '', tiles = '';
      if (t && t.pts) {
        const nvl = (r) => (r <= 8 ? ['r', 'dura'] : r <= 15 ? ['o', 'exigente'] : r <= 23 ? ['y', 'media'] : ['g', 'permisiva']);
        const r = t.pts[1], nv = nvl(r), lgP = dp.liga && dp.liga[grp];
        ring = `<div class="mzk-rg"><div class="ring ${nv[0]}" style="--p:${Math.round((r / 30) * 100)}%"><div><b>${r}.º</b><small>de 30</small></div></div>
          <div><h4>Defensa <span class="${nv[0]}">${nv[1]}</span> a los ${POS}</h4><p>Les permite ${mzKf(t.pts[0])} puntos cada 48 minutos${lgP && lgP.pts ? ` (liga ${mzKf(lgP.pts)})` : ''}.</p></div></div>`;
        // v230: el resto de «Cómo defiende» va aquí mismo (antes era otra sección más abajo)
        tiles = [['reb', 'rebotes'], ['ast', 'asist.'], ['tp', 'triples'], ['stl', 'robos'], ['blk', 'tapones']].filter(([k]) => t[k]).map(([k, nm]) =>
          `<div><b>${mzKf(t[k][0])}</b><span>${nm}</span><em class="${nvl(t[k][1])[0]}">${t[k][1]}.º</em></div>`).join('');
        if (tiles) {
          const al = dp.generado ? new Date(dp.generado).toLocaleDateString('es-CL', { timeZone: 'America/Santiago', day: 'numeric', month: 'short' }).replace('.', '') : '';
          tiles = `<div class="mzk-dg">${tiles}</div><p class="mzk-dn">Puesto de 30 (1.º = el que menos permite): rojo, le cuesta más; verde, más fácil.${al ? ` Datos al ${bxEsc(al)}.` : ''}</p>`;
        }
      }
      const H = jug.filter((g) => g.isHome === true), A = jug.filter((g) => g.isHome === false);
      const ca = H.length >= 3 && A.length >= 3
        ? `<div><small>Juega ${ng.home ? 'en casa' : 'de visita'}</small><b>${mzKf(mzKavg(ng.home ? H : A, 'pts'))} pts ${ng.home ? 'en casa' : 'de visita'}<br><span class="mu">${mzKf(mzKavg(ng.home ? A : H, 'pts'))} ${ng.home ? 'de visita' : 'en casa'}</span></b></div>` : '';
      return `<div class="lb"><b>El rival: ${ng.home ? 'vs' : '@'} ${nom}</b><small>${bxEsc(mzCuando(ng.date))}</small></div>${ring}${tiles}
        ${mzVsHtml(ng, jug, tm ? `${MZ_K_SING.has(bxShort(tm[1])) ? 'el' : 'los'} ${nom}` : op, prev)}${ca ? `<div class="mzk-mi uno">${ca}</div>` : ''}${zn ? mzZonasHtml(zn, String(currentCardData?.id || ''), ng.op, nom, tm ? MZ_K_SING.has(bxShort(tm[1])) : false, ng.op) : ''}`;
    }
    function mzClaveHtml(jug, id) {
      const ord = jug.slice().sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0));
      if (ord.length < 8) return '';
      const ape0 = String(currentCardData?.lastName || currentCardData?.name || 'El jugador');
      const ape = bxEsc(ape0 === ape0.toUpperCase() ? ape0.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) : ape0);
      const ab = propTeamAbbr(), tm = ab ? mzTeam(ab) : null, eq = tm ? bxShort(tm[1]) : '', sing = MZ_K_SING.has(eq);
      const pal = tm && CX_COL[tm[0]] ? CX_COL[tm[0]] : ['#334155', '#64748B'];
      const dt = mzKdato(ord);
      const st = dt ? MZ_K_ST.find((s) => s[0] === dt.k) : MZ_K_ST[0];
      const k = st[0], tot = mzKavg(ord, k);
      // Titular
      let hl, hs;
      if (dt) {
        const n = Math.abs(dt.d), cant = `${mzKn(n)} ${Math.round(n * 10) === 10 ? dt.sg : dt.pl} más`;
        if (dt.tipo === 'wl') {
          const gana = dt.d > 0, quien = eq ? `${sing ? 'el' : 'los'} ${bxEsc(eq)}` : 'su equipo';
          const vb = gana ? (sing || !eq ? 'gana' : 'ganan') : (sing || !eq ? 'pierde' : 'pierden');
          hl = `Cuando ${quien} ${vb}, ${ape} ${dt.vrb} <em>${cant}</em>.`;
          hs = `${mzKf(dt.va)} por partido en las ${dt.na} victorias y ${mzKf(dt.vb)} en las ${dt.nb} derrotas de esta temporada.`;
        } else {
          const casa = dt.d > 0;
          hl = `${casa ? 'En casa' : 'De visita'}, ${ape} ${dt.vrb} <em>${cant}</em> que ${casa ? 'de visita' : 'en casa'}.`;
          hs = `${mzKf(dt.va)} por partido en ${dt.na} partidos en casa y ${mzKf(dt.vb)} en ${dt.nb} de visita.`;
        }
      } else {
        hl = `${ape} promedia <em>${mzKf(mzKavg(ord, 'pts'))} puntos</em> esta temporada.`;
        hs = `${mzKf(mzKavg(ord, 'reb'))} rebotes y ${mzKf(mzKavg(ord, 'ast'))} asistencias en ${ord.length} partidos.`;
      }
      // Barras: últimos 10 de ese número contra su promedio, con los 4 colores
      const l10 = ord.slice(-10), vals = l10.map((g) => Number(g[k]) || 0), mx = Math.max(...vals, tot * 1.3, 1);
      const col = (v) => (v >= tot * 1.2 ? '#2FB86B' : v >= tot ? '#F2C94C' : v >= tot * 0.8 ? '#F59E1B' : '#E5484D');
      const bars = l10.map((g, i) => `<div class="b" style="--k:${col(vals[i])}"><span class="v">${vals[i]}</span><i style="height:${Math.max(3, Math.round((vals[i] / mx) * 104))}px"></i><span class="o">${bxEsc(propOppAbbr(g).slice(0, 3))}</span>${mzKlose(g) ? '<u></u>' : ''}</div>`).join('');
      const sobre = vals.filter((v) => v >= tot).length, Ls = l10.map((g, i) => [g, vals[i]]).filter(([g]) => mzKlose(g));
      const masGana = !dt || dt.tipo !== 'wl' || dt.d > 0;
      const lado = Ls.length ? Ls.filter(([, v]) => (masGana ? v < tot : v >= tot)).length : 0;
      const side2 = Ls.length ? `<div><b class="${masGana ? 'r' : 'g'}">${lado} de ${Ls.length}</b><small>derrotas ${masGana ? 'bajo' : 'sobre'} su promedio</small></div>` : '<div><b class="g">Sin derrotas</b><small>en estos 10</small></div>';
      // Últimos 10 contra la temporada
      const tile = (kk, nm) => {
        const a = mzKavg(l10, kk), t = mzKavg(ord, kk);
        if (a == null || t == null) return '';
        const p = t ? Math.round(((a - t) / t) * 100) : 0;
        return `<div><small>${nm}</small><b>${mzKf(a)}</b><span class="${Math.abs(p) < 3 ? 'mu' : p > 0 ? 'g' : 'r'}">${Math.abs(p) < 3 ? 'igual' : (p > 0 ? '+' : '−') + Math.abs(p) + ' %'}</span></div>`;
      };
      const tc = (gs) => { const m = gs.reduce((s, g) => s + (Number(g.fgm) || 0), 0), a = gs.reduce((s, g) => s + (Number(g.fga) || 0), 0); return a ? (m / a) * 100 : null; };
      const tcL = tc(l10), tcT = tc(ord);
      const tcTile = tcL != null && tcT != null ? `<div><small>TC %</small><b>${mzKf(tcL)}</b><span class="${Math.abs(tcL - tcT) < 1.5 ? 'mu' : tcL > tcT ? 'g' : 'r'}">${Math.abs(tcL - tcT) < 1.5 ? 'igual' : (tcL > tcT ? '+' : '−') + mzKf(Math.abs(tcL - tcT))}</span></div>` : '';
      // Gana / pierde
      const W = ord.filter(mzKwin), L = ord.filter(mzKlose);
      let gp = '';
      if (W.length >= 3 && L.length >= 3) {
        const k2 = k === 'pts' ? 'ast' : 'pts', n2 = k2 === 'pts' ? 'puntos' : 'asist.', n1 = { pts: 'puntos', reb: 'rebotes', ast: 'asist.', tpm: 'triples' }[k];
        const cuadro = (gs, nm, on) => `<div class="${on ? 'on' : ''}"><h5>${nm} <span>(${gs.length})</span></h5><div class="n"><div><b>${mzKf(mzKavg(gs, k))}</b><small>${n1}</small></div><div><b class="mu">${mzKf(mzKavg(gs, k2))}</b><small>${n2}</small></div></div></div>`;
        const tW = mzKavg(W, 'tov'), tL = mzKavg(L, 'tov');
        const pie = tW != null && tL != null && tL - tW >= 0.8 ? `<p class="mzk-ft">En las derrotas también pierde más balones: <b>${mzKf(tL)}</b> por partido, contra <b>${mzKf(tW)}</b> cuando ganan.</p>` : '';
        gp = `<div class="mzk-cd"><div class="lb"><b>${ape} por partido</b><small>${eq ? `${MZ_K_SING.has(eq) ? 'el' : 'los'} ${bxEsc(eq)} · ` : ''}temporada</small></div><div class="mzk-gp">${cuadro(W, 'Victorias', masGana)}${cuadro(L, 'Derrotas', !masGana)}</div>${pie}</div>`;
      }
      const lgo = currentCardData?.teamLogo ? `<img class="wm" src="${bxEsc(currentCardData.teamLogo)}" alt="" width="150" height="150">` : '';
      return `<div class="sec mzk" style="--t1:${pal[0]};--t2:${pal[1] || pal[0]}"><div class="mzk-hd">${lgo}<div class="tt"><i></i>La clave</div><p class="hl">${hl}</p><p class="hs">${hs}</p></div>
        <div class="mzk-cd"><div class="lb"><b>${bxEsc(st[1][0].toUpperCase() + st[1].slice(1))}</b><small>${l10.length} partidos, el último a la derecha</small></div>
          <div class="mzk-ch"><div class="bars" aria-hidden="true"><span class="ln" style="bottom:${30 + Math.round((tot / mx) * 104)}px"></span>${bars}</div>
          <div class="side"><div><b>${sobre} de ${l10.length}</b><small>sobre su promedio</small></div>${side2}</div></div>
          <div class="mzk-lg"><span><u></u>perdió</span><span><i></i>su promedio: ${mzKf(tot)}</span></div></div>
        <div class="mzk-cd"><div class="lb"><b>Últimos ${l10.length} contra la temporada</b><small>cambio</small></div><div class="mzk-st">${tile('pts', 'PTS')}${tile('reb', 'REB')}${tile('ast', 'AST')}${tcTile}</div></div>
        <div class="mzk-cd mzk-rv${mzKRv[id] ? '' : ' mzk-rvsk'}" id="mzk-rv">${mzKRv[id] || '<p class="mzk-sin">Buscando el próximo rival…</p>'}</div>
        ${gp}<p class="nt">Datos de ESPN, temporada actual. Todo comparado con sus propios partidos.</p></div>`;
    }
    async function mzCtxRender() {
      const box = document.getElementById('mzctx');
      if (!box) return;
      const tok = ++mzCtxTok, id = String(currentCardData?.id || '');
      if (id !== mzCtxId) { mzCtxId = id; mzCtxT0 = Date.now(); }
      const f = (x) => x.toFixed(1).replace('.', ',');
      // 1. Minutos: partidos jugados (con minutos), del más antiguo al último
      const jug = ensureRecentGamesArray().filter((g) => Number(g.min) > 0);
      const ord = jug.slice().sort((a, b) => (a.timestamp || 0) - (b.timestamp || 0)).map((g) => Number(g.min));
      let minHtml = '';
      if (ord.length >= 3) {
        const avg = (a) => a.reduce((s2, x) => s2 + x, 0) / a.length;
        const l5 = ord.slice(-5), a5 = avg(l5), aT = avg(ord), df = a5 - aT;
        const tr = Math.abs(df) < 1 ? ['eq', '= estable'] : df > 0 ? ['up', `▲ +${f(df)} min`] : ['dn', `▼ −${f(-df)} min`];
        const l10 = ord.slice(-10), mx = Math.max(40, ...l10);
        const bars = l10.map((x, i) => `<i class="${i >= l10.length - 5 ? 'l5' : ''}" style="height:${Math.round((x / mx) * 100)}%"><em>${Math.round(x)}</em></i>`).join('');
        minHtml = `<div class="sec"><div class="lb"><b>Minutos</b><small>últimos ${l10.length} partidos</small></div>
          <div class="mzm"><div class="n"><b>${f(a5)}</b><span>últimos ${l5.length}</span></div><div class="n t"><b>${f(aT)}</b><span>temporada</span></div><span class="tr ${tr[0]}">${tr[1]}</span></div>
          <div class="mzbars" aria-hidden="true">${bars}</div><div class="mzbars-lg"><span>más antiguo</span><b>■ últimos ${l5.length}</b><span>último</span></div></div>`;
      }
      // «Anoche»: su último partido, cada número con el color de dónde cae entre sus partidos de la temporada
      const anHtml = mzAnocheHtml(jug);
      let kHtml = '';
      try { kHtml = mzClaveHtml(jug, id); } catch (e) { /* «La clave» no debe romper la tarjeta */ }
      // Mientras llegan los datos, el espacio queda reservado (sk) para que la página no salte; a los 8 s se suelta
      const paint = (defHtml, listo) => {
        if (tok !== mzCtxTok) return;
        const html = kHtml + anHtml + minHtml + (kHtml ? '' : (defHtml || ''));   // v230: con «La clave», la defensa del rival va en su cuadro
        const espera = !listo && Date.now() - mzCtxT0 < 8000;
        box.classList.toggle('sk', espera);
        if (!html && !espera) { box.hidden = true; box.innerHTML = ''; return; }
        box.innerHTML = html || '<span class="mz-sr">Cargando minutos y rival…</span>';
        if (kHtml && mzKRv[id]) { const rv = box.querySelector('#mzk-rv'); if (rv) { rv.innerHTML = mzKRv[id]; rv.classList.remove('mzk-rvsk'); } }
        box.hidden = false;
      };
      clearTimeout(mzCtxTimer);
      // v217: mientras carga otro jugador (enlace o búsqueda) no se muestran los datos del anterior: espacio reservado y barra «Próximo partido…»
      if (document.body.classList.contains('mz-cargando')) {
        const nx0 = document.getElementById('mznx');
        if (nx0 && !document.body.classList.contains('welcome')) { nx0.dataset.id = ''; nx0.classList.add('sk'); nx0.innerHTML = '<span class="m"><small>Próximo partido…</small></span><span class="go">Previa</span>'; nx0.hidden = false; }
        box.classList.add('sk'); box.innerHTML = '<span class="mz-sr">Cargando minutos y rival…</span>'; box.hidden = false;
        return;
      }
      mzCtxTimer = setTimeout(() => { if (tok === mzCtxTok && box.classList.contains('sk')) paint(box.dataset.def || '', true); }, 8100 - (Date.now() - mzCtxT0));
      box.dataset.def = '';
      // 2. Defensa del próximo rival contra su posición
      const ab = propTeamAbbr(), grp = mzPosGrupo(currentCardData?.pos);
      // v229: cuadro del rival de «La clave» (próximo partido + defensa contra su posición); se pinta en su lugar, sin mover la página
      if (kHtml) {
        const pinta = (h) => { mzKRv[id] = h; const n = document.getElementById('mzk-rv'); if (n && String(currentCardData?.id || '') === id) { n.innerHTML = h; n.classList.remove('mzk-rvsk'); } };
        if (!ab) pinta(mzKrival(null, jug, grp, null));
        else Promise.all([mzDefPosLoad(), mzNextGame(ab), Promise.race([mzZonasLoad(), new Promise((r) => setTimeout(() => r(null), 6000))]), Promise.race([mzSinElFicha(ab, id).catch(() => ''), new Promise((r) => setTimeout(() => r(''), 6000))])]).then(async ([dp, ng, zn, se]) => {
          // v294: si no lo enfrenta esta temporada, se buscan los partidos de la pasada (máx. 4 s; si no llegan, se pinta igual)
          const prev = ng && !jug.some((g) => propOppAbbr(g) === ng.op) ? await Promise.race([mzVsPrev(id), new Promise((r) => setTimeout(() => r(null), 4000))]) : null;
          if (String(currentCardData?.id || '') === id) pinta(mzKrival(ng, jug, grp, dp, zn, se, prev));
        }).catch(() => pinta(mzKrival(null, jug, grp, null)));
      }
      const nx = document.getElementById('mznx');
      if (!ab) { if (nx) nx.hidden = true; paint('', true); return; }
      if (document.body.classList.contains('welcome')) { paint('', true); return; }   // en Inicio la barra la oculta el CSS
      // La barra del próximo partido se reserva al instante (mismo alto) para que la tarjeta no baje después
      if (nx && nx.dataset.id !== id && !nx.classList.contains('sk')) { nx.dataset.id = id; nx.classList.add('sk'); nx.innerHTML = '<span class="m"><small>Próximo partido…</small></span><span class="go">Previa</span>'; nx.hidden = false; }
      const ngP = mzNextGame(ab);
      ngP.then((ng) => { if (String(currentCardData?.id || '') !== id) return; mzNxPaint(ng, ab); mzVsRow(ng); });
      if (!grp) { paint('', true); return; }
      paint('', false);
      const [dp, ng] = await Promise.all([mzDefPosLoad(), ngP]);
      if (tok !== mzCtxTok || String(currentCardData?.id || '') !== id) return;
      const t = dp && ng && dp.equipos[ng.op] && dp.equipos[ng.op][grp], lg = dp && dp.liga && dp.liga[grp];
      if (!t || !lg) { paint('', ord.length >= 3); return; }
      const POS = { G: 'bases y escoltas', F: 'aleros', C: 'pívots' }[grp];
      const cls = (r) => (r <= 8 ? 'r' : r <= 15 ? 'o' : r <= 23 ? 'y' : 'g');
      const tile = (k, nm) => (t[k] ? `<div><b>${f(t[k][0])}</b><span>${nm}</span><span class="lg">liga ${f(lg[k])}</span><span class="pz ${cls(t[k][1])}">${t[k][1]}.º de 30</span></div>` : '');
      const op = bxEsc(ng.op);
      const defHtml = `<div class="sec"><div class="lb"><b>Cómo defiende ${op} a los ${POS}</b></div><p class="cu">${ng.home ? 'vs' : '@'} ${op} · ${bxEsc(mzCuando(ng.date))} · cada 48 minutos</p>
        <div class="mzdg">${tile('pts', 'puntos')}${tile('reb', 'rebotes')}${tile('ast', 'asistencias')}${tile('tp', 'triples')}${tile('stl', 'robos')}${tile('blk', 'tapones')}</div>
        <p class="nt">Lo que permite a los ${POS} rivales esta temporada. 1.º = el que menos permite: rojo, le cuesta más; verde, le resulta más fácil.</p></div>`;
      box.dataset.def = defHtml;
      paint(defHtml, ord.length >= 3);
    }
    function propRateClass(pct) { return pct >= 60 ? 'text-emerald-400' : pct <= 40 ? 'text-rose-400' : 'text-amber-400'; }

    function getPropMetricValue(game, metricKey) {
      const pts = Number(game.pts) || 0;
      const reb = Number(game.reb) || 0;
      const ast = Number(game.ast) || 0;
      const tpm = Number(game.tpm) || 0;
      switch (metricKey) {
        case 'PTS': return pts;
        case 'REB': return reb;
        case 'AST': return ast;
        case 'PRA': return pts + reb + ast;
        case 'PR':  return pts + reb;
        case 'PA':  return pts + ast;
        case 'RA':  return reb + ast;
        case 'TPM': return tpm;
        case 'STL': return hasDefensiveStat(game, 'stl') ? Number(game.stl) : null;
        case 'BLK': return hasDefensiveStat(game, 'blk') ? Number(game.blk) : null;
        case 'STK': return hasDefensiveStat(game, 'stl') && hasDefensiveStat(game, 'blk')
          ? Number(game.stl) + Number(game.blk) : null;
        case 'TOV': return hasDefensiveStat(game, 'tov') ? Number(game.tov) : null;   // pérdidas de balón (sin dato de ESPN: no cuenta)
        case 'MIN': return hasDefensiveStat(game, 'min') && Number(game.min) > 0 ? Number(game.min) : null;   // minutos jugados (sin dato o 0: no cuenta)
        default:    return pts;
      }
    }

    function renderEmbeddedCardGameLog() {
      const toggleEl = document.getElementById('toggle-card-gamelog-strip');
      const stripWrapper = document.getElementById('card-embedded-gamelog');
      const rowContainer = document.getElementById('card-embedded-gamelog-Row');
      const summaryEl = document.getElementById('card-embedded-l5-summary');

      if (!stripWrapper || !rowContainer) return;

      const games = ensureRecentGamesArray().slice(0, 5);
      if (!toggleEl?.checked || games.length === 0) {
        stripWrapper.classList.add('hidden');
        return;
      }

      stripWrapper.classList.remove('hidden');
      rowContainer.innerHTML = '';

      let sumPts = 0, sumReb = 0, sumAst = 0;
      games.forEach((g) => {
        sumPts += Number(g.pts) || 0;
        sumReb += Number(g.reb) || 0;
        sumAst += Number(g.ast) || 0;

        const isWin = String(g.result || '').toUpperCase().startsWith('W');
        const badgeBg = isWin ? '#d1fae5' : '#fee2e2';
        const badgeText = isWin ? '#065f46' : '#991b1b';

        const pill = document.createElement('div');
        pill.className = 'mc-game';
        pill.innerHTML = `
          <div class="row"><span>${g.opp || 'vs NBA'}</span>
            <span style="padding:0 5px;border-radius:5px;font-weight:800;background:${isWin ? '#2FB86B' : '#E5484D'};color:${isWin ? '#050506' : '#fff'}">${isWin ? 'G' : 'P'}</span></div>
          <div class="pts"><b>${g.pts ?? 0}</b> PTS</div>
          <div class="sub">${g.reb ?? 0}R · ${g.ast ?? 0}A · ${g.tpm ?? 0} triples</div>
          ${hasDefensiveStat(g, 'stl') || hasDefensiveStat(g, 'blk')
            ? `<div style="text-align:center">${hasDefensiveStat(g, 'stl') ? g.stl : 0} ROB · ${hasDefensiveStat(g, 'blk') ? g.blk : 0} BLQ</div>`
            : ''}
        `;
        rowContainer.appendChild(pill);
      });

      const n = games.length;
      summaryEl.textContent = `Prom. L${n}: ${(sumPts / n).toFixed(1)} PTS · ${(sumReb / n).toFixed(1)} REB · ${(sumAst / n).toFixed(1)} AST`;
    }

    // Gráfico del analizador: detalle del partido al tocar (o con el teclado) y rachas del período
    let mzChartSel = null;
    function mzChartDetalle(i) {
      const box = document.getElementById('prop-tip'); if (!box) return;
      document.querySelectorAll('#prop-bars-container .mzb-c.sel').forEach((c) => c.classList.remove('sel'));
      const d = mzChartSel, g = d && i !== null ? d.games[i] : null;
      if (!g) { box.className = 'mzb-tip'; box.innerHTML = '<span class="mzb-tip-h">Toca una barra para ver el detalle del partido</span>'; return; }
      const col = document.querySelector(`#prop-bars-container .mzb-c[data-i="${i}"]`); if (col) col.classList.add('sel');
      const val = getPropMetricValue(g, d.metricKey);
      const res = mzMarcadorPropio(g.result) || '';
      const gano = /^W/i.test(String(g.result || ''));
      let est = '<span class="mzb-tip-v na">Sin dato de ESPN</span>';
      if (val !== null) {
        const si = propHit(val, d.lineVal), dif = Math.round(Math.abs(val - d.lineVal) * 10) / 10;
        est = `<span class="mzb-tip-v ${si ? 'si' : 'no'}"><b>${val}</b> ${bxEsc(d.unidad)}</span><span class="mzb-tip-s">${si ? `Supera la marca por ${dif}` : `No la supera (le faltó ${dif})`}</span>`;
      }
      box.className = 'mzb-tip on';
      box.innerHTML = `<span class="mzb-tip-p"><b>${bxEsc(g.date || '')}</b> · ${bxEsc(g.opp || '')}${res ? ` <i class="${gano ? 'w' : 'l'}">${bxEsc(res)}</i>` : ''}</span>${est}`;
    }
    function mzChartRachas(lista, metricKey, lineVal) {
      const box = document.getElementById('prop-rachas'); if (!box) return;
      const r = lista.map((g) => getPropMetricValue(g, metricKey)).filter((v) => v !== null).map((v) => propHit(v, lineVal));  // del más reciente al más antiguo
      if (!r.length) { box.hidden = true; return; }
      let act = 0; while (act < r.length && r[act] === r[0]) act++;
      let mejor = 0, run = 0; r.forEach((x) => { run = x ? run + 1 : 0; mejor = Math.max(mejor, run); });
      box.hidden = false;
      const cel = (cls, tit, n, sub) => `<div class="${cls}"><small>${tit}</small><b>${n} <span>${n === 1 ? 'partido' : 'partidos'}</span></b><em>${sub}</em></div>`;
      box.innerHTML = cel(r[0] ? 'si' : 'no', 'Racha actual', act, r[0] ? 'superando la marca' : 'sin superarla') + cel(mejor ? 'si' : '', 'Mejor racha', mejor, mejor ? 'superándola seguido' : 'sin racha en el período');
    }
    (function () {
      const go = () => {
        const bc = document.getElementById('prop-bars-container'); if (!bc) return;
        bc.addEventListener('click', (e) => { const c = e.target.closest('.mzb-c'); if (c) { mzChartDetalle(Number(c.dataset.i)); } });
        bc.addEventListener('keydown', (e) => {
          const c = e.target.closest('.mzb-c'); if (!c) return;
          const cols = [...bc.querySelectorAll('.mzb-c')], k = cols.indexOf(c);
          let n = null;
          if (e.key === 'ArrowLeft') n = Math.max(0, k - 1); else if (e.key === 'ArrowRight') n = Math.min(cols.length - 1, k + 1);
          else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = cols.length - 1;
          else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mzChartDetalle(k); return; } else return;
          e.preventDefault(); cols.forEach((x) => { x.tabIndex = -1; }); cols[n].tabIndex = 0; cols[n].focus(); cols[n].scrollIntoView({ block: 'nearest', inline: 'nearest' }); mzChartDetalle(n);
        });
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    })();

    function renderGameLogSuite() {
      try { mzCtxRender(); } catch (e) { /* solo agrega la sección de minutos y rival */ }
      const games = ensureRecentGamesArray();
      const propSelect = document.getElementById('prop-stat-select');
      const propLineInput = document.getElementById('prop-line-input');
      const metricKey = propSelect ? propSelect.value : 'PTS';
      const lineVal = propLineInput ? parseFloat(propLineInput.value) || 0 : 20.5;

      // 1. Analizador: el lugar (Todos / Casa / Visita) filtra todo; el período elegido manda en el gráfico
      const l5Games = games.slice(0, 5), l10Games = games.slice(0, 10);   // para la tabla de promedios
      let pg = propVenue ? games.filter((g) => propIsHome(g) === (propVenue === 'casa')) : games;
      let sinE = { filtro: null };
      try { sinE = propSinEstado(games); } catch (e) { /* sin el filtro */ }
      if (sinE.filtro) pg = pg.filter(sinE.filtro);
      // v281: promedio en esos partidos frente a toda la temporada, en la estadística elegida
      if (sinE.filtro && sinE.n) {
        const prom = (l) => { const v = l.map((g) => getPropMetricValue(g, metricKey)).filter((x) => x !== null); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
        const a = prom(games.filter(sinE.filtro)), t = prom(games), nota = document.getElementById('prop-sin-nota');
        const f1 = (x) => x.toFixed(1).replace('.', ',');
        if (nota && a !== null && t !== null) nota.textContent = `${sinE.n} ${sinE.n === 1 ? 'partido' : 'partidos'} de ${games.length} sin ${sinE.nombres}${propSin.length > 1 ? ' (faltaron los dos)' : ''}: promedia ${f1(a)} ${PROP_LABELS[metricKey] || metricKey} (en toda la temporada, ${f1(t)}).${sinE.n < 5 ? ' Son pocos partidos: míralo como una pista.' : ''}`;
      }
      const hasMetricData = (g) => getPropMetricValue(g, metricKey) !== null;
      const rate = (list) => { const ev = list.filter(hasMetricData); const h = ev.filter((g) => propHit(getPropMetricValue(g, metricKey), lineVal)).length; return { n: ev.length, h, pct: ev.length ? Math.round((h / ev.length) * 100) : 0 }; };
      const nG = pg.length;
      const wins = { 5: nG > 5, 10: nG > 10, 20: nG > 20, 0: true };
      let win = propWin;
      if (!wins[win]) win = [10, 5, 0].find((w) => wins[w]) ?? 0;
      document.querySelectorAll('#prop-win-tiles .mza-t').forEach((t) => {
        const n = Number(t.dataset.n), b = t.querySelector('b'), sm = t.querySelector('small'), lab = t.querySelector('span');
        t.hidden = !wins[n];
        t.classList.toggle('on', n === win);
        if (n === 0 && lab) lab.textContent = 'Temporada';
        if (!wins[n]) return;
        const r = rate(n ? pg.slice(0, n) : pg);
        b.textContent = r.n ? r.pct + '%' : '—';
        b.className = r.n ? propRateClass(r.pct) : 'text-slate-400';
        sm.textContent = r.n ? `${r.h}/${r.n}` + (n ? '' : ' PJ') : 'Sin datos';
      });
      { const vis = [...document.querySelectorAll('#prop-win-tiles .mza-t')].filter((t) => !t.hidden).length; const tg = document.getElementById('prop-win-tiles'); if (tg) tg.style.gridTemplateColumns = `repeat(${vis || 1}, minmax(0, 1fr))`; }
      document.querySelectorAll('#prop-stat-chips button').forEach((x) => x.classList.toggle('on', x.dataset.k === metricKey));
      document.querySelectorAll('#prop-venue button').forEach((x) => x.classList.toggle('on', x.dataset.v === propVenue));
      const chartGamesWin = win ? pg.slice(0, win) : pg;

      const rivals = [...new Set(games.map(propOppAbbr).filter(Boolean))].sort();
      let rival = propRival;
      if (rival === null) { const nx = propNextOpponent(); rival = rivals.includes(nx) ? nx : ''; }
      if (rival && !rivals.includes(rival)) rival = '';
      const rivalSel = document.getElementById('prop-rival-select');
      if (rivalSel) {
        rivalSel.innerHTML = '<option value="">Sin filtro</option>' + rivals.map((r) => `<option value="${r}"${r === rival ? ' selected' : ''}>${r}</option>`).join('');
      }
      const rivalBadge = document.getElementById('hitrate-rival-badge');
      const rivalLabel = document.getElementById('prop-rival-label');
      if (rivalLabel) rivalLabel.textContent = rival ? `vs ${rival}` : 'vs rival';
      const rivalTile = document.getElementById('prop-rival-tile');
      if (rivalTile) rivalTile.style.display = rival ? '' : 'none';
      if (rivalBadge) {
        if (!rival) {
          rivalBadge.textContent = '—';
          rivalBadge.className = 'text-slate-400';
        } else {
          const r = rate(pg.filter((g) => propOppAbbr(g) === rival));
          rivalBadge.textContent = r.n ? `${r.h}/${r.n} (${r.pct}%)` : 'Sin partidos';
          rivalBadge.className = r.n ? propRateClass(r.pct) : 'text-slate-400';
        }
      }
      document.querySelectorAll('#prop-side-toggle button').forEach((b) => b.classList.toggle('on', b.dataset.side === propSide));
      const legendYes = document.getElementById('prop-legend-yes');
      if (legendYes) legendYes.textContent = 'Supera la marca';

      const chartTitle = document.getElementById('prop-chart-title');
      if (chartTitle) {
        const per = win ? `últ. ${Math.min(win, nG)}` : `temporada`;
        chartTitle.textContent = `${PROP_LABELS[metricKey] || metricKey} · marca ${lineVal} · ${per}${propVenue === 'casa' ? ' en casa' : propVenue === 'visita' ? ' de visita' : ''}${sinE.filtro ? ' · sin ' + sinE.nombres : ''}`;
      }

      const barsContainer = document.getElementById('prop-bars-container');
      if (barsContainer) {
        barsContainer.innerHTML = '';
        barsContainer.classList.remove('mzb', 'wide');
        const scrollHint = document.getElementById('prop-scroll-hint'); if (scrollHint) scrollHint.hidden = !(chartGamesWin.length > 10);
        if (!chartGamesWin.length) {
          barsContainer.innerHTML = games.length
            ? `<div class="text-xs text-slate-500 my-auto">No hay partidos ${sinE.filtro ? 'sin ' + escapeHtml(sinE.nombres) + (propSin.length > 1 ? ' a la vez' : '') + (propVenue ? (propVenue === 'casa' ? ' en casa' : ' de visita') : '') : propVenue === 'casa' ? 'en casa' : 'de visita'} para este jugador.</div>`
            : `<div class="text-xs text-slate-500 my-auto">No hay partidos registrados para este jugador. Pulsa "+ Agregar Partido".</div>`;
        } else {
          // Del más antiguo al más reciente (izquierda a derecha); con más de 10 se desliza y abre en el más reciente
          const chartGames = [...chartGamesWin].reverse();
          const minScale = ['STL', 'BLK', 'STK', 'TPM', 'TOV'].includes(metricKey) ? 4 : 10;
          const maxVal = Math.max(lineVal * 1.35, ...chartGames.map((g) => getPropMetricValue(g, metricKey) ?? 0), minScale);

          // Zona de barras propia: la línea de la marca cruza cada barra exactamente en su valor
          barsContainer.classList.add('mzb');
          const wide = chartGames.length > 10;
          const host = document.createElement('div'); host.className = 'mzb-in';
          if (wide) { barsContainer.classList.add('wide'); host.style.minWidth = `${chartGames.length * 36 + 28}px`; }
          barsContainer.appendChild(host);
          // Eje vertical: valores redondos + líneas guía; la marca va en el eje, en amarillo
          const ax = document.createElement('div'); ax.className = 'mzb-ax'; ax.setAttribute('aria-hidden', 'true');
          const axIn = document.createElement('div'); axIn.className = 'mzb-ax-in'; ax.appendChild(axIn);
          const main = document.createElement('div'); main.className = 'mzb-main';
          const plot = document.createElement('div'); plot.className = 'mzb-plot';
          const labels = document.createElement('div'); labels.className = 'mzb-labs'; labels.setAttribute('aria-hidden', 'true');
          const paso = [1, 2, 5, 10, 20, 25, 50].find((st) => maxVal / st <= 4) || 100;
          const linePct = (lineVal / maxVal) * 100;
          for (let v = 0; v <= maxVal + 1e-9; v += paso) {
            const pct = (v / maxVal) * 100;
            const gl = document.createElement('i'); gl.className = 'mzb-g'; gl.style.bottom = `${pct}%`; plot.appendChild(gl);
            if (Math.abs(pct - linePct) < 9) continue;          // no se encima con el número de la marca
            const t = document.createElement('span'); t.className = 'mzb-tk'; t.style.bottom = `${pct}%`; t.textContent = v; axIn.appendChild(t);
          }
          const mk = document.createElement('span'); mk.className = 'mzb-tk mzb-mk'; mk.style.bottom = `${linePct}%`; mk.textContent = lineVal; axIn.appendChild(mk);
          const thresholdLine = document.createElement('div');
          thresholdLine.className = 'mzb-line';
          thresholdLine.style.bottom = `${linePct}%`;
          thresholdLine.innerHTML = `<span>Marca ${lineVal}</span>`;
          plot.appendChild(thresholdLine);
          const unidad = PROP_LABELS[metricKey] || metricKey;
          mzChartSel = { games: chartGames, metricKey, lineVal, unidad };
          chartGames.forEach((g, i) => {
            const val = getPropMetricValue(g, metricKey);
            const opp = String(g.opp || '').replace(/^(vs|@)\s*/i, '');
            const lab = document.createElement('span'); lab.textContent = opp; labels.appendChild(lab);
            const col = document.createElement('div');
            col.dataset.i = i; col.tabIndex = i === chartGames.length - 1 ? 0 : -1; col.setAttribute('role', 'button');
            const quien = `${g.date || ''} ${g.opp || ''}`.trim();
            if (val === null) {
              col.className = 'mzb-c na';
              col.title = 'Sin dato de ESPN para este partido';
              col.setAttribute('aria-label', `${quien}: sin dato de ESPN`);
              col.innerHTML = `<div class="mzb-b" style="height:6%"><em>—</em></div>`;
              plot.appendChild(col);
              return;
            }
            const isOver = propHit(val, lineVal);
            const heightPct = Math.max(3, Math.min(100, (val / maxVal) * 100));
            col.className = 'mzb-c ' + (isOver ? 'si' : 'no');
            col.setAttribute('aria-label', `${quien}: ${val} ${unidad}, ${isOver ? 'supera' : 'no supera'} la marca ${lineVal}`);
            col.innerHTML = `<div class="mzb-b" style="height:${heightPct}%"><em>${val}</em></div>`;
            plot.appendChild(col);
          });
          main.appendChild(plot);
          main.appendChild(labels);
          host.appendChild(ax);
          host.appendChild(main);
          if (wide) barsContainer.scrollLeft = barsContainer.scrollWidth;
        }
        mzChartDetalle(null);
        mzChartRachas(chartGamesWin, metricKey, lineVal);
      }

      // 2. Render Splits & Averages Table (Últimos 5, Últimos 10, Local, Visitante)
      const splitsTbody = document.getElementById('splits-summary-tbody');
      if (splitsTbody) {
        splitsTbody.innerHTML = '';

        function buildSplitRow(label, subset, highlightClass = '') {
          if (!subset.length) return '';
          const n = subset.length;
          const avg = (key) => (subset.reduce((acc, item) => acc + (Number(item[key]) || 0), 0) / n).toFixed(1);
          const avgOpt = (key) => {
            const v = avgDefFromGames(subset, key);
            return isNaN(v) ? '—' : v.toFixed(1);
          };
          const avgPts = parseFloat(avg('pts'));
          const avgReb = parseFloat(avg('reb'));
          const avgAst = parseFloat(avg('ast'));
          const pra = (avgPts + avgReb + avgAst).toFixed(1);
          const avgPm = avgDefFromGames(subset, 'plusMinus');
          const pmFormatted = isNaN(avgPm) ? '—' : (avgPm > 0 ? '+' : '') + avgPm.toFixed(1);

          return `
            <tr class="hover:bg-slate-800/50 transition ${highlightClass}">
              <td class="font-bold text-white">${label}</td>
              <td class="text-slate-400">${n}</td>
              <td>${avg('min')}</td>
              <td class="text-emerald-400 font-black">${avgPts.toFixed(1)}</td>
              <td>${avgReb.toFixed(1)}</td>
              <td>${avgAst.toFixed(1)}</td>
              <td class="text-amber-300 font-black">${pra}</td>
              <td>${avg('tpm')}</td>
              <td class="text-amber-300">${avgOpt('stl')}</td>
              <td class="text-amber-300">${avgOpt('blk')}</td>
              <td>${aggFgPct(subset)}</td>
              <td class="${isNaN(avgPm) ? 'text-slate-500' : avgPm >= 0 ? 'text-emerald-400' : 'text-rose-400'}">${pmFormatted}</td>
            </tr>
          `;
        }

        const homeGames = games.filter((g) => g.isHome || String(g.opp || '').toLowerCase().startsWith('vs'));
        const awayGames = games.filter((g) => !g.isHome && String(g.opp || '').toLowerCase().startsWith('@'));

        let rowsHtml = '';
        rowsHtml += buildSplitRow(games.length > 5 ? 'Últimos 5 partidos' : `Temporada (${games.length} PJ)`, l5Games, 'bg-emerald-500/5');
        if (games.length > 5) rowsHtml += buildSplitRow(games.length >= 10 ? 'Últimos 10 partidos' : `Temporada (${games.length} PJ)`, l10Games);
        rowsHtml += buildSplitRow('En casa', homeGames);
        rowsHtml += buildSplitRow('De visita', awayGames);
        mzBuildSplitRow = buildSplitRow;

        splitsTbody.innerHTML = rowsHtml || `<tr><td colspan="12" class="text-center text-slate-500 py-3">Sin datos de splits disponibles</td></tr>`;
      }

      // 3. Render Detailed Game Log Table
      const gamelogTbody = document.getElementById('gamelog-tbody');
      const limitSelect = document.getElementById('gamelog-limit-select');
      const maxRows = limitSelect ? parseInt(limitSelect.value, 10) || 10 : 10;
      const visibleGames = games.slice(0, maxRows);

      if (gamelogTbody) {
        gamelogTbody.innerHTML = '';
        if (!visibleGames.length) {
          gamelogTbody.innerHTML = `<tr><td colspan="15" class="text-center text-slate-500 py-4">Sin partidos registrados. Pulsa "Sincronizar ahora" o "+ Agregar".</td></tr>`;
        } else {
          visibleGames.forEach((g, idx) => {
            const pts = Number(g.pts) || 0;
            const reb = Number(g.reb) || 0;
            const ast = Number(g.ast) || 0;
            const pra = pts + reb + ast;
            const currentPropVal = getPropMetricValue(g, metricKey);
            const isOver = currentPropVal > lineVal;
            const isWin = String(g.result || '').toUpperCase().startsWith('W');
            const pmKnown = hasDefensiveStat(g, 'plusMinus');
            const pm = pmKnown ? Number(g.plusMinus) : 0;
            const stlVal = hasDefensiveStat(g, 'stl') ? Number(g.stl) : null;
            const blkVal = hasDefensiveStat(g, 'blk') ? Number(g.blk) : null;
            const defCls = (isTarget, v) => v === null
              ? 'text-slate-500'
              : (isTarget ? (isOver ? 'text-emerald-400 underline' : 'text-rose-400') : 'text-amber-300');
            const stlCls = defCls(metricKey === 'STL' || metricKey === 'STK', stlVal);
            const blkCls = defCls(metricKey === 'BLK' || metricKey === 'STK', blkVal);

            const tr = document.createElement('tr');
            tr.className = 'hover:bg-slate-800/70 transition cursor-pointer group';
            tr.title = 'Clic para editar los datos de este partido';
            tr.innerHTML = `
              <td class="text-slate-300 font-semibold">${g.date || '—'}</td>
              <td class="font-bold text-white">${g.opp || 'vs NBA'}</td>
              <td>
                <span class="px-1.5 py-0.5 rounded text-[11px] font-black ${isWin ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'}">
                  ${mzMarcadorPropio(g.result) || '—'}
                </span>
              </td>
              <td>${g.min ?? '—'}</td>
              <td class="font-black ${metricKey === 'PTS' ? (isOver ? 'text-emerald-400 underline' : 'text-rose-400') : 'text-white'}">${pts}</td>
              <td class="font-bold ${metricKey === 'REB' ? (isOver ? 'text-emerald-400 underline' : 'text-rose-400') : ''}">${reb}</td>
              <td class="font-bold ${metricKey === 'AST' ? (isOver ? 'text-emerald-400 underline' : 'text-rose-400') : ''}">${ast}</td>
              <td class="font-black ${metricKey === 'PRA' ? (isOver ? 'text-emerald-400 underline' : 'text-rose-400') : 'text-amber-300'}">${pra}</td>
              <td class="font-bold ${stlCls}" title="Robos">${stlVal === null ? '—' : stlVal}</td>
              <td class="font-bold ${blkCls}" title="Bloqueos">${blkVal === null ? '—' : blkVal}</td>
              <td>${g.tpm ?? 0}-${g.tpa ?? 0}</td>
              <td>${g.fgPct || '—'}</td>
              <td class="text-slate-300">${g.ft || '—'}</td>
              <td class="font-bold ${!pmKnown ? 'text-slate-500' : pm > 0 ? 'text-emerald-400' : pm < 0 ? 'text-rose-400' : 'text-slate-400'}">${!pmKnown ? '—' : pm > 0 ? `+${pm}` : pm}</td>
              <td class="text-right">
                <button type="button" data-del-game="${idx}" class="text-slate-500 hover:text-rose-400 p-1 opacity-70 group-hover:opacity-100" title="Eliminar partido">
                  <i class="ph ph-trash"></i>
                </button>
              </td>
            `;

            tr.addEventListener('click', (ev) => {
              const delBtn = ev.target.closest('button[data-del-game]');
              if (delBtn) {
                ev.stopPropagation();
                deleteGameAt(idx);
                return;
              }
              promptEditGameLogRow(idx);
            });

            gamelogTbody.appendChild(tr);
          });
        }
      }
    }

    /*************************************************************************
     * 5C. EDITOR REAL DE PARTIDOS (GAME LOG): editar, agregar y eliminar
     *************************************************************************/
    let gameEditorIndex = null; // null = partido nuevo

    function openGameEditor(idx = null) {
      const games = ensureRecentGamesArray();
      const isNew = idx === null;
      const g = isNew ? null : games[idx];
      if (!isNew && !g) return;

      gameEditorIndex = idx;
      const setVal = (id, v) => { const el = document.getElementById(id); if (el) el.value = v ?? ''; };
      const optNum = (k) => (hasDefensiveStat(g, k) ? g[k] : '');

      document.getElementById('game-editor-title').textContent = isNew ? 'Agregar partido' : 'Editar partido';
      document.getElementById('game-editor-delete').classList.toggle('hidden', isNew);

      setVal('ge-date', isNew ? new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }) : g.date);
      setVal('ge-opp', isNew ? 'vs ' : g.opp);
      setVal('ge-result', isNew ? '' : (g.result === '—' ? '' : g.result));
      setVal('ge-min', isNew ? '' : g.min);
      setVal('ge-pts', isNew ? '' : g.pts);
      setVal('ge-reb', isNew ? '' : g.reb);
      setVal('ge-ast', isNew ? '' : g.ast);
      setVal('ge-pm', isNew ? '' : optNum('plusMinus'));
      setVal('ge-stl', isNew ? '' : optNum('stl'));
      setVal('ge-blk', isNew ? '' : optNum('blk'));
      setVal('ge-tpm', isNew ? '' : g.tpm);
      setVal('ge-tpa', isNew ? '' : g.tpa);
      setVal('ge-fgpct', isNew ? '' : String(g.fgPct || '').replace('—', '').replace('%', ''));
      setVal('ge-ft', isNew ? '' : (g.ft && g.ft !== '—' ? g.ft : ''));

      document.getElementById('game-editor-modal').classList.remove('hidden');
      setTimeout(() => document.getElementById(isNew ? 'ge-opp' : 'ge-pts')?.focus(), 50);
    }

    function closeGameEditor() {
      document.getElementById('game-editor-modal')?.classList.add('hidden');
      gameEditorIndex = null;
    }

    function saveGameEditor() {
      currentCardData.editada = true;   // v292: partido agregado o cambiado a mano
      const games = ensureRecentGamesArray();
      const val = (id) => (document.getElementById(id)?.value ?? '').trim();
      // Número; vacío => fallback (0 para stats básicas, null para "sin dato")
      const num = (id, fallback = 0) => {
        const v = val(id);
        if (v === '') return fallback;
        const n = parseFloat(v.replace(',', '.'));
        return isNaN(n) ? fallback : n;
      };

      const opp = val('ge-opp') || 'vs NBA';
      const ftStr = val('ge-ft');
      const ft = parseMadeAttempted(ftStr);
      const fgRaw = val('ge-fgpct').replace('%', '');
      const fgNum = parseFloat(fgRaw.replace(',', '.'));
      const existing = gameEditorIndex !== null ? games[gameEditorIndex] : null;

      const game = Object.assign({}, existing || {}, {
        date: val('ge-date') || new Date().toLocaleDateString('es-ES', { day: '2-digit', month: 'short' }),
        opp,
        isHome: !opp.startsWith('@'),
        result: val('ge-result') || '—',
        min: Math.max(0, num('ge-min')),
        pts: Math.max(0, num('ge-pts')),
        reb: Math.max(0, num('ge-reb')),
        ast: Math.max(0, num('ge-ast')),
        stl: num('ge-stl', null),
        blk: num('ge-blk', null),
        tpm: Math.max(0, num('ge-tpm')),
        tpa: Math.max(0, num('ge-tpa')),
        fgPct: isNaN(fgNum) ? '—' : `${fgNum.toFixed(1)}%`,
        ft: ftStr || '—',
        ftm: ft.made ?? 0,
        fta: ft.att ?? 0,
        plusMinus: num('ge-pm', null),
        manual: true
      });

      if (existing) {
        games[gameEditorIndex] = game;
      } else {
        games.unshift(game);
      }

      closeGameEditor();
      addPlayerToRecentHistory(currentCardData);
      renderCard();
      setStatus(existing ? 'Partido actualizado' : 'Partido agregado al historial');
    }

    function deleteGameAt(idx) {
      const games = ensureRecentGamesArray();
      const g = games[idx];
      if (!g) return;
      currentCardData.editada = true;   // v292
      // Recordamos los partidos de ESPN eliminados para que la sync no los "resucite"
      if (g.eventId) {
        currentCardData.deletedEventIds = currentCardData.deletedEventIds || [];
        currentCardData.deletedEventIds.push(String(g.eventId));
      }
      games.splice(idx, 1);
      addPlayerToRecentHistory(currentCardData);
      renderCard();
    }

    // Al sincronizar con ESPN se conservan tus ediciones, tus partidos agregados y lo que eliminaste
    function mergeLiveGamesWithManualEdits(existingGames, liveGames) {
      const deleted = new Set((currentCardData?.deletedEventIds || []).map(String));
      const manual = (existingGames || []).filter((g) => g && g.manual);
      const byEvent = new Map(manual.filter((g) => g.eventId).map((g) => [String(g.eventId), g]));
      const merged = liveGames
        .filter((g) => !deleted.has(String(g.eventId)))
        .map((g) => (byEvent.has(String(g.eventId)) ? byEvent.get(String(g.eventId)) : g));
      const custom = manual.filter((g) => !g.eventId);
      return [...custom, ...merged];
    }

    document.getElementById('game-editor-save')?.addEventListener('click', saveGameEditor);
    document.getElementById('game-editor-cancel')?.addEventListener('click', closeGameEditor);
    document.getElementById('game-editor-close')?.addEventListener('click', closeGameEditor);
    document.getElementById('game-editor-delete')?.addEventListener('click', () => {
      if (gameEditorIndex !== null) deleteGameAt(gameEditorIndex);
      closeGameEditor();
    });
    document.getElementById('game-editor-modal')?.addEventListener('click', (e) => {
      if (e.target.id === 'game-editor-modal') closeGameEditor();
    });
    document.addEventListener('keydown', (e) => {
      const m = document.getElementById('game-editor-modal');
      if (!m || m.classList.contains('hidden')) return;
      if (e.key === 'Escape') closeGameEditor();
      if (e.key === 'Enter' && e.target.tagName === 'INPUT') saveGameEditor();
    });

    // Inline Quick Editor for a Game Log Row (No alert/confirm used)
    function promptEditGameLogRow(gameIdx) {
      const games = ensureRecentGamesArray();
      const g = games[gameIdx];
      if (!g) return;

      openGameEditor(gameIdx);
    }

    // Workspace View Switcher (Both / Card Only / GameLog Only)
    function setWorkspaceView(mode) {
      const cardCol = document.getElementById('workspace-card-col');
      const gamelogCol = document.getElementById('workspace-gamelog-col');
      const grid = document.getElementById('workspace-grid');

      const btnBoth = document.getElementById('tab-btn-both');
      const btnCard = document.getElementById('tab-btn-card');
      const btnLog = document.getElementById('tab-btn-gamelog');

      const activeClass = 'px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 bg-emerald-500 text-slate-950 shadow';
      const inactiveClass = 'px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 text-slate-300 hover:text-white';

      btnBoth.className = mode === 'both' ? activeClass : inactiveClass;
      btnCard.className = mode === 'card' ? activeClass : inactiveClass;
      btnLog.className = mode === 'gamelog' ? activeClass : inactiveClass;

      if (mode === 'card') {
        cardCol.classList.remove('hidden');
        cardCol.className = 'xl:col-span-12 flex flex-col items-center';
        gamelogCol.classList.add('hidden');
      } else if (mode === 'gamelog') {
        cardCol.classList.add('hidden');
        gamelogCol.classList.remove('hidden');
        gamelogCol.className = 'xl:col-span-12 flex flex-col gap-4 w-full max-w-4xl mx-auto';
      } else {
        cardCol.classList.remove('hidden');
        cardCol.className = 'xl:col-span-6 flex flex-col items-center';
        gamelogCol.classList.remove('hidden');
        gamelogCol.className = 'xl:col-span-6 flex flex-col gap-4 w-full';
      }

      setTimeout(handleResponsiveCardScale, 30);
    }

    /*************************************************************************
     * 6. RENDER RECENTLY VIEWED BAR
     *************************************************************************/
    function renderRecentPlayersBar() {
      const container = document.getElementById('recent-players-container');
      const labelBadge = document.getElementById('recent-label-badge');
      if (!container || !labelBadge) return;

      container.innerHTML = '';
      container.appendChild(labelBadge);

      if (!recentPlayersHistory.length) {
        const emptySpan = document.createElement('span');
        emptySpan.className = 'text-xs text-slate-500 italic py-0.5';
        emptySpan.textContent = 'Sin búsquedas recientes';
        container.appendChild(emptySpan);
        return;
      }

      recentPlayersHistory.forEach((player) => {
        const isCurrent = String(player.id) === String(currentCardData.id);
        const displayName = `${player.firstName} ${player.lastName}`;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `pl-1 pr-2.5 py-0.5 rounded-full text-xs font-semibold shrink-0 transition border flex items-center gap-1.5 ${
          isCurrent
            ? 'bg-emerald-500 text-slate-950 border-emerald-400 font-bold shadow'
            : 'bg-slate-800/90 hover:bg-slate-700 text-slate-300 border-slate-700'
        }`;

        btn.innerHTML = `
          <img 
            src="${player.headshot}" 
            alt="${displayName}" 
            class="recent-thumb-img"
            onerror="this.onerror=null;this.src='https://placehold.co/32x32/334155/ffffff?text=P';"
          />
          <span class="capitalize text-[11px]">${displayName.toLowerCase()}</span>
        `;

        btn.onclick = () => {
          currentCardData = JSON.parse(JSON.stringify(player));
          addPlayerToRecentHistory(currentCardData);
          try { mzPlayerFirst(true); } catch (e) { /* idem */ }
          renderCard();
          setStatus(`Revisando: ${player.firstName} ${player.lastName}`);
          if (currentCardData.espnId || currentCardData.id) {
            syncCurrentPlayerPostGameday(currentCardData.espnId || currentCardData.id, true);
          }
        };

        container.appendChild(btn);
      });
    }

    function setStatus(text, isLoading = false) {
      const statusText = document.getElementById('api-status-text');
      const statusDot = document.getElementById('api-status-dot');
      if (statusText) { statusText.textContent = text; statusText.title = text; }
      if (statusDot) {
        statusDot.className = isLoading
          ? 'w-2 h-2 rounded-full bg-amber-400 animate-ping'
          : 'w-2 h-2 rounded-full bg-emerald-400';
      }
    }

    function setGameLogSyncBadge(text, isLive = true) {
      const pill = document.getElementById('gamelog-sync-pill');
      const txt = document.getElementById('gamelog-sync-text');
      if (txt) txt.textContent = text;
      if (pill) {
        pill.className = isLive
          ? 'px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1'
          : 'px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1';
      }
    }

    /*************************************************************************
     * 6B. LIVE NBA SCOREBOARD & REAL BOXSCORE MODAL (POST-GAMEDAY UPDATES)
     *************************************************************************/
    let currentScoreboardDate = new Date();

    function formatYYYYMMDD(dateObj) {
      const y = dateObj.getFullYear();
      const m = String(dateObj.getMonth() + 1).padStart(2, '0');
      const d = String(dateObj.getDate()).padStart(2, '0');
      return `${y}${m}${d}`;
    }

    function formatInputDate(dateObj) {
      const y = dateObj.getFullYear();
      const m = String(dateObj.getMonth() + 1).padStart(2, '0');
      const d = String(dateObj.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    }

    function shiftScoreboardDate(daysDelta) {
      currentScoreboardDate.setDate(currentScoreboardDate.getDate() + daysDelta);
      const picker = document.getElementById('scoreboard-date-picker');
      if (picker) picker.value = formatInputDate(currentScoreboardDate);
      fetchNBAScoreboard();
    }

    // Pestañas: -1 anoche, 0 hoy, 1 mañana (respecto de la fecha de hoy)
    function sbGo(d) {
      const t = new Date(); t.setDate(t.getDate() + d);
      currentScoreboardDate = t;
      const picker = document.getElementById('scoreboard-date-picker');
      if (picker) picker.value = formatInputDate(t);
      // Fecha elegida a propósito: si ese día no hay partidos, se avisa (no se salta a otro día)
      fetchNBAScoreboard(formatYYYYMMDD(t));
    }
    // Día sin partidos: busca la próxima jornada (hasta 10 días) y ofrece ir
    async function sbNextGameDay(from) {
      for (let i = 1; i <= 10; i++) {
        const d = new Date(from); d.setDate(d.getDate() + i);
        try {
          const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${formatYYYYMMDD(d)}`);
          const j = r.ok ? await r.json() : null;
          if ((j?.events || []).length) return { d, n: j.events.length };
        } catch (e) { return null; }
      }
      return null;
    }
    function sbGoDate(ymd) {
      const t = new Date(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8));
      currentScoreboardDate = t;
      const picker = document.getElementById('scoreboard-date-picker');
      if (picker) picker.value = formatInputDate(t);
      fetchNBAScoreboard(ymd);
    }
    // Tira de 7 dias (3 antes y 3 despues de hoy): lun/14 ... se reconstruye si cambia el dia
    let sbDaysKey = '';
    function sbBuildDays() {
      const box = document.getElementById('sb-days'); if (!box) return;
      const hoy = new Date(), key = formatYYYYMMDD(hoy);
      if (key === sbDaysKey && box.children.length) return;
      sbDaysKey = key;
      const dn = ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'];
      box.innerHTML = [-3, -2, -1, 0, 1, 2, 3].map((d) => {
        const t = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + d);
        return `<button type="button" class="sb-d${d === 0 ? ' hoy' : ''}" data-d="${d}" onclick="sbGo(${d})" aria-label="${d === 0 ? 'Hoy' : d === -1 ? 'Anoche' : d === 1 ? 'Mañana' : dn[t.getDay()]} ${t.getDate()}"><small>${d === 0 ? 'HOY' : dn[t.getDay()]}</small>${t.getDate()}</button>`;
      }).join('');
    }
    try { sbBuildDays(); } catch (e) { /* se arma en sbMarkTab */ }
    function sbMarkTab() {
      sbBuildDays();
      const dia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const diff = Math.round((dia(currentScoreboardDate) - dia(new Date())) / 86400000);
      let hit = false;
      document.querySelectorAll('#sb-seg .sb-d').forEach((b) => { const on = Number(b.dataset.d) === diff; b.classList.toggle('on', on); hit = hit || on; });
      document.querySelector('#sb-seg .sb-cal')?.classList.toggle('on', !hit);
    }
    // Al abrir: «Hoy», salvo que anoche siga un partido en vivo o que hoy no haya partidos
    async function sbSmartStart() {
      try {
        const hoy = formatYYYYMMDD(new Date());
        const yd = new Date(); yd.setDate(yd.getDate() - 1); const ymdY = formatYYYYMMDD(yd);
        // Visita repetida: muestra al instante la última jornada guardada (máx. 6 h) mientras llega la de ESPN
        try {
          const c = JSON.parse(localStorage.getItem('mz_sb_c') || 'null');
          if (c && c.data && (c.ymd === hoy || c.ymd === ymdY) && Date.now() - c.t < 6 * 3600e3) {
            const cd = new Date(Number(c.ymd.slice(0, 4)), Number(c.ymd.slice(4, 6)) - 1, Number(c.ymd.slice(6, 8)));
            currentScoreboardDate = cd;
            window.__sbLast = { ymd: c.ymd, data: c.data, t: Date.now() };
            fetchNBAScoreboard(null, true);
            currentScoreboardDate = new Date();
          }
        } catch (e) { /* sin copia guardada */ }
        const pY = mzSbGet(ymdY);
        let d = null;
        d = await mzSbGet(hoy);
        if (d) window.__sbLast = { ymd: hoy, data: d, t: Date.now() };   // fetchNBAScoreboard lo reutiliza una vez (evita pedir lo mismo dos veces)
        const evs = d?.events || [];
        // Abre siempre en «Hoy». Solo muestra anoche si un partido de anoche sigue en vivo
        // (pasada la medianoche) o si hoy no hay partidos.
        // v312: los partidos de ayer solo pueden seguir en vivo poco después de la medianoche de Nueva York (o si aquí ya es
        // mañana y allá todavía no). Fuera de eso no se espera el pedido de ayer: la portada aparece antes en la primera visita.
        let ayerPuede = true;
        try {
          const pt = {}; new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).forEach((x) => { pt[x.type] = x.value; });
          ayerPuede = `${pt.year}${pt.month}${pt.day}` !== hoy || Number(pt.hour) < 4;
        } catch (e) { /* sin zona horaria: se espera como antes */ }
        if (!evs.some((e) => e.status?.type?.state && e.status.type.state !== 'pre') && (ayerPuede || !evs.length)) {
          const y = yd;
          const dy = await pY;
          const yEvs = dy?.events || [];
          const yLive = yEvs.some((e) => e.status?.type?.state === 'in');
          if (yEvs.length && (yLive || !evs.length)) {
            currentScoreboardDate = y;
            const picker = document.getElementById('scoreboard-date-picker');
            if (picker) picker.value = formatInputDate(y);
            window.__sbLast = { ymd: ymdY, data: dy, t: Date.now() };   // ya la tenemos: no se pide dos veces
          }
        }
      } catch (e) { /* si falla, se queda en hoy */ }
      fetchNBAScoreboard();
    }

    // v259: marcador de ESPN compartido. Al abrir, varias partes (lista de partidos, cinta, «Anoche», línea en vivo) pedían
    // el mismo día por separado (hasta 5 pedidos de 100–180 KB). Ahora el mismo día se pide una vez y se reparte durante 15 s.
    function mzSbGet(ymd, maxAge = 15000) {
      const M = (window.__mzSbMem ||= {}), k = ymd || 'hoy-espn', c = M[k];
      if (c && Date.now() - c.t < maxAge) return c.p;
      let p;
      const e = window.__sbEarly;
      const pedir = () => fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?${ymd ? `dates=${ymd}&` : ''}_cb=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      // el pedido que hizo index.html al abrir. v292: ese sale antes de que exista el respaldo de ESPN; si falló (teléfonos que
      // no llegan a ESPN), se pide de nuevo, ahora con respaldo. Antes quedaba vacío y la portada mostraba anoche todo el día.
      if (ymd && e && e.ymd === ymd && !e.usado) { e.usado = 1; p = Promise.resolve(e.p).then((d) => (d && Array.isArray(d.events) ? d : pedir())); }
      else p = pedir();
      M[k] = { t: Date.now(), p };
      p.then((d) => { if (!d && M[k] && M[k].p === p) delete M[k]; });   // si falló, el próximo lo vuelve a pedir
      return p;
    }
    function setScoreboardToday() {
      currentScoreboardDate = new Date();
      const picker = document.getElementById('scoreboard-date-picker');
      if (picker) picker.value = formatInputDate(currentScoreboardDate);
      fetchNBAScoreboard();
    }

    /* ---------- PARTIDO DE LA NOCHE: el más interesante de una jornada ya terminada ---------- */
    // Marcas de agua de las tarjetas: se piden al acercarse a la pantalla (ahorra decenas de imágenes al abrir)
    let mzWmIO = null;
    function mzWmSet(c) { if (c._wm) { c.style.setProperty('--awl', c._wm[0]); c.style.setProperty('--hml', c._wm[1]); c._wm = null; } }
    function mzWmWatch(card) {
      if (!('IntersectionObserver' in window)) { mzWmSet(card); return; }
      if (!mzWmIO) mzWmIO = new IntersectionObserver((en) => en.forEach((e) => { if (e.isIntersecting) { mzWmSet(e.target); mzWmIO.unobserve(e.target); } }), { rootMargin: '300px 0px' });
      mzWmIO.observe(card);
    }
    function mzStarGame(strip) {
      const cards = [...strip.querySelectorAll('.sbc')];
      if (cards.length < 2 || !cards.every((c) => c._mz && c._mz.done)) return;   // solo con la jornada completa
      let best = null;
      cards.forEach((c) => {
        const m = c._mz, margin = Math.abs(m.a - m.h), ot = (/(\d)OT/.exec(m.det) || [0, /OT/.test(m.det) ? 1 : 0])[1] | 0;
        const score = Math.max(0, 25 - margin) + (ot ? 12 + 3 * ot : 0) + Math.min(10, Math.max(0, (m.a + m.h - 200) / 4)) +
                      (m.pts >= 40 ? 10 + Math.min(8, (m.pts - 40) / 2) : Math.max(0, (m.pts - 25) / 2));
        let why = '';
        if (ot) why = ot > 1 ? 'Se definió en ' + (ot === 2 ? 'dos' : ot === 3 ? 'tres' : ot) + ' tiempos extra' : 'Se definió en tiempo extra';
        else if (margin <= 3) why = 'Final apretado: ' + margin + (margin === 1 ? ' punto' : ' puntos');
        else if (m.pts >= 40 && m.who) why = m.who + ' anotó ' + m.pts;
        else if (m.who && m.pts >= 30) why = 'Gran noche de ' + m.who + ': ' + m.pts + ' puntos';
        else why = 'Un duelo de muchos puntos: ' + (m.a + m.h) + ' en total';
        if (!best || score > best.score) best = { c, score, why };
      });
      if (!best) return;
      best.c.classList.add('star');
      best.c.insertAdjacentHTML('afterbegin', '<div class="sbc-why"><b><i class="ph ph-star" aria-hidden="true"></i> PARTIDO DE LA NOCHE</b><span>' + bxEsc(best.why) + '</span></div>');
      // v208: si el motivo ya nombra al jugador («I. Quickley anotó 40»), no se repite abajo
      const who = best.c._mz.who;
      if (who && best.why.includes(who)) { const f = best.c.querySelector('.sbc-f > span'); if (f) f.textContent = 'Estadísticas del partido'; }
      strip.prepend(best.c);
    }

    // v206: firma de lo que se ve en cada tarjeta (estado, reloj, marcador, máximo anotador).
    // Si la actualización automática trae lo mismo, no se rehacen las tarjetas (menos batería, no se pierde un toque).
    let mzSbFirma = '';
    function mzSbFirmaDe(ymd, events) {
      return ymd + '|' + events.map((ev) => { const st = ev.status || {}, cs = (ev.competitions && ev.competitions[0] && ev.competitions[0].competitors) || [];
        return [ev.id, st.type && st.type.state, st.type && st.type.shortDetail, st.displayClock, st.period].concat(cs.map((c) => c.score + ':' + ((c.leaders || []).map((l) => (l.leaders && l.leaders[0] && l.leaders[0].displayValue) || '').join(',')))).join('~'); }).join('#');
    }
    async function fetchNBAScoreboard(customYYYYMMDD = null, desdeCopia = false, auto = false) {
      const strip = document.getElementById('scoreboard-games-strip');
      const spinIcon = document.getElementById('scoreboard-spin-icon');
      const dateLabel = document.getElementById('scoreboard-date-label');
      if (!strip) return;

      if (spinIcon) spinIcon.classList.add('animate-spin');

      const ymd = customYYYYMMDD || formatYYYYMMDD(currentScoreboardDate);
      try {
        const cacheBuster = Date.now();
        const url = customYYYYMMDD
          ? `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${ymd}&_cb=${cacheBuster}`
          : `https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=${ymd}&_cb=${cacheBuster}`;

        let data = null;
        const prev = window.__sbLast; window.__sbLast = null;
        if (!customYYYYMMDD && prev && prev.ymd === ymd && Date.now() - prev.t < 15000) data = prev.data;
        else {
          // v207: un pedido colgado (mala señal) se corta: 8 s en las actualizaciones automáticas, 15 s al abrir o cambiar de día
          const ctl = typeof AbortController === 'function' ? new AbortController() : null;
          const tmo = ctl ? setTimeout(() => ctl.abort(), auto ? 8000 : 15000) : null;
          try {
            const res = await fetch(url, ctl ? { signal: ctl.signal } : undefined);
            if (auto && !res.ok) throw new Error('ESPN respondió ' + res.status);   // falla pasajera: se reintenta en la próxima vuelta
            data = res.ok ? await res.json() : null;
          } finally { if (tmo) clearTimeout(tmo); }
        }

        // If selected date has 0 games and user just opened the app, fallback to default active NBA scoreboard day
        if ((!data?.events || data.events.length === 0) && !customYYYYMMDD && ymd === formatYYYYMMDD(new Date())) {
          const defaultData = await mzSbGet('');
          if (defaultData) {
            if (defaultData?.events?.length > 0) {
              data = defaultData;
              const firstDate = new Date(defaultData.events[0].date);
              if (!isNaN(firstDate.getTime())) {
                currentScoreboardDate = firstDate;
                const picker = document.getElementById('scoreboard-date-picker');
                if (picker) picker.value = formatInputDate(firstDate);
              }
            }
          }
        }

        const events = data?.events || [];
        // v207: si una actualización automática llega vacía pero ya hay partidos en pantalla, es una falla de ESPN: se dejan los que hay
        if (auto && !events.length && strip.querySelector('.sbc[data-ev]')) return;
        if (!customYYYYMMDD && !desdeCopia && events.length) { try { localStorage.setItem('mz_sb_c', JSON.stringify({ ymd, t: Date.now(), data })); } catch (e) { /* sin espacio: no pasa nada */ } }
        lastScoreboardEvents = events;
        try { mzFavPaint(events); } catch (e) { /* favoritos: no debe afectar a la jornada */ }
        scoreboardHasLive = events.some((ev) => ev.status?.type?.state === 'in');
        if (dateLabel) {
          const dDif = Math.round((new Date(currentScoreboardDate).setHours(12, 0, 0, 0) - new Date().setHours(12, 0, 0, 0)) / 86400000);
          const cuando = dDif === 0 ? 'hoy' : dDif === -1 ? 'anoche' : dDif === 1 ? 'mañana' : 'el ' + currentScoreboardDate.toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(',', '');
          // v208: con la jornada andando, cuántos van en vivo, terminados y por jugar
          const nEst = (st) => events.filter((ev) => ev.status?.type?.state === st).length;
          const nIn = nEst('in'), nPost = nEst('post'), nPre = nEst('pre');
          dateLabel.textContent = nIn || (nPost && nPre)
            ? [nIn ? `${nIn} en vivo` : '', nPost ? `${nPost} ${nPost === 1 ? 'final' : 'finales'}` : '', nPre ? `${nPre} por jugar` : ''].filter(Boolean).join(' · ')
            : `${events.length} ${events.length === 1 ? 'partido' : 'partidos'} ${cuando}`;
        }
        sbMarkTab();
        document.getElementById('sb-live-dot')?.classList.toggle('on', scoreboardHasLive);
        const sbTt = document.getElementById('sb-title-txt');
        if (sbTt) sbTt.textContent = scoreboardHasLive ? 'En vivo' : 'Jornada NBA';

        if (!events.length) {
          const dia = currentScoreboardDate.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
          strip.innerHTML = `<div class="sb-empty"><b>No hay partidos el ${bxEsc(dia)}</b><span>Buscando la próxima jornada…</span></div>`;
          const asked = currentScoreboardDate.getTime();
          sbNextGameDay(currentScoreboardDate).then((nx) => {
            if (currentScoreboardDate.getTime() !== asked || !strip.querySelector('.sb-empty')) return;
            const sp = strip.querySelector('.sb-empty span');
            if (!nx) { sp.textContent = 'Usa Anoche, Hoy o el calendario para ver otra jornada.'; return; }
            const nd = nx.d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });
            sp.outerHTML = `<button type="button" onclick="sbGoDate('${formatYYYYMMDD(nx.d)}')">Ver la próxima jornada: ${bxEsc(nd)} · ${nx.n} ${nx.n === 1 ? 'partido' : 'partidos'}</button>`;
          });
          return;
        }

        const firma = mzSbFirmaDe(ymd, events);
        if (auto && firma === mzSbFirma && strip.querySelector('.sbc[data-ev]')) return;   // v206: nada cambió
        mzSbFirma = firma;
        // v206: marcadores de antes, para el destello del equipo que anotó
        const antes = {};
        strip.querySelectorAll('.sbc[data-ev]').forEach((c) => { if (c._mz) antes[c.dataset.ev] = c._mz; });
        const prevStripScroll = strip.scrollLeft;
        strip.innerHTML = '';
        events.forEach((ev, evI) => {
          const comp = ev.competitions?.[0] || {};
          const competitors = comp.competitors || [];
          const away = competitors.find((c) => c.homeAway === 'away') || competitors[0] || {};
          const home = competitors.find((c) => c.homeAway === 'home') || competitors[1] || {};

          const statusType = ev.status?.type || {};
          const isCompleted = statusType.completed === true;
          const isInProgress = statusType.state === 'in';
          const statusShort = (statusType.state === 'pre' && mzGameTimeEs(ev.date)) || mzStatusEs(mzDetFix(ev.status, statusType.shortDetail || statusType.detail || 'Programado'));

          const awayScore = away.score ?? '0';
          const homeScore = home.score ?? '0';
          const awayWon = isCompleted && Number(awayScore) > Number(homeScore);
          const homeWon = isCompleted && Number(homeScore) > Number(awayScore);

          // Extract top performer leader if available
          let leaderText = 'Ver estadísticas del partido';
          const leaders = comp.leaders || [];
          const ptsLeaderCat = leaders.find((l) => l.name === 'points' || l.name === 'rating') || leaders[0];
          const topLeader = ptsLeaderCat?.leaders?.[0];
          if (topLeader?.athlete?.shortName) {
            leaderText = `${topLeader.athlete.shortName}: ${topLeader.displayValue}`;
          }

          const sbFirst = strip.querySelectorAll('.sbc:not(.sbc-sk)').length < 4;
          // v296: la tarjeta es un div con rol de botón para poder llevar adentro los botones de «¿A quién apoyas?»
          const card = document.createElement('div');
          card.setAttribute('role', 'button'); card.tabIndex = 0;
          card.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target === card) { e.preventDefault(); card.click(); } });
          card.className = 'sbc tc' + (isInProgress ? ' live' : '');
          card.dataset.tm = [away, home].map((t) => { const m = mzTeam((t.team && t.team.abbreviation) || ''); return m ? m[0] : ''; }).join(' ');
          // Colores de cada equipo (mitad visitante / mitad local) para identificarlos de un vistazo
          const sbCol = (t) => { const ab = t.team?.abbreviation || ''; const tm = mzTeam(ab);
            if (tm && CX_COL[tm[0]]) return CX_COL[tm[0]][0];
            const c = String(t.team?.color || '').replace('#', ''); return /^[0-9a-f]{6}$/i.test(c) ? '#' + c : '#222222'; };
          const cA = sbCol(away), cH = sbCol(home);
          const sbLg = (t) => { const tm = mzTeam(t.team?.abbreviation || ''); return tm ? `url(https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/${tm[3]}.png&w=120&h=120)` : 'none'; };   // marca de agua tenue de 120: misma imagen que el escudo de la tarjeta (una sola descarga) px: se pide reducida
          card.style.cssText = `--awc:${cA};--awc2:${mlMix(cA, 45, '#0E0E0E')};--hmc:${cH};--hmc2:${mlMix(cH, 45, '#0E0E0E')}`;
          card._wm = [sbLg(away), sbLg(home)];
          if (evI < 4) mzWmSet(card); else mzWmWatch(card);   // v259: las primeras tarjetas (a la vista) piden su logo al tiro
          // Máximo anotador: ESPN lo entrega por equipo (competitors[].leaders)
          let sbBest = null;
          if (isCompleted || isInProgress) [away, home].forEach((c) => (c.leaders || []).filter((l) => l.name === 'points').forEach((l) => {
            const x = l.leaders?.[0]; if (x && (!sbBest || Number(x.value) > Number(sbBest.value))) sbBest = x; }));
          card.title = 'Ver las estadísticas completas de este partido';
          const sbLogo = (t) => t.team?.logo || 'https://a.espncdn.com/i/teamlogos/nba/500/nba.png';
          // Escudo chico (54 px): se pide ya reducido a ESPN en vez del original de 500 px; si falla, se usa el original
          const sbLogoSm = (t) => { const m = /\/teamlogos\/nba\/500\/(?:scoreboard\/)?([a-z0-9]+)\.png/i.exec(sbLogo(t)); return m ? `https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/${m[1]}.png&w=120&h=120` : sbLogo(t); };
          const sbRec = (t) => (t.records || []).find((r) => r.type === 'total')?.summary || t.records?.[0]?.summary || '';
          const sbTeam = (t, lost, def) => `<div class="sbc-t${lost ? ' lo' : ''}"><img src="${bxEsc(sbLogoSm(t))}" alt=""${sbFirst ? ' fetchpriority="high"' : ' loading="lazy"'} onerror="this.onerror=null;this.src='${bxEsc(sbLogo(t))}'"><b>${bxEsc(t.team?.abbreviation || def)}</b>${sbRec(t) ? `<small>${bxEsc(sbRec(t))}</small>` : ''}</div>`;
          const hasScore = isCompleted || isInProgress;
          const preParts = String(statusShort).split(' · ');
          const center = hasScore
            ? `<div class="sbc-s"><span class="${homeWon ? 'lo' : ''}">${bxEsc(awayScore)}</span><i>-</i><span class="${awayWon ? 'lo' : ''}">${bxEsc(homeScore)}</span></div>`
            : `<div class="sbc-h">${bxEsc(preParts[preParts.length - 1])}</div>`;
          const sbTv = (isCompleted ? '' : ((ev.competitions?.[0]?.broadcasts || []).find((b) => b.market === 'national')?.names?.[0] || ''));
          const tvTxt = sbTv ? ` · <span class="sbc-tv">${bxEsc(sbTv)}</span>` : '';
          // v208: punto rojo de «en vivo»; con canal de TV se omite la palabra EN VIVO para que quepa en una línea
          const badge = isInProgress ? `<em class="sbc-st in"><i class="sbc-dot" aria-hidden="true"></i>${sbTv ? '' : 'EN VIVO · '}${bxEsc(statusShort)}${tvTxt}</em>`
            : isCompleted ? '<em class="sbc-st">FINAL</em>'
            : `<em class="sbc-st pre">${bxEsc(preParts.length > 1 ? preParts[0].toUpperCase() : 'PROGRAMADO')}${tvTxt}</em>`;
          const sbL = sbBest || ((isCompleted || isInProgress) ? topLeader : null);
          const sbVal = (v) => (/^\d+$/.test(String(v)) ? `${v} PTS` : String(v || ''));
          const foot = sbL?.athlete?.shortName
            ? `${isCompleted ? '★ ' : ''}<em>${bxEsc(sbL.athlete.shortName)}</em>: ${bxEsc(sbVal(sbL.displayValue))}`
            : (hasScore ? 'Estadísticas del partido' : 'Previa del partido');
          card.innerHTML = `
            <div class="sbc-m">${sbTeam(away, homeWon, 'VIS')}<div class="sbc-c">${center}${badge}</div>${sbTeam(home, awayWon, 'LOC')}</div>${hasScore ? '' : '<div class="sbc-vt"></div>'}
            <div class="sbc-f"><span>${foot}</span>${isInProgress ? '<button type="button" class="sbc-jg"><i aria-hidden="true"></i>Ver jugadas</button>' : `<b>${hasScore ? 'Boxscore' : 'Cara a cara'}</b>`}</div>`;

          // v208: final cerrado (4.º cuarto o tiempo extra, 5 min o menos, diferencia de 5 o menos)
          if (isInProgress) {
            const per = Number(ev.status?.period) || 0, clk = String(ev.status?.displayClock || '');
            const seg = clk.includes(':') ? Number(clk.split(':')[0]) * 60 + Number(clk.split(':')[1]) : Number(clk);
            if (per >= 4 && seg <= 300 && Math.abs(Number(awayScore) - Number(homeScore)) <= 5) {
              card.classList.add('hot');
              card.insertAdjacentHTML('afterbegin', `<span class="sbc-hot"><i class="ph ph-fire" aria-hidden="true"></i> ${per > 4 ? 'Tiempo extra' : 'Final cerrado'}</span>`);
            }
          }
          // v296: festejo del ganador: la tarjeta se tiñe con el color del equipo que ganó
          if (awayWon || homeWon) { card.classList.add(awayWon ? 'gw-a' : 'gw-h'); card.style.setProperty('--gwc', mzColGana((awayWon ? away : home).team?.abbreviation)); }
          card.dataset.ev = ev.id; card.dataset.live = isInProgress ? '1' : '';
          if (!isInProgress && !isCompleted) { card.dataset.vtA = away.team?.abbreviation || ''; card.dataset.vtH = home.team?.abbreviation || ''; card.dataset.vf = ev.date || ''; }
          card.addEventListener('pointerdown', () => bxPrefetch(ev.id, [away.team?.abbreviation, home.team?.abbreviation, ev.status?.type?.state]), { passive: true });
          card.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.sbc-vt')) return; mzBxJug = !!(e.target.closest && e.target.closest('.sbc-jg')); if (mzBxJug) mzUso('jugadas-inicio'); openGameBoxscoreModal(ev.id, false, [away.team?.abbreviation, home.team?.abbreviation, ev.status?.type?.state]); });
          card._mz = { done: isCompleted, a: Number(awayScore), h: Number(homeScore), det: String(statusType.shortDetail || statusType.detail || ''),
                       pts: sbBest ? Number(sbBest.value) : 0, who: sbBest?.athlete?.shortName || '' };
          // v206: destello en el marcador del equipo que anotó desde la última actualización
          const an = antes[ev.id];
          if (an && isInProgress) {
            const sp = card.querySelectorAll('.sbc-s > span');
            if (sp[0] && card._mz.a > an.a) sp[0].classList.add('mz-anota');
            if (sp[1] && card._mz.h > an.h) sp[1].classList.add('mz-anota');
          }
          strip.appendChild(card);
        });
        mzStarGame(strip);
        try { mzVotoInicio(strip); } catch (e) { /* votos: no debe afectar a la jornada */ }
        strip.scrollLeft = prevStripScroll;
      } catch (err) {
        console.warn('Error fetching NBA Scoreboard:', err);
        // v207: en una actualización automática no se borran los marcadores que ya están: se reintenta en la próxima vuelta (10 s)
        if (auto && strip.querySelector('.sbc[data-ev]')) return;
        strip.innerHTML = mzErrHtml('los partidos', 'fetchNBAScoreboard()');
      } finally {
        if (spinIcon) spinIcon.classList.remove('animate-spin');
      }
    }

    /* ---------- BOXSCORE ESTILO REAL APP v2 (colores reales de cada equipo + detalle al tocar) ---------- */
    function bxEsc(s) {
      return String(s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
    }
    function bxNum(v) {
      const n = parseFloat(v);
      return Number.isFinite(n) ? n : 0;
    }
    function bxPair(v) {
      const m = String(v ?? '').match(/(\d+)\s*[-/]\s*(\d+)/);
      return m ? [Number(m[1]), Number(m[2])] : null;
    }
    function bxRgb(hex) {
      const h = String(hex).replace('#', '');
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    function bxLum(hex) {
      const [r, g, b] = bxRgb(hex);
      return (r * 299 + g * 587 + b * 114) / 1000;
    }
    function bxMix(hex, to, t) {
      const a = bxRgb(hex), b = bxRgb(to);
      return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
    }
    function bxRgba(hex, alpha) {
      const [r, g, b] = bxRgb(hex);
      return `rgba(${r},${g},${b},${alpha})`;
    }
    function bxTextOn(color) {
      return bxLum(color) > 150 ? '#050506' : '#FFFFFF';
    }
    // Color real del equipo; si es demasiado oscuro para el fondo, usa el alterno o lo aclara
    function bxTeamColor(main, alt) {
      const ok = (h) => /^[0-9a-fA-F]{6}$/.test(h || '');
      let col = ok(main) ? '#' + main : '#F2C94C';
      if (bxLum(col) < 75) {
        if (ok(alt) && bxLum('#' + alt) >= 75) col = '#' + alt;
        else col = bxMix(col, '#FFFFFF', 0.45);
      }
      return col;
    }
    function bxInitials(name) {
      const parts = String(name || '').replace(/\./g, '').split(/\s+/).filter(Boolean);
      if (!parts.length) return '?';
      return ((parts[0][0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
    }
    // Rojo / naranja / amarillo / verde de Manzana según el porcentaje de tiro
    function bxHeat(pct, kind) {
      const cut = { fg: [35, 45, 55], tp: [25, 33, 40], ft: [65, 75, 85] }[kind] || [35, 45, 55];
      return pct >= cut[2] ? '#2FB86B' : pct >= cut[1] ? '#F2C94C' : pct >= cut[0] ? '#F59E1B' : '#E5484D';
    }
    // Solo se colorea el tiro con muestra suficiente (4+ intentos); con menos, color neutro
    const BX_MIN_ATT = 4;
    function bxHeatPair(pair, kind) {
      if (!pair || !pair[1] || pair[1] < BX_MIN_ATT) return null;
      return bxHeat((pair[0] / pair[1]) * 100, kind);
    }
    function bxLogoUrl(team) {
      if (team?.logo) return mzLgFix(team.logo, 200);
      const ab = String(team?.abbreviation || '').toLowerCase();
      return ab ? mzLgUrl(ab, 200) : '';
    }
    function bxLogo(team, color, size) {
      const url = bxLogoUrl(team);
      return `<span class="bx-logo" style="width:${size}px;height:${size}px;--lc:${color}"><em>${bxEsc(team?.abbreviation || '')}</em>${url ? `<img src="${bxEsc(url)}" alt="" onload="this.style.opacity=1;if(this.previousElementSibling)this.previousElementSibling.style.opacity=0" onerror="this.remove()">` : ''}</span>`;
    }

    // Motivo de inactivo: solo lo que ESPN informe (nunca se inventa)
    function bxDnpReason(r) {
      const t = String(r || '').replace(/^\s*DNP\s*[-–:]?\s*/i, '').trim();
      if (!t) return '';
      if (/coach/i.test(t)) return 'Decisión técnica';
      if (/rest|load man/i.test(t)) return 'Descanso';
      return t;
    }
    function buildBoxscoreTeams(boxPlayers) {
      return boxPlayers.map((tb) => {
        const sg = tb.statistics?.[0] || {};
        const labels = sg.labels || [];
        const pick = (arr, l) => {
          const i = labels.indexOf(l);
          return i >= 0 && arr ? arr[i] : undefined;
        };
        const players = [];
        const dnp = [];
        (sg.athletes || []).forEach((ae) => {
          const st = ae.stats || [];
          if (ae.didNotPlay || !st.length) {
            const a0 = ae.athlete || {};
            const nm0 = a0.shortName || a0.displayName;
            if (nm0) dnp.push({ name: nm0, pos: a0.position?.abbreviation || '', reason: bxDnpReason(ae.reason) });
            return;
          }
          const ath = ae.athlete || {};
          const p = {
            id: String(ath.id || ''),
            starter: !!ae.starter,
            name: ath.shortName || ath.displayName || 'Jugador',
            fullName: ath.displayName || ath.shortName || 'Jugador',
            pos: MZ_POS_FIJA[String(ath.id || '')] || ath.position?.abbreviation || '',
            photo: ath.headshot?.href || '',
            min: bxNum(pick(st, 'MIN')),
            pts: bxNum(pick(st, 'PTS')),
            reb: bxNum(pick(st, 'REB')),
            ast: bxNum(pick(st, 'AST')),
            stl: bxNum(pick(st, 'STL')),
            blk: bxNum(pick(st, 'BLK')),
            tov: bxNum(pick(st, 'TO')),
            pf: bxNum(pick(st, 'PF')),
            pm: pick(st, '+/-'),
            fg: bxPair(pick(st, 'FG')),
            tp: bxPair(pick(st, '3PT')),
            ft: bxPair(pick(st, 'FT')),
          };
          p.dd = [p.pts, p.reb, p.ast, p.stl, p.blk].filter((x) => x >= 10).length;
          players.push(p);
        });
        const tot = sg.totals || [];
        return {
          id: String(tb.team?.id || ''),
          team: tb.team || {},
          name: tb.team?.displayName || 'Equipo',
          abbr: tb.team?.abbreviation || '',
          color: bxTeamColor(tb.team?.color, tb.team?.alternateColor),
          players,
          dnp,
          totals: tot.length ? {
            fg: bxPair(pick(tot, 'FG')), tp: bxPair(pick(tot, '3PT')), ft: bxPair(pick(tot, 'FT')),
            tov: pick(tot, 'TO'), reb: pick(tot, 'REB'), ast: pick(tot, 'AST'),
            pts: pick(tot, 'PTS'), stl: pick(tot, 'STL'), blk: pick(tot, 'BLK'), pf: pick(tot, 'PF'),
          } : null,
        };
      });
    }

    // ===== EN CANCHA (solo partidos en vivo): se reconstruye con los cambios de la jugada por jugada =====
    // Parte de los titulares y aplica cada "X enters the game for Y". Si algo no cuadra (no quedan 5 por equipo,
    // un cambio de un jugador que no estaba, nombres que no calzan) devuelve null y la app no muestra nada falso.
    function bxComputeCourt(teams, plays) {
      try {
        const norm = (x) => String(x || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, '').replace(/\s+/g, ' ').trim();
        let list = (plays || []).filter((pl) => /enters the game for/i.test(pl.text || ''));
        if (list.length && list.every((pl) => Number.isFinite(Number(pl.sequenceNumber)))) list = list.slice().sort((a, b) => Number(a.sequenceNumber) - Number(b.sequenceNumber));
        const onIds = new Set();
        const recent = {};
        for (const t of teams) {
          const byId = new Map(t.players.map((p) => [p.id, p]));
          const byName = new Map(t.players.map((p) => [norm(p.fullName), p]));
          const on = new Set(t.players.filter((p) => p.starter).map((p) => p.id));
          if (on.size !== 5) return null;
          recent[t.id || t.abbr] = [];
          for (const pl of list) {
            const m = String(pl.text || '').match(/^(.+?)\s+enters the game for\s+(.+?)\.?\s*$/i);
            if (!m) continue;
            let a, b;
            const ids = (pl.participants || []).map((x) => String(x?.athlete?.id ?? x?.id ?? ''));
            if (ids.length >= 2 && byId.has(ids[0]) && byId.has(ids[1])) {
              a = byId.get(ids[0]); b = byId.get(ids[1]);
              const ni = norm(m[1]);
              if (norm(b.fullName) === ni && norm(a.fullName) !== ni) { const x = a; a = b; b = x; }
            } else {
              a = byName.get(norm(m[1])); b = byName.get(norm(m[2]));
            }
            if (!a && !b) continue;               // cambio del otro equipo
            if (!a || !b) return null;            // no se pudo identificar a alguien
            if (!on.has(b.id) || on.has(a.id)) return null; // el cambio no calza con la cancha
            on.delete(b.id); on.add(a.id);
            recent[t.id || t.abbr].push({ inn: a.name, out: b.name, per: pl.period?.number, clk: pl.clock?.displayValue || '' });
          }
          if (on.size !== 5) return null;
          on.forEach((id) => onIds.add(id));
        }
        return { on: onIds, recent };
      } catch (e) { return null; }
    }

    function bxFmtPm(v) {
      const s = String(v ?? '').trim();
      if (s === '' || s === 'undefined') return '—';
      const n = parseFloat(s);
      if (!Number.isFinite(n)) return bxEsc(s);
      return n > 0 ? `<span class="bx-pos">+${n}</span>` : n < 0 ? `<span class="bx-neg">${n}</span>` : '<span class="bx-z">0</span>';
    }
    function bxSplit(label, pair, kind) {
      const made = pair ? pair[0] : null, att = pair ? pair[1] : null;
      const pct = att ? Math.round((made / att) * 1000) / 10 : 0;
      const col = (pair && bxHeatPair(pair, kind)) || '#8B97AD';
      const txt = pair ? `<b style="color:${col}">${att ? pct + '%' : '—'}</b> <span>${made}/${att}</span>` : '—';
      return `<div class="bx-sp1"><div class="bx-l"><em>${label}</em><div>${txt}</div></div><div class="bx-t"><i style="width:${pct}%;background:linear-gradient(90deg,${bxMix(col, '#000000', 0.25)},${col})"></i></div></div>`;
    }
    function bxTotal(label, pair, extra, kind) {
      let v = '—', sub = '&nbsp;', subStyle = '';
      if (pair) {
        v = `${pair[0]}/${pair[1]}`;
        if (pair[1]) {
          const pct = Math.round((pair[0] / pair[1]) * 1000) / 10;
          sub = pct.toFixed(1) + '%';
          const hc = bxHeatPair(pair, kind);
          subStyle = hc ? ` style="color:${hc}"` : '';
        }
      } else if (extra !== undefined && extra !== null && extra !== '') {
        v = bxEsc(extra);
      }
      return `<div class="bx-c"><b>${v}</b><small${subStyle}>${sub}</small><span class="bx-lbl">${label}</span></div>`;
    }

    // Alerta de faltas según el cuarto real que informa ESPN: 2+ en 1C, 3+ en 2C, 4+ desde 3C; 5+ rojo
    function bxFoulTh() {
      const c = boxscoreCache;
      if (!boxscoreIsLive || !c || !c.period) return 4;
      return Math.min(Math.max(c.period, 1) + 1, 4);
    }
    const bxPfCls = (n) => n >= 5 ? ' class="bx-pf5"' : n >= bxFoulTh() ? ' class="bx-pf4"' : (n === 0 ? ' class="bx-z"' : '');
    const bxZ = (n, inner) => (Number(n) === 0 ? ` class="bx-z"` : '');
    function setBoxscoreFull(v) {
      boxscoreFull = !!v;
      try { localStorage.setItem('bxFull', v ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
      renderBoxscoreView();
    }
    function setBoxscoreTable(v) {
      boxscoreTable = !!v;
      try { localStorage.setItem('bxTable', v ? '1' : '0'); } catch (e) { /* sin almacenamiento */ }
      renderBoxscoreView();
    }
    function setBoxscoreSort(k) {
      if (bxSort.k !== k) bxSort = { k, dir: -1 };
      else if (bxSort.dir === -1) bxSort = { k, dir: 1 };
      else bxSort = { k: '', dir: -1 };
      renderBoxscoreView();
    }
    function toggleBoxscoreDnp() {
      boxscoreDnpOpen = !boxscoreDnpOpen;
      renderBoxscoreView();
    }
    function bxSortVal(p, k) {
      if (k === 'fg' || k === 'tp' || k === 'ft') return p[k] ? p[k][0] : -1;
      if (k === 'pm') { const n = parseFloat(p.pm); return Number.isFinite(n) ? n : -999; }
      return Number(p[k]) || 0;
    }
    // v290: «Máximo de la temporada». bot/sin-el.mjs sube /api/maximos.json: j[id] = [partidos, pts, partido, reb, partido,
    // ast, partido, triples, partido] (solo temporada regular; con empate queda el primer partido). 🔥 cuando alguien hace
    // (o iguala) su mejor partido del año, desde 20 pts, 10 reb, 8 ast o 4 triples y con 5 partidos jugados o más.
    let mzMaxP = null, mzMaxAt = 0, mzMaxD = (() => { try { const x = JSON.parse(localStorage.getItem('mzMax') || 'null'); return x && x.j && Date.now() - (x.t || 0) < 3 * 864e5 ? x : null; } catch (e) { return null; } })();
    function mzMaximos() {
      if (mzMaxP && Date.now() - mzMaxAt < 1800000) return mzMaxP;
      mzMaxAt = Date.now();
      mzMaxP = fetch('https://manzanabasket.com/api/maximos.json', { signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined })
        .then((r) => { if (!r.ok) throw new Error('maximos ' + r.status); return r.json(); })
        .then((d) => { if (!d || !d.j) throw new Error('maximos vacio'); mzMaxD = d; try { localStorage.setItem('mzMax', JSON.stringify({ t: Date.now(), j: d.j })); } catch (e) { /* sin espacio */ } return d; });
      mzMaxP.catch(() => { mzMaxP = null; });
      return mzMaxP;
    }
    const MZ_MX = [['pts', 'pts', 20], ['reb', 'reb', 10], ['ast', 'ast', 8], ['tp', 'triples', 4]];
    function mzMaxDe(id, evId, vals) {
      const m = mzMaxD && mzMaxD.j && mzMaxD.j[id];
      if (!m || m[0] < 5) return [];
      const out = [];
      MZ_MX.forEach(([k, l, min], i) => {
        const v = Number(vals[k]) || 0, M = m[1 + 2 * i], E = String(m[2 + 2 * i]);
        if (v < min || v < M) return;
        out.push({ v, l, tipo: v > M || E === String(evId) ? 'max' : 'iguala' });
      });
      return out;
    }
    const mzMaxVals = (q) => ({ pts: q.pts, reb: q.reb, ast: q.ast, tp: Array.isArray(q.tp) ? q.tp[0] : q.tp });
    function mzMaxTxt(l) {
      const y = (a) => (a.length > 1 ? a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1] : a[0]);
      const a = l.filter((x) => x.tipo === 'max').map((x) => `${x.v} ${x.l}`), b = l.filter((x) => x.tipo === 'iguala').map((x) => `${x.v} ${x.l}`);
      return [a.length ? `Su mejor partido de la temporada: ${y(a)}` : '', b.length ? `${a.length ? 'iguala' : 'Iguala'} su mejor marca del año: ${y(b)}` : ''].filter(Boolean).join('; ');
    }
    const bxMax = (c, q) => (c && c.temp === 2 ? mzMaxDe(q.id, c.id, mzMaxVals(q)) : []);
    function bxTable(plist, court) {
      const cols = [['min', 'MIN'], ['pts', 'PTS'], ['reb', 'REB'], ['ast', 'AST'], ['fg', 'TC'], ['tp', '3P'], ['ft', 'TL'], ['stl', 'ROB'], ['blk', 'BLQ'], ['tov', 'PÉRD'], ['pf', 'FP'], ['pm', '+/-']];
      let list = plist.slice();
      if (bxSort.k) list.sort((a, b) => (bxSortVal(a, bxSort.k) - bxSortVal(b, bxSort.k)) * bxSort.dir);
      const th = cols.map(([k, l]) => `<th class="${bxSort.k === k ? 's' : ''}" onclick="setBoxscoreSort('${k}')">${l}${bxSort.k === k ? (bxSort.dir === -1 ? ' ▼' : ' ▲') : ''}</th>`).join('');
      const z = (n) => `<b${bxZ(n)}>${n}</b>`;
      const pair = (pr, kind) => {
        if (!pr) return '<b>—</b>';
        const hc = bxHeatPair(pr, kind);
        return `<b${hc ? ` style="color:${hc}"` : (pr[1] ? '' : ' class="bx-z"')}>${pr[0]}/${pr[1]}</b>`;
      };
      let h = `<div class="bx-sec"><span class="l">Boxscore compacto</span><span class="r">Toca una columna para ordenar</span></div><div class="bx-tw"><table class="bx-tb"><thead><tr><th onclick="setBoxscoreSort('')">JUGADOR</th>${th}</tr></thead><tbody>`;
      list.forEach((p) => {
        const open = boxscoreOpenAthlete === p.id && p.id !== '';
        const on = court && court.has(p.id);
        h += `<tr class="bx-tr${open ? ' open' : ''}" onclick="toggleBoxscoreAthlete('${bxEsc(p.id)}')"><td><div class="bx-tnm">${on ? '<i class="bx-dot"></i>' : '<i class="sp"></i>'}<span>${bxEsc(p.name)}${(() => { const l = bxMax(boxscoreCache, p); return l.length ? ` <i class="bx-mxi" title="${bxEsc(mzMaxTxt(l))}" aria-label="${bxEsc(mzMaxTxt(l))}">🔥</i>` : ''; })()}<br><small>${bxEsc(p.pos)}</small></span></div></td>`
          + `<td>${z(p.min)}</td><td class="pts">${z(p.pts)}</td><td>${z(p.reb)}</td><td>${z(p.ast)}</td><td>${pair(p.fg, 'fg')}</td><td>${pair(p.tp, 'tp')}</td><td>${pair(p.ft, 'ft')}</td><td>${z(p.stl)}</td><td>${z(p.blk)}</td><td>${z(p.tov)}</td><td><b${bxPfCls(p.pf)}>${p.pf}</b></td><td><b>${bxFmtPm(p.pm)}</b></td></tr>`;
      });
      const op = list.find((x) => x.id !== '' && x.id === boxscoreOpenAthlete);
      const btn = op ? `<button type="button" class="bx-btn" onclick="selectPlayerFromBoxscore('${bxEsc(op.id)}', '${bxEsc(op.fullName).replace(/&#39;/g, '')}')">Ver temporada de ${bxEsc(op.name)}</button>` : '';
      return h + '</tbody></table></div>' + btn;
    }
    function bxRec(comp) {
      const r = comp.record || comp.records;
      const a = Array.isArray(r) ? r : [];
      const t = a.find((x) => /total|overall/i.test(String(x.type || x.name || ''))) || a[0];
      return t && t.summary ? String(t.summary) : '';
    }
    // Estado compacto en español: "1:40 - 4th Quarter" → "Q4 1:40"
    /* Estado del partido en español (mismo formato que el boxscore): "8:15 - 4th" -> "Q4 8:15", "End of 3rd" -> "Fin Q3", "Halftime" -> "Descanso" */
    /* v246: ESPN a veces deja el texto del estado atrasado respecto del reloj («End of 3rd» con 8:20 en el reloj del 3.er cuarto).
       Si dice fin de cuarto o descanso pero el reloj no está en cero, el texto se arma con el reloj y el cuarto. */
    function mzOrdQ(per, clk) { return per > 4 ? `${clk} - ${per - 4 > 1 ? per - 4 + ' ' : ''}OT` : `${clk} - ${per}${['st', 'nd', 'rd', 'th'][per - 1]} Quarter`; }
    function mzDetFix(status, det) {
      const t = String(det || ''), clk = String(status?.displayClock || ''), per = Number(status?.period) || 0;
      if (status?.type?.state !== 'in' || !per || !clk || !/^(end of|halftime)/i.test(t.trim()) || bxClockSecs(clk) <= 0) return t;
      return mzOrdQ(per, clk);
    }
    function mzStatusEs(d) {
      const t = String(d || '').trim();
      let m = t.match(/^(\d+:\d+(?:\.\d)?|\d+\.\d)\s*-\s*(\d)(?:st|nd|rd|th)(?:\s*quarter)?$/i);
      if (m) return `Q${m[2]} ${m[1]}`;
      m = t.match(/^(\d+:\d+(?:\.\d)?|\d+\.\d)\s*-\s*(\d)?\s*OT$/i);
      if (m) return `TE${m[2] && m[2] !== '1' ? m[2] : ''} ${m[1]}`;
      m = t.match(/^End of (\d)(?:st|nd|rd|th)/i);
      if (m) return `Fin Q${m[1]}`;
      m = t.match(/^End of (\d)?\s*OT/i);
      if (m) return 'Fin TE';
      if (/^halftime$/i.test(t)) return 'Descanso';
      if (/^delayed$/i.test(t)) return 'Retrasado';
      if (/^postponed$/i.test(t)) return 'Aplazado';
      if (/^canceled$/i.test(t)) return 'Cancelado';
      return t;
    }
    /* Hora de inicio en la hora local del visitante: "Hoy · 19:00", "Mañana · 21:30", "Sáb 6 dic · 19:00" */
    function mzGameTimeEs(iso) {
      const t = new Date(iso || '');
      if (isNaN(t.getTime())) return '';
      const hora = t.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
      const dia = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const diff = Math.round((dia(t) - dia(new Date())) / 86400000);
      if (diff === 0) return `Hoy · ${hora}`;
      if (diff === 1) return `Mañana · ${hora}`;
      if (diff === -1) return `Ayer · ${hora}`;
      const f = t.toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(',', '');
      return `${f.charAt(0).toUpperCase()}${f.slice(1)} · ${hora}`;
    }
    function bxStatus(d) {
      const t = String(d || '');
      let m = t.match(/(\d+:\d+(?:\.\d)?|\d+\.\d)\s*-\s*(\d)(?:st|nd|rd|th)\s*quarter/i);
      if (m) return `Q${m[2]} ${m[1]}`;
      m = t.match(/(\d+:\d+(?:\.\d)?|\d+\.\d)\s*-\s*(?:(\d)(?:st|nd|rd|th)\s*)?(?:OT|overtime)/i);
      if (m) return `TE ${m[1]}`;
      m = t.match(/end of (\d)(?:st|nd|rd|th) quarter/i);
      if (m) return `FIN ${m[1]}C`;
      if (/half/i.test(t)) return 'DESCANSO';
      if (/final/i.test(t)) return /ot/i.test(t) ? 'FINAL/TE' : 'FINAL';
      return t.toUpperCase();
    }
    const BX_SHORT = { 'Timberwolves': 'Wolves', 'Trail Blazers': 'Blazers', '76ers': 'Sixers', 'Cavaliers': 'Cavs', 'Mavericks': 'Mavs' };
    const bxShort = (n) => BX_SHORT[n] || n;
    // Estado en dos líneas para el marcador: ["FIN 1C", "Q1 · 0:00"], ["Q3", "1:40"], ["FINAL", ""]
    function bxStatus2(d) {
      const t = String(d || '');
      let m = t.match(/(\d+:\d+(?:\.\d)?|\d+\.\d)\s*-\s*(\d)(?:st|nd|rd|th)\s*quarter/i);
      if (m) return [`Q${m[2]}`, m[1]];
      m = t.match(/(\d+:\d+(?:\.\d)?|\d+\.\d)\s*-\s*(?:\d(?:st|nd|rd|th)\s*)?(?:OT|overtime)/i);
      if (m) return ['TE', m[1]];
      m = t.match(/end of (\d)(?:st|nd|rd|th) quarter/i);
      if (m) return [`FIN ${m[1]}C`, `Q${m[1]} · 0:00`];
      if (/half/i.test(t)) return ['DESCANSO', 'Q2 · 0:00'];
      if (/final/i.test(t)) return [/ot/i.test(t) ? 'FINAL/TE' : 'FINAL', ''];
      // Partido por jugar («Hoy · 21:00», «Sáb 19 dic · 01:00»): la hora arriba y el día abajo, sin cortar
      m = t.match(/^(.+) · (\d{1,2}:\d{2})$/);
      if (m) return [m[2], m[1].toUpperCase()];
      return [t.toUpperCase().slice(0, 14), ''];
    }
    function bxTotalsCard(team) {
      const t = team.totals;
      if (!t) return '';
      const sum = (k) => team.players.reduce((a, p) => a + (Number(p[k]) || 0), 0);
      const tv = (k, pk) => (t[k] !== undefined && t[k] !== null && t[k] !== '' ? t[k] : sum(pk || k));
      const box = (l, pr, kind) => {
        if (!pr) return `<div class="bx-tcb"><span>${l}</span><b>—</b><small>&nbsp;</small></div>`;
        const pct = pr[1] ? Math.round((pr[0] / pr[1]) * 1000) / 10 : 0;
        const hc = bxHeatPair(pr, kind);
        return `<div class="bx-tcb"><span>${l}</span><b>${pr[0]}/${pr[1]}</b><small${hc ? ` style="color:${hc}"` : ''}>${pr[1] ? pct.toFixed(1) + '%' : '—'}</small></div>`;
      };
      const q = (v, l) => `<div><b>${bxEsc(v)}</b><span>${l}</span></div>`;
      return `<div class="bx-tcard"><div class="bx-tch"><span><i style="background:${team.color}"></i>Totales de ${bxEsc(String(bxShort(team.team?.shortDisplayName || team.name)))}</span><span class="r"><span><b>${bxEsc(tv('pts'))}</b><em>PTS</em></span><span><b>${bxEsc(tv('reb'))}</b><em>REB</em></span><span><b>${bxEsc(tv('ast'))}</b><em>AST</em></span></span></div><div class="bx-tsp">${box('TC', t.fg, 'fg')}${box('3P', t.tp, 'tp')}${box('TL', t.ft, 'ft')}</div><div class="bx-t4">${q(tv('stl'), 'ROB')}${q(tv('blk'), 'BLQ')}${q(tv('tov'), 'PÉRD')}${q(tv('pf'), 'FP')}</div></div>`;
    }
    function bxDnpHtml(team) {
      const d = team.dnp || [];
      if (!d.length) return '';
      return `<div class="bx-dnp${boxscoreDnpOpen ? ' open' : ''}"><button type="button" onclick="toggleBoxscoreDnp()"><span>No jugaron<b class="cnt">${d.length}</b></span><i>▾</i></button><div class="bx-dl">${d.map((x) => `<div class="bx-di"><div class="bx-dav">${bxEsc(bxInitials(x.name))}</div><div class="bx-dn"><b>${bxEsc(x.name)}</b>${x.pos ? `<small>${bxEsc(x.pos)}</small>` : ''}</div>${x.reason ? `<em class="${/decisi|descanso/i.test(x.reason) ? '' : 'inj'}">${bxEsc(x.reason)}</em>` : ''}</div>`).join('')}</div></div>`;
    }
    function bxStrip(p, open) {
      const pr = (pair, kind) => {
        if (!pair) return '<b>—</b>';
        const att = pair[1], hc = bxHeatPair(pair, kind);
        return `<b${hc ? ` style="color:${hc}"` : (att ? '' : ' class="bx-z"')}>${pair[0]}/${att}</b>`;
      };
      const n = (v) => `<b${bxZ(v)}>${v}</b>`;
      const c = (v, l) => `<div>${v}<span class="l">${l}</span></div>`;
      return `<div class="bx-sx${open ? ' open' : ''}" onclick="toggleBoxscoreAthlete('${bxEsc(p.id)}')">${c(pr(p.fg, 'fg'), 'TC')}${c(pr(p.tp, 'tp'), '3P')}${c(pr(p.ft, 'ft'), 'TL')}${c(n(p.stl), 'ROB')}${c(n(p.blk), 'BLQ')}${c(n(p.tov), 'PÉRD')}${c(`<b${bxPfCls(p.pf)}>${p.pf}</b>`, 'FP')}${c(`<b>${bxFmtPm(p.pm)}</b>`, '+/-')}<i class="bx-chev" aria-hidden="true"></i></div>`;   // v309: flechita ▾/▴ para que se note que se abre
    }
    function setBoxscoreTeam(i) {
      boxscoreTeamIdx = i;
      boxscoreOpenAthlete = null;
      renderBoxscoreView();
    }
    function toggleBoxscoreAthlete(id) {
      boxscoreOpenAthlete = boxscoreOpenAthlete === id ? null : id;
      renderBoxscoreView();
    }

    // ---------- Jugadas (jugada a jugada de ESPN, en español) ----------
    let bxPlayFilter = 'dest';
    function setBxPlayFilter(v) { bxPlayFilter = v; renderBoxscoreView(); }
    const BX_ORD = ['', '1er', '2do', '3er', '4to'];
    function bxPer(n) { return n <= 4 ? `${n}C` : (n === 5 ? 'TE' : `TE${n - 4}`); }
    function bxPerLong(n) { return n <= 4 ? `${BX_ORD[n]} cuarto` : (n === 5 ? 'tiempo extra' : `${n - 4}º tiempo extra`); }
    function bxShotEs(type, text, val) {
      // Se lee solo la descripción de la jugada (sin el nombre del jugador: «Tipton», «Hooker»... no deben activar palabras clave)
      // Términos de transmisión latinoamericana: clavada, bombita, bandeja, tiro en suspensión, paso atrás
      const t = `${type} ${String(text).replace(/^.*?\b(makes|misses)\b/i, '')}`.toLowerCase();
      const ft = (text.match(/(\d+)-foot/) || [])[1];
      const m = ft ? `${(Number(ft) * 0.3048).toFixed(1).replace('.', ',')} m` : '';
      const dist = m ? ` <span class="pb-d">· ${m}</span>` : '';
      const bank = /bank/.test(t) ? ' a tablero' : '';
      const pen = /driving/.test(t), corte = /cutting/.test(t), carr = /running/.test(t), reb = /putback/.test(t);
      const como = pen ? ' en penetración' : corte ? ' tras corte' : carr ? ' en carrera' : '';
      if (val === 3) {
        if (/heave/.test(t)) return '<span class="x3">Triple</span> desde media cancha';
        const mod = /step ?back/.test(t) ? ' con paso atrás' : /fade ?away/.test(t) ? ' en fadeaway' : /turnaround/.test(t) ? ' con giro' : carr ? ' en carrera' : '';
        return `<span class="x3">Triple</span>${mod}${bank}${dist}`;
      }
      if (/alley ?oop/.test(t)) return /dunk/.test(t) ? 'Alley-oop y clavada' : 'Alley-oop';
      if (/dunk/.test(t)) return reb || /\btip\b/.test(t) ? 'Clavada tras rebote' : /reverse/.test(t) ? 'Clavada de reversa' : `Clavada${como}`;
      if (/\btip\b/.test(t)) return 'Palmeo';
      if (/hook/.test(t)) return `Gancho${/turnaround/.test(t) ? ' con giro' : pen ? ' en penetración' : ''}${bank}${dist}`;
      if (/layup|finger roll/.test(t)) return reb ? 'Bandeja tras rebote' : /reverse/.test(t) ? 'Bandeja de reversa' : `Bandeja${como}`;
      if (/float/.test(t)) return `Bombita${pen ? ' en penetración' : ''}${bank}${dist}`;
      if (/heave/.test(t)) return 'Tiro desde media cancha';
      if (reb) return 'Doble tras rebote';
      const mod = /step ?back/.test(t) ? ' con paso atrás' : /fade ?away/.test(t) ? ' en fadeaway' : /turnaround/.test(t) ? ' con giro' : como;
      return `${mod ? 'Tiro' : 'Tiro en suspensión'}${mod}${bank}${dist}`;
    }
    function bxPlaysHtml(c) {
      const plays = c.plays || [];
      if (!plays.length) return '<div class="pb-emp">Las jugadas aparecen cuando empieza el partido.</div>';
      const aw = c.away, hm = c.home;
      const tInfo = {};
      [aw, hm].forEach((x) => {
        const id = String(x.team?.id || ''), ab = x.team?.abbreviation || '';
        const tm = mzTeam(ab);
        // Color del equipo; si es muy oscuro (Pelicans, Nets...) se usa el segundo color para que se vea el borde
        const lum = (h) => { const n = parseInt(String(h || '').replace('#', '').slice(0, 6), 16); return isNaN(n) ? 0 : (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
        const pal = tm && CX_COL[tm[0]] ? CX_COL[tm[0]] : ['#' + String(x.team?.color || '334155').replace('#', '')];
        // Se aclara el MISMO color (no se cambia por el secundario) para que cada equipo conserve su identidad
        const mx = (h) => { const n = parseInt(String(h || '').replace('#', '').slice(0, 6), 16); return isNaN(n) ? 0 : Math.max(n >> 16, (n >> 8) & 255, n & 255) / 255; };
        const col = mx(pal[0]) < 0.45 ? mlMix(pal[0], lum(pal[0]) < 0.06 ? 45 : 60, '#ffffff') : pal[0];
        tInfo[id] = { ab, name: String(x.team?.location || (tm ? tm[1] : ab)).replace(/^Los Angeles$/, 'Los Ángeles'), col, bg: pal[0], logo: tm ? mzLgUrl(tm[3], 200) : '' };
      });
      const names = {};
      (c.teams || []).forEach((t) => (t.players || []).forEach((p) => { names[p.id] = { n: p.name, full: p.fullName, photo: p.photo }; }));
      const shortN = (full) => { const w = String(full || '').split(' '); return w.length > 1 ? `${w[0][0]}. ${w.slice(1).join(' ')}` : full; };
      const awId = String(aw.team?.id || ''), hmId = String(hm.team?.id || '');
      // Probabilidad de ganar de ESPN después de cada jugada: impacto de la jugada para el equipo que la hace
      const wpH = {};
      (c.wp || []).forEach((w) => { if (w && w.playId != null && Number.isFinite(Number(w.homeWinPercentage))) wpH[String(w.playId)] = Number(w.homeWinPercentage); });
      const hayWp = Object.keys(wpH).length > 0;
      let prevH = null;
      const idDe = (nm) => Object.keys(names).find((i) => nbaNorm(names[i].full) === nbaNorm(nm)) || '';
      const teamDe = (id) => { const t = (c.teams || []).find((x) => (x.players || []).some((q) => String(q.id) === String(id))); return t ? String(t.id) : ''; };
      const lc = (h) => String(h).replace(/^(<span class="x3">)?(\S)/, (m, a, b) => (a || '') + b.toLowerCase());
      const TOV = [[/shot clock/i, 'Violación de 24 segundos'], [/3.second/i, 'Violación de 3 segundos'], [/offensive foul/i, 'Falta en ataque'], [/travel/i, 'Pasos'],
        [/step/i, 'Pisa fuera de la cancha'], [/bad pass/i, 'Pase perdido'], [/lost ball/i, 'Balón perdido'], [/double dribble|discontinue/i, 'Doble bote'], [/palming/i, 'Acompañamiento'], [/kicked/i, 'Patada al balón']];
      const st = {}, streak = {}, qPts = {};
      let run = { t: null, a: 0 }, lastLead = 0;
      const out = [];
      plays.forEach((p) => {
        const wh = wpH[String(p.id)];
        let dH = 0;
        if (Number.isFinite(wh)) { if (prevH != null) dH = wh - prevH; prevH = wh; }
        const per = p.period?.number || 0;
        let clock = p.clock?.displayValue || '';
        if (clock && !clock.includes(':')) clock = `0:${String(Math.floor(Number(clock) || 0)).padStart(2, '0')}`;
        const txt = String(p.text || ''), typ = String(p.type?.text || '');
        const tid = String(p.team?.id || ''), pid = String(p.participants?.[0]?.athlete?.id || ''), pid2 = String(p.participants?.[1]?.athlete?.id || '');
        const aS = Number(p.awayScore) || 0, hS = Number(p.homeScore) || 0;
        if (/^end (period|game)/i.test(typ) || /^end of/i.test(txt)) {
          out.push({ q: true, per, aS, hS, fin: /game/i.test(typ + txt) || (per >= 4 && aS !== hS && /end of (the )?(4th|game|overtime)/i.test(txt)) });
          return;
        }
        // Tiempo muerto: el juego está en pausa. Se muestra con el escudo del equipo que lo pide (o «pausa oficial» si no lo pide nadie)
        if (/timeout/i.test(typ) || /\btime-?out\b/i.test(txt)) {
          out.push({ to: true, id: String(p.id || ''), per, clock, aS, hS, tid, corto: /short|20.?s/i.test(typ + txt), dest: true });
          return;
        }
        if (pid && !st[pid]) st[pid] = { pts: 0, t3: 0, fgm: 0, fga: 0, tov: 0 };
        const k = `${pid}|${per}`;
        const isFT = /free throw/i.test(typ);
        if (p.scoringPlay) {
          const v = Number(p.scoreValue) || 0;
          if (pid) { st[pid].pts += v; if (v === 3) st[pid].t3++; qPts[k] = (qPts[k] || 0) + v; }
          if (run.t === tid) run.a += v; else run = { t: tid, a: v };
        }
        if (p.shootingPlay && !isFT && pid) { st[pid].fga++; if (p.scoringPlay) st[pid].fgm++; }
        const made = p.scoringPlay && p.shootingPlay && !isFT;
        if (p.shootingPlay && !isFT && pid) streak[pid] = made ? (streak[pid] || 0) + 1 : 0;
        const lead = Math.sign(aS - hS);
        let leadTag = '';
        if (p.scoringPlay && lead !== lastLead) leadTag = lead === 0 ? 'Empata' : 'Pasa al frente';
        if (p.scoringPlay) lastLead = lead;
        const stl = txt.match(/\(([^()]+?) steals\)/i), blk = txt.match(/^(.+?) blocks /i);
        const ftMade = p.scoringPlay && isFT;
        const miss = p.shootingPlay && !p.scoringPlay && !blk;
        const tov = !stl && /turnover|traveling/i.test(`${typ} ${txt}`);
        let kind = '';
        if (made) kind = 'fg';
        else if (ftMade) kind = 'ft';
        else if (stl) kind = 'stl';
        else if (blk) kind = 'blk';
        else if (miss && pid) kind = 'miss';
        else if (tov && pid) kind = 'tov';
        else return;
        const val = Number(p.scoreValue) || 0;
        const clutch = per >= 4 && /^([01]):|^\d+\.\d/.test(clock) && Math.abs(aS - hS) <= 6;
        const dunk = /dunk|alley/i.test(typ + txt);
        const ast = (txt.match(/\(([^()]+?) assists\)/i) || [])[1];
        let who = pid, sec = '', team = tid, title = '', sub = '';
        const tags = [];
        const linea = (id) => { const s0 = st[id] || { pts: 0, fgm: 0, fga: 0 }; return `${s0.pts}&nbsp;pts${s0.fga ? `, ${s0.fgm}/${s0.fga}&nbsp;en&nbsp;tiros` : ''}`; };
        const nom = (id, alt) => bxEsc(shortN(names[id]?.full || alt || ''));
        // Hito: cruza 30, 40, 50 o 60 puntos con esta jugada
        const ptsNow = st[pid]?.pts || 0, before = ptsNow - val;
        const hito = [60, 50, 40, 30].find((h) => before < h && ptsNow >= h);
        let dest = false;
        if (kind === 'ft') {
          if (!clutch && !hito) return;
          const fx = (typ.match(/(\d+) of (\d+)/) || []);
          title = `Tiro libre${fx[1] ? ` ${fx[1]} de ${fx[2]}` : ''}`;
          sub = `${nom(pid, txt.split(' makes')[0])}: <em>${ptsNow} pts</em>`;
          if (hito) tags.push(['cl', `<i class="ph ph-trophy" aria-hidden="true"></i> Llega a ${hito} pts`]);
          if (leadTag) tags.push(['ld', leadTag]);
          if (clutch) tags.push(['cl', 'Momento decisivo']);
          dest = true;
        } else if (kind === 'fg') {
          title = bxShotEs(typ, txt, val);
          const s0 = st[pid] || { t3: 0 };
          sub = `${nom(pid, txt.split(' makes')[0])}: <em>${linea(pid)}${s0.t3 ? `, ${s0.t3}&nbsp;triple${s0.t3 > 1 ? 's' : ''}` : ''}</em>`;
          if (ast) { sub += `<br><em>Asistencia de ${bxEsc(shortN(ast))}</em>`; sec = pid2 || idDe(ast); }
          if (hito) tags.push(['cl', `<i class="ph ph-trophy" aria-hidden="true"></i> Llega a ${hito} pts`]);
          if ((streak[pid] || 0) >= 4) tags.push(['hot', `<i class="ph ph-fire" aria-hidden="true"></i> ${streak[pid]} canastas seguidas`]);
          if ((qPts[k] || 0) >= 12) tags.push(['hot', `${qPts[k]} pts en el cuarto`]);
          if (run.a >= 8 && run.t === tid) tags.push(['run', `Parcial ${run.a}-0 ${tInfo[tid]?.ab || ''}`]);
          if (leadTag) tags.push(['ld', leadTag]);
          if (clutch) tags.push(['cl', 'Momento decisivo']);
          dest = val === 3 || dunk || !!leadTag || clutch || !!hito || tags.some((x) => x[0] === 'hot' || x[0] === 'run');
        } else if (kind === 'stl') {
          who = pid2 || idDe(stl[1]); sec = pid;
          team = teamDe(who) || (tid === awId ? hmId : awId);
          title = 'Robo';
          sub = `${nom(who, stl[1])} · <em>le roba a ${nom(pid, txt.split(' ')[0])}</em>`;
          dest = clutch || !!hito;
        } else if (kind === 'blk') {
          who = pid2 || idDe(blk[1]); sec = pid;
          team = teamDe(who) || (tid === awId ? hmId : awId);
          title = 'Tapón';
          sub = `${nom(who, blk[1])} · <em>a ${nom(pid, '')}</em>`;
          if (clutch) tags.push(['cl', 'Momento decisivo']);
          dest = clutch;
        } else if (kind === 'miss') {
          // Tiro fallado: solo importa en el cierre o si era para empatar o pasar al frente
          const v = isFT ? 1 : /three point/i.test(txt) ? 3 : 2;
          const dT = tid === awId ? aS - hS : hS - aS;
          const para = dT < 0 && dT + v >= 0 ? (dT + v === 0 ? 'Era para empatar' : 'Era para pasar al frente') : '';
          if (isFT) {
            if (!clutch) return;
            const fx = (typ.match(/(\d+) of (\d+)/) || []);
            title = `Falla tiro libre${fx[1] ? ` ${fx[1]} de ${fx[2]}` : ''}`;
          } else title = `Falla ${lc(bxShotEs(typ, txt, v).replace(/<span class="x3">(.*?)<\/span>/, '$1'))}`;
          sub = `${nom(pid, txt.split(' misses')[0])}: <em>${linea(pid)}</em>`;
          if (para) tags.push(['ld', para]);
          if (clutch) tags.push(['cl', 'Momento decisivo']);
          dest = clutch && !!para;
        } else {
          st[pid].tov++;
          title = (TOV.find(([re]) => re.test(typ + ' ' + txt)) || [0, 'Pérdida de balón'])[1];
          sub = `${nom(pid, '')}: <em>${st[pid].tov} pérdida${st[pid].tov > 1 ? 's' : ''} en el partido</em>`;
          if (clutch) tags.push(['cl', 'Momento decisivo']);
          dest = clutch;
        }
        // Impacto: cuántos puntos de probabilidad de ganar sumó (o restó) la jugada al equipo que la hizo
        const imp = Number.isFinite(wh) ? (team === hmId ? dH : -dH) * 100 : 0;
        if (Math.abs(imp) >= 10) { tags.unshift(['key', '<i class="ph ph-lightning" aria-hidden="true"></i> Jugada clave']); dest = true; }
        out.push({ id: String(p.id || ''), per, clock, aS, hS, tid: team, who, sec, title, sub, tags, dest, kind, val, imp });
      });
      let filt;
      if (bxPlayFilter === 'clave') {
        const top = new Set(out.filter((x) => !x.q && !x.to && Math.abs(x.imp || 0) >= 0.5).sort((a, b) => Math.abs(b.imp) - Math.abs(a.imp)).slice(0, 10));
        filt = out.filter((x) => x.q || top.has(x));
      } else if (bxPlayFilter === 'a' || bxPlayFilter === 'h') {
        const t = bxPlayFilter === 'a' ? awId : hmId;
        filt = out.filter((x) => x.q || x.tid === t);
      } else filt = out.filter((x) => x.q || bxPlayFilter === 'todas' || x.dest);
      // Separadores de cuarto: sin repetir el final (fin del 4to + fin del partido) ni dejar uno al final de la lista
      const items = filt.reverse().filter((x, i, a) => !x.q || (i < a.length - 1 && !(a[i - 1]?.q && a[i - 1].aS === x.aS && a[i - 1].hS === x.hS)));
      if (!items.some((x) => !x.q && !x.to)) return `<div class="pb-emp">${bxPlayFilter === 'clave' && !hayWp ? 'ESPN todavía no tiene la probabilidad de ganar de este partido.' : 'Todavía no hay jugadas destacadas.'}</div>`;
      // En vivo: las jugadas que llegan con la actualización entran con animación
      const evKey = `${awId}-${hmId}`;
      if (bxSeen.ev !== evKey) { bxSeen.ev = evKey; bxSeen.ids = new Set(out.map((x) => x.id)); }
      const nuevos = boxscoreIsLive ? new Set(out.filter((x) => x.id && !bxSeen.ids.has(x.id)).map((x) => x.id)) : new Set();
      out.forEach((x) => x.id && bxSeen.ids.add(x.id));
      const primero = items.find((x) => !x.q);
      const awLogo = tInfo[awId]?.logo, hmLogo = tInfo[hmId]?.logo;
      const foto = (id) => names[id]?.photo || (id ? `https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${id}.png&w=96&h=70` : '');
      return items.map((x, idx) => {
        const cls = nuevos.has(x.id) ? ' nuevo' : '';
        if (x.to) {
          const ti = tInfo[x.tid] || {}, hayEq = !!ti.ab;
          const pausa = idx === 0 && boxscoreIsLive;   // la última jugada es un tiempo muerto y el partido sigue: el juego está parado ahora mismo
          const sideT = x.tid === awId ? ' aw' : x.tid === hmId ? ' hm' : ' cen';
          const hdT = `<div class="pb-hd">${ti.logo ? `<img src="${bxEsc(ti.logo)}" alt="">` : ''}<b>${bxEsc(ti.ab || 'NBA')}</b><span class="sc">${x.aS}-${x.hS}</span><span class="ck">${bxPer(x.per)} ${bxEsc(x.clock)}</span></div>`;
          return `<div class="pb to${sideT}${cls}" style="--pc:${ti.col || '#64748B'};--pc2:${mlMix(ti.bg || '#363636', 80, '#0E0E0E')}">${hdT}<div class="pb-av to-av">${ti.logo ? `<img src="${bxEsc(ti.logo)}" alt="" loading="lazy" onerror="this.remove()">` : '<span>⏸</span>'}</div><div><div class="pb-mt">${awLogo ? `<img src="${bxEsc(awLogo)}" alt="">` : ''}<b>${x.aS}</b>-<b>${x.hS}</b>${hmLogo ? `<img src="${bxEsc(hmLogo)}" alt="">` : ''}<i>·</i>${bxPer(x.per)} ${bxEsc(x.clock)}</div><div class="pb-t">${x.corto ? 'Tiempo muerto corto' : 'Tiempo muerto'}</div><div class="pb-s">${hayEq ? `Lo pide ${bxEsc(ti.name || ti.ab)}` : 'Pausa oficial'}</div>${pausa ? '<div class="pb-tags"><span class="pz">⏸ Juego en pausa</span></div>' : ''}</div></div>`;
        }
        if (x.q) return `<div class="pb-q">${x.fin ? 'Final' : `Fin del ${bxPerLong(x.per)}`} <span>· ${x.aS}-${x.hS}</span></div>`;
        const ti = tInfo[x.tid] || {}, nm = names[x.who] || {};
        const ld = x.aS === x.hS ? '' : (x.aS > x.hS ? 'a' : 'h');
        const ph = foto(x.who), ph2 = x.sec ? foto(x.sec) : '';
        const ahora = boxscoreIsLive && x === primero ? '<span class="now">AHORA</span>' : '';
        const wpi = Math.abs(x.imp || 0) >= 0.5 ? `<span class="wpi ${x.imp > 0 ? 'up' : 'dn'}" title="Cambio en la probabilidad de ganar de ${bxEsc(ti.ab || '')}">${x.imp > 0 ? '▲' : '▼'} ${Math.abs(x.imp).toFixed(1).replace('.', ',')}%</span>` : '';
        const mal = x.kind === 'miss' || x.kind === 'tov' ? ' mal' : '';
        const side = x.tid === awId ? ' aw' : ' hm';
        const hd = `<div class="pb-hd">${ti.logo ? `<img src="${bxEsc(ti.logo)}" alt="">` : ''}<b>${bxEsc(ti.ab || '')}</b><span class="sc">${x.aS}-${x.hS}</span><span class="ck">${bxPer(x.per)} ${bxEsc(x.clock)}</span>${wpi}</div>`;
        return `<div class="pb${mal}${side}${cls}" style="--pc:${ti.col || '#363636'};--pc2:${mlMix(ti.bg || '#363636', 80, '#0E0E0E')}">${hd}<div class="pb-avw">${ti.logo ? `<img class="pb-tl" src="${bxEsc(ti.logo)}" alt="">` : ''}<div class="pb-av"><span>${bxEsc(bxInitials(nm.full || ''))}</span>${ph ? `<img src="${bxEsc(ph)}" alt="" loading="lazy" onload="if(this.previousElementSibling)this.previousElementSibling.style.opacity=0" onerror="this.remove()">` : ''}</div>${ph2 ? `<img class="pb-av2" src="${bxEsc(ph2)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</div><div><div class="pb-mt">${awLogo ? `<img src="${bxEsc(awLogo)}" alt="">` : ''}<b class="${ld === 'a' ? 'ld' : ''}">${x.aS}</b>-<b class="${ld === 'h' ? 'ld' : ''}">${x.hS}</b>${hmLogo ? `<img src="${bxEsc(hmLogo)}" alt="">` : ''}<i>·</i>${bxPer(x.per)} ${bxEsc(x.clock)}${wpi}</div><div class="pb-t">${x.title}</div><div class="pb-s">${x.sub}</div>${x.tags.length || ahora ? `<div class="pb-tags">${ahora}${x.tags.map((g) => `<span class="${g[0]}">${String(g[1]).replace(/^(<i class="ph [a-z-]+ ?[a-z-]*" aria-hidden="true"><\/i>)?([\s\S]*)$/, (m, ic, t) => (ic || '') + bxEsc(t))}</span>`).join('')}</div>` : ''}</div>${x.id ? mzRxFila(x.id) : ''}</div>`;
      }).join('');
    }
    const bxSeen = { ev: null, ids: new Set() };
    /* ---------- v296: reacciones a las jugadas (worker/reacciones.js). Una por teléfono y jugada; tocar la misma la quita ---------- */
    const MZ_RX_API = (/(^|\.)manzanabasket\.com$/.test(location.hostname) ? '' : 'https://manzanabasket.com') + '/api/reacciones/';
    const MZ_RX = [['u', '👍', 'Buena'], ['f', '🔥', 'En llamas'], ['a', '👏', 'Aplausos'], ['w', '🤯', 'Increíble'], ['h', '🧊', 'Sangre fría'], ['m', '👎', 'Mala']];
    const mzRx = { ev: null, c: {}, mias: {}, t: 0, va: false, abierta: null };
    // Cerrado: botón «Reaccionar» (o tu reacción) + las 3 más usadas con el total. Abierto: barrita flotante con los 6.
    function mzRxBotones(j) {
      const c = mzRx.c[j] || {}, mia = mzRx.mias[j], ab = mzRx.abierta === j;
      const M = MZ_RX.find((x) => x[0] === mia);
      const tot = MZ_RX.reduce((t, [k]) => t + (c[k] || 0), 0);
      const top = MZ_RX.filter(([k]) => c[k]).sort((a, b) => c[b[0]] - c[a[0]]).slice(0, 3).map((x) => x[1]).join('');
      const bt = `<button type="button" class="rx-b${M ? ' on' : ''}" aria-expanded="${ab}" aria-label="${M ? `Tu reacción: ${M[2]}. Cambiar` : 'Reaccionar a la jugada'}"><i aria-hidden="true">${M ? M[1] : '😀'}</i>${M ? M[2] : 'Reaccionar'}</button>`;
      const sum = tot ? `<span class="rx-s" title="${tot} ${tot === 1 ? 'reacción' : 'reacciones'}"><i aria-hidden="true">${top}</i><b>${tot}</b></span>` : '';
      const pop = ab ? `<div class="rx-p" role="group" aria-label="Elige tu reacción">${MZ_RX.map(([k, em, nm]) => `<button type="button" data-r="${k}" class="${mia === k ? 'on' : ''}" aria-pressed="${mia === k}" aria-label="${nm}${c[k] ? `: ${c[k]}` : ''}" title="${nm}">${em}</button>`).join('')}</div>` : '';
      return bt + sum + pop;
    }
    const mzRxFila = (j) => `<div class="pb-rx${mzRx.abierta === j ? ' ab' : ''}" data-j="${bxEsc(j)}">${mzRxBotones(j)}</div>`;
    function mzRxPintar() { document.querySelectorAll('#boxscore-modal-body .pb-rx[data-j]').forEach((el) => { const h = mzRxBotones(el.dataset.j); el.classList.toggle('ab', mzRx.abierta === el.dataset.j); if (el.innerHTML !== h) el.innerHTML = h; }); }
    function mzRxAbrir(j) { mzRx.abierta = mzRx.abierta === j ? null : j; mzRxPintar(); const b = mzRx.abierta && document.querySelector(`#boxscore-modal-body .pb-rx[data-j="${j}"] .rx-p button`); if (b) b.focus({ preventScroll: true }); }
    async function mzRxCargar(ev, forzar) {
      ev = String(ev || ''); if (!/^\d{6,12}$/.test(ev)) return;
      if (mzRx.ev !== ev) { mzRx.ev = ev; mzRx.c = {}; mzRx.mias = {}; mzRx.t = 0; mzRx.abierta = null; }
      if (mzRx.va || (!forzar && Date.now() - mzRx.t < 30000)) return;
      mzRx.va = true;
      try {
        const r = await fetch(MZ_RX_API + 'ver', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ partido: ev, disp: mzDisp() }), signal: AbortSignal.timeout(8000) });
        const d = r.ok ? await r.json() : null;
        if (d && d.ok && mzRx.ev === ev) { mzRx.c = d.c || {}; mzRx.mias = d.mias || {}; mzRx.t = Date.now(); mzRxPintar(); }
      } catch (e) { /* sin servicio: los botones siguen, sin conteos */ }
      mzRx.va = false;
    }
    async function mzRxDar(j, k) {
      const ev = mzRx.ev, disp = mzDisp(); if (!ev || !disp) return;
      const antes = { c: { ...(mzRx.c[j] || {}) }, mia: mzRx.mias[j] };
      const nueva = antes.mia === k ? null : k;   // tocar la misma reacción la quita
      const c = { ...antes.c };
      if (antes.mia) c[antes.mia] = Math.max(0, (c[antes.mia] || 0) - 1);
      if (nueva) c[nueva] = (c[nueva] || 0) + 1;
      mzRx.c[j] = c; if (nueva) mzRx.mias[j] = nueva; else delete mzRx.mias[j];
      mzRx.abierta = null; mzRxPintar();
      const bt = document.querySelector(`#boxscore-modal-body .pb-rx[data-j="${j}"] .rx-b`); if (bt) bt.focus({ preventScroll: true });
      try {
        const r = await fetch(MZ_RX_API + 'dar', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ partido: ev, jugada: j, r: nueva, disp }), signal: AbortSignal.timeout(8000) });
        const d = await r.json().catch(() => null);
        if (!r.ok || !d || !d.ok) throw new Error('rx');
        if (mzRx.ev === ev) { mzRx.c[j] = d.c || {}; if (d.mia) mzRx.mias[j] = d.mia; else delete mzRx.mias[j]; }
        mzUso('reaccion');
      } catch (e) { if (mzRx.ev === ev) { mzRx.c[j] = antes.c; if (antes.mia) mzRx.mias[j] = antes.mia; else delete mzRx.mias[j]; } }
      mzRxPintar();
    }
    document.addEventListener('click', (e) => {
      const t = e.target.closest ? e.target : null; if (!t) return;
      const f = t.closest('.pb-rx');
      if (!f) { if (mzRx.abierta) { mzRx.abierta = null; mzRxPintar(); } return; }   // tocar afuera cierra la barrita
      e.stopPropagation();
      const r = t.closest('button[data-r]');
      if (r) mzRxDar(f.dataset.j, r.dataset.r);
      else if (t.closest('.rx-b')) mzRxAbrir(f.dataset.j);
    });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && mzRx.abierta) { const j = mzRx.abierta; mzRx.abierta = null; mzRxPintar(); e.stopPropagation(); const b = document.querySelector(`#boxscore-modal-body .pb-rx[data-j="${j}"] .rx-b`); if (b) b.focus({ preventScroll: true }); } }, true);
    const bxPbEst = 'c';   // diseño elegido: franja de color del equipo
    /*************************************************************************
     * RESUMEN DEL PARTIDO: todo sale de la jugada por jugada de ESPN, sin cuotas ni apuestas.
     *************************************************************************/
    let bxShotTeam = 0, bxShotKind = 'all'; const bxOpened = new Set();
    function bxSetShot(team, kind) { if (team != null) bxShotTeam = team; if (kind) bxShotKind = kind; renderBoxscoreView(); }
    function bxClockSecs(v) { const t = String(v || '0:00'); if (t.includes(':')) { const [m, sc] = t.split(':'); return Number(m) * 60 + Number(sc); } return parseFloat(t) || 0; }
    function bxElapsed(pl) {
      const n = Number(pl.period?.number) || 1, len = n <= 4 ? 720 : 300;
      return (n <= 4 ? (n - 1) * 720 : 2880 + (n - 5) * 300) + (len - Math.min(len, bxClockSecs(pl.clock?.displayValue)));
    }
    // d = puntos del visitante menos los del local, en cada jugada con marcador
    function bxAnalyze(plays) {
      const pts = [{ t: 0, d: 0 }]; let la = 0, lh = 0, sgn = 0, changes = 0, maxA = 0, maxH = 0, runT = null, runP = 0, runPer = 1, best = { t: null, p: 0, per: 1 }, tied = 0;
      let minDiffWhileWin = 0;
      (plays || []).forEach((pl) => {
        const a = Number(pl.awayScore), h = Number(pl.homeScore);
        if (!Number.isFinite(a) || !Number.isFinite(h)) return;
        const da = a - la, dh = h - lh; la = a; lh = h;
        const d = a - h;
        pts.push({ t: bxElapsed(pl), d, per: Number(pl.period?.number) || 1 });
        maxA = Math.max(maxA, d); maxH = Math.max(maxH, -d);
        const sg = d > 0 ? 1 : d < 0 ? -1 : 0;
        if (sg !== 0) { if (sgn !== 0 && sg !== sgn) changes++; sgn = sg; } else if (da || dh) tied++;
        if (da > 0 && dh === 0) { if (runT === 'a') runP += da; else { runT = 'a'; runP = da; } }
        else if (dh > 0 && da === 0) { if (runT === 'h') runP += dh; else { runT = 'h'; runP = dh; } }
        else if (da > 0 && dh > 0) { runT = null; runP = 0; }
        if (runT && runP > best.p) best = { t: runT, p: runP, per: Number(pl.period?.number) || 1 };
      });
      return { pts, maxA, maxH, changes, tied, best, last: pts[pts.length - 1], la, lh };
    }
    function bxOrd(n) { return n <= 4 ? `${n}.º cuarto` : (n === 5 ? 'la prórroga' : `la prórroga ${n - 4}`); }
    function bxHeadline(c, an, final, nmA, nmH) {
      const aw = an.la, hm = an.lh, diff = Math.abs(aw - hm);
      if (!(aw || hm)) return null;
      const leader = aw > hm ? 'a' : hm > aw ? 'h' : null, nm = (k) => (k === 'a' ? nmA : nmH);
      const maxOf = (k) => (k === 'a' ? an.maxA : an.maxH);
      let main, sub = '';
      if (!leader) main = `Empate ${aw}-${hm}.`;
      else {
        const w = leader, l = w === 'a' ? 'h' : 'a', deficit = maxOf(l);
        const verbo = final ? { win: 'ganó', rem: 'remontó', dom: 'dominó de principio a fin' } : { win: 'va ganando', rem: 'ya remontó', dom: 'domina desde el inicio' };
        if (deficit >= 10) main = final ? `${nm(w)} remontó ${deficit} puntos de desventaja y ganó ${Math.max(aw, hm)}-${Math.min(aw, hm)}.` : `${nm(w)} ya remontó ${deficit} puntos y gana ${Math.max(aw, hm)}-${Math.min(aw, hm)}.`;
        else if (maxOf(w) >= 15 && deficit === 0 && diff >= 10) main = `${nm(w)} ${verbo.dom}: nunca perdió la ventaja (${Math.max(aw, hm)}-${Math.min(aw, hm)}).`;
        else if (diff <= 5) main = final ? `Final cerrado: ${nm(w)} ganó por ${diff} (${Math.max(aw, hm)}-${Math.min(aw, hm)}).` : `Partido cerrado: ${nm(w)} gana por ${diff}.`;
        else main = `${nm(w)} ${final ? 'ganó' : 'va ganando'} por ${diff} (${Math.max(aw, hm)}-${Math.min(aw, hm)}).`;
      }
      const bits = [];
      if (an.changes >= 3) bits.push(`${an.changes} cambios de ventaja`);
      if (an.best.p >= 10) bits.push(`mejor racha: ${an.best.p}-0 de ${nm(an.best.t)} en ${an.best.per <= 4 ? 'el ' : ''}${bxOrd(an.best.per)}`);
      sub = bits.map((b) => b.charAt(0).toUpperCase() + b.slice(1)).join('. ') + (bits.length ? '.' : '');
      return { main, sub };
    }
    function bxChart(an, colA, colH, abA, abH) {
      const W = 340, Ht = 175, padT = 12, padB = 20, T = Math.max(2880, an.last.t), M = Math.max(10, Math.ceil(Math.max(an.maxA, an.maxH) / 5) * 5);
      const x = (t) => (t / T) * W, y = (d) => padT + (Ht - padT - padB) * (0.5 - d / (2 * M));
      const z = y(0);
      let line = `M${x(0).toFixed(1)} ${z.toFixed(1)}`;
      an.pts.forEach((q, i) => { if (i) line += ` L${x(q.t).toFixed(1)} ${y(q.d).toFixed(1)}`; });
      const area = `${line} L${x(an.last.t).toFixed(1)} ${z.toFixed(1)} Z`;
      let g = '';
      for (let t = 720; t <= T; t += (t < 2880 ? 720 : 300)) g += `<line x1="${x(t).toFixed(1)}" y1="${padT}" x2="${x(t).toFixed(1)}" y2="${Ht - padB}" stroke="#1B1B1B" stroke-width="1"/>`;
      const labs = []; for (let i = 0, t = 0; t < T; i++) { const len = i < 4 ? 720 : 300; labs.push(`<text x="${x(t + len / 2).toFixed(1)}" y="${Ht - 5}" text-anchor="middle" fill="#7C8799" font-size="10" font-weight="700">${i < 4 ? 'C' + (i + 1) : (i === 4 ? 'TE' : 'TE' + (i - 3))}</text>`); t += len; }
      const peak = (k) => { let bi = -1, bv = 0; an.pts.forEach((q, i) => { const v = k === 'a' ? q.d : -q.d; if (v > bv) { bv = v; bi = i; } }); return bi < 0 ? '' : `<text x="${Math.min(W - 18, Math.max(18, x(an.pts[bi].t))).toFixed(1)}" y="${(k === 'a' ? y(an.pts[bi].d) - 4 : y(an.pts[bi].d) + 12).toFixed(1)}" text-anchor="middle" fill="${k === 'a' ? colA : colH}" font-size="11" font-weight="900">+${bv}</text>`; };
      return `<svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Diferencia de puntos durante el partido"><defs><clipPath id="rsU"><rect x="0" y="0" width="${W}" height="${z.toFixed(1)}"/></clipPath><clipPath id="rsD"><rect x="0" y="${z.toFixed(1)}" width="${W}" height="${Ht}"/></clipPath></defs>${g}<path d="${area}" fill="${colA}" fill-opacity=".55" clip-path="url(#rsU)"/><path d="${area}" fill="${colH}" fill-opacity=".55" clip-path="url(#rsD)"/><line x1="0" y1="${z.toFixed(1)}" x2="${W}" y2="${z.toFixed(1)}" stroke="#475569" stroke-width="1"/><path d="${line}" fill="none" stroke="#e2e8f0" stroke-width="1.4" stroke-linejoin="round"/>${peak('a')}${peak('h')}${labs.join('')}</svg><div class="rs-lg"><span style="color:${colA}">▲ ${bxEsc(abA)} arriba</span><span style="color:${colH}">▼ ${bxEsc(abH)} arriba</span></div>`;
    }
    function bxCourt(shots, colMade) {
      const C = '#363636', r = (v) => v.toFixed(2);
      const k = 23.75, cy = Math.sqrt(k * k - 22 * 22);
      let dots = '';
      shots.forEach((sh) => { const X = sh.coordinate.x, Y = sh.coordinate.y; dots += sh.scoringPlay ? `<circle cx="${X}" cy="${Y}" r=".95" fill="${colMade}" stroke="#0b0b0e" stroke-width=".25"/>` : `<g stroke="#E5484D" stroke-width=".35" opacity=".8"><line x1="${X - .6}" y1="${Y - .6}" x2="${X + .6}" y2="${Y + .6}"/><line x1="${X - .6}" y1="${Y + .6}" x2="${X + .6}" y2="${Y - .6}"/></g>`; });
      return `<svg viewBox="-1 -6.5 52 50" role="img" aria-label="Mapa de tiros"><g fill="none" stroke="${C}" stroke-width=".35"><rect x="0" y="-5.25" width="50" height="47"/><rect x="17" y="-5.25" width="16" height="19"/><circle cx="25" cy="13.75" r="6"/><path d="M3 -5.25 V${r(cy)} A${k} ${k} 0 0 0 47 ${r(cy)} V-5.25"/><path d="M21 -1.25 A4 4 0 0 0 29 -1.25" transform="translate(0 1.25)"/><line x1="22" y1="-1.25" x2="28" y2="-1.25"/><circle cx="25" cy="0" r=".75"/></g>${dots}</svg>`;
    }
    // Estadísticas de equipo del resumen de ESPN, por id de equipo (displayValue)
    function bxTeamStats(data) {
      const o = {};
      (data?.boxscore?.teams || []).forEach((t) => { const m = {}; (t.statistics || []).forEach((x) => { m[x.name] = x.displayValue; }); if (t.team?.id) o[String(t.team.id)] = m; });
      return o;
    }
    // v274: RITMO DEL PARTIDO: posesiones estimadas (tiros de campo − rebotes ofensivos + pérdidas + 0,44 × tiros libres), cada 48 minutos,
    // y puntos cada 100 posesiones. Se compara con lo que suele jugar cada equipo esta temporada. Es estadística, no una proyección del marcador.
    const mzRtCache = {};
    function mzRtTemporada(id) {
      if (!mzRtCache[id]) mzRtCache[id] = fetch(`${MZ_API}/teams/${encodeURIComponent(id)}/statistics`).then((r) => (r.ok ? r.json() : null)).then((d) => {
        const v = {}; ((d && d.results && d.results.stats && d.results.stats.categories) || []).forEach((c) => (c.stats || []).forEach((x) => { if (!(x.name in v)) v[x.name] = Number(x.value); }));
        const p = v.avgFieldGoalsAttempted - v.avgOffensiveRebounds + (v.avgTotalTurnovers || v.avgTurnovers) + 0.44 * v.avgFreeThrowsAttempted;
        return Number.isFinite(p) && p > 70 ? p : null;
      }).catch(() => { delete mzRtCache[id]; return null; });
      return mzRtCache[id];
    }
    function bxRitmoHtml(c, abA, abH, nmA, nmH, colA, colH, final) {
      const A = (c.ts || {})[String(c.away.team?.id || '')], H = (c.ts || {})[String(c.home.team?.id || '')];
      if (!A || !H) return '';
      const n = (v, i = 0) => { const x = parseFloat(String(v ?? '').split('-')[i]); return Number.isFinite(x) ? x : NaN; };
      const pos = (T) => n(T['fieldGoalsMade-fieldGoalsAttempted'], 1) - n(T.offensiveRebounds) + n(T.totalTurnovers ?? T.turnovers) + 0.44 * n(T['freeThrowsMade-freeThrowsAttempted'], 1);
      const pA = pos(A), pH = pos(H);
      const ult = (c.plays || []).length ? bxElapsed(c.plays[c.plays.length - 1]) : 0;
      const min = final ? Math.max(48, ult / 60) : ult / 60;
      if (!(pA > 0 && pH > 0) || !(min >= 6)) return '';
      const ritmo = ((pA + pH) / 2 / min) * 48;
      const ef = (pts, p) => Math.round((pts / p) * 1000) / 10;
      const sA = Number(c.away.score) || 0, sH = Number(c.home.score) || 0;
      const f1 = (x) => (Math.round(x * 10) / 10).toFixed(1).replace('.', ',');
      const id = 'rt' + String(currentBoxscoreEventId || Math.random()).replace(/\D/g, '');
      const fila = (ab, col, p, pts) => `<div class="rt-f"><b style="color:${col}">${bxEsc(ab)}</b><span>${Math.round(p)} posesiones</span><em>${f1(ef(pts, p))} pts cada 100</em></div>`;
      const idA = String(c.away.team?.id || ''), idH = String(c.home.team?.id || '');
      setTimeout(() => {
        Promise.all([mzRtTemporada(idA), mzRtTemporada(idH)]).then(([tA, tH]) => {
          const el = document.getElementById(id); if (!el || !tA || !tH) return;
          const prom = (tA + tH) / 2, d = ritmo - prom;
          const nv = d >= 3 ? ['rap', 'Más rápido de lo que suelen jugar'] : d <= -3 ? ['len', 'Más lento de lo que suelen jugar'] : ['nor', 'Parecido a lo que suelen jugar'];
          const lo = Math.min(90, Math.floor(Math.min(ritmo, tA, tH) - 2)), hi = Math.max(110, Math.ceil(Math.max(ritmo, tA, tH) + 2)), x = (v) => (((v - lo) / (hi - lo)) * 100).toFixed(1);
          el.querySelector('.rt-tag').className = 'rt-tag ' + nv[0];
          el.querySelector('.rt-tag').textContent = nv[1];
          el.querySelector('.rt-esc').innerHTML = `<div class="rt-tr"><i class="a" style="left:${x(tA)}%;background:${colA}"></i><i class="h" style="left:${x(tH)}%;background:${colH}"></i><b style="left:${x(ritmo)}%"></b></div><div class="rt-lb"><span>Más lento</span><span>Más rápido</span></div>`
            + `<p>${bxEsc(nmA)} suele jugar a ${f1(tA)} posesiones por partido y ${bxEsc(nmH)} a ${f1(tH)}. La marca blanca es este partido.</p>`;
        });
      }, 0);
      return `<div class="rs-card rt" id="${id}"><div class="rs-h"><span>Ritmo del partido</span><em>${final ? 'final' : 'en vivo'}</em></div>`
        + `<div class="rt-big"><b>${f1(ritmo)}</b><span>posesiones cada 48 minutos</span><em class="rt-tag"></em></div><div class="rt-esc"></div>`
        + fila(abA, colA, pA, sA) + fila(abH, colH, pH, sH)
        + `<details class="mz-gl"><summary>¿Cómo se lee?</summary><dl>`
        + `<dt>Posesión</dt><dd>Cada vez que un equipo tiene la pelota, hasta que tira, la pierde o el rival toma el rebote.</dd>`
        + `<dt>Ritmo</dt><dd>Cuántas posesiones tiene cada equipo en 48 minutos. Más posesiones = partido más rápido, con más ataques. Hoy en la NBA lo normal es cerca de 100.</dd>`
        + `<dt>Pts cada 100</dt><dd>Cuántos puntos mete un equipo cada 100 ataques. Sirve para comparar quién atacó mejor, aunque el partido sea rápido o lento.</dd>`
        + `<dt>Cómo se calcula</dt><dd>Con tiros de campo, rebotes ofensivos, pérdidas y tiros libres del partido.</dd></dl></details></div>`;
    }
    // CLAVES DEL PARTIDO: barras enfrentadas con los números de equipo que ESPN trae y la página no mostraba
    function bxClavesHtml(c, abA, abH, nmA, nmH, colA, colH, final) {
      const A = (c.ts || {})[String(c.away.team?.id || '')], H = (c.ts || {})[String(c.home.team?.id || '')];
      if (!A || !H || A.pointsInPaint == null) return '';
      const n = (v) => { const x = parseFloat(String(v ?? '').split('-')[0]); return Number.isFinite(x) ? x : null; };
      // OJO: en ESPN «turnoverPoints» son los puntos que el equipo CONCEDE tras sus pérdidas (comprobado con la jugada a jugada),
      // así que los puntos que un equipo saca de las pérdidas del rival están en la fila del rival.
      const filas = [
        ['Puntos en la pintura', n(A.pointsInPaint), n(H.pointsInPaint), 1],
        ['Puntos tras pérdidas del rival', n(H.turnoverPoints), n(A.turnoverPoints), 1],
        ['Contraataque', n(A.fastBreakPoints), n(H.fastBreakPoints), 1],
        ['Triples anotados', n(A['threePointFieldGoalsMade-threePointFieldGoalsAttempted']), n(H['threePointFieldGoalsMade-threePointFieldGoalsAttempted']), 1],
        ['Rebotes ofensivos', n(A.offensiveRebounds), n(H.offensiveRebounds), 1],
        ['Asistencias', n(A.assists), n(H.assists), 1],
        ['Pérdidas', n(A.totalTurnovers ?? A.turnovers), n(H.totalTurnovers ?? H.turnovers), -1],
        ['Mayor ventaja', n(A.largestLead), n(H.largestLead), 1],
        ['Tiempo al frente', n(A.leadPercentage), n(H.leadPercentage), 1, '%'],
      ].filter((f) => f[1] != null && f[2] != null && f[1] + f[2] > 0);
      if (filas.length < 3) return '';
      // Si los dos colores se parecen (Warriors y Pacers, por ejemplo), el local pasa a un tono claro para distinguirlos
      const rgb = (h) => { const x = parseInt(String(h || '').replace('#', '').slice(0, 6), 16); return [x >> 16, (x >> 8) & 255, x & 255]; };
      const [r1, g1, b1] = rgb(colA), [r2, g2, b2] = rgb(colH);
      if (Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 90) colH = Math.hypot(r1 - 226, g1 - 232, b1 - 240) < 90 ? '#60A5FA' : '#E2E8F0';
      const bar = ([lab, a, h, dir, suf = '']) => {
        const tot = a + h, pa = Math.round((a / tot) * 100);
        const mejA = dir > 0 ? a > h : a < h, mejH = dir > 0 ? h > a : h < a;
        return `<div class="ck-r"><div class="ck-v"><b class="${mejA ? 'on' : ''}" style="${mejA ? `color:${colA}` : ''}">${a}${suf}</b><span>${lab}</span><b class="${mejH ? 'on' : ''}" style="${mejH ? `color:${colH}` : ''}">${h}${suf}</b></div><div class="ck-b"><i style="flex:${Math.max(pa, 2)};background:${mejA ? colA : '#373737'}"></i><i style="flex:${Math.max(100 - pa, 2)};background:${mejH ? colH : '#373737'}"></i></div></div>`;
      };
      // La clave: la mayor diferencia a favor del que gana (o va ganando) en pintura, pérdidas, contraataque o triples
      const sA = Number(c.away.score) || 0, sH = Number(c.home.score) || 0;
      let clave = '';
      if (sA !== sH) {
        // Ciudad del equipo para que la frase suene natural («Charlotte metió…»); los de Los Ángeles se distinguen como «LA Lakers» / «LA Clippers»
        const ciudad = (cp, nm) => { const l = String(cp.team?.location || ''); return !l ? nm : /^los angeles|^la$/i.test(l) ? `LA ${cp.team?.name || nm}` : l; };
        const gA = sA > sH, gan = ciudad(gA ? c.away : c.home, gA ? nmA : nmH), riv = ciudad(gA ? c.home : c.away, gA ? nmH : nmA);
        const cand = filas.slice(0, 4).map((f) => ({ f, d: gA ? f[1] - f[2] : f[2] - f[1] })).filter((x) => x.d >= 6).sort((x, y) => y.d - x.d)[0];
        if (cand) {
          const [lab, a, h] = cand.f, mio = gA ? a : h, suyo = gA ? h : a;
          const frase = {
            'Puntos en la pintura': `${gan} dominó la pintura: ${mio} puntos contra ${suyo} de ${riv}.`,
            'Puntos tras pérdidas del rival': `${gan} castigó las pérdidas de ${riv}: les sacó ${mio} puntos (${riv}, solo ${suyo}).`,
            'Contraataque': `${gan} corrió más: ${mio} puntos de contraataque contra ${suyo} de ${riv}.`,
            'Triples anotados': `${gan} metió ${mio} triples contra ${suyo} de ${riv}.`,
          }[lab];
          clave = `<div class="ck-k"><span>${final ? 'La clave' : 'La clave hasta ahora'}</span>${bxEsc(frase)}</div>`;
        }
      }
      const cl = n(A.leadChanges) ?? n(H.leadChanges);
      return `<div class="rs-card"><div class="rs-h"><span>Claves del partido</span><em>${final ? 'final' : 'en vivo'}</em></div>${clave}<div class="ck-hd"><b style="color:${colA}">${bxEsc(abA)}</b><b style="color:${colH}">${bxEsc(abH)}</b></div>${filas.map(bar).join('')}${cl != null ? `<div class="ck-ft">${cl === 0 ? 'Nunca cambió el líder' : `${cl} ${cl === 1 ? 'cambio' : 'cambios'} de líder`}</div>` : ''}</div>`;
    }
    /* ---------- «¿A quién apoyas?» (v187): apoyo de los hinchas, no es pronóstico ni apuesta ----------
     * Un voto por dispositivo y partido (código al azar guardado en el navegador, sin datos personales);
     * se puede cambiar hasta que termina el partido. El resultado se ve después de votar. Servidor: worker/votos.js */
    const MZ_VT_API = (/(^|\.)manzanabasket\.com$/.test(location.hostname) ? '' : 'https://manzanabasket.com') + '/api/votos/';
    const mzVt = {};   // partido -> { a, h, mio, t, cambiar }
    function mzDisp() {
      try {
        let d = localStorage.getItem('mz_disp');
        if (!d || !/^[A-Za-z0-9_-]{16,40}$/.test(d)) { const b = crypto.getRandomValues(new Uint8Array(16)); d = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); localStorage.setItem('mz_disp', d); }
        return d;
      } catch (e) { return null; }
    }
    // v267: contador propio de visitas (anónimo, sin cookies). Solo en manzanabasket.com; se usa el mismo número al azar de los votos (mz_disp).
    const MZ_MIDE = /(^|\.)manzanabasket\.com$/.test(location.hostname);
    const mzUsados = new Set();
    const MZ_NUEVO = (() => { try { return localStorage.getItem('mz_disp') ? 0 : 1; } catch (e) { return 0; } })();   // antes de que los votos creen el número
    let mzErrN = 0;
    function mzMide(o) {
      if (!MZ_MIDE) return;
      try {
        const d = mzDisp(); if (!d) return;
        const body = JSON.stringify(Object.assign({ d }, o));
        if (!(navigator.sendBeacon && navigator.sendBeacon('/api/visita', new Blob([body], { type: 'text/plain' })))) fetch('/api/visita', { method: 'POST', body, keepalive: true }).catch(() => {});
      } catch (e) { /* medir nunca rompe la página */ }
    }
    function mzUso(s) { if (!s || mzUsados.has(s)) return; mzUsados.add(s); setTimeout(() => mzMide({ s }), 400); }
    // v303: un mismo diseño para todos los «no cargó»: ícono, qué faltó, por qué puede ser y un botón «Reintentar» igual en toda la página
    function mzErrHtml(que, onclick, extra = '', tx = 'Puede ser un corte de conexión o de ESPN. Vuelve a intentarlo.') {
      // v305: sin internet en el teléfono, se dice eso y se reintenta solo cuando vuelve la señal (mzRed)
      if (navigator.onLine === false) { tx = 'Tu teléfono está sin conexión. Se cargará solo cuando vuelva la señal.'; extra = String(extra).replace(/<button type="button" class="mzsg-av"[^>]*>Avisar del error<\/button>/, ''); }
      return `<div class="mz-err" role="alert"><span class="mz-err-ic" aria-hidden="true">!</span><b>No pudimos cargar ${que}</b><span class="mz-err-tx">${tx}</span>${onclick ? `<button type="button" class="mz-err-btn" onclick="${onclick}">↻ Reintentar</button>` : ''}${extra}</div>`;
    }
    // v305: aviso de «sin conexión». Aparece sobre la barra de abajo cuando el teléfono pierde internet;
    // al volver dice «Conexión recuperada», reintenta lo que no cargó y actualiza los partidos.
    (function mzRed() {
      let caja = null, tOk = null;
      function ubicar() {
        const tb = document.getElementById('mz-tabbar'), r = tb && getComputedStyle(tb).display !== 'none' ? tb.getBoundingClientRect() : null;
        let tope = r && r.height ? r.top : innerHeight;
        const fl = document.getElementById('mz-alerta-fl');   // aviso flotante de lesión: la barra va encima, sin taparlo
        if (fl && !fl.hidden) { const rf = fl.getBoundingClientRect(); if (rf.height && rf.top < tope) tope = rf.top; }   // es fixed: offsetParent no sirve
        caja.style.bottom = Math.max(16, innerHeight - tope + 10) + 'px';
      }
      function mostrar(ok) {
        if (!caja) { caja = document.createElement('div'); caja.id = 'mz-red'; caja.setAttribute('role', 'status'); caja.setAttribute('aria-live', 'polite'); document.body.appendChild(caja); }
        clearTimeout(tOk);
        caja.className = ok ? 'ok' : '';
        caja.innerHTML = ok ? '<i aria-hidden="true"></i>Conexión recuperada · actualizando' : '<i aria-hidden="true"></i>Sin conexión · te mostramos lo último guardado';
        ubicar(); caja.hidden = false;
        if (ok) tOk = setTimeout(() => { caja.hidden = true; }, 2600);
      }
      addEventListener('offline', () => mostrar(false));
      addEventListener('online', () => {
        if (!caja || caja.hidden) return;
        mostrar(true);
        setTimeout(() => {
          document.querySelectorAll('.mz-err .mz-err-btn').forEach((b) => { if (b.offsetParent) b.click(); });
          try { fetchNBAScoreboard(null, false, true); } catch (e) { /* la portada se actualiza en su próxima vuelta */ }
        }, 400);
      });
      addEventListener('resize', () => { if (caja && !caja.hidden) ubicar(); });
      if (navigator.onLine === false) { if (document.readyState === 'loading') addEventListener('DOMContentLoaded', () => mostrar(false)); else mostrar(false); }
    })();
    function mzErrMide(m) { if (mzErrN >= 3 || !m || navigator.onLine === false) return; mzErrN++; mzMide({ err: String(m).slice(0, 120) }); }
    setTimeout(() => {
      if (!MZ_MIDE) return;
      try { if (sessionStorage.getItem('mzVis')) return; sessionStorage.setItem('mzVis', '1'); } catch (e) { /* sin sessionStorage se cuenta igual */ }
      const nv = MZ_NUEVO;
      const q = location.search;
      mzMide({ e: /[?&]partido=/.test(q) ? 'partido' : /[?&]j=/.test(q) ? 'jugador' : /[?&]cmp=/.test(q) ? 'comparar' : 'inicio', nv, app: matchMedia('(display-mode: standalone)').matches ? 1 : 0 });
    }, 1500);
    addEventListener('error', (ev) => {
      if (!ev.message || /^Script error/i.test(ev.message) || (ev.filename && !/manzanabasket\.com/.test(ev.filename))) return;
      mzErrMide('js: ' + ev.message);
    });
    addEventListener('unhandledrejection', (ev) => {
      const m = ev.reason && (ev.reason.message || String(ev.reason));
      if (m && !/abort|Failed to fetch|NetworkError|Load failed|network/i.test(m)) mzErrMide('promesa: ' + m);
    });
    function mzVtPost(ruta, cuerpo) {
      return fetch(MZ_VT_API + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(8000) }).then((r) => r.json());
    }
    const mzVtCol = (c) => (/^#[0-9a-f]{3,8}$/i.test(String(c || '')) ? c : '#5A5A5A');
    // Tarjeta: se pinta al instante con lo que haya en memoria y se completa al llegar los votos
    const MZ_VT_MIN = 10;   // v286: mínimo de votos para mostrar porcentajes (antes 3 en Inicio: salía «El 100%» con 3 votos)
    // v296: comentar el partido en la Comunidad de Telegram (en vez de un chat dentro de la página)
    const mzComHtml = (fin, previa) => `<a class="mz-com" href="https://t.me/manzana_nba_comunidad" target="_blank" rel="noopener" onclick="mzUso('comunidad')"><svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M9.78 15.17l-.4 4.16c.57 0 .82-.25 1.12-.54l2.69-2.57 5.57 4.08c1.02.57 1.74.27 2-.94l3.62-16.97c.33-1.5-.54-2.08-1.53-1.72L1.57 10.9C.1 11.48.12 12.3 1.32 12.67l5.46 1.7 12.67-8c.6-.4 1.14-.18.69.22"/></svg>${previa ? 'Comenta la previa en la Comunidad' : fin ? 'Comenta el final en la Comunidad' : 'Comenta en vivo en la Comunidad'}</a>`;
    // v296: color con que se festeja al ganador (si el principal es casi negro, el segundo: Nets, Suns, Nuggets...)
    function mzColGana(ab) {
      const t = mzTeam(ab || ''), cc = t && CX_COL[t[0]];
      if (!cc) return '#F2C94C';
      if (t[0] === 'spurs') return cc[1];
      const x = cc[0].replace('#', ''), [r, g, b] = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b < 45 && cc[1] ? cc[1] : cc[0];
    }
    function mzVotoCard(ev, fecha, fin, abA, abH, nmA, nmH, colA, colH) {
      ev = String(ev || '').replace(/\D/g, ''); if (!ev) return '';
      const v = mzVt[ev];
      if (fin && v && !(v.a + v.h)) return '';   // terminado y sin votos: no se muestra
      colA = mzVtCol(colA); colH = mzVtCol(colH);
      const rgb = (c) => { let x = c.replace('#', ''); if (x.length === 3) x = x.split('').map((y) => y + y).join(''); return [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)); };
      const [r1, g1, b1] = rgb(colA), [r2, g2, b2] = rgb(colH);
      if (Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 110) colH = '#E8E8E8';   // dos equipos del mismo color: el local va en blanco
      const html = `<div class="rs-card vt" data-vt="${ev}" data-f="${bxEsc(fecha || '')}" data-fin="${fin ? 1 : 0}" data-ab="${bxEsc(abA)}|${bxEsc(abH)}" data-nm="${bxEsc(nmA)}|${bxEsc(nmH)}" style="--va:${colA};--vh:${colH};--vat:${bxTextOn(colA)};--vht:${bxTextOn(colH)}">${mzVotoInner(ev, fin, abA, abH, nmA, nmH)}</div>`;
      if (!v || Date.now() - v.t > 30000) setTimeout(() => mzVotoCargar(ev), 0);
      return html;
    }
    function mzVotoInner(ev, fin, abA, abH, nmA, nmH) {
      const v = mzVt[ev], tot = v ? v.a + v.h : 0;
      const hd = `<div class="rs-h"><span>${fin ? 'Así apoyaron los hinchas' : '¿A quién apoyas?'}</span><em>${fin ? 'votación cerrada' : 'apoyo de los hinchas'}</em></div>`;
      const n = (x) => x.toLocaleString('es-CL');
      const votos = (x) => `${n(x)} ${x === 1 ? 'voto' : 'votos'}`;
      if (!v) return `${hd}<div class="vt-bt vt-sk"><button type="button" disabled>${bxEsc(nmA)}</button><button type="button" disabled>${bxEsc(nmH)}</button></div><div class="vt-ft">&nbsp;</div>`;
      if (!fin && (!v.mio || v.cambiar)) {
        const b = (k, nm, ab) => `<button type="button" class="${k}${v.mio === k ? ' on' : ''}" onclick="mzVotar('${ev}','${k}')" aria-label="Apoyo a ${bxEsc(nm)}">${bxEsc(nm)}</button>`;
        return `${hd}<div class="vt-bt">${b('a', nmA, abA)}${b('h', nmH, abH)}</div><div class="vt-ft">${tot ? `${n(tot)} ${tot === 1 ? 'hincha ya votó' : 'hinchas ya votaron'} · vota para ver cómo va` : 'Sé el primero en votar'}</div>`;
      }
      const pA = tot ? Math.round((v.a / tot) * 100) : 50, pH = 100 - pA;
      const mio = v.mio === 'a' ? nmA : v.mio === 'h' ? nmH : '';
      // v286: con menos de 10 votos no se muestran porcentajes (con 3 votos salía «100 %»)
      if (tot < MZ_VT_MIN) {
        const faltan = MZ_VT_MIN - tot;
        return `${hd}<div class="vt-bar vt-poco"><span class="a">${bxEsc(abA)}</span><span class="h">${bxEsc(abH)}</span></div><div class="vt-ft">${votos(tot)} · ${fin ? `pocos votos para mostrar un resultado` : `el resultado aparece desde ${MZ_VT_MIN} votos (${faltan === 1 ? 'falta 1' : `faltan ${faltan}`})`}${mio ? ` · tu apoyo: <b>${bxEsc(mio)}</b>` : ''}${!fin && v.mio ? ` · <button type="button" class="vt-cb" onclick="mzVotoCambiar('${ev}')">Cambiar</button>` : ''}</div>`;
      }
      return `${hd}<div class="vt-bar"><span style="width:${Math.min(Math.max(pA, 24), 76)}%" class="a">${bxEsc(abA)} ${pA}%</span><span class="h">${pH}% ${bxEsc(abH)}</span></div><div class="vt-ft">${votos(tot)}${mio ? ` · tu apoyo: <b>${bxEsc(mio)}</b>` : ''}${!fin && v.mio ? ` · <button type="button" class="vt-cb" onclick="mzVotoCambiar('${ev}')">Cambiar</button>` : ''}</div>`;
    }
    function mzVotoPintar(ev) {
      document.querySelectorAll(`.vt[data-vt="${ev}"]`).forEach((el) => {
        const [abA, abH] = el.dataset.ab.split('|'), [nmA, nmH] = el.dataset.nm.split('|'), fin = el.dataset.fin === '1';
        const v = mzVt[ev];
        if (fin && v && !(v.a + v.h)) { el.remove(); return; }
        el.innerHTML = mzVotoInner(ev, fin, abA, abH, nmA, nmH);
      });
    }
    async function mzVotoCargar(ev) {
      try {
        const r = await mzVtPost('ver', { partidos: [ev], disp: mzDisp() });
        const x = r && r.ok && r.votos && r.votos[ev];
        if (!x) return;
        mzVt[ev] = { a: x.a || 0, h: x.h || 0, mio: x.mio || null, t: Date.now(), cambiar: mzVt[ev] ? mzVt[ev].cambiar : false };
        mzVotoPintar(ev);
      } catch (e) { /* sin servicio: la tarjeta queda con los botones sin votos */ }
    }
    function mzVotoCambiar(ev) { if (mzVt[ev]) { mzVt[ev].cambiar = true; mzVotoPintar(ev); } }
    // v193: % de apoyo en las tarjetas de Inicio (solo partidos por empezar). Reemplaza «Previa del partido»: misma altura, sin saltos
    // v296: «¿A quién apoyas?» se vota directo en la tarjeta de Inicio (solo partidos por empezar). El resultado se ve
    // después de votar y desde 10 votos; se puede cambiar tocando al otro equipo hasta que empiece el partido.
    function mzVotoInicioPintar(strip) {
      (strip || document).querySelectorAll('.sbc[data-vt-a]').forEach((card) => {
        const row = card.querySelector('.sbc-vt'); if (!row) return;
        const ev = card.dataset.ev, x = mzVt[ev], A = card.dataset.vtA, H = card.dataset.vtH;
        const tot = x ? (x.a || 0) + (x.h || 0) : 0, mio = x && x.mio;
        if (!row.dataset.c) {
          let ca = mzColGana(A), ch = mzColGana(H);
          const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
          if (/^#[0-9a-f]{6}$/i.test(ca) && /^#[0-9a-f]{6}$/i.test(ch) && Math.hypot(...rgb(ca).map((v, i) => v - rgb(ch)[i])) < 110) ch = '#E8E8E8';
          row.style.cssText = `--va:${ca};--vh:${ch};--vat:${bxTextOn(ca)};--vht:${bxTextOn(ch)}`; row.dataset.c = '1';
        }
        const n = (v) => v.toLocaleString('es-CL');
        const ver = mio && tot >= MZ_VT_MIN, pa = ver ? Math.round((x.a || 0) * 100 / tot) : 0;
        const lab = !mio ? (tot ? `¿A quién apoyas? <em>${n(tot)} ${tot === 1 ? 'voto' : 'votos'}</em>` : '¿A quién apoyas?')
          : ver ? `Apoyo de los hinchas <em>${n(tot)} votos</em>` : `Tu apoyo quedó <em>el % sale desde ${MZ_VT_MIN} votos (${MZ_VT_MIN - tot === 1 ? 'falta 1' : `faltan ${MZ_VT_MIN - tot}`})</em>`;
        const b = (k, ab, p) => `<button type="button" class="${k}${mio === k ? ' on' : ''}" aria-pressed="${mio === k}" aria-label="Apoyo a ${bxEsc(ab)}" onclick="mzVotar('${ev}','${k}')">${mio === k ? '✓ ' : ''}${bxEsc(ab)}${ver ? ` <small>${p}%</small>` : ''}</button>`;
        const html = `<span>${lab}</span>${b('a', A, pa)}${b('h', H, 100 - pa)}`;
        if (row.innerHTML !== html) row.innerHTML = html;
      });
    }
    async function mzVotoInicio(strip) {
      mzVotoInicioPintar(strip);   // al tiro con lo que haya en memoria (el marcador se repinta cada 30 s)
      const ids = [...strip.querySelectorAll('.sbc[data-vt-a]')].map((c) => c.dataset.ev).filter((id) => /^\d{6,12}$/.test(id) && !(mzVt[id] && Date.now() - mzVt[id].t < 60000)).slice(0, 20);
      if (!ids.length) return;
      try {
        const r = await mzVtPost('ver', { partidos: ids, disp: mzDisp() });
        if (!r || !r.ok || !r.votos) return;
        ids.forEach((id) => { const x = r.votos[id]; if (x) mzVt[id] = { a: x.a || 0, h: x.h || 0, mio: x.mio || null, t: Date.now(), cambiar: mzVt[id] ? mzVt[id].cambiar : false }; });
        mzVotoInicioPintar(strip);
      } catch (e) { /* sin votos: queda «Previa del partido» */ }
    }
    async function mzVotar(ev, k) {
      const el = document.querySelector(`.vt[data-vt="${ev}"]`) || document.querySelector(`.sbc[data-ev="${ev}"][data-vt-a]`); if (!el) return;
      const disp = mzDisp(); if (!disp) return;
      const v = mzVt[ev] || { a: 0, h: 0, mio: null };
      // Se muestra al tiro (el servidor confirma enseguida)
      const prev = { ...v };
      if (v.mio !== k) { if (v.mio) v[v.mio] = Math.max(0, v[v.mio] - 1); v[k] = (v[k] || 0) + 1; v.mio = k; }
      v.cambiar = false; v.t = Date.now(); mzVt[ev] = v; mzVotoPintar(ev);
      try {
        const r = await mzVtPost('votar', { partido: ev, equipo: k, disp, fecha: el.dataset.f || el.dataset.vf });
        const x = r && r.votos && r.votos[ev];
        if (x) mzVt[ev] = { a: x.a || 0, h: x.h || 0, mio: x.mio || null, t: Date.now(), cambiar: false };
        if (r && r.error === 'terminado') document.querySelectorAll(`.vt[data-vt="${ev}"]`).forEach((e) => (e.dataset.fin = '1'));
        else if (!r || !r.ok) mzVt[ev] = prev;
      } catch (e) { mzVt[ev] = prev; }
      mzVotoPintar(ev);
      try { mzVotoInicioPintar(document.getElementById('scoreboard-games-strip')); } catch (e) { /* nada */ }
    }
    window.mzVotar = mzVotar; window.mzVotoCambiar = mzVotoCambiar;

    function bxRenderResumen(c) {
      const aw = c.away, hm = c.home;
      const tById = (comp, i) => c.teams.find((t) => t.id && t.id === String(comp.team?.id || '')) || c.teams[i] || c.teams[0];
      const tA = tById(aw, 0), tH = tById(hm, 1);
      const nmA = bxShort(aw.team?.shortDisplayName || aw.team?.name || tA.name), nmH = bxShort(hm.team?.shortDisplayName || hm.team?.name || tH.name);
      const abA = aw.team?.abbreviation || tA.abbr, abH = hm.team?.abbreviation || tH.abbr;
      const lt = (col) => bxMix(col, '#ffffff', 0.18);
      const colA = lt(tA.color), colH = lt(tH.color === tA.color ? '#60A5FA' : tH.color);
      const final = /final|fin/i.test(String(c.statusDetail || ''));
      const an = bxAnalyze(c.plays);
      const hl = bxHeadline(c, an, final, nmA, nmH);
      let html = '';
      if (hl) html += `<div class="rs-card"><div class="rs-hl">${bxEsc(hl.main)}</div>${hl.sub ? `<div class="rs-sub">${bxEsc(hl.sub)}</div>` : ''}</div>`;
      html += mzVotoCard(currentBoxscoreEventId, c.fecha, final, abA, abH, nmA, nmH, colA, colH);
      html += mzComHtml(final);
      if (boxscoreIsLive && c.wp && c.wp.length) {
        const pH = Math.round((c.wp[c.wp.length - 1].homeWinPercentage || 0) * 100), pA = 100 - pH;
        html += `<div class="rs-card"><div class="rs-h"><span>Probabilidad de ganar</span><em>modelo de ESPN</em></div><div class="rs-wp"><span style="width:${pA}%;background:${colA};color:${bxTextOn(colA)}">${bxEsc(abA)} ${pA}%</span><span style="width:${pH}%;background:${colH};color:${bxTextOn(colH)}">${pH}% ${bxEsc(abH)}</span></div></div>`;
      }
      if (an.pts.length > 3) html += `<div class="rs-card"><div class="rs-h"><span>Ventaja en el marcador</span><em>diferencia de puntos</em></div>${bxChart(an, colA, colH, abA, abH)}</div>`;
      html += bxClavesHtml(c, abA, abH, nmA, nmH, colA, colH, final);
      try { html += bxRitmoHtml(c, abA, abH, nmA, nmH, colA, colH, final); } catch (e) { /* sin ritmo, el resto sigue */ }
      // mejor jugador (PTS+REB+AST)
      let best = null; c.teams.forEach((t) => t.players.forEach((q) => { const v = q.pts + q.reb + q.ast; if (!best || v > best.v) best = { v, q, t }; }));
      if (best && best.v > 0) {
        const q = best.q, extra = [q.stl ? `${q.stl} ROB` : '', q.blk ? `${q.blk} TAP` : ''].filter(Boolean).join(' · ');
        html += `<div class="rs-card"><div class="rs-h"><span>${final ? 'Mejor del partido' : 'Mejor hasta ahora'}</span><em>PTS + REB + AST</em></div><div class="rs-mvp"><div class="av">${q.photo ? `<img src="${bxEsc(q.photo)}" alt="" onerror="this.remove()">` : bxEsc(bxInitials(q.fullName))}</div><div><b>${bxEsc(q.fullName)}</b><span>${q.pts} PTS · ${q.reb} REB · ${q.ast} AST${extra ? ' · ' + extra : ''}</span><br><span style="color:#94a3b8">${bxEsc(best.t.name)}</span></div><button type="button" class="g" onclick="selectPlayerFromBoxscore('${bxEsc(q.id)}','${bxEsc(q.fullName).replace(/&#39;/g, '')}')">Crear tarjeta de ${bxEsc(q.name)}</button></div></div>`;
      }
      // v290: máximos de la temporada del partido
      if (c.temp === 2 && mzMaxD) {
        const fl = []; c.teams.forEach((t) => t.players.forEach((q) => { const l = bxMax(c, q); if (l.length) fl.push({ q, t, l }); }));
        if (fl.length) html += `<div class="rs-card"><div class="rs-h"><span>Máximos de la temporada</span>${final ? '' : '<em>hasta ahora</em>'}</div>${fl.map(({ q, t, l }) => `<div class="rs-mx"><span aria-hidden="true">🔥</span><div><b>${bxEsc(q.fullName)} <small>${bxEsc(t.abbr || '')}</small></b><span>${bxEsc(mzMaxTxt(l))}</span></div></div>`).join('')}</div>`;
      }
      // mapa de tiros
      const tid = String((bxShotTeam ? hm : aw).team?.id || (bxShotTeam ? tH.id : tA.id));
      let shots = (c.plays || []).filter((pl) => pl.shootingPlay && Number(pl.pointsAttempted) >= 2 && pl.coordinate && pl.coordinate.x >= 0 && pl.coordinate.y > -10 && pl.coordinate.y < 45 && String(pl.team?.id || '') === tid);
      if (shots.length) {
        const made = shots.filter((x) => x.scoringPlay), t3 = shots.filter((x) => Number(x.pointsAttempted) === 3), t3m = t3.filter((x) => x.scoringPlay);
        const shown = bxShotKind === 'made' ? made : bxShotKind === 'miss' ? shots.filter((x) => !x.scoringPlay) : shots;
        const col = bxShotTeam ? colH : colA;
        html += `<div class="rs-card"><div class="rs-h"><span>Mapa de tiros</span><em>sin libres</em></div><div class="rs-seg">${[[0, abA], [1, abH]].map(([i, n]) => `<button type="button" class="${bxShotTeam === i ? 'on' : ''}" onclick="bxSetShot(${i})">${bxEsc(n)}</button>`).join('')}</div><div class="rs-seg">${[['all', 'Todos'], ['made', 'Anotados'], ['miss', 'Fallados']].map(([k, n]) => `<button type="button" class="${bxShotKind === k ? 'on' : ''}" onclick="bxSetShot(null,'${k}')">${n}</button>`).join('')}</div>${bxCourt(shown, '#34C77B')}<div class="rs-sh"><span><i style="background:#34C77B"></i>Anotado</span><span><b style="color:#E5484D">✕</b> Fallado</span><span>Campo: <b>${made.length}/${shots.length}</b> (${Math.round(made.length / shots.length * 100)}%)</span>${t3.length ? `<span>Triples: <b>${t3m.length}/${t3.length}</b></span>` : ''}</div></div>`;
      }
      if (!html) html = '<div class="py-6 text-center text-slate-400">El resumen aparece cuando empieza el partido.</div>';
      return `<div class="rs">${html}</div>`;
    }

    function bxTabName(t) { const n = bxShort(String(t.team?.shortDisplayName || t.team?.name || t.abbr || t.name || '')); return n.length > 9 ? (t.abbr || n.slice(0, 9)) : n; } /* v228: Blazers, Wolves, Sixers, Cavs y Mavs como en el marcador (antes POR y MIN) */
    /* Glosario del boxscore (v182): qué significa cada sigla y cada color */
    function bxGlosario(th, per) {
      const it = [['PTS', 'Puntos'], ['REB', 'Rebotes'], ['AST', 'Asistencias'], ['TC', 'Tiros de campo: anotados / intentados'], ['3P', 'Triples: anotados / intentados'], ['TL', 'Tiros libres: anotados / intentados'], ['ROB', 'Robos de balón'], ['BLQ', 'Bloqueos (tapones)'], ['PÉRD', 'Pérdidas de balón'], ['FP', 'Faltas personales (con 6 queda fuera)'], ['+/-', 'Diferencia de puntos del equipo mientras estuvo en cancha']];
      const dot = (c) => `<i style="background:${c}"></i>`;
      const cuts = [['TC', 55, 45, 35], ['3P', 40, 33, 25], ['TL', 85, 75, 65]];
      const tabla = `<div class="bx-glt"><span></span><span>${dot('#2FB86B')}</span><span>${dot('#F2C94C')}</span><span>${dot('#F59E1B')}</span><span>${dot('#E5484D')}</span>${cuts.map(([k, a, b, d]) => `<b>${k}</b><span>${a}%+</span><span>${b}–${a - 1}%</span><span>${d}–${b - 1}%</span><span>&lt;${d}%</span>`).join('')}</div>`;
      return `<div class="bx-gl" id="bx-gl"><div class="bx-glh"><span>¿Qué significa?</span><em>glosario</em></div>${it.map(([k, v]) => `<div class="bx-gli"><b>${k}</b><span>${v}</span></div>`).join('')}
        <div class="bx-gls">Color de los tiros (desde ${BX_MIN_ATT} intentos)</div>${tabla}
        <div class="bx-gls">Otras marcas</div>
        <div class="bx-glc"><span><b class="bx-pf4">${th}</b> faltas: alerta${per ? ` (${per})` : ''}</span><span><b class="bx-pf5">5</b> faltas: a una de quedar fuera</span><span><b style="color:#F2C94C">★</b> Titular</span><span><b style="color:#F2C94C">30</b> Dorado: 30+ PTS, 12+ REB o 10+ AST</span><span><b style="color:#2FB86B">●</b> En cancha</span><span><b class="bx-z">0</b> Ceros atenuados</span></div>
        <p class="bx-gln">Toca un jugador para ver sus tiros y crear su tarjeta.</p></div>`;
    }
    function bxGoGlosario() {
      const g = document.getElementById('bx-gl'), body = document.getElementById('boxscore-modal-body');
      if (!g || !body) return;
      const head = body.querySelector('.bx-head');
      const top = body.scrollTop + g.getBoundingClientRect().top - body.getBoundingClientRect().top - (head ? head.offsetHeight : 0) - 10;
      body.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
    }
    window.bxGoGlosario = bxGoGlosario;
    // v225: «Jugada a jugada» en el Resumen del box score. Cancha con cada tiro de ESPN en su lugar (x,y) y la pelota
    // animada. En vivo muestra la última jugada y anima las nuevas que llegan con la actualización de 15 s; se puede
    // pausar, retroceder y adelantar, y «Ir al vivo» vuelve al momento actual. Partido terminado: repetición desde el inicio.
    // El nodo vive fuera del innerHTML del box score: cada redibujo lo vuelve a montar sin cortar la animación.
    const mzJJ = (() => {
      const ORD = ['1.er', '2.º', '3.er', '4.º'];
      const PER = (q) => (q <= 4 ? ORD[q - 1] + ' cuarto' : (q === 5 ? 'Prórroga' : `Prórroga ${q - 4}`));
      const m = (ft) => (ft * 0.3048).toFixed(1).replace('.', ',');
      const NS = 'http://www.w3.org/2000/svg';
      const sv = (n, a) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); return e; };
      let raiz = null, ev = null, P = [], conocidas = 0, terminado = true, vivo = false, turno = 0, filtro = 'todas', vel = 3, i = -1, playing = false, timer = null, lista = [], desde = [470, 250];
      let homeId = '', awayId = '', T = {};
      const q = (s) => raiz.querySelector(s);
      function es(t) {
        t = String(t || '').replace(/\s+/g, ' ');
        let r = t.match(/^(.+?) blocks (.+?)'s? (.*)$/);
        if (r) return { n: r[2], t: `Recibe tapón de ${r[1]}`, tapon: true };
        r = t.match(/^(.+?) (makes|misses) (.*?)(?: \((.+?) assists\))?$/);
        if (!r) return { n: t, t: '' };
        const resto = r[3].toLowerCase(), ft = (resto.match(/(\d+)-foot/) || [])[1];
        let k = 'tiro';
        if (/free throw/.test(resto)) { const x = resto.match(/(\d) of (\d)/); k = 'tiro libre' + (x ? ` (${x[1]} de ${x[2]})` : ''); }
        else if (/three point/.test(resto)) k = 'triple';
        else if (/alley oop/.test(resto)) k = 'alley-oop';
        else if (/dunk/.test(resto)) k = 'volcada';
        else if (/layup|finger roll/.test(resto)) k = 'bandeja';
        else if (/hook/.test(resto)) k = 'gancho';
        else if (/tip/.test(resto)) k = 'palmeo';
        else if (/float/.test(resto)) k = 'flotadora';
        const dd = ft && +ft >= 4 && !/free throw/.test(resto) ? ` desde ${m(+ft)} m` : '';
        return { n: r[1], t: `${r[2] === 'makes' ? 'Anota' : 'Falla'} ${k}${dd}${r[4] ? ` · asist. ${r[4]}` : ''}` };
      }
      function evento(t) {
        t = String(t || '').replace(/\s+/g, ' ');
        let r;
        if ((r = t.match(/^(.+?) (defensive|offensive) (team )?rebound$/))) return `Rebote ${r[2] === 'defensive' ? 'defensivo' : 'ofensivo'} de ${r[1]}`;
        if ((r = t.match(/^(.+?) enters the game for (.+)$/))) return `Cambio: entra ${r[1]} por ${r[2]}`;
        if (/turnover/i.test(t)) { r = t.match(/^(.+?) (?:bad pass|lost ball|out of bounds|traveling|shot clock|back court|offensive|kicked ball|step out|discontinue|double dribble|palming|3-second|turnover)/i); const st = (t.match(/\((.+?) steals\)/) || [])[1]; return `Pérdida${r ? ' de ' + r[1] : ''}${st ? ` · robo de ${st}` : ''}`; }
        // v282: textos de ESPN que quedaban en inglés (técnicas, violaciones, revisiones, «foul» solo)
        if ((r = t.match(/^(.+?) (?:defensive )?(?:technical|delay technical)( foul)?$/i))) return `Técnica a ${r[1]}`;
        if ((r = t.match(/^(.+?) (?:defensive )?3-seconds?/i))) return `3 segundos defensivos de ${r[1]}`;
        if ((r = t.match(/^(.+?) offensive charge$/i))) return `Falta en ataque de ${r[1]}`;
        if ((r = t.match(/^(.+?) (?:shooting |personal |offensive |loose ball |transition take |flagrant |away from play )?foul/i))) return `Falta de ${r[1]}`;
        if (/^(personal |shooting |offensive |loose ball )?foul$/i.test(t)) return 'Falta';
        if ((r = t.match(/REVIEW \((CALL OVERTURNED|REPLAY SUPPORTS CALL|CALL STANDS)\)/i))) return /OVERTURNED/i.test(r[1]) ? 'Revisión de video: cambian la decisión' : 'Revisión de video: se mantiene la decisión';
        if ((r = t.match(/^(.+?) Coach's Challenge/i))) return `Desafío del entrenador de ${r[1]}`;
        if ((r = t.match(/^(.+?) (?:defensive |offensive )?goaltending( violation)?$/i))) return `Interferencia de ${r[1]}`;
        if (/^delay of game( violation)?$/i.test(t)) return 'Demora del juego';
        if ((r = t.match(/^(.+?) kicked ball( violation)?$/i))) return `Pie de ${r[1]}`;
        if ((r = t.match(/^(.+?) (?:defensive )?(?:3 second|three second)s?( violation)?$/i))) return `3 segundos de ${r[1]}`;
        if ((r = t.match(/^(.+?) lane violation$/i))) return `Invasión de zona de ${r[1]}`;
        if ((r = t.match(/^(.+?) (?:jump ball |double lane )?violation$/i))) return `Violación de ${r[1]}`;
        if (/timeout/i.test(t)) { const tm = Object.values(T).find((x) => x.nm && t.includes(x.nm)); return 'Tiempo muerto' + (tm ? ` de ${tm.ab}` : ''); }
        if ((r = t.match(/^End of the (\d)\w+ Quarter/i))) return `Fin del ${ORD[+r[1] - 1] || r[1]} cuarto`;
        if (/^End of Game/i.test(t)) return 'Final del partido';
        if (/jump ?ball| vs\. /i.test(t)) return 'Salto entre dos';
        return t;
      }
      // jugadas de ESPN -> forma corta (solo tiros llevan punto en la cancha; los libres van a la línea)
      function prep(p) {
        const c = p.coordinate || {}; let x = c.x, y = c.y;
        if (!p.shootingPlay || x == null || x < -100 || y < -100) { x = null; y = null; }
        return { s: !!p.shootingPlay, q: p.period?.number || 1, t: p.clock?.displayValue || '', tm: String(p.team?.id || ''), x, y, v: p.scoreValue || 0, ok: !!p.scoringPlay, a: p.awayScore, h: p.homeScore, tx: p.text || '', pid: p.participants?.[0]?.athlete?.id || '' };
      }
      // v255: ESPN mide la ubicación desde el aro (5,25 pies de la línea de fondo); sin ubicación (libres), en la línea de libres
      const punto = (p) => { let x = p.x, y = p.y; if (x == null) { x = 25; y = 13.75; } y += 5.25; return p.tm === homeId ? [y * 10, x * 10] : [940 - y * 10, 500 - x * 10]; };
      const aro = (p) => (p.tm === homeId ? [52.5, 250] : [887.5, 250]);
      const clave = (p) => (p.ok && (p.v === 3 || /dunk|alley/i.test(p.tx))) || /blocks/.test(p.tx) || (p.q >= 4 && /^[0-2]:|^\d+\.\d/.test(p.t) && Math.abs(p.h - p.a) <= 6 && p.v > 0);
      const usar = () => { lista = P.slice(0, conocidas).filter((p) => p.s && (filtro === 'todas' ? true : filtro === 'canastas' ? p.ok : clave(p))); };
      function crear() {
        raiz = document.createElement('div'); raiz.className = 'jj'; raiz.id = 'mzjj';
        raiz.innerHTML = `<div class="jj-h"><span class="jj-tt">Jugada a jugada</span><span class="jj-est"></span></div>
          <div class="jj-sb"><div class="jj-tm"><img class="jj-la" alt=""><b class="jj-aa"></b><span class="jj-s jj-sa">0</span></div><div class="jj-clk"><b>12:00</b><span>1.er cuarto</span></div><div class="jj-tm h"><span class="jj-s jj-sh">0</span><b class="jj-ah"></b><img class="jj-lh" alt=""></div></div>
          <div class="jj-run"></div>
          <svg class="jj-c" viewBox="0 0 940 500" role="img" aria-label="Cancha con los tiros del partido"><rect width="940" height="500" rx="14" fill="#0B0B0E"/><rect x="0" y="170" width="190" height="160" fill="#fff" fill-opacity=".03"/><rect x="750" y="170" width="190" height="160" fill="#fff" fill-opacity=".03"/>
            <g fill="none" stroke="#34343E" stroke-width="2.2"><rect x="1.5" y="1.5" width="937" height="497" rx="13"/><line x1="470" y1="0" x2="470" y2="500"/><circle cx="470" cy="250" r="60"/><circle cx="470" cy="250" r="20"/><rect x="0" y="170" width="190" height="160"/><circle cx="190" cy="250" r="60"/><path d="M0 30 H140 A237.5 237.5 0 0 1 140 470 H0"/><rect x="750" y="170" width="190" height="160"/><circle cx="750" cy="250" r="60"/><path d="M940 30 H800 A237.5 237.5 0 0 0 800 470 H940"/><line x1="40" y1="220" x2="40" y2="280"/><line x1="900" y1="220" x2="900" y2="280"/></g>
            <circle cx="52.5" cy="250" r="8" fill="none" stroke="#F59E1B" stroke-width="2.5"/><circle cx="887.5" cy="250" r="8" fill="none" stroke="#F59E1B" stroke-width="2.5"/>
            <text class="jj-lh-t" x="120" y="40" fill="#3A3A44" font-size="18" font-weight="800"></text><text class="jj-la-t" x="820" y="40" fill="#3A3A44" font-size="18" font-weight="800" text-anchor="end"></text>
            <g class="jj-mk"></g><g class="jj-fx"></g><g class="jj-ball" style="display:none"><circle r="10" fill="#F59E1B"/><path d="M-10 0 H10 M0 -10 V10" stroke="#7A3E00" stroke-width="1.4"/><path d="M-7 -7 Q0 0 -7 7 M7 -7 Q0 0 7 7" fill="none" stroke="#7A3E00" stroke-width="1.2"/></g></svg>
          <div class="jj-ah-l"></div>
          <div class="jj-cap"><img class="jj-ci" alt=""><div class="t"><b class="jj-cn"></b><span class="jj-ct"></span></div><span class="jj-cp" hidden></span></div>
          <div class="jj-bar"><div class="tr"></div><div class="fi"></div></div>
          <div class="jj-ctl"><button type="button" class="jj-b jj-at" aria-label="Jugada anterior">⏮</button><button type="button" class="jj-b jj-pl" aria-label="Reproducir">▶</button><button type="button" class="jj-b jj-ad" aria-label="Jugada siguiente">⏭</button>
            <div class="jj-seg jj-vel"><button type="button" data-v="1">1x</button><button type="button" data-v="3" class="on">3x</button><button type="button" data-v="8">8x</button></div>
            <div class="jj-seg jj-fl"><button type="button" data-f="todas" class="on">Todas</button><button type="button" data-f="canastas">Canastas</button><button type="button" data-f="clave">Clave</button></div></div>
          <div class="jj-nota">Ubicación oficial de cada tiro (ESPN). Los jugadores no se muestran.</div>`;
        q('.jj-pl').onclick = () => (playing || vivo ? pausa() : play());
        q('.jj-at').onclick = () => salto(i - 1);
        q('.jj-ad').onclick = () => salto(i + 1);
        q('.jj-vel').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; vel = +b.dataset.v; [...q('.jj-vel').children].forEach((x) => x.classList.toggle('on', x === b)); };
        q('.jj-fl').onclick = (e) => { const b = e.target.closest('button'); if (!b) return; filtro = b.dataset.f; [...q('.jj-fl').children].forEach((x) => x.classList.toggle('on', x === b)); const p = lista[i]; usar(); marcasBarra(); const k = p ? lista.findIndex((x) => P.indexOf(x) >= P.indexOf(p)) : -1; i = k < 0 ? lista.length - 1 : k; redibujar(i); ir(i); };
        q('.jj-bar').onclick = (e) => { const r = q('.jj-bar').getBoundingClientRect(); salto(Math.round((e.clientX - r.left) / r.width * lista.length) - 1); };
        q('.jj-est').onclick = (e) => { if (e.target.closest('.ir')) irVivo(); };
      }
      function marcasBarra() {
        const bar = q('.jj-bar'); [...bar.querySelectorAll('.qk')].forEach((x) => x.remove());
        let qq = 0; lista.forEach((p, k) => { if (p.q !== qq) { qq = p.q; const s = document.createElement('span'); s.className = 'qk'; s.style.left = (k / Math.max(1, lista.length) * 100) + '%'; s.textContent = p.q <= 4 ? 'C' + p.q : 'P'; bar.appendChild(s); } });
      }
      function marca(p, edad) {
        if (p.x == null) return null;
        const [x, y] = punto(p);
        if (p.ok) return sv('circle', { cx: x, cy: y, r: 7, fill: T[p.tm]?.col || '#F4F7FB', stroke: '#000', 'stroke-width': 1.5, opacity: edad });
        const g = sv('g', { opacity: edad * 0.8, stroke: '#7A808E', 'stroke-width': 2.4, 'stroke-linecap': 'round' });
        g.appendChild(sv('line', { x1: x - 5, y1: y - 5, x2: x + 5, y2: y + 5 })); g.appendChild(sv('line', { x1: x + 5, y1: y - 5, x2: x - 5, y2: y + 5 }));
        return g;
      }
      function redibujar(hasta) {
        const g = q('.jj-mk'); g.innerHTML = '';
        hasta = Math.min(hasta, lista.length - 1);   // v285: si la lista se achicó (filtro o ESPN corrigió jugadas) no se sale del borde
        const qa = hasta >= 0 && lista[hasta] ? lista[hasta].q : 1;
        for (let k = 0; k <= hasta; k++) { if (!lista[k]) continue; const e = marca(lista[k], lista[k].q === qa ? 1 : 0.28); if (e) g.appendChild(e); }
      }
      function racha(hasta) {
        let tm = null, a = 0;
        for (let k = 0; k <= hasta; k++) { const p = lista[k]; if (!p.ok || !p.v) continue; if (p.tm === tm) a += p.v; else { tm = p.tm; a = p.v; } }
        return a >= 7 && T[tm] ? `Parcial ${a}-0 de ${T[tm].ab}` : '';
      }
      function marcador(p) {
        const up = (el, v) => { if (el.textContent != v) { el.textContent = v; el.classList.add('sube'); setTimeout(() => el.classList.remove('sube'), 600); } };
        up(q('.jj-sa'), p.a); up(q('.jj-sh'), p.h);
        q('.jj-clk b').textContent = p.t; q('.jj-clk span').textContent = PER(p.q);
      }
      function leyenda(p) {
        const e = es(p.tx);
        q('.jj-cn').textContent = e.n; q('.jj-ct').textContent = e.t;
        const im = q('.jj-ci'); if (p.pid) im.src = `https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${encodeURIComponent(p.pid)}.png&w=96&h=70`; else im.removeAttribute('src');
        const pt = q('.jj-cp'); pt.hidden = false;
        if (p.ok && p.v) { pt.className = 'jj-cp'; pt.style.color = T[p.tm]?.col || ''; pt.textContent = '+' + p.v; } else { pt.className = 'jj-cp f'; pt.style.color = ''; pt.textContent = e.tapon ? 'Tapón' : 'Falla'; }
      }
      function ahora() {
        const a = q('.jj-ah-l'); const ult = P[conocidas - 1];
        a.innerHTML = vivo && ult && !ult.s ? `<b>Ahora</b><span>${bxEsc(evento(ult.tx))} · ${bxEsc(ult.t)}</span>` : '';
      }
      function estado() {
        q('.jj-est').innerHTML = vivo ? '<span class="vivo">EN VIVO</span>' : terminado ? '<span class="rev">FINAL · REPETICIÓN</span>' : '<button type="button" class="ir">● Ir al vivo</button>';
        ahora(); botonPlay();
      }
      function botonPlay() { const on = playing || vivo, b = q('.jj-pl'); b.textContent = on ? '❚❚' : '▶'; b.setAttribute('aria-label', on ? 'Pausa' : 'Reproducir'); }
      function animar(p, dur, fin) {
        const b = q('.jj-ball'); b.style.display = '';
        const [x1, y1] = punto(p), [ax, ay] = aro(p), t1 = dur * 0.45, t2 = dur * 0.4, t0 = performance.now(), [x0, y0] = desde;
        const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const paso = (now) => {
          const t = now - t0;
          if (reduce || t >= t1 + t2) { b.setAttribute('transform', `translate(${ax},${ay}) scale(.8)`); efecto(p, ax, ay); desde = p.ok ? [ax, ay] : [ax + (p.tm === homeId ? 60 : -60), ay]; fin(); return; }
          let x, y, s = 1;
          if (t < t1) { const k = t / t1, e = k * (2 - k); x = x0 + (x1 - x0) * e; y = y0 + (y1 - y0) * e; }
          else { const k = (t - t1) / t2; x = x1 + (ax - x1) * k; y = y1 + (ay - y1) * k - Math.sin(Math.PI * k) * 60; s = 1 + Math.sin(Math.PI * k) * 0.5; }
          b.setAttribute('transform', `translate(${x},${y}) scale(${s})`);
          requestAnimationFrame(paso);
        };
        requestAnimationFrame(paso);
      }
      function efecto(p, x, y) {
        const c = sv('circle', { cx: x, cy: y, r: 10, fill: 'none', stroke: p.ok ? (T[p.tm]?.col || '#F4F7FB') : '#7A808E', 'stroke-width': 4 });
        q('.jj-fx').appendChild(c); const t0 = performance.now();
        const f = (now) => { const k = Math.min(1, (now - t0) / 500); c.setAttribute('r', 10 + k * (p.ok && p.v === 3 ? 46 : 28)); c.setAttribute('opacity', 1 - k); if (k < 1) requestAnimationFrame(f); else c.remove(); };
        requestAnimationFrame(f);
      }
      function ir(k) {
        i = k; const p = lista[i]; if (!p) return;
        marcador(p); leyenda(p); q('.jj-bar .fi').style.width = ((i + 1) / lista.length * 100) + '%'; q('.jj-run').textContent = racha(i);
      }
      function siguiente() {
        if (!playing) return;
        if (!raiz.isConnected || document.hidden) { playing = false; botonPlay(); return; }   // modal cerrado u otra pestaña: se detiene
        if (i >= lista.length - 1) { if (!terminado) vivo = true; playing = false; estado(); return; }
        // v283: en vivo no se repasa lo atrasado (pasaba al volver de otra app: iba minutos detrás del marcador).
        // Si hay más de 3 tiros pendientes, se salta casi al presente y se animan solo los 2 últimos.
        if (vivo && lista.length - 1 - i > 3) { const k = lista.length - 3; ir(k); redibujar(k); }
        const p = lista[i + 1], tok = ++turno;
        leyenda(p);
        animar(p, vivo ? 1500 : 1500 / vel, () => { if (tok !== turno || !playing) { q('.jj-ball').style.display = 'none'; return; } ir(i + 1); redibujar(i); timer = setTimeout(siguiente, vivo ? 500 : 700 / vel); });
      }
      function play() { playing = true; botonPlay(); siguiente(); }
      function pausa() { playing = false; turno++; clearTimeout(timer); vivo = false; q('.jj-ball').style.display = 'none'; estado(); }
      function salto(k) { pausa(); desde = [470, 250]; k = Math.max(0, Math.min(lista.length - 1, k)); ir(k); redibujar(k); }
      function irVivo() { turno++; clearTimeout(timer); usar(); marcasBarra(); const k = lista.length - 1; desde = [470, 250]; ir(k - 1); redibujar(k - 1); vivo = true; estado(); play(); }
      function limpiar() {
        playing = false; turno++; clearTimeout(timer); vivo = false; i = -1; desde = [470, 250];
        q('.jj-ball').style.display = 'none'; q('.jj-mk').innerHTML = ''; q('.jj-sa').textContent = '0'; q('.jj-sh').textContent = '0';
        q('.jj-clk b').textContent = '12:00'; q('.jj-clk span').textContent = PER(1); q('.jj-run').textContent = ''; q('.jj-bar .fi').style.width = '0';
        q('.jj-cn').textContent = 'Toca ▶ para ver el partido'; q('.jj-ct').textContent = 'Cada tiro aparece donde se lanzó, en orden.'; q('.jj-ci').removeAttribute('src'); q('.jj-cp').hidden = true;
      }
      function equipos(c) {
        T = {};
        const lum = (h) => { const n = parseInt(String(h || '').replace('#', '').slice(0, 6), 16); return isNaN(n) ? 0 : (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255; };
        const dist = (a, b) => { const p = (h) => { const n = parseInt(String(h).replace('#', ''), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }; const x = p(a), y = p(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); };
        [c.away, c.home].forEach((x) => {
          const id = String(x.team?.id || ''), ab = x.team?.abbreviation || '', tm = mzTeam(ab);
          const pal = tm && CX_COL[tm[0]] ? CX_COL[tm[0]] : ['#' + String(x.team?.color || 'F4F7FB').replace('#', '')];
          const col = lum(pal[0]) < 0.25 ? (pal[1] && lum(pal[1]) >= 0.25 ? pal[1] : '#F4F7FB') : pal[0];
          T[id] = { ab, nm: x.team?.shortDisplayName || x.team?.name || '', col, logo: tm ? mzLgUrl(tm[3], 80) : '' };
        });
        awayId = String(c.away.team?.id || ''); homeId = String(c.home.team?.id || '');
        if (T[awayId] && T[homeId] && dist(T[awayId].col, T[homeId].col) < 90) T[awayId].col = '#F4F7FB';
        q('.jj-la').src = T[awayId]?.logo || ''; q('.jj-lh').src = T[homeId]?.logo || '';
        q('.jj-aa').textContent = T[awayId]?.ab || ''; q('.jj-ah').textContent = T[homeId]?.ab || '';
        q('.jj-lh-t').textContent = 'Ataca ' + (T[homeId]?.ab || ''); q('.jj-la-t').textContent = 'Ataca ' + (T[awayId]?.ab || '');
      }
      // Lo llama renderBoxscoreView (Resumen) después de pintar: monta el nodo en su lugar y le pasa las jugadas
      function montar(c) {
        const slot = document.getElementById('mzjj-slot'); if (!slot || !c || !(c.plays || []).length) return;
        if (!raiz) crear();
        slot.replaceWith(raiz);
        const enVivo = !c.fin && boxscoreIsLive;
        const nuevo = ev !== c.id;
        const plays = (c.plays || []).map(prep);
        if (nuevo) {
          ev = c.id; P = plays; filtro = 'todas'; [...q('.jj-fl').children].forEach((x) => x.classList.toggle('on', x.dataset.f === 'todas'));
          equipos(c); limpiar(); terminado = !enVivo; conocidas = P.length; usar(); marcasBarra();
          if (enVivo && lista.length) { vivo = true; const k = lista.length - 1; ir(k - 1); redibujar(k - 1); estado(); play(); }
          else estado();
          return;
        }
        // misma jugada abierta: llegaron jugadas nuevas en la actualización
        const antes = lista.length; P = plays; conocidas = P.length; terminado = !enVivo; usar(); marcasBarra();
        if (terminado) { if (vivo) { vivo = false; } estado(); return; }
        if (vivo) { ahora(); if (lista.length > antes && !playing) play(); }
        if (!playing && vivo === false && i >= 0) { ir(Math.min(i, lista.length - 1)); }
      }
      return { montar, slot: '<div id="mzjj-slot" class="jj-slot"></div>' };
    })();
    function renderBoxscoreView() {
      const body = document.getElementById('boxscore-modal-body');
      const c = boxscoreCache;
      if (!body || !c || !c.teams.length) return;
      const team = c.teams[boxscoreTeamIdx] || c.teams[0];
      if ((boxscoreTeamIdx === 2 || boxscoreTeamIdx === 3) && !(c.plays || []).length) boxscoreTeamIdx = 0;
      const aw = c.away, hm = c.home;
      const tById = (comp, i) => c.teams.find((t) => t.id && t.id === String(comp.team?.id || '')) || c.teams[i] || c.teams[0];
      const tAw = tById(aw, 0), tHm = tById(hm, 1);
      const awS = Number(aw.score), hmS = Number(hm.score);
      const final = /final|fin/i.test(String(c.statusDetail || ''));
      const awWin = final && awS > hmS, hmWin = final && hmS > awS;

      const lead = (a, b) => Number(a) > Number(b);
      const side = (comp, t, isLead, home) => {
        const rec = bxRec(comp);
        const nm = bxShort(comp.team?.shortDisplayName || comp.team?.name || t.name);
        return `<div class="bx-sd${home ? ' home' : ''}${isLead ? ' lead' : ''}"><div class="bx-sg">${bxLogo(t.team?.abbreviation ? t.team : comp.team, t.color, 40)}<div class="bx-sn"><b>${bxEsc(nm)}</b><span>${rec ? bxEsc(rec) : '&nbsp;'}</span></div></div><span class="bx-ss">${bxEsc(comp.score ?? 0)}</span></div>`;
      };
      const st2 = bxStatus2(c.statusDetail);
      const tie = awS === hmS;
      // v197: si el color principal es casi negro (Nets, Spurs), el brillo usa el segundo color del equipo
      const oscuro = (c) => { const x = String(c || '').replace('#', ''); if (x.length !== 6) return false; const [r, g, b] = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)); return 0.2126 * r + 0.7152 * g + 0.0722 * b < 40; };
      const tcOf = (ab, fb) => { const t = mzTeam(ab || ''); const cc = t && CX_COL[t[0]]; if (!cc) return fb || '#0F0F0F'; return oscuro(cc[0]) && cc[1] ? mlMix(cc[1], 70, '#0B0B0B') : cc[0]; };
      const lgOf = (ab) => { const t = mzTeam(ab || ''); return t ? `url(${mzLgUrl(t[3], 320)})` : 'none'; };
      const awAb = aw.team?.abbreviation || tAw.abbr, hmAb = hm.team?.abbreviation || tHm.abbr;
      const awC = tcOf(awAb, tAw.color), hmC = tcOf(hmAb, tHm.color);
      const sbStyle = `--awc:${awC};--awc2:${mlMix(awC, 45, '#0E0E0E')};--hmc:${hmC};--hmc2:${mlMix(hmC, 45, '#0E0E0E')};--awl:${lgOf(awAb)};--hml:${lgOf(hmAb)}`;
      // v192: lector de pantalla. Avisa el marcador solo cuando cambia en un partido en vivo (no al abrir)
      try {
        const k = `${currentBoxscoreEventId}:${awS}-${hmS}`, prev = window.__mzSrK || '';
        if (!final && (awS || hmS) && prev.split(':')[0] === String(currentBoxscoreEventId) && prev !== k) mzSr(`${awAb} ${awS}, ${hmAb} ${hmS}. ${st2[0] || ''} ${st2[1] || ''}`.trim());
        window.__mzSrK = k;
      } catch (e) { /* solo accesibilidad */ }
      const gwCls = final && awS !== hmS ? (awS > hmS ? ' gw-a' : ' gw-h') : '';
      const scoreHtml = `<div class="bx-sb1${gwCls}" style="${sbStyle}${gwCls ? `;--gwc:${mzColGana(awS > hmS ? awAb : hmAb)}` : ''}">${side(aw, tAw, tie || lead(awS, hmS), false)}<div class="bx-sm"><b>${bxEsc(st2[0])}</b><span>${bxEsc(st2[1]) || '&nbsp;'}</span></div>${side(hm, tHm, tie || lead(hmS, awS), true)}</div>`;

      const tabs = c.teams.map((t, i) => {
        const on = i === boxscoreTeamIdx && boxscoreTeamIdx < 2;
        const st = '';
        return `<button type="button" class="${on ? 'on' : ''}"${st} onclick="setBoxscoreTeam(${i})">${bxEsc(bxTabName(t))}</button>`;
      }).join('') + ((c.plays || []).length ? `<button type="button" class="pl${boxscoreTeamIdx === 2 ? ' on' : ''}" onclick="setBoxscoreTeam(2)">Jugadas</button>` : '');
      const tabsAll = ((c.plays || []).length ? `<button type="button" class="rsm${boxscoreTeamIdx === 3 ? ' on' : ''}" onclick="setBoxscoreTeam(3)">Resumen</button>` : '') + tabs;

      let rows = '';
      const court = c.court && c.court.on;
      const hasStarters = team.players.some((p) => p.starter);
      const plist = court ? [...team.players.filter((p) => court.has(p.id)), ...team.players.filter((p) => !court.has(p.id))] : team.players;
      const grp = (p) => (court ? court.has(p.id) : p.starter);
      let recentHtml = '';
      if (court) {
        const rc = (c.court.recent[team.id || team.abbr] || []).slice(-3).reverse();
        if (rc.length) recentHtml = `<div class="bx-rc"><b>Últimos cambios</b>${rc.map((r) => `<span><i class="up">▲</i>${bxEsc(r.inn)} <i class="dn">▼</i>${bxEsc(r.out)}</span>`).join('')}</div>`;
      }
      plist.forEach((p, idx) => {
        if ((court || hasStarters) && (idx === 0 || grp(p) !== grp(plist[idx - 1]))) {
          const n = plist.filter((q) => grp(q) === grp(p)).length;
          rows += `<div class="bx-sec${court && grp(p) ? ' on' : ''}"><span class="l">${court ? (grp(p) ? `<i class="bx-dot"></i>En cancha (${n})` : `Banca (${n})`) : (p.starter ? `Titulares (${n})` : `Banca (${n})`)}</span>${idx === 0 ? `<button type="button" class="r bx-glk" onclick="event.stopPropagation();bxGoGlosario()">¿Qué significa cada sigla? ↓</button>` : ''}</div>`;
        }
        const open = boxscoreOpenAthlete === p.id && p.id !== '';
        const badge = p.dd >= 3 ? '<span class="bx-badge td">TRIPLE-DOBLE</span>' : p.dd === 2 ? '<span class="bx-badge dd">DOBLE-DOBLE</span>' : '';
        const safeName = bxEsc(p.fullName).replace(/&#39;/g, '');
        const eliteP = p.pts >= 30 ? ' gold' : '', eliteR = p.reb >= 12 ? ' gold' : '', eliteA = p.ast >= 10 ? ' gold' : '';
        const onCt = !!(court && court.has(p.id));
        const showFp = p.pf > 0 && p.pf >= bxFoulTh();
        rows += `<div class="bx-pc${onCt ? ' on' : ''}${open ? ' open' : ''}">
          <div class="bx-r bx-full${open ? ' open' : ''}" role="button" tabindex="0" aria-expanded="${open ? 'true' : 'false'}" aria-label="${bxEsc(p.name)}: ${open ? 'cerrar' : 'ver'} su partido" onclick="toggleBoxscoreAthlete('${bxEsc(p.id)}')" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleBoxscoreAthlete('${bxEsc(p.id)}')}">
            <div class="bx-av${onCt ? ' on' : ''}"><div class="in"><span>${bxEsc(bxInitials(p.fullName))}</span>${p.photo ? `<img src="${bxEsc(p.photo)}" alt="" loading="lazy" onload="this.style.opacity=1;if(this.previousElementSibling)this.previousElementSibling.style.opacity=0" onerror="this.remove()">` : ''}</div></div>
            <div class="bx-nm"><b><span style="overflow:hidden;text-overflow:ellipsis">${bxEsc(p.name)}</span>${p.starter ? '<i class="bx-star">★</i>' : ''}</b><div class="bx-sub"><small>${p.pos ? `<i class="bx-ps">${bxEsc(p.pos)}</i>` : ''}${p.min} min</small>${showFp ? `<i class="bx-fp${p.pf >= 5 ? ' hi' : ''}">${p.pf} FP</i>` : ''}${badge}</div></div>
            <div class="bx-k"><div class="pts${eliteP}"><b${bxZ(p.pts)}>${p.pts}</b><span class="kl">PTS</span></div><div class="${eliteR}"><b${bxZ(p.reb)}>${p.reb}</b><span class="kl">REB</span></div><div class="${eliteA}"><b${bxZ(p.ast)}>${p.ast}</b><span class="kl">AST</span></div></div>
          </div>${(() => { const l = bxMax(c, p); return l.length ? `<div class="bx-mx"><span aria-hidden="true">🔥</span>${bxEsc(mzMaxTxt(l))}</div>` : ''; })()}${bxStrip(p, open)}${open ? `
          <div class="bx-ex">
            <div class="bx-sp">${bxSplit('Tiros de campo', p.fg, 'fg')}${bxSplit('Triples', p.tp, 'tp')}${bxSplit('Libres', p.ft, 'ft')}</div>
            <button type="button" class="bx-btn" onclick="event.stopPropagation(); selectPlayerFromBoxscore('${bxEsc(p.id)}', '${safeName}')">Ver temporada de ${bxEsc(p.name)}</button>
          </div>` : ''}</div>`;
      });
      if (!rows) rows = `<div class="py-6 text-center text-slate-400">Sin jugadores con minutos todavía.</div>`;

      const th = bxFoulTh();
      const legend = bxGlosario(th, boxscoreIsLive && c.period ? (c.period <= 4 ? c.period + 'C' : 'TE') : '');

      const prev = body.scrollTop;
      const view = `<div class="bx-vs"><button type="button" class="${boxscoreTable ? '' : 'on'}" onclick="setBoxscoreTable(false)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="6" rx="1.5"/><rect x="3" y="14" width="18" height="6" rx="1.5"/></svg>Tarjetas</button><button type="button" class="${boxscoreTable ? 'on' : ''}" onclick="setBoxscoreTable(true)"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 7h18M3 12h18M3 17h18"/></svg>Tabla</button></div>`;
      const tcx = tcOf(team.abbr, team.color);
      if (boxscoreTeamIdx === 3) {
        body.innerHTML = `<div class="bx" style="--tcx:#101010;--tcx2:#101010"><div class="bx-head">${scoreHtml}<div class="bx-ctl"><div class="bx-tabs t4">${tabsAll}</div></div></div>${mzJJ.slot}${bxRenderResumen(c)}</div>`;
        try { mzJJ.montar(c); } catch (e) { /* la jugada a jugada no debe romper el resumen */ }
        body.scrollTop = prev;
        return;
      }
      if (boxscoreTeamIdx === 2) {
        const fb = (v, t) => `<button type="button" class="${bxPlayFilter === v ? 'on' : ''}" onclick="setBxPlayFilter('${v}')">${t}</button>`;
        const pf = `<div class="pb-f">${fb('dest', 'Destacadas')}${(c.wp || []).length ? fb('clave', '<i class="ph ph-lightning" aria-hidden="true"></i> Clave') : ''}${fb('todas', 'Todas')}${fb('a', bxEsc(c.away?.team?.abbreviation || 'Visita'))}${fb('h', bxEsc(c.home?.team?.abbreviation || 'Local'))}</div>`;
        body.innerHTML = `<div class="bx" style="--tcx:#101010;--tcx2:#101010"><div class="bx-head">${scoreHtml}<div class="bx-ctl"><div class="bx-tabs t4">${tabsAll}</div></div>${pf}</div><div class="pb-list${bxPbEst ? ' est-' + bxPbEst : ''}">${bxPlaysHtml(c)}</div></div>`;
        setTimeout(() => mzRxCargar(currentBoxscoreEventId, false), 0);
        body.scrollTop = prev;
        return;
      }
      body.innerHTML = `<div class="bx" style="--tcx:${mlMix(tcx, 92, '#101010')};--tcx2:${mlMix(tcx, 45, '#101010')};--tlogo:${lgOf(team.abbr)};--tc:${team.color};--tc2:${bxMix(team.color, '#000000', 0.45)};--tca:${bxRgba(team.color, 0.2)};--tcb:${bxRgba(team.color, 0.09)}"><div class="bx-head">${scoreHtml}<div class="bx-ctl"><div class="bx-tabs t4">${tabsAll}</div></div></div><div class="bx-vsrow"><span>${plist.length} jugadores</span>${view}</div><p class="bx-ayuda">Toca un jugador para ver su partido y su temporada.</p>${recentHtml}${boxscoreTable ? bxTable(plist, court) : `<div class="bx-list">${rows}</div>`}${bxTotalsCard(team)}${bxDnpHtml(team)}${legend}</div>`;
      body.scrollTop = prev;
    }

    /*************************************************************************
     * PREVIA DEL PARTIDO: cara a cara (solo estadísticas, sin líneas de apuesta)
     *************************************************************************/
    // Recordatorio sin servidor: en iPhone se descarga un .ics con alarma 20 min antes; en Android y PC se abre Google Calendar
    const mzRemData = {};
    function mzRemind(id) {
      const g = mzRemData[id]; if (!g || !g.d) return;
      const t0 = new Date(g.d), t1 = new Date(t0.getTime() + 150 * 60000);
      const f = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
      const title = `🏀 ${g.a} @ ${g.h}`, info = 'Sigue el partido en vivo, el boxscore y el mapa de tiros en https://manzanabasket.com';
      const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
      if (ios) {
        const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Manzana NBA//ES', 'BEGIN:VEVENT', `UID:nba-${id}@manzanabasket.com`, `DTSTAMP:${f(new Date())}`, `DTSTART:${f(t0)}`, `DTEND:${f(t1)}`,
          `SUMMARY:${title}`, `DESCRIPTION:${info}`, 'URL:https://manzanabasket.com/', 'BEGIN:VALARM', 'TRIGGER:-PT20M', 'ACTION:DISPLAY', 'DESCRIPTION:Empieza en 20 minutos', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })); a.download = `partido-${id}.ics`;
        document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
      } else {
        const u = `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(title)}&dates=${f(t0)}/${f(t1)}&details=${encodeURIComponent(info + '\n\nConsejo: deja el aviso 20 minutos antes.')}`;
        window.open(u, '_blank', 'noopener');
      }
    }
    async function bxRenderPreview(data, away, home, statusDetail, eventId, repintado = false) {
      const body = document.getElementById('boxscore-modal-body');
      if (!body) return;
      const A = away.team?.abbreviation || '', H = home.team?.abbreviation || '';
      const tmA = mzTeam(A), tmH = mzTeam(H);
      const colOf = (tm, c) => (tm && CX_COL[tm[0]]) ? CX_COL[tm[0]][0] : ('#' + String(c?.team?.color || '1F2937').replace('#', ''));
      const logoOf = (tm) => tm ? mzLgUrl(tm[3], 320) : '';
      const cA = colOf(tmA, away), cH = colOf(tmH, home);
      // Promedios de la temporada que trae la previa de ESPN
      const bt = (ab) => { const o = {}; ((data.boxscore?.teams || []).find((t) => t.team?.abbreviation === ab)?.statistics || []).forEach((x) => { o[x.name] = x.displayValue; }); return o; };
      const ext = (c, tm) => (tm ? bxTeamStats2(tm[3]) : c.team?.id ? bxTeamStats2(c.team.id) : Promise.resolve({}));
      // v265: la previa espera como máximo 3,5 s a cada dato extra (estadísticas y plantillas de los equipos, datos de NBA.com).
      // Si alguno tarda, se muestra igual con lo que hay y se vuelve a pintar sola cuando llega lo que faltaba.
      let tarde = false;
      const lim = (pr, v) => new Promise((ok) => { const t = setTimeout(() => { tarde = true; ok(v); }, 3500);
        Promise.resolve(pr).then((x) => { clearTimeout(t); ok(x); }, () => { clearTimeout(t); ok(v); }); });
      const extras = [ext(away, tmA), ext(home, tmH), tmA ? mzRoster(tmA) : [], tmH ? mzRoster(tmH) : [], Promise.resolve(nbaDataReady).catch(() => null), mzSinElLoad()];
      const [xa, xh, ra, rh] = await Promise.all([lim(extras[0], {}), lim(extras[1], {}), lim(extras[2], []), lim(extras[3], []), lim(extras[4], null), lim(extras[5], null)]);
      if (tarde && !repintado) Promise.allSettled(extras).then(() => { if (currentBoxscoreEventId === eventId && !boxscoreIsLive) bxRenderPreview(data, away, home, statusDetail, eventId, true); });
      if (currentBoxscoreEventId !== eventId) return;
      const sa = Object.assign({}, xa, bt(A)), sh = Object.assign({}, xh, bt(H));
      const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isNaN(n) ? null : n; };
      const wins = (r) => { const m = String(r || '').match(/(\d+)-(\d+)/); return m ? +m[1] : null; };

      // Cabecera con colores de cada equipo
      const sideH = (c, tm, col, isHome) => `<div class="pv-sd${isHome ? ' home' : ''}"><img src="${bxEsc(logoOf(tm) || bxLogoUrl(c.team))}" alt="" onerror="this.style.visibility='hidden'"><b>${bxEsc(bxShort(c.team?.shortDisplayName || c.team?.name || ''))}</b><span>${bxEsc(bxRec(c))}</span></div>`;
      const st2 = bxStatus2(statusDetail);
      const head = `<div class="pv-hd" style="--awc:${cA};--awc2:${mlMix(cA, 45, '#0E0E0E')};--hmc:${cH};--hmc2:${mlMix(cH, 45, '#0E0E0E')};--awl:url(${logoOf(tmA)});--hml:url(${logoOf(tmH)})">${sideH(away, tmA, cA, false)}<div class="pv-mid"><small>PREVIA</small>${(() => { const k = String(st2[0] || '').split(' · '); return k.length === 2 && !st2[1] ? `<b>${bxEsc(k[1])}</b><span>${bxEsc(k[0])}</span>` : `<b>${bxEsc(st2[0])}</b><span>${bxEsc(st2[1] || '')}</span>`; })()}</div>${sideH(home, tmH, cH, true)}</div>`;

      // Últimos 5 partidos
      const l5 = (ab) => ((data.lastFiveGames || []).find((t) => t.team?.abbreviation === ab)?.events || []).slice().sort((x, y) => String(y.gameDate || '').localeCompare(String(x.gameDate || '')));
      const l5Col = (ab) => {
        const ev = l5(ab);
        if (!ev.length) return '<div class="pv-l5c"><em>Sin datos</em></div>';
        const w = ev.filter((e) => e.gameResult === 'W').length;
        const dots = ev.map((e) => `<i class="${e.gameResult === 'W' ? 'w' : 'l'}"></i>`).join('');
        const rows = ev.map((e) => `<div class="pv-l5r"><b class="${e.gameResult === 'W' ? 'w' : 'l'}">${e.gameResult === 'W' ? 'G' : 'P'}</b><span>${e.atVs === '@' ? '@' : 'vs'} ${bxEsc(e.opponent?.abbreviation || '')}</span><em>${bxEsc(e.score || '')}</em></div>`).join('');
        return `<div class="pv-l5c"><div class="pv-dots">${dots}</div><div class="pv-l5n">${w}-${ev.length - w}</div>${rows}</div>`;
      };
      const l5Html = `<div class="pv-card"><div class="pv-ct"><h3>Últimos 5 partidos</h3><span>el más reciente primero</span></div><div class="pv-two">${l5Col(A)}${l5Col(H)}</div></div>`;

      // Serie de la temporada entre ambos
      const ss = (data.seasonseries || []).find((x) => x.type === 'season') || (data.seasonseries || [])[0];
      let ssHtml = '';
      if (ss) {
        const games = (ss.events || []).filter((e) => e.status === 'post' || e.statusType?.completed);
        const res = games.map((e) => {
          const cs = e.competitors || [];
          const win = cs.find((c) => c.winner);
          const sc = cs.map((c) => Number(c.score) || 0).sort((x, y) => y - x);
          return `<span>${bxEsc(win?.team?.abbreviation || '')} ganó ${sc.join('-')}</span>`;
        }).join('');
        const txt = String(ss.summary || '').replace(/leads series/i, 'gana la serie').replace(/series tied/i, 'serie empatada').replace(/series starts (\d+)\/(\d+)/i, 'primer duelo el $2/$1').replace(/wins series/i, 'ganó la serie').replace(/won series/i, 'ganó la serie');
        ssHtml = `<div class="pv-ss"><b>Serie de la temporada</b><span>${bxEsc(txt || 'Aún no se enfrentan')}${ss.totalCompetitions ? ` · ${ss.totalCompetitions} partidos` : ''}</span>${res ? `<div class="pv-ssr">${res}</div>` : ''}</div>`;
      }

      // Cara a cara de equipo (verde = mejor)
      const ROWS = [
        ['Racha', 'streak', 0], ['Últimos 10', 'Last Ten Games', 'w'], ['Puntos a favor', 'avgPoints', 1], ['Puntos en contra', 'avgPointsAgainst', -1],
        ['Rebotes', 'avgRebounds', 1], ['Reb. ofensivos', 'avgOffensiveRebounds', 1], ['Asistencias', 'avgAssists', 1], ['Triples anotados', 'avgThreePointFieldGoalsMade', 1],
        ['% de triples', 'threePointPct', 1], ['% de campo', 'fieldGoalPct', 1], ['% de libres', 'freeThrowPct', 1],
        ['Robos', 'avgSteals', 1], ['Tapones', 'avgBlocks', 1], ['Pérdidas', 'avgTotalTurnovers', -1]
      ];
      const streakEs = (v) => { const m = String(v || '').match(/^([WL])(\d+)$/); return m ? `${m[2]} ${m[1] === 'W' ? (m[2] === '1' ? 'victoria' : 'victorias') : (m[2] === '1' ? 'derrota' : 'derrotas')}` : (v || '—'); };
      const fmt = (k, v) => { if (v == null || v === '') return '—'; if (k === 'streak') return streakEs(v); if (/Pct$/.test(k)) { const n = num(v); return n == null ? v : n.toFixed(1) + '%'; } return v; };
      let tbl = '';
      ROWS.forEach(([lb, k, dir]) => {
        let va = sa[k], vh = sh[k];
        if (k === 'threePointPct') { va = va ?? sa.threePointFieldGoalPct; vh = vh ?? sh.threePointFieldGoalPct; }
        if ((va == null || va === '') && (vh == null || vh === '')) return;
        let ca = '', ch = '';
        const na = dir === 'w' ? wins(va) : num(va), nh = dir === 'w' ? wins(vh) : num(vh);
        if (dir && na != null && nh != null && na !== nh) { const aBetter = (dir === -1) ? na < nh : na > nh; ca = aBetter ? ' up' : ''; ch = aBetter ? '' : ' up'; }
        if (k === 'streak') { ca = /^W/.test(va) ? ' w' : /^L/.test(va) ? ' l' : ''; ch = /^W/.test(vh) ? ' w' : /^L/.test(vh) ? ' l' : ''; }
        tbl += `<div class="pv-tr"><b class="${ca}">${bxEsc(fmt(k, va))}</b><span>${lb}</span><b class="r${ch}">${bxEsc(fmt(k, vh))}</b></div>`;
      });
      const tblHtml = tbl ? `<div class="pv-card"><div class="pv-ct"><h3>Cara a cara</h3><span>promedio por partido</span></div><div class="pv-lg"><img src="${bxEsc(logoOf(tmA))}" alt=""><img src="${bxEsc(logoOf(tmH))}" alt=""></div>${tbl}</div>` : '';

      // Duelo por posición: quinteto probable (más minutos por posición, sin los lesionados fuera)
      const injOf = (ab) => ((data.injuries || []).find((t) => t.team?.abbreviation === ab)?.injuries || []);
      const outSet = (ab) => new Set(injOf(ab).filter((i) => /out/i.test(String(i.status || ''))).map((i) => nbaNorm(i.athlete?.displayName)));
      const five = (roster, ab) => {
        const out = outSet(ab);
        const pool = (roster || []).map((a) => ({ a, p: getNbaPlayer(a.displayName), pos: String(a.position?.abbreviation || '') }))
          .filter((x) => x.p && !out.has(nbaNorm(x.a.displayName))).sort((x, y) => (y.p.min || 0) - (x.p.min || 0));
        const used = new Set();
        return ['G', 'G', 'F', 'F', 'C'].map((slot) => {
          let x = pool.find((q) => !used.has(q) && q.pos.includes(slot)) || pool.find((q) => !used.has(q));
          if (x) used.add(x);
          return x || null;
        });
      };
      // Quinteto del último partido jugado (titulares reales); si alguno está de baja, entra el suplente
      // de su misma posición con más minutos. Sin último partido, se usa el estimado por minutos.
      const lastStarters = async (ab, roster) => {
        const ev = l5(ab)[0];
        if (!ev?.id) return null;
        try {
          const d = await bxFetchSummary(ev.id, false).catch(() => null);
          const box = (d?.boxscore?.players || []).find((p) => p.team?.abbreviation === ab);
          const ath = box?.statistics?.[0]?.athletes || [];
          const st = ath.filter((x) => x.starter && x.athlete?.displayName);
          if (st.length !== 5) return null;
          const out = outSet(ab);
          const byName = new Map((roster || []).map((a) => [nbaNorm(a.displayName), a]));
          const mk = (x) => { const a = byName.get(nbaNorm(x.athlete.displayName)) || x.athlete; return { a, p: getNbaPlayer(a.displayName), pos: String(x.athlete.position?.abbreviation || a.position?.abbreviation || '') }; };
          const five5 = st.map(mk);
          const bench = ath.filter((x) => !x.starter && x.athlete?.displayName).map(mk)
            .concat((roster || []).map((a) => ({ a, p: getNbaPlayer(a.displayName), pos: String(a.position?.abbreviation || '') })))
            .filter((x) => x.p && !out.has(nbaNorm(x.a.displayName)))
            .sort((x, y) => (y.p.min || 0) - (x.p.min || 0));
          const used = new Set(five5.map((x) => nbaNorm(x.a.displayName)));
          const res = five5.map((x) => {
            if (!out.has(nbaNorm(x.a.displayName))) return x;
            const sub = bench.find((q) => !used.has(nbaNorm(q.a.displayName)) && q.pos.charAt(0) === x.pos.charAt(0)) || bench.find((q) => !used.has(nbaNorm(q.a.displayName)));
            if (sub) used.add(nbaNorm(sub.a.displayName));
            return sub || null;
          });
          const ord = { G: 0, F: 1, C: 2 };
          return res.sort((x, y) => (ord[(x?.pos || 'F').charAt(0)] ?? 1) - (ord[(y?.pos || 'F').charAt(0)] ?? 1) || ((y?.p?.min || 0) - (x?.p?.min || 0)));
        } catch (e) { return null; }
      };
      // El duelo por posición necesita el último partido de cada equipo: la previa se muestra antes
      // y el duelo aparece en su lugar cuando llega.
      const duelOf = (la, lh) => {
      const fromLast = !!(la && lh);
      const fa = fromLast ? la : five(ra, A), fh = fromLast ? lh : five(rh, H);
      const POSN = { G: 'BASE', F: 'ALERO', C: 'PÍVOT' };
      const posLb = (x) => POSN[String(x?.pos || '').charAt(0)] || '';
      const SLOTS = fromLast
        ? fa.map((x, i) => { const p1 = posLb(x), p2 = posLb(fh[i]); return p1 && p2 && p1 !== p2 ? `◂ ${p1}<br>${p2} ▸` : (p1 || p2 || '—'); })
        : ['BASE', 'ESCOLTA', 'ALERO', 'ALA-PÍVOT', 'PÍVOT'];
      const sv = (x, k) => x?.p?.stats?.[k]?.valor;
      const pl = (x, ab, right) => {
        if (!x) return `<div class="pv-pl${right ? ' r' : ''}"><em>—</em></div>`;
        const nm = x.a.displayName, parts = nm.split(' ');
        const ph = x.a.headshot?.href || (x.a.id ? `https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${x.a.id}.png&w=350&h=254` : '');
        const st = (k) => { const v = sv(x, k); return v == null ? '–' : Number(v).toFixed(1); };
        return `<div class="pv-pl${right ? ' r' : ''}"><span class="pv-ph">${ph ? `<img src="${bxEsc(ph)}" alt="" loading="lazy" onerror="this.remove()">` : ''}</span><div class="pv-pn"><small>${bxEsc(parts[0])}</small><b>${bxEsc(parts.slice(1).join(' ') || nm)}</b><span><i>${st('PTS')}</i> PTS</span><span>${st('REB')} REB · ${st('AST')} AST</span></div></div>`;
      };
      let duel = '';
      if (fa.some(Boolean) || fh.some(Boolean)) {
        duel = SLOTS.map((lb, i) => {
          const pa = sv(fa[i], 'PTS'), ph = sv(fh[i], 'PTS');
          const win = pa != null && ph != null && pa !== ph ? (pa > ph ? 'a' : 'h') : '';
          return `<div class="pv-du ${win ? 'w' + win : ''}" style="--ca:${cA};--ch:${cH}">${pl(fa[i], A, false)}<div class="pv-pos">${lb}</div>${pl(fh[i], H, true)}</div>`;
        }).join('');
        duel = `<div class="pv-card"><div class="pv-ct"><h3>Duelo por posición</h3><span>quinteto probable</span></div>${duel}<p class="pv-nt">${fromLast ? 'Titulares del último partido de cada equipo; si alguno está de baja, entra el suplente de su posición con más minutos.' : 'Quinteto estimado con los jugadores de más minutos en cada posición, sin los lesionados que no juegan.'} Promedios de la temporada.</p></div>`;
      }
      return duel;
      };
      const duelSk = `<div class="pv-card" id="pv-duel"><div class="pv-ct"><h3>Duelo por posición</h3><span>cargando quinteto…</span></div><div class="bxsk" style="padding:0"><div class="l"></div><div class="l"></div><div class="l"></div><div class="l"></div><div class="l"></div></div></div>`;

      // Bajas confirmadas y dudas
      const injCol = (ab) => {
        const l = injOf(ab);
        if (!l.length) return '<div class="pv-ij"><em>Sin bajas reportadas</em></div>';
        return `<div class="pv-ij">${l.map((i) => { const o = /out/i.test(String(i.status || '')); return `<div><b>${bxEsc(i.athlete?.displayName || '')}</b><span class="${o ? 'o' : 'd'}">${o ? 'Baja' : 'Duda'}</span></div>`; }).join('')}</div>`;
      };
      // v268: «Juegan sin…»: la baja más importante de cada equipo con datos de «Sin él»
      const sinCol = (ab, tm) => {
        if (!mzSinEl) return '';
        const vs = injOf(ab).filter((i) => /out/i.test(String(i.status || ''))).map((i) => mzSinEl.por[mzSeK(i.athlete?.displayName || '')]).filter((v) => v && v.ppg >= 12).sort((x, y) => y.ppg - x.ppg);
        const v = vs[0]; if (!v) return '';
        const otros = new Set(injOf(ab).filter((i) => /out/i.test(String(i.status || ''))).map((i) => mzSeK(i.athlete?.displayName || '')));
        const pct = (r) => r[0] / Math.max(1, r[0] + r[1]), dif = pct(v.sin.r) - pct(v.con.r), sinN = v.sin.r[0] + v.sin.r[1];
        return `<div class="pv-sin"><div class="pv-sin-h"><img src="${bxEsc(logoOf(tm))}" alt=""><span><b>${bxEsc(tm ? bxShort(tm[1]) : ab)} sin ${bxEsc(v.n)}</b><em>${mzSeF(v.ppg)} pts por partido · baja hoy</em></span></div>`
          + `<div class="mzse-v"><div><small>Con él</small><b>${mzSeRec(v.con.r)}</b><em>ganados-perdidos<br>Anota ${mzSeF(v.con.pf)} por partido</em></div><div class="s"><small>Sin él</small><b class="${dif <= -0.1 ? 'p' : dif >= 0.1 ? 'g' : ''}">${mzSeRec(v.sin.r)}</b><em>ganados-perdidos<br>Anota ${mzSeF(v.sin.pf)} por partido</em></div></div>`
          + (sinN < 5 ? `<p class="mzse-mc">Muestra chica: solo ${sinN} partidos sin él.</p>` : '')
          + mzSeLey() + mzSeTitular(v, otros)
          + (mzSeSuben(v, 2, otros) ? `<p class="mzse-h">${mzSeTitular(v, otros) ? 'Quién más sube sin él' : 'Quién sube sin él'}</p>` + mzSeSuben(v, 2, otros) : '') + '</div>';
      };
      const sinA = sinCol(A, tmA), sinH = sinCol(H, tmH);
      const sinHtml = sinA || sinH ? `<div class="pv-card"><div class="pv-ct"><h3>Juegan sin su figura</h3><span>esta temporada</span></div>${sinA}${sinH}<p class="pv-nt">Récord y promedios de esta temporada en los partidos sin él. También influyen los rivales y otras bajas.</p></div>` : '';
      const injHtml = `<div class="pv-card"><div class="pv-ct"><h3>Lesionados</h3><span>reporte de ESPN</span></div><div class="pv-two">${injCol(A)}${injCol(H)}</div></div>`;

      // Descanso: días libres desde su último partido (días de calendario en hora del Este, como la NBA)
      const etDay = (iso) => { const t = new Date(iso); return isNaN(t.getTime()) ? null : Math.round(Date.parse(t.toLocaleDateString('en-CA', { timeZone: 'America/New_York' }) + 'T00:00:00Z') / 86400000); };
      const gameDay = etDay(data.header?.competitions?.[0]?.date);
      const rest = (ab) => {
        const ds = l5(ab).map((e) => etDay(e.gameDate)).filter((d) => d !== null && gameDay !== null && d < gameDay);
        if (!ds.length) return null;
        return { days: gameDay - Math.max(...ds) - 1, in4: ds.filter((d) => gameDay - d <= 3).length };
      };
      const restCol = (ab) => {
        const r = rest(ab);
        if (!r) return '<div class="pv-rs"><em>Sin datos</em></div>';
        const big = r.days <= 0 ? 'Back-to-back' : r.days === 1 ? '1 día' : `${r.days} días`;
        const tag = r.days <= 0 ? '<i class="a">Jugó anoche</i>' : (r.in4 >= 2 ? `<i class="a">${r.in4 + 1}.º partido en 4 noches</i>` : '');
        return `<div class="pv-rs"><b class="${r.days <= 0 ? 'a' : ''}">${big}</b><small>${r.days <= 0 ? 'sin descanso' : 'de descanso'}</small>${tag}</div>`;
      };
      const ra2 = rest(A), rh2 = rest(H);
      let restNote = '';
      if (ra2 && rh2 && ra2.days !== rh2.days) { const [w, n] = ra2.days > rh2.days ? [A, ra2.days - rh2.days] : [H, rh2.days - ra2.days]; restNote = `<p class="pv-nt">${bxEsc(w)} llega con ${n} ${n === 1 ? 'día' : 'días'} más de descanso.</p>`; }
      else if (ra2 && rh2) restNote = '<p class="pv-nt">Ambos llegan con el mismo descanso.</p>';
      const restHtml = (ra2 || rh2) ? `<div class="pv-card"><div class="pv-ct"><h3>Descanso</h3><span>desde su último partido</span></div><div class="pv-two">${restCol(A)}${restCol(H)}</div>${restNote}</div>` : '';

      const gDate = data.header?.competitions?.[0]?.date;
      const remHtml = gDate && new Date(gDate).getTime() > Date.now() ? `<button type="button" class="pv-rem" onclick="mzRemind('${bxEsc(String(eventId))}')"><i class="ph ph-bell" aria-hidden="true"></i> Recordarme 20 min antes <i>se agrega a tu calendario</i></button>` : '';
      mzRemData[String(eventId)] = { d: gDate, a: away.team?.shortDisplayName || away.team?.abbreviation || '', h: home.team?.shortDisplayName || home.team?.abbreviation || '' };
      body.innerHTML = `<div class="bx pv">${head}${mzVotoCard(eventId, data.header?.competitions?.[0]?.date, false, A, H, bxShort(away.team?.shortDisplayName || away.team?.name || A), bxShort(home.team?.shortDisplayName || home.team?.name || H), bxMix(cA, '#ffffff', 0.25), bxMix(cH, '#ffffff', 0.25))}${mzComHtml(false, true)}${remHtml}${ssHtml}${sinHtml}${restHtml}${tblHtml}${l5Html}${duelSk}${injHtml}<p class="pv-nt c">Solo estadísticas, sin cuotas ni líneas de apuesta</p></div>`;
      let duel = '';
      try { const [la, lh] = await Promise.all([lastStarters(A, ra), lastStarters(H, rh)]); duel = duelOf(la, lh); } catch (e) { duel = ''; }
      if (currentBoxscoreEventId !== eventId) return;
      const slot = body.querySelector('#pv-duel');
      if (slot) slot.outerHTML = duel;
    }

    // Precarga: al tocar la tarjeta se pide el partido antes de que termine el toque (ahorra 100-300 ms)
    // Memoria corta de partidos ya abiertos: uno terminado se reabre al instante (10 min); una previa, 1 min.
    // En vivo y en las actualizaciones automáticas siempre se pide a ESPN.
    let bxPre = null;
    const bxMem = new Map();
    // Con límite de tiempo (9 s) y un reintento: si ESPN no responde, el partido no se queda cargando para siempre
    // v263: 3 intentos (9, 11 y 13 s), con una pausa corta entre ellos: una conexión lenta del momento se recupera sola
    function bxGetJson(url, tries = 3, n = 0) {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), [9000, 11000, 13000][n] || 13000);
      return fetch(url, { signal: ctrl.signal })
        .then((r) => { if (!r.ok) { const e = new Error('Summary error'); e.mzHttp = r.status; throw e; } return r.json(); })
        .finally(() => clearTimeout(t))
        .catch((e) => (tries > 1
          ? new Promise((ok) => setTimeout(ok, 1200)).then(() => bxGetJson(url.replace(/_cb=\d+/, '_cb=' + Date.now()), tries - 1, n + 1))
          : Promise.reject(e)));
    }
    // v263: motivo corto del fallo para el reporte de «Avisar del error» (el buzón guarda hasta 80 caracteres)
    function bxMotivo(e) {
      if (navigator.onLine === false) return 'sin internet';
      if (e && e.name === 'AbortError') return 'ESPN no respondió a tiempo';
      if (e && e.mzHttp) return 'ESPN respondió ' + e.mzHttp;
      if (e && e.name === 'SyntaxError') return 'ESPN mandó datos incompletos';
      if (e && e.name === 'TypeError' && /fetch|network|load failed/i.test(e.message || '')) return 'sin conexión con ESPN';
      return 'página: ' + String((e && (e.message || e.name)) || e).slice(0, 34);
    }
    function bxRemember(eventId, p) {
      p.then((d) => { const st = d?.header?.competitions?.[0]?.status?.type?.state; if (st === 'post' || st === 'pre') bxMem.set(String(eventId), { t: Date.now(), st, d }); }).catch(() => {});
      return p;
    }
    function bxFetchSummary(eventId, fresh) {
      if (!fresh) {
        const m = bxMem.get(String(eventId));
        if (m && Date.now() - m.t < (m.st === 'post' ? 600000 : 60000)) return Promise.resolve(m.d);
        if (bxPre && bxPre.id === eventId && Date.now() - bxPre.t < 15000) { const p = bxPre.p; bxPre = null; return p; }
      }
      return bxRemember(eventId, bxGetJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${eventId}&_cb=${Date.now()}`));
    }
    // Estadísticas de equipo de la previa: se piden una vez y se guardan 10 min
    const bxTeamStMem = {};
    function bxTeamStats2(key) {
      const m = bxTeamStMem[key];
      if (m && Date.now() - m.t < 600000) return m.p;
      const p = fetch(`${MZ_API}/teams/${key}/statistics`).then((r) => (r.ok ? r.json() : null)).then((d) => {
        const o = {}; (d?.results?.stats?.categories || []).forEach((k) => (k.stats || []).forEach((x) => { o[x.name] = x.displayValue; })); return o;
      }).catch(() => { delete bxTeamStMem[key]; return {}; });
      bxTeamStMem[key] = { t: Date.now(), p };
      return p;
    }
    // Partido que aún no empieza: plantillas y estadísticas de ambos equipos se piden a la vez que el partido
    function bxWarmPreview(hint) {
      if (!hint || hint[2] !== 'pre') return;
      [hint[0], hint[1]].forEach((ab) => { const tm = mzTeam(ab); if (tm) { mzRoster(tm); bxTeamStats2(tm[3]); } });
    }
    function bxPrefetch(eventId, hint) {
      if (bxPre && bxPre.id === eventId && Date.now() - bxPre.t < 15000) return;
      const m = bxMem.get(String(eventId));
      if (m && Date.now() - m.t < (m.st === 'post' ? 600000 : 60000)) return;
      bxWarmPreview(hint);
      const p = bxRemember(eventId, bxGetJson(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${eventId}&_cb=${Date.now()}`)); p.catch(() => {}); bxPre = { id: eventId, t: Date.now(), p };
    }
    function bxSkeleton(abbA, abbH) {
      return `<div class="bxsk"><div class="r"><b>${bxEsc(abbA || '')}</b><span></span><b>${bxEsc(abbH || '')}</b></div><div class="l"></div><div class="l"></div><div class="l"></div><div class="l"></div><div class="l"></div><div class="l"></div></div>`;
    }
    const bxReintento = new Set();
    // v309: «Ver jugadas» de la tarjeta en vivo de Inicio abre el partido directo en la pestaña Jugadas
    let mzBxJug = false;
    async function openGameBoxscoreModal(eventId, silent = false, hint) {
      currentBoxscoreEventId = eventId;
      if (!silent) mzUso('partido');
      const modal = document.getElementById('boxscore-modal');
      const body = document.getElementById('boxscore-modal-body');
      const title = document.getElementById('boxscore-modal-title');
      if (!modal || !body) return;

      modal.classList.remove('hidden');
      if (!silent) {
        boxscoreTeamIdx = 0; bxOpened.delete(eventId); bxShotTeam = 0; bxShotKind = 'all';
        boxscoreOpenAthlete = null;
        title.innerHTML = '<span class="bx-pill">Abriendo partido…</span>';
        body.innerHTML = bxSkeleton(hint && hint[0], hint && hint[1]);
        bxWarmPreview(hint);
      }
      // v281: si tarda más de 8 s, se avisa en pantalla sin culpar a nadie (el respaldo ya entró a los 4 s) (a los ~18 s sin respuesta sale el botón Reintentar)
      const slowT = silent ? null : setTimeout(() => {
        if (currentBoxscoreEventId === eventId && body.querySelector('.bxsk') && !body.querySelector('.bxslow')) body.insertAdjacentHTML('beforeend', '<p class="bxslow" style="text-align:center;color:#93A1BC;font-size:13px;margin:14px 0 0">Está tardando un poco más de lo normal… sigo cargando.</p>');
      }, 8000);

      try {
        let data;
        try { data = await bxFetchSummary(eventId, silent); } finally { clearTimeout(slowT); }
        if (currentBoxscoreEventId !== eventId) return;

        const headerComp = data.header?.competitions?.[0] || {};
        const comps = headerComp.competitors || [];
        const away = comps.find((c) => c.homeAway === 'away') || comps[0] || {};
        const home = comps.find((c) => c.homeAway === 'home') || comps[1] || {};
        // v246: si la jugada a jugada va más adelante que el encabezado de ESPN (pasa: el marcador se queda en el descanso
        // mientras las jugadas siguen), el marcador y el reloj salen de la última jugada
        try {
          const pls = data.plays || [], lp = pls[pls.length - 1], hs = headerComp.status;
          if (lp && hs && hs.type?.state === 'in' && lp.awayScore != null && lp.homeScore != null
            && bxElapsed(lp) > bxElapsed({ period: { number: Number(hs.period) || 1 }, clock: { displayValue: hs.displayClock || '12:00' } })) {
            const per = Number(lp.period?.number) || 1, clk = String(lp.clock?.displayValue || '0:00');
            const det = bxClockSecs(clk) > 0 ? mzOrdQ(per, clk) : per === 2 ? 'Halftime' : per > 4 ? 'End of OT' : `End of ${per}${['st', 'nd', 'rd', 'th'][per - 1]} Quarter`;
            away.score = String(lp.awayScore); home.score = String(lp.homeScore);
            hs.period = per; hs.displayClock = clk; hs.type = Object.assign({}, hs.type, { detail: det, shortDetail: det });
          }
        } catch (e) { /* se queda el encabezado de ESPN */ }
        const statusDetail = (headerComp.status?.type?.state === 'pre' && mzGameTimeEs(headerComp.date)) || mzDetFix(headerComp.status, headerComp.status?.type?.detail) || 'Partido NBA';

        boxscoreIsLive = headerComp.status?.type?.state === 'in';
        title.innerHTML = boxscoreIsLive ? '<span class="bx-pill live"><i></i>EN VIVO</span>' : `<span class="bx-pill">${bxEsc(bxStatus(statusDetail))}</span>`;
        const subtitleEl = document.getElementById('boxscore-modal-subtitle');
        if (subtitleEl) {
          subtitleEl.textContent = boxscoreIsLive
            ? `Act. ${new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`
            : '';
        }

        const boxPlayers = data.boxscore?.players || [];
        if (headerComp.status?.type?.state === 'pre' || (!boxPlayers.length && (data.lastFiveGames || []).length)) {
          await bxRenderPreview(data, away, home, statusDetail, eventId);
          return;
        }
        if (!boxPlayers.length) {
          body.innerHTML = `<div class="py-6 text-center text-slate-400">Las estadísticas detalladas aún no están disponibles para este partido.</div>`;
          return;
        }

        const bxTeams = buildBoxscoreTeams(boxPlayers);
        boxscoreCache = { temp: Number(data.header?.season?.type) || 0, id: String(eventId), fin: headerComp.status?.type?.state === 'post', away, home, statusDetail, fecha: headerComp.date || '', period: Number(headerComp.status?.period) || 0, teams: bxTeams, ts: bxTeamStats(data), court: boxscoreIsLive ? bxComputeCourt(bxTeams, data.plays) : null, plays: data.plays || [], wp: data.winprobability || [] };
        if (!silent && !bxOpened.has(eventId) && (data.plays || []).length) boxscoreTeamIdx = mzBxJug ? 2 : 3;
        if (!silent) mzBxJug = false;
        bxOpened.add(eventId); bxReintento.delete(String(eventId));
        renderBoxscoreView();
        // v290: máximos de la temporada; si llegan después (primera visita o copia de más de 30 min), se vuelve a pintar una vez
        if (boxscoreCache.temp === 2) { const antes = mzMaxD; mzMaximos().then((d) => { if (d !== antes && boxscoreCache && boxscoreCache.id === String(eventId) && currentBoxscoreEventId === eventId) renderBoxscoreView(); }).catch(() => {}); }
      } catch (e) {
        console.warn('Boxscore modal error:', e);
        // v302: al abrir un partido, un reintento solo a los 1,5 s antes de mostrar el error
        if (!silent && !bxReintento.has(String(eventId))) { bxReintento.add(String(eventId)); setTimeout(() => { if (currentBoxscoreEventId === eventId) openGameBoxscoreModal(eventId, false, hint); }, 1500); return; }
        bxReintento.delete(String(eventId));
        if (!silent) mzErrMide('partido: ' + bxMotivo(e));
        // En una actualización automática se conserva el último boxscore en pantalla
        if (!silent) {
          if (currentBoxscoreEventId === eventId) title.innerHTML = '<span class="bx-pill">Partido</span>';
          body.innerHTML = mzErrHtml('el partido', `openGameBoxscoreModal('${String(eventId).replace(/[^0-9]/g, '')}', false)`, mzSugAviso('Partido ' + String(eventId).replace(/[^0-9]/g, '') + ': no cargó · ' + bxMotivo(e)));
        }
      }
    }

    function selectPlayerFromBoxscore(athleteId, displayName) {
      document.getElementById('boxscore-modal')?.classList.add('hidden');
      if (!athleteId) return;
      loadLivePlayerFromESPN(String(athleteId), { displayName });
    }

    document.getElementById('refresh-boxscore-btn')?.addEventListener('click', () => {
      if (currentBoxscoreEventId) openGameBoxscoreModal(currentBoxscoreEventId, true);
    });
    document.getElementById('close-boxscore-btn')?.addEventListener('click', () => {
      document.getElementById('boxscore-modal')?.classList.add('hidden');
    });
    /* ---------- ENLACE DIRECTO A CADA PARTIDO: manzanabasket.com/?partido=401810123 ----------
     * Al abrir el boxscore la dirección cambia (después del paso de historial de «atrás») y al cerrarlo vuelve. */
    function mzPartidoUrl(id) {
      try {
        const sp = new URLSearchParams(location.search);
        if (id) sp.set('partido', id); else if (sp.has('partido')) sp.delete('partido'); else return;
        const qs = sp.toString(); const u = location.pathname + (qs ? '?' + qs : '');
        if (u !== location.pathname + location.search) history.replaceState(history.state, '', u);
      } catch (e) { /* sin historial: no pasa nada */ }
    }
    (function () {
      const m = document.getElementById('boxscore-modal');
      if (!m) return;
      new MutationObserver(() => setTimeout(() => mzPartidoUrl(m.classList.contains('hidden') ? '' : String(currentBoxscoreEventId || '').replace(/\D/g, '')), 0))
        .observe(m, { attributes: true, attributeFilter: ['class'] });
    })();
    document.getElementById('share-boxscore-btn')?.addEventListener('click', async () => {
      const id = String(currentBoxscoreEventId || '').replace(/\D/g, ''); if (!id) return;
      const c = boxscoreCache || {};
      // Terminado: enlace con «&f=1» para que WhatsApp no repita la vista previa guardada antes del partido
      const u = `${location.origin}${location.pathname}?partido=${id}${c.id === id && c.fin ? '&f=1' : ''}`; const nm = (t) => bxShort(t?.team?.shortDisplayName || t?.team?.displayName || '');
      const tit = c.away && c.home ? `${nm(c.away)} vs ${nm(c.home)}` : 'Partido NBA';
      if (navigator.share) { try { await navigator.share({ title: `${tit} · Manzana NBA`, text: `${tit}: boxscore en español en Manzana NBA`, url: u }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(u); const b = document.getElementById('share-boxscore-btn'); b.classList.add('ok'); setTimeout(() => b.classList.remove('ok'), 1600); } catch (e) { prompt('Copia este enlace:', u); }
    });

    /*************************************************************************
     * 6B. TIEMPO REAL: ROBOS (STL) Y BLOQUEOS (BLK) + LÍNEA EN VIVO DEL JUGADOR
     * - Actualiza ROB/BLQ de la tarjeta con datos reales de ESPN (sin pisar tus ediciones manuales)
     * - Muestra la línea en vivo del jugador mientras su partido está en juego
     * - Refresca pizarra y boxscore abiertos cada 30 s (solo si hay partidos en vivo)
     * Todo va envuelto en try/catch: si ESPN falla, la app sigue funcionando igual.
     *************************************************************************/
    let scoreboardHasLive = false;
    let lastScoreboardEvents = [];
    let currentBoxscoreEventId = null;
    let boxscoreIsLive = false;
    let boxscoreTable = (() => { try { return localStorage.getItem('bxTable') === '1'; } catch (e) { return false; } })();
    let bxSort = { k: 'pts', dir: -1 };
    let boxscoreDnpOpen = false;
    let boxscoreCache = null;
    let boxscoreTeamIdx = 0;
    let boxscoreFull = true; // la vista «Tarjetas» siempre muestra la fila completa de estadísticas
    let boxscoreOpenAthlete = null;
    let livePollBusy = false;
    let liveLastFound = false;
    let liveLineVisibleFor = null;
    let lastLivePlayerId = null;
    let liveAutoTimer = null;
    let liveTickCounter = 0;

    const TEAM_ABBR_ALIASES = { SA: 'SAS', GS: 'GSW', NO: 'NOP', NY: 'NYK', WSH: 'WAS', UTAH: 'UTA' };
    function normTeamAbbr(a) {
      const u = String(a || '').toUpperCase();
      return TEAM_ABBR_ALIASES[u] || u;
    }

    function escapeHtml(str) {
      return String(str ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }

    async function fetchWithTimeout(url, ms = 12000) {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), ms);
      try {
        return await fetch(url, { signal: ctrl.signal });
      } finally {
        clearTimeout(t);
      }
    }

    // Actualiza BLQ (bloqueos) y ROB (robos) de la tarjeta actual.
    // Prioriza el promedio oficial de temporada; si ESPN no lo trae, usa el promedio del game log real.
    function applyLiveDefensiveStats(dict, liveGames, force = false) {
      if (!currentCardData || !Array.isArray(currentCardData.stats)) return;
      let blk = parseFloat(dict?.avgBlocks ?? dict?.BLK ?? dict?.blocks);
      let stl = parseFloat(dict?.avgSteals ?? dict?.STL ?? dict?.steals);
      if (isNaN(blk)) blk = avgDefFromGames(liveGames, 'blk');
      if (isNaN(stl)) stl = avgDefFromGames(liveGames, 'stl');

      [['BLQ', blk], ['ROB', stl]].forEach(([key, val]) => {
        if (val === null || val === undefined || isNaN(val)) return;
        const entry = currentCardData.stats.find((s) => s.key === key);
        if (!entry) return;
        if (entry.locked && !force) return;
        if (force) delete entry.locked;
        entry.display = val.toFixed(1);
        entry.percentile = computePercentileFromValue(key, val);
      });
    }

    function getCurrentTeamAbbr() {
      const m = String(currentCardData?.teamLogo || '').match(/\/([a-z]+)\.png/i);
      return m ? normTeamAbbr(m[1]) : null;
    }

    // Lee del boxscore la línea del jugador (si está en ese partido)
    async function fetchPlayerLiveLine(eventId, athleteId) {
      const res = await fetchWithTimeout(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${eventId}&_cb=${Date.now()}`);
      if (!res.ok) return null;
      const data = await res.json();

      for (const teamBlock of (data.boxscore?.players || [])) {
        const group = teamBlock.statistics?.[0] || {};
        const labels = group.labels || [];
        const entry = (group.athletes || []).find((a) => String(a.athlete?.id) === String(athleteId));
        if (!entry) continue;

        const headerComp = data.header?.competitions?.[0] || {};
        const comps = headerComp.competitors || [];
        const away = comps.find((c) => c.homeAway === 'away') || comps[0] || {};
        const home = comps.find((c) => c.homeAway === 'home') || comps[1] || {};
        const base = {
          eventId,
          statusText: mzStatusEs(mzDetFix(headerComp.status, headerComp.status?.type?.shortDetail) || 'EN VIVO'),
          scoreText: `${away.team?.abbreviation || 'VIS'} ${away.score ?? 0} - ${home.team?.abbreviation || 'LOC'} ${home.score ?? 0}`
        };

        const stats = entry.stats || [];
        if (entry.didNotPlay || !stats.length) return { ...base, dnp: true };

        const get = (lbl) => {
          const i = labels.indexOf(lbl);
          return i === -1 || stats[i] === undefined ? null : stats[i];
        };
        return {
          ...base,
          dnp: false,
          min: get('MIN'), pts: get('PTS'), reb: get('REB'), ast: get('AST'),
          stl: get('STL'), blk: get('BLK'), tpt: get('3PT'), pm: get('+/-')
        };
      }
      return null;
    }

    function renderLivePlayerLine(line) {
      const box = document.getElementById('live-player-line');
      if (!box) return;
      if (!line) {
        box.classList.add('hidden');
        box.innerHTML = '';
        return;
      }
      const hora = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      const cell = (label, val, hl = false) => `
        <div class="text-center min-w-[34px]">
          <div class="text-[11px] font-bold uppercase text-slate-400">${label}</div>
          <div class="text-sm font-black ${hl ? 'text-amber-300' : 'text-white'}">${escapeHtml(val ?? '—')}</div>
        </div>`;

      box.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
          <span class="text-[11px] font-extrabold uppercase px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 border border-rose-500/40 animate-pulse">EN VIVO · ${escapeHtml(line.statusText)}</span>
          <span class="text-[11px] font-bold text-slate-300">${escapeHtml(line.scoreText)}</span>
          <span class="text-[11px] text-slate-500">Actualizado ${hora}</span>
        </div>
        ${line.dnp
          ? '<div class="text-[11px] text-slate-400">Todavía no ha ingresado a la cancha en este partido.</div>'
          : `<div class="flex flex-wrap items-center gap-3">
              ${cell('MIN', line.min)}${cell('PTS', line.pts)}${cell('REB', line.reb)}${cell('AST', line.ast)}
              ${cell('ROB', line.stl, true)}${cell('BLQ', line.blk, true)}${cell('3PT', line.tpt)}${cell('+/-', line.pm)}
            </div>`}
      `;
      box.classList.remove('hidden');
    }

    async function refreshLivePlayerLine() {
      if (livePollBusy) return;
      const athleteId = String(currentCardData?.espnId || currentCardData?.id || '');
      if (!athleteId) { renderLivePlayerLine(null); return; }

      livePollBusy = true;
      let rerun = false;
      try {
        const data = await Promise.race([mzSbGet(''), new Promise((ok) => setTimeout(() => ok(null), 12000))]);
        if (!data) throw new Error('scoreboard sin respuesta');
        const liveEvents = (data.events || []).filter((ev) => ev.status?.type?.state === 'in');
        liveLastFound = liveEvents.length > 0;

        let line = null;
        if (liveEvents.length) {
          // Primero los partidos del equipo del jugador (evita consultar todos los boxscores)
          const myTeam = getCurrentTeamAbbr();
          let candidates = liveEvents;
          if (myTeam) {
            const narrowed = liveEvents.filter((ev) =>
              (ev.competitions?.[0]?.competitors || []).some((c) => normTeamAbbr(c.team?.abbreviation) === myTeam)
            );
            if (narrowed.length) candidates = narrowed;
          }
          for (const ev of candidates) {
            line = await fetchPlayerLiveLine(ev.id, athleteId);
            if (line) break;
          }
        }

        // El usuario cambió de jugador mientras consultábamos: se repite con el nuevo
        if (athleteId !== String(currentCardData?.espnId || currentCardData?.id || '')) {
          rerun = true;
          return;
        }

        renderLivePlayerLine(line);

        // Terminó el partido del jugador: se refresca su game log real (ESPN tarda un poco en publicarlo)
        if (line) {
          liveLineVisibleFor = athleteId;
        } else if (liveLineVisibleFor === athleteId) {
          liveLineVisibleFor = null;
          setTimeout(() => {
            if (String(currentCardData?.id) === athleteId) syncCurrentPlayerPostGameday(athleteId, true);
          }, 45000);
        }
      } catch (e) {
        console.warn('Línea en vivo no disponible:', e);
      } finally {
        livePollBusy = false;
        if (rerun) refreshLivePlayerLine();
      }
    }

    function maybeRefreshLiveLineOnPlayerChange() {
      const id = String(currentCardData?.espnId || currentCardData?.id || '');
      if (!id || id === lastLivePlayerId) return;
      lastLivePlayerId = id;
      liveLineVisibleFor = null;
      renderLivePlayerLine(null);
      refreshLivePlayerLine();
    }

    // v206: marcadores más rápidos. Revisa cada 5 s qué toca pedir:
    //  - jornada: cada 10 s si hay partidos en vivo y los marcadores están a la vista (ESPN renueva cada ~10 s);
    //    cada 30 s si la persona está en otra parte de la página; cada 30 s también cuando un partido está por empezar.
    //  - boxscore abierto y en vivo: cada 15 s (pesa más: trae el play-by-play).
    //  - línea en vivo del jugador: igual que antes (30 s con partido, 2 min sin partido).
    //  - al volver a la página (desde WhatsApp, X…), se pide todo al instante.
    let mzSbT = 0, mzBxT = 0, mzLpT = 0, mzSbVis = true, mzSbOcup = false, mzBxId = null;
    function mzSbPorEmpezar() {
      const ahora = Date.now();
      return (lastScoreboardEvents || []).some((ev) => ev.status?.type?.state === 'pre' && Date.parse(ev.date) <= ahora + 60000 && Date.parse(ev.date) > ahora - 3 * 36e5);
    }
    function mzLiveTick(alVolver) {
      if (document.visibilityState !== 'visible') return;
      const ahora = Date.now();
      const modal = document.getElementById('boxscore-modal');
      const bxAbierto = !!(modal && !modal.classList.contains('hidden'));
      const hubAbierto = !!document.getElementById('mz-overlay')?.classList.contains('open');
      if (alVolver ? liveLastFound : ahora - mzLpT >= (liveLastFound ? 30000 : 120000)) { mzLpT = ahora; refreshLivePlayerLine(); }
      const cada = scoreboardHasLive ? (mzSbVis && !bxAbierto && !hubAbierto ? 10000 : 30000) : (mzSbPorEmpezar() ? 30000 : 0);
      if (!mzSbOcup && (alVolver ? (scoreboardHasLive || mzSbPorEmpezar() || ahora - mzSbT > 120000) : (cada && ahora - mzSbT >= cada))) {
        mzSbT = ahora; mzSbOcup = true;
        Promise.resolve(fetchNBAScoreboard(null, false, true)).catch(() => {}).finally(() => { mzSbOcup = false; });
      }
      if (bxAbierto && currentBoxscoreEventId !== mzBxId) { mzBxId = currentBoxscoreEventId; mzBxT = ahora; return; }   // recién abierto: ya trae datos frescos
      if (!bxAbierto) mzBxId = null;
      if (bxAbierto && boxscoreIsLive && currentBoxscoreEventId && (alVolver || ahora - mzBxT >= 15000)) {
        mzBxT = ahora; openGameBoxscoreModal(currentBoxscoreEventId, true);
      }
    }
    function startLiveAutoRefresh() {
      if (liveAutoTimer) clearInterval(liveAutoTimer);
      mzSbT = mzBxT = mzLpT = Date.now();
      try {
        const st = document.getElementById('scoreboard-games-strip');
        if (st && 'IntersectionObserver' in window) new IntersectionObserver((es) => { mzSbVis = es[es.length - 1].isIntersecting; }).observe(st);
      } catch (e) { /* sin IntersectionObserver: se toma como visible */ }
      document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - mzSbT > 4000) mzLiveTick(true); });
      liveAutoTimer = setInterval(() => mzLiveTick(false), 5000);
    }

    /*************************************************************************
     * 7. MULTI-ENDPOINT ESPN LIVE API INTEGRATION & POST-GAMEDAY AUTO-SYNC
     * Combines /athletes/{id}, /overview, /splits and /gamelog with cache-busting
     * so all played games and season stats update automatically after every gameday.
     *************************************************************************/
    function normalizeText(str) {
      return String(str || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .trim();
    }

    async function searchNBAPlayersLive(query) {
      const cleanQ = normalizeText(query);
      if (cleanQ.length < 2) return [];
      setStatus('Buscando jugador…', true);

      // 1. Instant local matches from PRESET_PLAYERS
      const localMatches = PRESET_PLAYERS.filter((p) =>
        normalizeText(`${p.firstName} ${p.lastName}`).includes(cleanQ)
      ).map((p) => ({
        id: p.id,
        displayName: `${p.firstName} ${p.lastName}`,
        teamName: 'Preset Verificado · Datos Completos',
        headshot: p.headshot,
        isPreset: true,
        presetData: p
      }));

      // 2. Query ESPN Public Search API
      let apiResults = [];
      try {
        const url = `https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(query.trim())}&limit=10&type=player&sport=basketball&league=nba`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          const items = data.items || [];
          apiResults = items.map((item) => ({
            id: String(item.id),
            displayName: item.displayName || 'Jugador NBA',
            teamName: item.teamRelationships?.[0]?.core?.displayName || 'NBA (API en vivo)',
            headshot: item.headshot?.href || `https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${item.id}.png&w=350&h=254`,
            isPreset: false,
            rawItem: item
          }));
        }
      } catch (err) {
        console.warn('ESPN search API unreachable or blocked in preview:', err);
      }

      // Merge deduplicating by athlete ID (allow user to choose either Live API or Preset)
      const combined = [...apiResults];
      localMatches.forEach((loc) => {
        if (!combined.some((r) => String(r.id) === String(loc.id))) {
          combined.unshift(loc);
        }
      });

      setStatus(`Resultados: ${combined.length}`);
      return combined;
    }

    // Helper: Extract a stat map from any ESPN statistics/splits structure
    function extractStatsDictionaryFromESPNPayloads(overviewData, splitsData) {
      const dict = {};

      // A) Parse /overview statistics block
      const ovStats = overviewData?.statistics;
      if (ovStats && Array.isArray(ovStats.names) && Array.isArray(ovStats.splits) && ovStats.splits.length > 0) {
        // Prefer Regular Season split if labeled, otherwise first split
        const regSplit =
          ovStats.splits.find((s) => /regular|temporada/i.test(s.displayName || '')) ||
          ovStats.splits[0];
        const vals = regSplit?.stats || [];
        ovStats.names.forEach((name, idx) => {
          if (vals[idx] !== undefined && vals[idx] !== null && vals[idx] !== '') {
            dict[name] = vals[idx];
          }
        });
        if (Array.isArray(ovStats.labels)) {
          ovStats.labels.forEach((lbl, idx) => {
            if (vals[idx] !== undefined && vals[idx] !== null && vals[idx] !== '') {
              dict[lbl] = vals[idx];
            }
          });
        }
      }

      // B) Parse /splits categories (which include FG "made-att", 3PT "made-att", FT "made-att", plusMinus, etc.)
      const splitCategories = splitsData?.splitCategories || [];
      const namesArr = splitsData?.names || [];
      const labelsArr = splitsData?.labels || [];

      splitCategories.forEach((cat) => {
        const splitsList = cat.splits || [];
        splitsList.forEach((sp) => {
          // Match "All Splits" / "Total" / "Regular Season" row
          const isTotalRow =
            /all\s*splits|total|general|temporada|season/i.test(sp.displayName || '') ||
            /all\s*splits|total/i.test(sp.abbreviation || '') ||
            cat.name === 'general';

          if (isTotalRow && Array.isArray(sp.stats)) {
            sp.stats.forEach((val, idx) => {
              const keyName = namesArr[idx];
              const keyLabel = labelsArr[idx];
              if (val !== undefined && val !== null && val !== '') {
                if (keyName && dict[keyName] === undefined) dict[keyName] = val;
                if (keyLabel && dict[keyLabel] === undefined) dict[keyLabel] = val;
              }
            });
          }
        });
      });

      return dict;
    }

    // Parse compound "made-attempted" strings like "2.4-6.8"
    function parseMadeAttempted(rawVal) {
      if (!rawVal || typeof rawVal !== 'string') return { made: null, att: null };
      if (!rawVal.includes('-')) return { made: null, att: null };
      const parts = rawVal.split('-').map((s) => parseFloat(s.trim()));
      if (parts.length === 2 && !isNaN(parts[0]) && !isNaN(parts[1])) {
        return { made: parts[0], att: parts[1] };
      }
      return { made: null, att: null };
    }

    // Helper: Parse ESPN /gamelog payload into structured recentGames array
    function parseESPNGameLogPayload(gamelogData) {
      const parsedGames = [];
      if (!gamelogData) return parsedGames;

      try {
        const eventsMap = gamelogData.events || {};
        const names = gamelogData.names || [];
        const labels = gamelogData.labels || [];

        const idxOf = (possibleKeys) => {
          for (const k of possibleKeys) {
            const i1 = names.findIndex((n) => String(n).toLowerCase() === k.toLowerCase());
            if (i1 !== -1) return i1;
            const i2 = labels.findIndex((l) => String(l).toLowerCase() === k.toLowerCase());
            if (i2 !== -1) return i2;
          }
          return -1;
        };

        const idxMin = idxOf(['MIN', 'minutes']);
        const idxPts = idxOf(['PTS', 'points']);
        const idxReb = idxOf(['REB', 'totalRebounds', 'rebounds']);
        const idxAst = idxOf(['AST', 'assists']);
        const idx3pt = idxOf(['3PT', 'threePointFieldGoalsMade-threePointFieldGoalsAttempted']);
        const idxFgPct = idxOf(['FG%', 'fieldGoalPct']);
        const idxFt = idxOf(['FT', 'freeThrowsMade-freeThrowsAttempted']);
        const idxFgMA = idxOf(['FG', 'fieldGoalsMade-fieldGoalsAttempted']);
        const idxPm = idxOf(['+/-', 'plusMinus']);
        const idxBlk = idxOf(['BLK', 'blocks']);
        const idxStl = idxOf(['STL', 'steals']);
        const idxTov = idxOf(['TO', 'TOV', 'turnovers']);

        // v214: la pretemporada no cuenta como temporada (antes sumaba 3 partidos de más en «Temporada»)
        const seasonTypes = (gamelogData.seasonTypes || []).filter((st) => !/preseason|pretemporada/i.test(String(st.displayName || '')));
        seasonTypes.forEach((st) => {
          (st.categories || []).forEach((cat) => {
            (cat.events || []).forEach((evRow) => {
              const evId = String(evRow.eventId || '');
              const statsArr = evRow.stats || [];
              const meta = eventsMap[evId] || {};

              // Date formatting + timestamp for sorting newest played game first
              let dateStr = 'Reciente';
              let timestamp = 0;
              if (meta.gameDate) {
                const d = new Date(meta.gameDate);
                if (!isNaN(d.getTime())) {
                  timestamp = d.getTime();
                  dateStr = d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short' });
                }
              }

              const oppAbbr = meta.opponent?.abbreviation || 'NBA';
              const atVs = meta.atVs || 'vs';
              const isHome = atVs.toLowerCase() !== '@';
              const oppStr = `${atVs} ${oppAbbr}`;
              const resSymbol = meta.gameResult || 'W';
              const scoreStr = meta.score || '';
              const resultStr = `${resSymbol} ${scoreStr}`.trim();

              const minVal = idxMin !== -1 ? parseFloat(statsArr[idxMin]) || 0 : 0;
              const ptsVal = idxPts !== -1 ? parseFloat(statsArr[idxPts]) || 0 : 0;
              const rebVal = idxReb !== -1 ? parseFloat(statsArr[idxReb]) || 0 : 0;
              const astVal = idxAst !== -1 ? parseFloat(statsArr[idxAst]) || 0 : 0;
              const blkVal = idxBlk !== -1 ? parseFloat(statsArr[idxBlk]) || 0 : null;
              const stlVal = idxStl !== -1 ? parseFloat(statsArr[idxStl]) || 0 : null;
              const tovVal = idxTov !== -1 ? parseFloat(statsArr[idxTov]) || 0 : null;

              let tpm = 0, tpa = 0;
              if (idx3pt !== -1 && statsArr[idx3pt]) {
                const p3 = parseMadeAttempted(String(statsArr[idx3pt]));
                tpm = p3.made ?? 0;
                tpa = p3.att ?? 0;
              }

              let ftm = 0, fta = 0, ftStr = '—';
              if (idxFt !== -1 && statsArr[idxFt]) {
                ftStr = String(statsArr[idxFt]);
                const pFt = parseMadeAttempted(ftStr);
                ftm = pFt.made ?? 0;
                fta = pFt.att ?? 0;
              }

              let fgm = null, fga = null;
              if (idxFgMA !== -1 && statsArr[idxFgMA]) {
                const pFg = parseMadeAttempted(String(statsArr[idxFgMA]));
                fgm = pFg.made;
                fga = pFg.att;
              }

              const fgPctVal = idxFgPct !== -1 && statsArr[idxFgPct] ? `${parseFloat(statsArr[idxFgPct]).toFixed(1)}%` : '—';
              const pmVal = idxPm !== -1 && statsArr[idxPm] !== undefined && statsArr[idxPm] !== '' && !isNaN(parseFloat(statsArr[idxPm])) ? parseFloat(statsArr[idxPm]) : null;

              parsedGames.push({
                eventId: evId,
                teamId: String(meta.team?.id || ''),   // v281: para el filtro «Sin compañero»
                timestamp,
                date: dateStr,
                opp: oppStr,
                isHome,
                result: resultStr,
                min: minVal,
                pts: ptsVal,
                reb: rebVal,
                ast: astVal,
                blk: blkVal,
                stl: stlVal,
                tov: tovVal,
                tpm,
                tpa,
                ft: ftStr,
                ftm,
                fta,
                fgPct: fgPctVal,
                fgm,
                fga,
                plusMinus: pmVal
              });
            });
          });
        });
      } catch (e) {
        console.warn('Error parsing ESPN gamelog:', e);
      }

      // Sort descending by game timestamp so the most recently completed game is always first
      parsedGames.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));
      return parsedGames;
    }

    // Background Post-Gameday Sync for any selected or preset player
    async function syncCurrentPlayerPostGameday(athleteId, onlyUpdateGameLogIfPreset = false) {
      if (!athleteId) return;
      await nbaDataReady; // espera datos_nba.json (+/-, percentiles) antes de armar la tarjeta
      const syncIcon = document.getElementById('sync-btn-icon');
      if (syncIcon) syncIcon.classList.add('animate-spin');
      setGameLogSyncBadge('Sincronizando últimos partidos jugados…', false);

      try {
        const cb = Date.now();
        const baseUrl = `https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${athleteId}`;
        const [ovRes, splitsRes, gamelogRes] = await Promise.allSettled([
          fetch(`${baseUrl}/overview?_cb=${cb}`),
          fetch(`${baseUrl}/splits?_cb=${cb}`),
          fetch(`${baseUrl}/gamelog?_cb=${cb}`)
        ]);

        const ovData = ovRes.status === 'fulfilled' && ovRes.value.ok ? await ovRes.value.json() : null;
        const splitsData = splitsRes.status === 'fulfilled' && splitsRes.value.ok ? await splitsRes.value.json() : null;
        const gamelogData = gamelogRes.status === 'fulfilled' && gamelogRes.value.ok ? await gamelogRes.value.json() : null;

        const liveGames = parseESPNGameLogPayload(gamelogData);
        await enrichGamesWithNbaData(liveGames, `${currentCardData.firstName || ''} ${currentCardData.lastName || ''}`);

        if (liveGames.length > 0 && String(currentCardData.id) === String(athleteId)) {
          currentCardData.recentGames = mergeLiveGamesWithManualEdits(currentCardData.recentGames, liveGames);

          // Robos (ROB) y bloqueos (BLQ) de la tarjeta: SIEMPRE se actualizan (también en la sync automática).
          // "Sincronizar ahora" (force) además libera cualquier valor que hayas editado a mano.
          applyLiveDefensiveStats(extractStatsDictionaryFromESPNPayloads(ovData || {}, splitsData || {}), liveGames, !onlyUpdateGameLogIfPreset);

          // If user clicked "Sincronizar ahora" or if it's not a locked custom card, also refresh season averages from latest games
          if (!onlyUpdateGameLogIfPreset) {
            const dict = extractStatsDictionaryFromESPNPayloads(ovData || {}, splitsData || {});
            const n = liveGames.length;
            const avgFromLog = (k) => liveGames.reduce((acc, g) => acc + (Number(g[k]) || 0), 0) / n;

            const rawPts = parseFloat(dict.avgPoints ?? dict.PTS) || avgFromLog('pts');
            const rawReb = parseFloat(dict.avgRebounds ?? dict.REB) || avgFromLog('reb');
            const rawAst = parseFloat(dict.avgAssists ?? dict.AST) || avgFromLog('ast');
            const rawFgPct = parseFloat(dict.fieldGoalPct ?? dict['FG%']);
            const raw3pPct = parseFloat(dict.threePointFieldGoalPct ?? dict['3P%']);
            const raw3pa = parseFloat(dict.avgThreePointFieldGoalsAttempted ?? dict['3PA']) || avgFromLog('tpa');
            const rawFtm = parseFloat(dict.avgFreeThrowsMade ?? dict.FTM) || avgFromLog('ftm');
            let rawPm = parseFloat(dict.plusMinus ?? dict['+/-']);
            if (isNaN(rawPm)) {
              const nbaP = getNbaPlayer(`${currentCardData.firstName || ''} ${currentCardData.lastName || ''}`);
              const v = nbaP && nbaP.stats && nbaP.stats.PLUS_MINUS ? nbaP.stats.PLUS_MINUS.valor : null;
              if (v !== null && v !== undefined && !isNaN(Number(v))) rawPm = Number(v);
            }
            if (isNaN(rawPm)) rawPm = avgDefFromGames(liveGames, 'plusMinus');

            function updateStatIfValid(key, val, isPct = false, isSigned = false) {
              if (val === null || val === undefined || isNaN(val)) return;
              const entry = currentCardData.stats.find((s) => s.key === key);
              if (!entry) return;
              let formatted = val.toFixed(1);
              if (isPct) formatted = `${val.toFixed(1)}%`;
              if (isSigned && val > 0) formatted = `+${val.toFixed(1)}`;
              entry.display = formatted;
              entry.percentile = computePercentileFromValue(key, val);
            }

            updateStatIfValid('PTS', rawPts);
            updateStatIfValid('REB', rawReb);
            updateStatIfValid('AST', rawAst);
            updateStatIfValid('TC', rawFgPct, true);
            updateStatIfValid('3P', raw3pPct, true);
            updateStatIfValid('3PA', raw3pa);
            updateStatIfValid('FTM', rawFtm);
            updateStatIfValid('PLUS_MINUS', rawPm, false, true);

            if (!isNaN(rawPts)) {
              currentCardData.secondaryPill = `${rawPts.toFixed(1)} PPG`;
            }
          }

          const nowTime = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
          setGameLogSyncBadge(`Actualizado tras última jornada (${liveGames.length} PJ · ${nowTime})`, true);
          renderCard();
        } else {
          setGameLogSyncBadge(`Datos cargados (${currentCardData.recentGames?.length || 0} PJ)`, true);
        }
      } catch (e) {
        console.warn('Post-gameday sync fallback:', e);
        setGameLogSyncBadge('Modo local activo', false);
      } finally {
        if (syncIcon) syncIcon.classList.remove('animate-spin');
      }
    }

    // Estado de carga de la tarjeta: esqueleto animado en el lugar de la tarjeta mientras llegan los datos de ESPN;
    // si falla, mensaje con «Reintentar» y «Volver» (vuelve a lo que había antes). Las cargas viejas no pisan a la última.
    let mzLoadTok = 0, mzLoadPrevWelcome = false, mzSkT1 = 0, mzSkT2 = 0;
    function mzCardLoading(estado, nombre, reintentar, motivo) {
      const sk = document.getElementById('card-sk'); if (!sk) return;
      const b = document.body;
      clearTimeout(mzSkT1); clearTimeout(mzSkT2);
      if (estado === 'off') { b.classList.remove('mz-cargando'); sk.hidden = true; sk.innerHTML = ''; try { mzCtxRender(); } catch (e) { /* v217: minutos y rival del jugador ya cargado */ } return; }
      const yaCargando = b.classList.contains('mz-cargando');
      if (!yaCargando) mzLoadPrevWelcome = b.classList.contains('welcome') || (b.classList.contains('mz-link') && document.documentElement.getAttribute('data-mzw') === '1');
      // Anti-parpadeo: si ya hay una tarjeta en pantalla, el esqueleto espera 150 ms (si ESPN responde antes, no aparece)
      const mostrar = () => { b.classList.add('mz-cargando'); sk.hidden = false; };
      if (estado === 'on' && !yaCargando && !mzLoadPrevWelcome) mzSkT1 = setTimeout(mostrar, 150); else mostrar();
      const n = bxEsc(String(nombre || 'el jugador').toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase()));
      if (estado === 'error') {
        sk.className = 'err';
        mzErrMide('no cargó: jugador' + (motivo ? ' · ' + String(motivo).slice(0, 50) : ''));
        sk.innerHTML = `<div class="csk-err" role="alert"><b>No pudimos cargar a ${n}</b><span>No respondió a tiempo. Revisa tu conexión e inténtalo de nuevo.</span><div><button type="button" class="csk-retry">↻ Reintentar</button><button type="button" class="csk-back">Volver</button></div>${mzSugAviso('Jugador ' + String(nombre || '').slice(0, 40) + ': no cargó')}</div>`;
        sk.querySelector('.csk-retry').onclick = reintentar;
        sk.querySelector('.csk-back').onclick = () => { mzLoadTok++; mzCardLoading('off'); try { mzCardInj(); } catch (e) { /* v233: franja del jugador que queda */ } if (mzLoadPrevWelcome) { try { mzPlayerFirst(false); } catch (e) { /* idem */ } b.classList.add('welcome'); } };
        return;
      }
      sk.className = '';
      sk.innerHTML = `<span class="mz-sr" role="status">Cargando a ${n}…</span><div class="csk-h"><i class="csk-av"></i><span><b></b><em></em><u></u></span></div><div class="csk-g">${'<i></i>'.repeat(10)}</div><div class="csk-f"><b></b><em></em></div>`;
      // v281: si tarda más de 8 s, se avisa que sigue cargando
      mzSkT2 = setTimeout(() => { if (!sk.hidden && !sk.classList.contains('err') && !sk.querySelector('.csk-slow')) (sk.querySelector('.csk-h') || sk).insertAdjacentHTML(sk.querySelector('.csk-h') ? 'afterend' : 'beforeend', '<p class="csk-slow" role="status">Está tardando un poco más de lo normal, sigo cargando…</p>'); }, 8000);
      if (b.classList.contains('welcome')) { try { exitWelcome(); } catch (e) { b.classList.remove('welcome'); } }
      try { mzPlayerFirst(true); } catch (e) { /* idem */ }
      try { mzCtxRender(); } catch (e) { /* v217: minutos y rival quedan en espera, sin datos del jugador anterior */ }
    }

    async function loadLivePlayerFromESPN(athleteId, fallbackItem = null, intento = 0) {
      const tok = ++mzLoadTok;
      mzUso('ficha');
      try { mzCardLoading('on', fallbackItem?.displayName); } catch (e) { /* el esqueleto no debe frenar la carga */ }
      mzCardInjCarga = tok;
      try { mzCardInjYa({ nombre: fallbackItem?.displayName, id: athleteId }); } catch (e) { /* v233: la franja de lesión junto con el esqueleto */ }
      try { if (!mzCh) mzFetchCh().catch(() => {}); } catch (e) { /* v233: Lesiones se baja junto con el jugador */ }
      await nbaDataReady; // espera datos_nba.json (+/-, percentiles) antes de armar la tarjeta
      setStatus('Cargando datos del jugador…', true);
      setGameLogSyncBadge('Descargando temporada en vivo…', false);

      try {
        const cb = Date.now();
        const baseUrl = `https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/athletes/${athleteId}`;
        // Si ESPN no contesta en 15 s, se corta y se muestra el error con «Reintentar»
        const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const tmo = ctl ? setTimeout(() => ctl.abort(), 15000) : null;
        const opt = ctl ? { signal: ctl.signal } : {};
        const [bioRes, ovRes, splitsRes, gamelogRes] = await Promise.allSettled([
          fetch(`${baseUrl}?_cb=${cb}`, opt),
          fetch(`${baseUrl}/overview?_cb=${cb}`, opt),
          fetch(`${baseUrl}/splits?_cb=${cb}`, opt),
          fetch(`${baseUrl}/gamelog?_cb=${cb}`, opt)
        ]);
        if (tmo) clearTimeout(tmo);
        if (tok !== mzLoadTok) return;              // ya pediste otro jugador: esta carga se descarta
        if (![bioRes, gamelogRes].some((r) => r.status === 'fulfilled' && r.value.ok)) throw new Error('ESPN sin respuesta');

        const bioData = bioRes.status === 'fulfilled' && bioRes.value.ok ? await bioRes.value.json() : {};
        // v302: resumen y divisiones son secundarios: si llegan dañados, la ficha sale igual sin ellos
        const ovData = ovRes.status === 'fulfilled' && ovRes.value.ok ? await ovRes.value.json().catch(() => ({})) : {};
        const splitsData = splitsRes.status === 'fulfilled' && splitsRes.value.ok ? await splitsRes.value.json().catch(() => ({})) : {};
        const gamelogData = gamelogRes.status === 'fulfilled' && gamelogRes.value.ok ? await gamelogRes.value.json() : {};

        const athlete = bioData.athlete || {};
        const fullNameParts = (fallbackItem?.displayName || 'NBA PLAYER').split(' ');
        const firstName = (athlete.firstName || fullNameParts[0] || 'NBA').toUpperCase();
        const lastName = (athlete.lastName || fullNameParts.slice(1).join(' ') || 'PLAYER').toUpperCase();
        const posAbbr = MZ_POS_FIJA[String(athleteId)] || athlete.position?.abbreviation || '—';
        const age = athlete.age ? `Edad ${athlete.age}` : '—';
        const height = athlete.displayHeight || '—';
        const weight = athlete.displayWeight || '—';

        const team = athlete.team || {};
        const teamAbbr = (team.abbreviation || 'NBA').toUpperCase();
        const teamLogo = team.logos?.[0]?.href || `https://a.espncdn.com/i/teamlogos/nba/500/${teamAbbr.toLowerCase()}.png`;
        const headshot = athlete.headshot?.href || `https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${athleteId}.png&w=350&h=254`;

        const dict = extractStatsDictionaryFromESPNPayloads(ovData, splitsData);
        const liveRecentGames = parseESPNGameLogPayload(gamelogData);
        await enrichGamesWithNbaData(liveRecentGames, `${firstName} ${lastName}`);

        // Extract individual metrics WITHOUT inventing numbers
        const rawPts = parseFloat(dict.avgPoints ?? dict.PTS ?? dict.points);
        const rawReb = parseFloat(dict.avgRebounds ?? dict.REB ?? dict.rebounds);
        const rawAst = parseFloat(dict.avgAssists ?? dict.AST ?? dict.assists);
        let rawBlk = parseFloat(dict.avgBlocks ?? dict.BLK ?? dict.blocks);
        let rawStl = parseFloat(dict.avgSteals ?? dict.STL ?? dict.steals);
        // Si ESPN no entrega el promedio de la temporada, se calcula con el game log real
        if (isNaN(rawBlk)) rawBlk = avgDefFromGames(liveRecentGames, 'blk');
        if (isNaN(rawStl)) rawStl = avgDefFromGames(liveRecentGames, 'stl');
        const rawFgPct = parseFloat(dict.fieldGoalPct ?? dict['FG%']);
        const raw3pPct = parseFloat(dict.threePointFieldGoalPct ?? dict['3P%']);

        // Extract 3PA from direct field OR compound "3PT" string ("2.4-6.8")
        let raw3pa = parseFloat(dict.avgThreePointFieldGoalsAttempted ?? dict['3PA']);
        if (isNaN(raw3pa)) {
          const parsed3pt = parseMadeAttempted(dict['3PT'] || dict.threePointFieldGoalsMade_threePointFieldGoalsAttempted);
          if (parsed3pt.att !== null) raw3pa = parsed3pt.att;
        }

        // Extract FTM from direct field OR compound "FT" string ("4.1-4.8")
        let rawFtm = parseFloat(dict.avgFreeThrowsMade ?? dict.FTM);
        if (isNaN(rawFtm)) {
          const parsedFt = parseMadeAttempted(dict.FT || dict.freeThrowsMade_freeThrowsAttempted);
          if (parsedFt.made !== null) rawFtm = parsedFt.made;
        }

        // Extract +/- if provided by splits/overview, OR compute from live gamelog if available
        let rawPlusMinus = parseFloat(dict.plusMinus ?? dict.avgPlusMinus ?? dict['+/-']);
        {
          const nbaP = getNbaPlayer(`${firstName} ${lastName}`);
          const nbaVal = (k) => (nbaP && nbaP.stats && nbaP.stats[k] && hasDefensiveStat(nbaP.stats[k], 'valor') ? Number(nbaP.stats[k].valor) : NaN);
          if (isNaN(rawPlusMinus)) rawPlusMinus = nbaVal('PLUS_MINUS');
          if (isNaN(raw3pa)) raw3pa = nbaVal('FG3A');
          if (isNaN(rawFtm)) rawFtm = nbaVal('FTM');
        }
        if (isNaN(rawPlusMinus)) {
          const avgPm = avgDefFromGames(liveRecentGames, 'plusMinus');
          if (!isNaN(avgPm)) rawPlusMinus = parseFloat(avgPm.toFixed(1));
        }

        // Build each stat item: if NaN, set display: '—' and percentile: null ("Sin dato")
        function buildStatEntry(key, numVal, isPct = false, isSigned = false) {
          if (numVal === null || numVal === undefined || isNaN(numVal)) {
            return { key, display: '—', percentile: null };
          }
          let formatted = numVal.toFixed(1);
          if (isPct) formatted = `${numVal.toFixed(1)}%`;
          if (isSigned && numVal > 0) formatted = `+${numVal.toFixed(1)}`;
          return {
            key,
            display: formatted,
            percentile: computePercentileFromValue(key, numVal)
          };
        }

        // Salary or Experience Pill
        let salaryPill = '—';
        if (athlete.contract?.salary) {
          salaryPill = `$${(athlete.contract.salary / 1e6).toFixed(1)}M`;
        } else if (athlete.displayExperience) {
          salaryPill = `Exp: ${athlete.displayExperience}`;
        } else if (athlete.displayDraft) {
          salaryPill = `Draft ${athlete.displayDraft.split(' ')[0]}`;
        }

        const matchedPreset = PRESET_PLAYERS.find((p) => String(p.id) === String(athleteId));

        const newCard = {
          id: String(athleteId),
          espnId: String(athleteId),
          firstName,
          lastName,
          pos: posAbbr,
          secondaryPill: !isNaN(rawPts) ? `${rawPts.toFixed(1)} PPG` : '— PPG',
          age,
          height,
          weight,
          salary: salaryPill,
          season: '2026-27',
          totalPlayers: 273,
          avatarBg: TEAM_PASTEL_COLORS[teamAbbr] || '#e2e8f0',
          headshot,
          teamLogo,
          // v266: agente libre (cortado o sin contrato): ESPN lo marca así pero le deja su último equipo
          libre: athlete.status?.type === 'free-agent',
          ultimoEquipo: team.name || team.shortDisplayName || '',
          sourceText: 'Datos vía ESPN / NBA.com',
          stats: [
            buildStatEntry('PTS', rawPts),
            buildStatEntry('REB', rawReb),
            buildStatEntry('AST', rawAst),
            buildStatEntry('BLQ', rawBlk),
            buildStatEntry('ROB', rawStl),
            buildStatEntry('TC', rawFgPct, true),
            buildStatEntry('3P', raw3pPct, true),
            buildStatEntry('3PA', raw3pa),
            buildStatEntry('FTM', rawFtm),
            buildStatEntry('PLUS_MINUS', rawPlusMinus, false, true)
          ],
          recentGames: liveRecentGames.length > 0 ? liveRecentGames : (matchedPreset?.recentGames || [])
        };

        // Automatically set prop line to player's PPG - 0.5
        if (!isNaN(rawPts)) {
          const lineInput = document.getElementById('prop-line-input');
          if (lineInput) lineInput.value = Math.floor(rawPts) + 0.5;
        }

        // v233: primera visita: si Lesiones todavía viene en camino, se espera hasta 1,2 s para que la franja salga junto con la tarjeta
        if (!mzCh && mzChVuelo) { try { await Promise.race([mzChVuelo.catch(() => {}), new Promise((r) => setTimeout(r, 1200))]); } catch (e) { /* idem */ } }
        if (tok !== mzLoadTok) return;
        mzCardInjCarga = 0;
        currentCardData = newCard;
        addPlayerToRecentHistory(newCard);
        try { mzCardLoading('off'); } catch (e) { /* idem */ }
        renderCard();
        const nowTime = new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' });
        setGameLogSyncBadge(`Sincronizado en vivo (${newCard.recentGames.length} PJ · ${nowTime})`, true);
        setStatus(`Cargado en vivo: ${firstName} ${lastName} (${newCard.recentGames.length} juegos)`);
        try { mzPlayerFirst(true); } catch (e) { /* el orden no debe afectar la carga */ }
      } catch (error) {
        console.error('Error loading ESPN player:', error);
        setStatus('Error de red al consultar ESPN');
        // v302: antes de mostrar el error, un reintento solo a los 1,5 s (el esqueleto sigue en pantalla)
        if (tok === mzLoadTok && !intento) { setTimeout(() => { if (tok === mzLoadTok) loadLivePlayerFromESPN(athleteId, fallbackItem, 1); }, 1500); return; }
        if (tok === mzLoadTok) mzCardInjCarga = 0;
        if (tok === mzLoadTok) { try { mzCardLoading('error', fallbackItem?.displayName, () => loadLivePlayerFromESPN(athleteId, fallbackItem), (error && (error.name === 'AbortError' ? 'tardó' : error.message)) || ''); } catch (e) { /* idem */ } }
      }
    }

    /*************************************************************************
     * 8. SEARCH DROPDOWN UI HANDLERS
     *************************************************************************/
    const searchInput = document.getElementById('player-search-input');
    const searchBtn = document.getElementById('search-btn');
    const dropdown = document.getElementById('search-results-dropdown');
    let searchTimeout = null;

    // Buscador (fase 5): primero busca en los ~500 jugadores de la temporada tolerando errores de tipeo
    // («lebrom», «curri», «antetokunmpo»), muestra equipo, posición, números y si está lesionado; ESPN completa después
    function mzLev(a, b) {          // distancia de edición con transposición (Damerau, versión simple)
      const m = a.length, n = b.length; if (!m) return n; if (!n) return m;
      const d = Array.from({ length: m + 1 }, (_, i) => [i, ...Array(n).fill(0)]); for (let k = 1; k <= n; k++) d[0][k] = k;
      for (let x = 1; x <= m; x++) for (let y = 1; y <= n; y++) {
        const c = a[x - 1] === b[y - 1] ? 0 : 1;
        d[x][y] = Math.min(d[x - 1][y] + 1, d[x][y - 1] + 1, d[x - 1][y - 1] + c);
        if (x > 1 && y > 1 && a[x - 1] === b[y - 2] && a[x - 2] === b[y - 1]) d[x][y] = Math.min(d[x][y], d[x - 2][y - 2] + 1);
      }
      return d[m][n];
    }
    function mzBuscarLocal(q) {
      const qn = nbaNorm(q).replace(/\s+/g, ' '), qt = qn.split(' ').filter(Boolean);
      if (qn.length < 2) return [];
      const tol = (w) => (w.length <= 3 ? 0 : w.length <= 5 ? 1 : 2);
      const out = [];
      Object.values(NBA_INDEX).forEach((p) => {
        const nn = nbaNorm(p.nombre), nt = nn.split(' '), junto = nn.replace(/ /g, '');
        let sc = 0, typo = false;
        const ini = nt.map((t) => t[0]).join('');
        if (nn.startsWith(qn) || nt.some((t) => t.startsWith(qn))) sc = 100;
        else if (qt.length === 1 && qn.length >= 2 && qn.length <= 4 && ini === qn) sc = 96;   // iniciales: «sga», «kd» no; «lbj» no (solo las del nombre)
        else if (nn.includes(qn) || junto.includes(qn.replace(/ /g, ''))) sc = 90;
        else {
          let tot = 0;
          for (const w of qt) {
            let best = 0;
            for (const t of nt) {
              if (t.startsWith(w)) { best = 1; break; }
              const k = tol(w);
              if (!k) continue;
              const ext = (t[0] === w[0] ? 0.06 : 0) + (Math.abs(t.length - w.length) <= 1 ? 0.03 : 0);   // misma primera letra y largo parecido: más probable
              if (w.length >= 4 && mzLev(w, t.slice(0, w.length)) <= k) best = Math.max(best, 0.8 + ext);   // inicio con error («lebrom» → «lebron»)
              else if (mzLev(w, t) <= k) best = Math.max(best, 0.75 + ext);
            }
            if (!best) { tot = -1; break; }
            tot += best;
          }
          if (tot > 0) { sc = 50 + 30 * (tot / qt.length); typo = true; }
        }
        if (sc) out.push({ p, sc, typo, peso: (p.min || 0) * (p.pj || 0) });
      });
      out.sort((a, b) => b.sc - a.sc || b.peso - a.peso);
      const exactos = out.filter((x) => !x.typo);
      return (exactos.length >= 3 ? exactos : out).slice(0, 7);   // con suficientes coincidencias exactas no se agregan parecidos
    }
    // Id, posición y foto de ESPN por nombre exacto (se guarda 30 días)
    function mzEspnFicha(name) {
      let c = {}; try { c = JSON.parse(localStorage.getItem('mzFicha') || '{}'); } catch (e) { /* sin almacenamiento */ }
      const k = nbaNorm(name);
      if (c[k] && c[k].d > Date.now() - 30 * 864e5) return Promise.resolve(c[k]);
      return fetch(`https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(name)}&limit=5&type=player&sport=basketball&league=nba`)
        .then((r) => (r.ok ? r.json() : null)).then((d) => {
          const it = (d?.items || []).find((x) => nbaNorm(x.displayName) === k);
          if (!it) return null;
          const f = { id: String(it.id), pos: it.position?.abbreviation || '', tm: it.teamRelationships?.[0]?.core?.abbreviation || '', d: Date.now() };
          c[k] = f; try { localStorage.setItem('mzFicha', JSON.stringify(c)); } catch (e) { /* sin almacenamiento */ }
          return f;
        }).catch(() => null);
    }
    const MZ_POS_ES = { ...POS_ES, 'G-F': 'Escolta', 'F-C': 'Ala-pívot', 'F-G': 'Alero', 'C-F': 'Pívot' };   // misma traducción que la tarjeta
    let mzBusqTok = 0, mzBusqSel = -1;
    async function triggerSearch() {
      const q = searchInput.value.trim();
      if (q.length < 2) { mzSearchHome(); return; }
      mzSearchMode = 'results';
      const tok = ++mzBusqTok; mzBusqSel = -1;
      const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      const loc = mzBuscarLocal(q);
      // Lesiones del canal (si ya están en memoria se usan al tiro; si no, se pintan cuando lleguen)
      let les = {};
      const lesMap = (d) => { const m = {}; try { mzChBuild(d).players.forEach((x) => { if (!x.old && MZ_CH_ST[x.estado]) { m[mzJugKey(x.jugador)] = x; if (x.nomOf) m[mzJugKey(x.nomOf)] = x; } }); } catch (e) { /* sin reportes */ } return m; };
      if (mzCh && mzCh.data) les = lesMap(mzCh.data);
      const filas = loc.map((x) => ({ n: x.p.nombre, tm: x.p.equipo, p: x.p, typo: x.typo, id: null, pos: '' }));
      const pinta = (espn, final) => {
        if (tok !== mzBusqTok) return;
        const vistos = new Set(filas.map((f) => nbaNorm(f.n)));
        const extra = (espn || []).filter((e) => !vistos.has(nbaNorm(e.displayName))).slice(0, 5);
        (espn || []).forEach((e) => { const f = filas.find((x) => nbaNorm(x.n) === nbaNorm(e.displayName)); if (f) { f.id = f.id || e.id; f.pos = f.pos || e.pos; } });
        if (!filas.length && !extra.length && !mzBuscarEquipos(q).length) {
          dropdown.innerHTML = final
            ? `<div class="mzsh-vacio">No encontramos jugadores para «${esc(q)}». Revisa el nombre o prueba solo con el apellido.</div>`
            : `<div class="mzsh-vacio"><i class="ph ph-spinner animate-spin"></i> Buscando «${esc(q)}»…</div>`;
          dropdown.classList.remove('hidden'); return;
        }
        const exacto = filas.some((f) => !f.typo);
        const fila = (f, k) => {
          const st = f.p?.stats || {}, v = (key) => { const x = Number(st[key]?.valor); return isNaN(x) ? null : x.toFixed(1); };
          const nums = f.p && v('PTS') !== null ? `${v('PTS')} PTS · ${v('REB')} REB · ${v('AST')} AST` : '';
          const sub = [f.tm, MZ_POS_ES[f.pos] || f.pos].filter(Boolean).join(' · ');
          const l = les[mzJugKey(f.n)], ls = l ? MZ_CH_ST[l.estado] : null;
          const img = f.id ? `https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${f.id}.png&w=96&h=70` : '';
          const pre = f.id && PRESET_PLAYERS.find((x) => String(x.id) === String(f.id));
          return `<div class="mzsh-w"><button type="button" class="mzsh-r mzsh-q" data-k="${k}">${img ? `<img src="${esc(img)}" alt="" onerror="this.style.visibility='hidden'">` : `<i class="mzsh-av">${esc((f.n.match(/\b\w/g) || []).slice(0, 2).join(''))}</i>`}<span><b>${esc(f.n)}</b><small>${esc(sub)}${nums ? `<em>${nums}</em>` : ''}</small></span>${ls && !pre ? `<s class="mzsh-les ${ls[1]}" title="Reporte del canal">${esc(ls[0])}</s>` : ''}</button>${pre ? `<span class="mzsh-tags">${ls ? `<s class="mzsh-les ${ls[1]}" title="Reporte del canal" onclick="this.closest('.mzsh-w').querySelector('.mzsh-q').click()">${esc(ls[0])}</s>` : ''}<button type="button" class="mzsh-pre" data-pre="${k}" title="Datos guardados de este jugador">Guardado</button></span>` : ''}</div>`;
        };
        const todos = [...filas, ...extra.map((e) => ({ n: e.displayName, tm: e.tm, p: NBA_INDEX[nbaNorm(e.displayName)] || null, id: e.id, pos: e.pos, typo: false }))];
        const eqs = mzBuscarEquipos(q);
        const eqH = eqs.length ? '<div class="mzsh-t">Equipos</div>' + eqs.map((t) => { const g = mzEqHoy(t); return `<div class="mzsh-w"><button type="button" class="mzsh-r mzsh-eq" data-eq="${esc(t[0])}"><img class="lg" src="${esc(mzLgUrl(t[3], 80))}" alt=""><span><b>${esc(mzEqNombre(t))}</b><small class="mzsh-eqs" data-eq="${esc(t[0])}">${mzEqSub(t)}</small>${g ? `<s class="mzsh-g${g.live ? ' in' : ''}">${g.live ? '<i aria-hidden="true"></i>EN VIVO · ' : 'Hoy · '}${esc(g.txt)}</s>` : ''}</span></button></div>`; }).join('') : '';
        // v310: si se buscó un equipo, sus jugadores (los que más anotan) aparecen debajo
        const plantel = eqs.length === 1 && filas.length < 2 ? mzEqPlantel(eqs[0]).filter((f) => !todos.some((x) => nbaNorm(x.n) === nbaNorm(f.n))) : [];
        const baseK = todos.length; todos.push(...plantel);
        let h = eqH + (filas.length ? `<div class="mzsh-t">${exacto ? 'Jugadores' : '¿Quisiste decir…?'}</div>` + filas.map((f, k) => fila(f, k)).join('') : '');
        if (plantel.length) h += `<div class="mzsh-t">Jugadores de ${esc(eqs[0][1])}</div>` + plantel.map((f, k) => fila(f, baseK + k)).join('');
        if (extra.length) h += `<div class="mzsh-t">${filas.length ? 'Más resultados de ESPN' : 'Resultados de ESPN'}</div>` + extra.map((e, k) => fila(todos[filas.length + k], filas.length + k)).join('');
        if (!final) h += '<div class="mzsh-mas"><i class="ph ph-spinner animate-spin"></i> Buscando más en ESPN…</div>';
        dropdown.innerHTML = h; dropdown.classList.remove('hidden'); mzSearchFit();
        dropdown._mzTodos = todos;
        if (eqs.length && !mzStandCache) mzGetStand().then(() => { if (tok === mzBusqTok) dropdown.querySelectorAll('.mzsh-eqs').forEach((el) => { const t = MZ_TEAM_BY[el.dataset.eq]; if (t) el.innerHTML = mzEqSub(t); }); }).catch(() => {});
        if (plantel.length) mzEqFotos(eqs[0]).then((m) => { if (tok !== mzBusqTok || !m) return; plantel.forEach((f, k) => { const x = m[nbaNorm(f.n)]; if (!x) return; f.id = x.id; f.pos = f.pos || x.pos; const av = dropdown.querySelector(`.mzsh-q[data-k="${baseK + k}"] .mzsh-av`); if (av) av.outerHTML = `<img src="${esc(`https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${x.id}.png&w=96&h=70`)}" alt="" onerror="this.style.visibility='hidden'">`; }); });
      };
      pinta(null, false);
      if (!mzCh) mzFetchCh().then((d) => { if (tok === mzBusqTok && d) { les = lesMap(d); pinta(dropdown._mzEspn || null, !!dropdown._mzFinal); } }).catch(() => {});
      // ESPN: la búsqueda tal cual + la ficha (id y posición) de los 5 primeros locales
      dropdown._mzEspn = null; dropdown._mzFinal = false;
      const deEspn = fetch(`https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(q)}&limit=10&type=player&sport=basketball&league=nba`)
        .then((r) => (r.ok ? r.json() : null)).then((d) => (d?.items || []).filter((it) => it.isActive !== false).map((it) => ({ id: String(it.id), displayName: it.displayName || '', pos: it.position?.abbreviation || '', tm: it.teamRelationships?.[0]?.core?.abbreviation || '' }))).catch(() => []);
      const fichas = Promise.all(filas.slice(0, 5).map((f) => mzEspnFicha(f.n).then((x) => { if (x) { f.id = x.id; f.pos = x.pos; } })));
      const espn = await deEspn; await fichas;
      if (tok !== mzBusqTok) return;
      dropdown._mzEspn = espn; dropdown._mzFinal = true;
      pinta(espn, true);
      setStatus(`Resultados: ${(dropdown._mzTodos || []).length}`);
    }
    async function mzBusqAbrir(k, preset) {
      const f = (dropdown._mzTodos || [])[k]; if (!f) return;
      dropdown.classList.add('hidden'); searchInput.value = ''; searchInput.blur();
      const pre = preset && f.id && PRESET_PLAYERS.find((x) => String(x.id) === String(f.id));
      if (pre) {
        currentCardData = JSON.parse(JSON.stringify(pre)); addPlayerToRecentHistory(currentCardData); renderCard();
        setStatus(`Preset completo cargado: ${pre.firstName} ${pre.lastName}`); syncCurrentPlayerPostGameday(pre.espnId || pre.id, true); return;
      }
      let id = f.id;
      if (!id) {
        try { mzCardLoading('on', f.n); } catch (e) { /* esqueleto opcional */ }
        const x = await mzEspnFicha(f.n); id = x && x.id;
        if (!id) { try { mzCardLoading('error', f.n, () => mzBusqAbrirNombre(f.n)); } catch (e) { setStatus('No encontramos a ' + f.n + ' en ESPN'); } return; }
      }
      loadLivePlayerFromESPN(id, { id, displayName: f.n });
    }
    async function mzBusqAbrirNombre(n) { const x = await mzEspnFicha(n); if (x && x.id) loadLivePlayerFromESPN(x.id, { id: x.id, displayName: n }); else mzCardLoading('error', n, () => mzBusqAbrirNombre(n)); }
    dropdown.addEventListener('click', (e) => {
      const eq = e.target.closest('.mzsh-eq'); if (eq) { dropdown.classList.add('hidden'); searchInput.value = ''; searchInput.blur(); mzEquipoAbrir(eq.dataset.eq); return; }
      const pr = e.target.closest('[data-pre]'); if (pr) { mzBusqAbrir(Number(pr.dataset.pre), true); return; }
      const r = e.target.closest('.mzsh-q'); if (!r) return;
      mzBusqAbrir(Number(r.dataset.k), false);
    });
    function mzBusqMarca(d) {
      const rs = [...dropdown.querySelectorAll('.mzsh-q')]; if (!rs.length) return false;
      mzBusqSel = Math.max(0, Math.min(rs.length - 1, mzBusqSel + d));
      rs.forEach((r, i) => r.classList.toggle('act', i === mzBusqSel));
      rs[mzBusqSel].scrollIntoView({ block: 'nearest' }); return true;
    }

    searchInput.addEventListener('input', () => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(triggerSearch, 300);
    });

    // Nombres de los jugadores populares: se achican hasta caber (sin «Wembanya…»)
    function mzFitNames() {
      document.querySelectorAll('#welcome-panel .wlp .wlp-n b').forEach((b) => {
        b.style.fontSize = ''; b.style.whiteSpace = 'nowrap'; b.style.textOverflow = 'clip'; let fs = parseFloat(getComputedStyle(b).fontSize);
        while (b.scrollWidth > b.clientWidth + 1 && fs > 10.5) { fs -= 0.5; b.style.fontSize = fs + 'px'; }
      });
    }
    window.addEventListener('load', () => { [100, 900, 2500].forEach((ms) => setTimeout(mzFitNames, ms)); if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => setTimeout(mzFitNames, 50)); });
    window.addEventListener('resize', () => { clearTimeout(window.__mzFitT); window.__mzFitT = setTimeout(mzFitNames, 200); });

    // Buscador vacío: en vez de no mostrar nada, ofrece Recientes y Populares (un toque abre la tarjeta)
    let mzSearchMode = '';
    function mzSearchClose() { dropdown.classList.add('hidden'); mzSearchMode = ''; }
    // Ajusta el alto del panel al espacio visible (teclado abierto) para que nada quede tapado
    function mzSearchFit() {
      if (dropdown.classList.contains('hidden')) return;
      const vv = window.visualViewport, bottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
      const r = dropdown.getBoundingClientRect();
      dropdown.style.maxHeight = Math.max(150, Math.min(bottom - r.top - 10, window.innerHeight * 0.62)) + 'px';
    }
    function mzSearchHome() {
      const rec = (typeof recentPlayersHistory !== 'undefined' ? recentPlayersHistory : []).slice(0, 5);
      const pop = [];
      document.querySelectorAll('#welcome-panel button.wlp').forEach((b) => {
        const m = /pickWelcomePlayer\('(\d+)','([^']+)'\)/.exec(b.getAttribute('onclick') || ''), im = b.querySelector('img');
        if (m && !pop.some((x) => x.id === m[1])) pop.push({ id: m[1], n: m[2], tm: b.dataset.tm || '', src: im ? im.getAttribute('src') : '' });
      });
      if (!rec.length && !pop.length) { mzSearchClose(); return; }
      const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      const row = (src, n, sub, act) => `<button type="button" class="mzsh-r" data-act="${act}"><img src="${esc(src || '')}" alt="" onerror="this.style.visibility='hidden'"><span><b>${esc(n)}</b><small>${esc(sub)}</small></span></button>`;
      let h = '';
      if (rec.length) h += `<div class="mzsh-t">Recientes<button type="button" class="mzsh-x" aria-label="Borrar los jugadores recientes">Borrar</button></div>` + rec.map((p, i) => row(p.headshot, `${p.firstName} ${p.lastName}`.replace(/\b(\w)(\w*)/g, (m, a, b) => a.toUpperCase() + b.toLowerCase()), p.teamName || p.team || 'Visto hace poco', 'r' + i)).join('');
      if (pop.length) h += `<div class="mzsh-t">Populares</div>` + pop.slice(0, 6).map((p, i) => row(p.src, p.n, p.tm, 'p' + i)).join('');
      dropdown.innerHTML = h; dropdown.classList.remove('hidden'); mzSearchMode = 'home'; mzSearchFit();
      // v284: borrar Recientes desde el buscador (en el celular ya no está la fila de «Revisados recientemente»)
      dropdown.querySelector('.mzsh-x')?.addEventListener('click', () => {
        // como el antiguo «Limpiar»: queda solo el jugador abierto (para que la tarjeta siga al volver a entrar)
        const abierta = !document.body.classList.contains('welcome') && currentCardData && (currentCardData.espnId || currentCardData.id);
        recentPlayersHistory = abierta ? [JSON.parse(JSON.stringify(currentCardData))] : [];
        saveRecentHistoryToStorage(); try { renderRecentPlayersBar(); } catch (e) { /* nada */ }
        searchInput.focus({ preventScroll: true }); mzSearchHome();
      });
      dropdown.querySelectorAll('.mzsh-r').forEach((b) => b.addEventListener('click', () => {
        const a = b.dataset.act; mzSearchClose(); searchInput.blur(); searchInput.value = '';
        if (a[0] === 'r') {
          const player = rec[+a.slice(1)]; if (!player) return;
          currentCardData = JSON.parse(JSON.stringify(player)); addPlayerToRecentHistory(currentCardData);
          try { mzPlayerFirst(true); } catch (e) { /* el orden no debe afectar la carga */ }
          renderCard();
          if (currentCardData.espnId || currentCardData.id) syncCurrentPlayerPostGameday(currentCardData.espnId || currentCardData.id, true);
        } else { const p = pop[+a.slice(1)]; if (p) pickWelcomePlayer(p.id, p.n); }
      }));
    }
    searchInput.addEventListener('focus', () => { if (searchInput.value.trim().length < 2) mzSearchHome(); });
    // El panel de Recientes/Populares no se queda pegado: se cierra al soltar el buscador (cerrar teclado), al deslizar la página o con Esc
    searchInput.addEventListener('blur', () => setTimeout(() => { if (mzSearchMode === 'home' && document.activeElement !== searchInput && !dropdown.contains(document.activeElement)) mzSearchClose(); }, 250));
    window.addEventListener('scroll', () => { if (mzSearchMode === 'home' && !dropdown.classList.contains('hidden')) { mzSearchClose(); searchInput.blur(); } }, { passive: true });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !dropdown.classList.contains('hidden')) { mzSearchClose(); searchInput.blur(); } });
    // Resultados al escribir: mismo ajuste al espacio visible
    new MutationObserver(() => { if (dropdown.classList.contains('hidden')) { dropdown.style.maxHeight = ''; if (mzSearchMode === 'home') mzSearchMode = ''; } else { if (mzSearchMode !== 'home' && searchInput.value.trim().length >= 2) mzSearchMode = 'results'; mzSearchFit(); } }).observe(dropdown, { attributes: true, attributeFilter: ['class'], childList: true });
    // En Android, cerrar el teclado con «atrás» NO suelta el buscador (no hay blur): se detecta por el cambio de alto de la pantalla
    let mzVvMax = window.innerHeight, mzKbOpen = false;
    function mzKbWatch() {
      const h = window.visualViewport ? window.visualViewport.height : window.innerHeight;
      mzVvMax = Math.max(mzVvMax, h);
      const open = h < mzVvMax * 0.82;
      if (mzKbOpen && !open) { if (document.activeElement === searchInput) searchInput.blur(); if (mzSearchMode === 'home') mzSearchClose(); }
      mzKbOpen = open; mzSearchFit();
    }
    if (window.visualViewport) { window.visualViewport.addEventListener('resize', mzKbWatch); window.visualViewport.addEventListener('scroll', mzSearchFit); }
    window.addEventListener('resize', mzKbWatch);

    searchInput.addEventListener('keydown', (e) => {
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && mzSearchMode === 'results' && !dropdown.classList.contains('hidden')) {
        if (mzBusqMarca(e.key === 'ArrowDown' ? 1 : -1)) e.preventDefault();
        return;
      }
      if (e.key === 'Enter') {
        e.preventDefault();
        clearTimeout(searchTimeout);
        const sel = dropdown.querySelector('.mzsh-q.act');
        if (sel && !dropdown.classList.contains('hidden')) { mzBusqAbrir(Number(sel.dataset.k), false); return; }
        const eq1 = !dropdown.classList.contains('hidden') && dropdown.querySelector('.mzsh-eq');
        if (eq1 && !dropdown.querySelector('.mzsh-q')) { eq1.click(); return; }
        triggerSearch();
      }
    });

    searchBtn.addEventListener('click', triggerSearch);

    document.addEventListener('click', (e) => {
      if (!dropdown.contains(e.target) && e.target !== searchInput && e.target !== searchBtn) {
        dropdown.classList.add('hidden');
      }
    });

    /*************************************************************************
     * 9. CUSTOM EDITOR MODAL HANDLERS (AUTO-CALCULATES PERCENTILES ON INPUT)
     *************************************************************************/
    const editorModal = document.getElementById('editor-modal');

    function openEditorModal(focusStatIdx = null) {
      document.getElementById('edit-firstName').value = currentCardData.firstName;
      document.getElementById('edit-lastName').value = currentCardData.lastName;
      document.getElementById('edit-pos').value = currentCardData.pos;
      document.getElementById('edit-secondaryPill').value = currentCardData.secondaryPill;
      document.getElementById('edit-age').value = currentCardData.age;
      document.getElementById('edit-height').value = currentCardData.height;
      document.getElementById('edit-weight').value = currentCardData.weight;
      document.getElementById('edit-salary').value = currentCardData.salary;
      document.getElementById('edit-season').value = currentCardData.season;
      document.getElementById('edit-playoffPct').value =
        (currentCardData.customTipText || '').replace(/<br\s*\/?>/gi, ' · ');
      document.getElementById('edit-avatarBg').value = currentCardData.avatarBg || '#fae1d3';

      document.getElementById('edit-pillBrand').value = brandConfig.pillBrand.replace('\n', ' ');
      document.getElementById('edit-logoTitle').value = brandConfig.logoTitle;
      document.getElementById('edit-logoSubtitle').value = brandConfig.logoSubtitle;

      const statsContainer = document.getElementById('modal-stats-inputs');
      statsContainer.innerHTML = '';

      currentCardData.stats.forEach((st, i) => {
        const dist = STAT_DISTRIBUTIONS[st.key] || { label: st.key };
        const cleanLabel = dist.label.replace('\n', ' ');
        const pctVal = st.percentile !== null && st.percentile !== undefined && !isNaN(st.percentile) ? st.percentile : '';

        const box = document.createElement('div');
        box.className = 'p-2.5 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-between gap-2';
        box.innerHTML = `
          <span class="text-xs font-bold text-slate-200 w-24 shrink-0">${cleanLabel}</span>
          <div class="flex items-center gap-2 flex-1">
            <div class="flex-1">
              <label class="block text-[11px] text-slate-400">Valor (o "—")</label>
              <input type="text" data-stat-val="${i}" data-stat-key="${st.key}" value="${st.display}" class="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs text-white font-semibold focus:border-emerald-500 focus:outline-none" />
            </div>
            <div class="w-20">
              <label class="block text-[11px] text-slate-400">Percentil</label>
              <input type="number" min="1" max="99" placeholder="Sin dato" data-stat-pct="${i}" value="${pctVal}" class="w-full px-2 py-1 bg-slate-900 border border-slate-700 rounded text-xs text-emerald-400 font-bold focus:border-emerald-500 focus:outline-none" />
            </div>
          </div>
        `;
        statsContainer.appendChild(box);
      });

      // Automatically compute percentile when user types a value into a stat input
      statsContainer.querySelectorAll('input[data-stat-val]').forEach((valInput) => {
        valInput.addEventListener('input', () => {
          const idx = valInput.getAttribute('data-stat-val');
          const key = valInput.getAttribute('data-stat-key');
          const pctInput = statsContainer.querySelector(`input[data-stat-pct="${idx}"]`);
          const computed = computePercentileFromValue(key, valInput.value);
          if (pctInput) {
            pctInput.value = computed !== null ? computed : '';
          }
        });
      });

      editorModal.classList.remove('hidden');

      if (focusStatIdx !== null) {
        const targetInput = statsContainer.querySelector(`[data-stat-val="${focusStatIdx}"]`);
        if (targetInput) {
          setTimeout(() => {
            targetInput.focus();
            targetInput.select();
          }, 50);
        }
      }
    }

    document.getElementById('open-editor-btn').addEventListener('click', () => openEditorModal());
    document.getElementById('close-editor-btn').addEventListener('click', () => editorModal.classList.add('hidden'));
    document.getElementById('cancel-editor-btn').addEventListener('click', () => editorModal.classList.add('hidden'));

    document.getElementById('recalc-percentiles-btn').addEventListener('click', () => {
      currentCardData.stats.forEach((st, i) => {
        const valInput = document.querySelector(`[data-stat-val="${i}"]`);
        const pctInput = document.querySelector(`[data-stat-pct="${i}"]`);
        if (valInput && pctInput) {
          const computed = computePercentileFromValue(st.key, valInput.value);
          pctInput.value = computed !== null ? computed : '';
        }
      });
    });

    document.getElementById('save-editor-btn').addEventListener('click', () => {
      currentCardData.firstName = (document.getElementById('edit-firstName').value || 'NBA').toUpperCase();
      currentCardData.lastName = (document.getElementById('edit-lastName').value || 'PLAYER').toUpperCase();
      currentCardData.pos = document.getElementById('edit-pos').value || '—';
      currentCardData.secondaryPill = document.getElementById('edit-secondaryPill').value || '—';
      currentCardData.age = document.getElementById('edit-age').value || '—';
      currentCardData.height = document.getElementById('edit-height').value || '—';
      currentCardData.weight = document.getElementById('edit-weight').value || '—';
      currentCardData.salary = document.getElementById('edit-salary').value || '—';
      currentCardData.season = document.getElementById('edit-season').value || '2026-27';

      currentCardData.customTipText = document.getElementById('edit-playoffPct').value.trim();

      currentCardData.avatarBg = document.getElementById('edit-avatarBg').value;

      const pillBrandRaw = document.getElementById('edit-pillBrand').value.trim() || 'Manzana NBA';
      brandConfig.pillBrand = pillBrandRaw.includes(' ')
        ? pillBrandRaw.replace(' ', '\n')
        : pillBrandRaw;
      brandConfig.logoTitle = document.getElementById('edit-logoTitle').value.trim() || 'MANZANA NBA';
      brandConfig.logoSubtitle = document.getElementById('edit-logoSubtitle').value.trim() || 'ESTADÍSTICAS · LESIONES';

      currentCardData.stats.forEach((st, i) => {
        const valInput = document.querySelector(`[data-stat-val="${i}"]`);
        const pctInput = document.querySelector(`[data-stat-pct="${i}"]`);
        const rawVal = valInput ? valInput.value.trim() : '—';
        const rawPct = pctInput ? parseInt(pctInput.value, 10) : NaN;
        const prevDisplay = st.display, prevPct = st.percentile;

        if (!rawVal || rawVal === '—' || rawVal === '-') {
          st.display = '—';
          st.percentile = null;
        } else {
          const dist = STAT_DISTRIBUTIONS[st.key];
          st.display = dist?.isPercent && !rawVal.endsWith('%') ? `${rawVal}%` : rawVal;
          st.percentile = !isNaN(rawPct)
            ? Math.max(1, Math.min(99, rawPct))
            : computePercentileFromValue(st.key, rawVal);
        }
        // Si editaste el valor a mano, la sincronización automática lo respeta
        if (st.display !== prevDisplay) st.locked = true;
        const rp = (x) => (x == null || isNaN(x) ? null : Math.round(x)); if (st.display !== prevDisplay || rp(st.percentile) !== rp(prevPct)) currentCardData.editada = true;   // v292
      });

      editorModal.classList.add('hidden');
      addPlayerToRecentHistory(currentCardData);
      renderCard();
      setStatus('Tarjeta actualizada correctamente');
    });

    // Clear Recent History
    document.getElementById('clear-recent-btn').addEventListener('click', () => {
      recentPlayersHistory = [JSON.parse(JSON.stringify(currentCardData))];
      saveRecentHistoryToStorage();
      renderRecentPlayersBar();
      setStatus('Historial reciente limpiado');
    });

    // Custom Logo Upload
    document.getElementById('custom-logo-upload').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const uploadedImg = document.getElementById('card-custom-uploaded-logo');
        const defaultSvg = document.getElementById('card-default-apple-svg');
        uploadedImg.src = ev.target.result;
        uploadedImg.classList.remove('hidden');
        defaultSvg.classList.add('hidden');
        setStatus('Logo personalizado cargado');
      };
      reader.readAsDataURL(file);
    });

    /*************************************************************************
     * 9B. PROP ANALYZER & GAME LOG INTERACTIVE LISTENERS
     *************************************************************************/
    document.getElementById('prop-stat-select')?.addEventListener('change', (e) => {
      const metric = e.target.value;
      const games = ensureRecentGamesArray();
      const gamesWithData = games.filter((g) => getPropMetricValue(g, metric) !== null);
      if (gamesWithData.length > 0) {
        const avgVal = gamesWithData.reduce((acc, g) => acc + getPropMetricValue(g, metric), 0) / gamesWithData.length;
        document.getElementById('prop-line-input').value = Math.max(0.5, Math.floor(avgVal) + 0.5);
      }
      renderGameLogSuite();
    });

    // Botones del analizador: estadística, período y lugar
    document.getElementById('prop-stat-chips')?.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-k]'); const sel = document.getElementById('prop-stat-select');
      if (!b || !sel || sel.value === b.dataset.k) return;
      sel.value = b.dataset.k; sel.dispatchEvent(new Event('change'));
    });
    document.getElementById('prop-win-tiles')?.addEventListener('click', (e) => {
      const b = e.target.closest('.mza-t'); if (!b) return; propWin = Number(b.dataset.n); renderGameLogSuite();
    });
    document.getElementById('prop-venue')?.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-v]'); if (!b) return; propVenue = b.dataset.v; renderGameLogSuite();
    });

    document.getElementById('prop-line-input')?.addEventListener('input', () => {
      renderGameLogSuite();
    });

    document.getElementById('prop-line-minus')?.addEventListener('click', () => {
      const inp = document.getElementById('prop-line-input');
      inp.value = Math.max(0.5, (parseFloat(inp.value) || 1) - 0.5);
      renderGameLogSuite();
    });

    document.getElementById('prop-line-plus')?.addEventListener('click', () => {
      const inp = document.getElementById('prop-line-input');
      inp.value = (parseFloat(inp.value) || 0) + 0.5;
      renderGameLogSuite();
    });

    document.getElementById('toggle-card-gamelog-strip')?.addEventListener('change', () => {
      renderCard();
    });

    document.getElementById('gamelog-limit-select')?.addEventListener('change', () => {
      renderGameLogSuite();
    });

    document.getElementById('sync-live-player-btn')?.addEventListener('click', () => {
      const idToSync = currentCardData.espnId || currentCardData.id;
      if (idToSync) {
        syncCurrentPlayerPostGameday(idToSync, false);
      }
    });

    document.getElementById('scoreboard-date-picker')?.addEventListener('change', (e) => {
      if (!e.target.value) return;
      const parts = e.target.value.split('-').map(Number);
      if (parts.length === 3) {
        currentScoreboardDate = new Date(parts[0], parts[1] - 1, parts[2]);
        fetchNBAScoreboard(formatYYYYMMDD(currentScoreboardDate));
      }
    });

    // Enviar el dato (partidos sobre la marca) a la píldora verde de la tarjeta
    document.getElementById('apply-pick-to-card-btn')?.addEventListener('click', () => {
      const metric = document.getElementById('prop-stat-select').value;
      const lineVal = parseFloat(document.getElementById('prop-line-input').value) || 20.5;
      const games = ensureRecentGamesArray().slice(0, 5);
      const evalGames = games.filter((g) => getPropMetricValue(g, metric) !== null);
      const hits = evalGames.filter((g) => getPropMetricValue(g, metric) > lineVal).length;
      const displayHits = evalGames.length ? `${hits} de sus últimos ${evalGames.length} partidos` : '';
      const metricLabel = PROP_LABELS[metric] || metric;

      currentCardData.customTipText = `Más de ${lineVal} ${metricLabel}<br/>${displayHits}`;
      renderCard();
      // Muestra la tarjeta con el dato ya puesto, lista para "Descargar PNG"
      if (typeof setWorkspaceView === 'function') setWorkspaceView('card');
      setTimeout(() => document.getElementById('stat-card-capture')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 120);
      setStatus(`Dato enviado a la tarjeta: más de ${lineVal} ${metricLabel}. Toca "Descargar PNG".`);
    });

    // Add a new game row to Game Log (abre el editor en blanco; nada se inventa)
    document.getElementById('add-game-row-btn')?.addEventListener('click', () => openGameEditor(null));

    /*************************************************************************
     * 10. TOGGLE LABEL MODE & PNG EXPORT
     *************************************************************************/
    document.getElementById('toggle-label-btn').addEventListener('click', () => {
      labelPrefixMode = labelPrefixMode === 'Puesto' ? 'Percentil' : 'Puesto';
      document.getElementById('label-mode-text').textContent = `Modo: "${labelPrefixMode} X.°"`;
      const gl = document.getElementById('label-mode-glyph'); if (gl) gl.textContent = labelPrefixMode === 'Puesto' ? '#' : '%';
      renderCard();
    });

    // CSS de fuentes embebido para el PNG: se calcula con reintentos y se guarda (evita que salga con letra fina si una descarga de fuente falla)
    let _cardFontCSS = '';
    async function getCardFontCSS(el) {
      if (_cardFontCSS) return _cardFontCSS;
      await window.mzLibsPNG();
      if (!window.htmlToImage || !htmlToImage.getFontEmbedCSS) return '';
      for (let i = 0; i < 3; i++) {
        try {
          const css = await htmlToImage.getFontEmbedCSS(el);
          if (css && css.length > 2000 && /Bebas/i.test(css)) { _cardFontCSS = css; return css; }
        } catch (e) { console.warn('fuentes PNG, reintento', i + 1, e); }
        await new Promise((r) => setTimeout(r, 400));
      }
      return '';
    }
    // Precalienta las fuentes en segundo plano para que la primera descarga también salga bien
    // v259: solo cuando la tarjeta del jugador está a la vista (en Inicio no se descargan las librerías del PNG: ~90 KB menos al abrir)
    window.addEventListener('load', () => {
      const el = document.getElementById('stat-card-capture'); if (!el) return;
      const go = () => setTimeout(() => getCardFontCSS(el).catch(() => {}), 1500);
      if (!('IntersectionObserver' in window)) { setTimeout(go, 2500); return; }
      const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting) && !document.body.classList.contains('welcome')) { io.disconnect(); go(); } });
      io.observe(el);
    });

    // PNG de la tarjeta en alta resolución (lo usan «Descargar» y «Compartir»). Devuelve un data URL.
    async function mzCardPngUrl() {
      // Si la tarjeta está oculta (vista "Historial y Análisis"), se muestra un instante para poder capturarla
      const cardColEl = document.getElementById('workspace-card-col');
      const cardWasHidden = !!cardColEl && cardColEl.classList.contains('hidden');
      if (cardWasHidden) {
        cardColEl.classList.remove('hidden');
        await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 120)));
      }
      const cardEl = document.getElementById('stat-card-capture');
      const scaleTarget = document.getElementById('card-scale-target');
      const prevTransform = scaleTarget.style.transform;
      scaleTarget.style.transform = 'none';
      try {
        await window.mzLibsPNG();
        if (document.fonts && document.fonts.ready) await document.fonts.ready;

        // 1) html-to-image (respeta el line-height y las fuentes tal como se ven en pantalla)
        let dataUrl = null;
        if (window.htmlToImage) {
          try {
            // Asegura que las fuentes (Bebas Neue / Inter) estén cargadas y embebidas, para que el PNG salga siempre con la tipografía gruesa
            try {
              await Promise.all([
                document.fonts.load('400 40px "Bebas Display"'),
                document.fonts.load('700 14px Inter'),
                document.fonts.load('800 14px Inter')
              ]);
            } catch (_) {}
            const fontCSS = await getCardFontCSS(cardEl);
            dataUrl = await htmlToImage.toPng(cardEl, {
              pixelRatio: 2,
              cacheBust: true,
              ...(fontCSS ? { fontEmbedCSS: fontCSS } : {}),
              backgroundColor: '#050506',
              // ignora imágenes sin src (ej. el logo personalizado vacío), que rompen la exportación
              filter: (node) => !(node.tagName === 'IMG' && !node.getAttribute('src')) && !(node.classList && node.classList.contains('mc-modo'))
            });
          } catch (e1) {
            console.warn('html-to-image falló, uso html2canvas:', e1);
          }
        }
        // 2) Respaldo: html2canvas
        if (!dataUrl) {
          const canvas = await html2canvas(cardEl, {
            ignoreElements: (el) => !!(el.classList && el.classList.contains('mc-modo')),
            scale: 2,
            useCORS: true,
            allowTaint: true,
            backgroundColor: '#050506'
          });
          dataUrl = canvas.toDataURL('image/png');
        }
        return dataUrl;
      } finally {
        scaleTarget.style.transform = prevTransform;
        if (cardWasHidden && cardColEl) cardColEl.classList.add('hidden');
        if (typeof handleResponsiveCardScale === 'function') handleResponsiveCardScale();
      }
    }
    function mzCardFileName() {
      return `${currentCardData.firstName}_${currentCardData.lastName}_Manzana_NBA.png`.toLowerCase();
    }

    document.getElementById('download-png-btn').addEventListener('click', async () => {
      mzUso('descarga');
      const btn = document.getElementById('download-png-btn');
      const originalHtml = btn.innerHTML;
      btn.innerHTML = `<i class="ph ph-spinner animate-spin text-sm"></i><span>Exportando…</span>`;
      btn.disabled = true;
      try {
        const dataUrl = await mzCardPngUrl();
        const link = document.createElement('a');
        link.download = mzCardFileName();
        link.href = dataUrl;
        link.click();
        setStatus('PNG descargado en alta resolución');
      } catch (err) {
        console.error('Export error:', err);
        setStatus('Error al exportar PNG');
      } finally {
        btn.innerHTML = originalHtml;
        btn.disabled = false;
      }
    });

    // «Compartir»: abre el menú del celular (Instagram, X, WhatsApp, Telegram...) con la imagen de la tarjeta ya lista.
    // Si el celular tarda en armar la imagen y ya no deja abrir el menú, el botón queda listo: «Toca para compartir».
    (function () {
      const btn = document.getElementById('share-png-btn');
      if (!btn) return;
      let ok = false;
      try { ok = !!(navigator.share && navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'], { type: 'image/png' })], 'a.png', { type: 'image/png' })] })); } catch (e) { ok = false; }
      if (!ok) return;                                   // sin compartir imágenes (computador, navegador antiguo): el botón no aparece
      btn.hidden = false;
      const html0 = btn.innerHTML;
      let listo = null, listoT = null;
      const reset = () => { listo = null; clearTimeout(listoT); btn.innerHTML = html0; btn.classList.remove('rdy'); };
      const datos = (file) => {
        const c = currentCardData || {};
        const nombre = mzNombreBonito(c);
        const u = typeof mzPlayerLink === 'function' ? mzPlayerLink() : '';
        return { files: [file], title: `${nombre} · Manzana NBA`, text: `${nombre} · Manzana NBA${u ? '\n' + u : ''}` };
      };
      const compartir = async (file) => {
        try { await navigator.share(datos(file)); setStatus('Tarjeta compartida'); reset(); return true; }
        catch (e) {
          if (e && e.name === 'AbortError') { reset(); return true; }       // cerraste el menú: no pasa nada
          if (e && e.name === 'NotAllowedError') return false;              // el celular pide otro toque
          throw e;
        }
      };
      btn.addEventListener('click', async () => {
        if (btn.disabled) return;
        if (listo) { const f = listo; try { if (!(await compartir(f))) { reset(); setStatus('No se pudo abrir el menú de compartir'); } } catch (e) { reset(); setStatus('No se pudo compartir la tarjeta'); } return; }
        btn.disabled = true;
        btn.innerHTML = `<i class="ph ph-spinner animate-spin text-sm"></i><span class="ub-l">Preparando…</span>`;
        try {
          const url = await mzCardPngUrl();
          const blob = await (await fetch(url)).blob();
          const file = new File([blob], mzCardFileName(), { type: 'image/png' });
          btn.disabled = false;
          if (!(await compartir(file))) {
            listo = file; btn.classList.add('rdy');
            btn.innerHTML = `<svg class="mz-sh" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M7.5 7.5 12 3l4.5 4.5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg><span class="ub-l">¡Lista!</span>`;
            setStatus('La imagen está lista: toca «¡Lista!» para compartirla');
            listoT = setTimeout(reset, 30000);
          }
        } catch (err) {
          console.error('Share error:', err);
          setStatus('No se pudo compartir la tarjeta');
          reset();
        } finally {
          btn.disabled = false;
        }
      });
      // Si cambias de jugador, la imagen lista ya no sirve
      window.mzShareReset = reset;
    })();


    /*************************************************************************
     * DESTACADO DE LA JORNADA: imagen 1080x1350 con las 3 estadisticas grandes
     *************************************************************************/
    (function () {
      const HL = {
        pts: { label: 'PTS', color: '#F59E1B', get: (g) => g.pts, key: 'PTS', es: 'puntos' },
        reb: { label: 'REB', color: '#F2C94C', get: (g) => g.reb, key: 'REB', es: 'rebotes' },
        ast: { label: 'AST', color: '#2FB86B', get: (g) => g.ast, key: 'AST', es: 'asistencias' },
        tpm: { label: '3PT', color: '#E5484D', get: (g) => g.tpm, key: null, es: 'triples' },
        stl: { label: 'ROB', color: '#59B7FF', get: (g) => g.stl, key: 'ROB', es: 'robos' },
        blk: { label: 'BLQ', color: '#B79CFF', get: (g) => g.blk, key: 'BLQ', es: 'bloqueos' }
      };
      const modal = document.getElementById('hl-modal');
      const $ = (id) => document.getElementById(id);
      const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      const num = (v) => (v === null || v === undefined || isNaN(Number(v)) ? 0 : Math.round(Number(v)));

      function hiRes(url) {
        return String(url || '').replace('w=350&h=254', 'w=700&h=508');
      }
      function logoSvg() {
        const el = document.getElementById('card-default-apple-svg');
        if (!el) return '';
        return el.outerHTML.replace(/id="card-default-apple-svg"/, '').replace(/mkb52/g, 'mkhl').replace(/width="\d+"/, 'width="92"').replace(/height="\d+"/, 'height="92"');
      }
      function fillSelects() {
        const games = currentCardData.recentGames || [];
        $('hl-game').innerHTML = games.slice(0, 15).map((g, i) =>
          `<option value="${i}">${esc(g.date || '')} · ${esc(g.opp || '')} · ${num(g.pts)} pts</option>`).join('');
        const opts = Object.keys(HL).map((k) => `<option value="${k}">${HL[k].label}</option>`).join('');
        ['hl-s1', 'hl-s2', 'hl-s3'].forEach((id, i) => { $(id).innerHTML = opts; $(id).value = ['pts', 'reb', 'ast'][i]; });
        $('hl-title').value = '';
      }
      function autoTitle(g) {
        const dbl = ['pts', 'reb', 'ast', 'stl', 'blk'].filter((k) => num(HL[k].get(g)) >= 10).length;
        if (dbl >= 4) return 'CUÁDRUPLE-DOBLE';
        if (dbl === 3) return 'TRIPLE-DOBLE';
        if (dbl === 2) return 'DOBLE-DOBLE';
        if (num(g.pts) >= 40) return 'NOCHE DE 40+';
        if (num(g.pts) >= 30) return 'NOCHE DE 30+';
        return 'NOCHE DESTACADA';
      }
      function datoHtml(keys) {
        if (!$('hl-dato-on').checked) return '';
        let best = null;
        keys.forEach((k) => {
          const cfg = HL[k]; if (!cfg || !cfg.key) return;
          const item = (currentCardData.stats || []).find((s) => s.key === cfg.key);
          if (!item) return;
          const r = withRealPercentile(item);
          const p = r && r.percentile;
          if (p === null || p === undefined || isNaN(p) || String(r.display).trim() === '—') return;
          if (!best || p > best.p) best = { p: Math.max(1, Math.min(99, Math.round(p))), display: r.display, es: cfg.es };
        });
        if (!best) return '';
        return `<div class="hl-dato"><small>DATO MANZANA</small><div>Promedia ${esc(best.display)} ${esc(best.es)} esta temporada: Percentil ${best.p} de la liga</div></div>`;
      }
      // Robos, bloqueos y triples: solo si llegan al mínimo y no están ya como cifra grande
      const HL_EXTRA = [['blk', 'BLOQUEOS', 3], ['stl', 'ROBOS', 3], ['tpm', 'TRIPLES', 4]];
      function extrasDe(g, keys) {
        return HL_EXTRA.filter(([k, , min]) => !keys.includes(k) && num(g[k]) >= min)
          .sort((a, b) => num(g[b[0]]) / b[2] - num(g[a[0]]) / a[2]);
      }
      function extrasHtml(g, keys) {
        const ex = extrasDe(g, keys);
        if (ex.length < 2) return '';
        return `<div class="hl-dato hl-extra"><small>TAMBIÉN DESTACÓ</small><div class="hl-ex-cols">${ex.map(([k, lab]) =>
          `<div class="hl-ex"><b>${num(g[k])}</b><span>${lab}</span></div>`).join('')}</div></div>`;
      }
      // v222 «Foto grande»: foto grande (la de ESPN o una propia) y la tarjeta Manzana con el partido;
      // cada número va con el color de dónde cae ese partido entre los suyos de la temporada
      let hlEstilo = 'foto', hlFoto = null, hlFotoCubre = false;
      function hlPct(games, get, v) {
        const vs = games.map(get).map(Number).filter((x) => !isNaN(x)); if (vs.length < 8) return null;
        const menos = vs.filter((x) => x < v).length, igual = vs.filter((x) => x === v).length;
        return { p: Math.round(((menos + igual / 2) / vs.length) * 100), max: v >= Math.max(...vs) && v > 0 };
      }
      function hlFechaNY(g) {
        if (!g.timestamp) return g.date || '';
        try { return new Date(g.timestamp).toLocaleDateString('es-CL', { timeZone: 'America/New_York', weekday: 'short', day: 'numeric', month: 'short' }).replace(/\./g, '').replace(',', ''); } catch (e) { return g.date || ''; }
      }
      function hlEquipo() {
        const ab = (String(currentCardData.teamLogo || '').match(/\/(\w+)\.png/) || [])[1] || '';
        const tm = MZ_TEAMS.find((t) => t[3] === ab.toLowerCase());
        return { tm, col: (tm && CX_COL[tm[0]]) || ['#F59E1B'], ab: tm ? (tm[2].split(' ').find((x) => x.length === 3) || tm[2].split(' ')[0]) : ab.toUpperCase() };
      }
      function pintarFoto(cap, games, g, keys, titulo) {
        const eq = hlEquipo();
        const rm = String(g.result || '').match(/^([WL])\s*(\d+)\s*-\s*(\d+)/);
        const gano = rm && rm[1] === 'W', a = rm ? (gano ? Math.max(+rm[2], +rm[3]) : Math.min(+rm[2], +rm[3])) : '', b = rm ? (gano ? Math.min(+rm[2], +rm[3]) : Math.max(+rm[2], +rm[3])) : '';
        const rival = String(g.opp || '').replace(/^(vs|@)\s*/, ''), enCasa = !/^@/.test(String(g.opp || ''));
        const marc = rm ? `${esc(eq.ab)} ${a} – ${b} ${esc(rival)}` : esc(g.result || '');
        const stats = keys.map((k) => {
          const c = HL[k]; const v = num(c.get(g)); const pc = hlPct(games, c.get, v);
          const nv = pc ? colorPercentil(pc.p) : null, lit = nv ? nv.i + 1 : 0;
          const col = pc && pc.p >= 50 ? nv.color : '#F4F7FB';   // bajo su nivel: número blanco y sin texto
          const txt = !pc ? '' : pc.max ? 'Su mejor marca de la temporada' : pc.p >= 50 ? `Mejor que el ${pc.p} % de sus partidos` : '';
          return `<div class="v2-s"><b style="color:${col}">${v}</b><div class="lb">${c.label}</div>${pc ? `${mzBarra(pc.p, 'v2-pb')}<small style="color:${col}">${txt || '&nbsp;'}</small>` : ''}</div>`;
        }).join('');
        const pm = g.plusMinus == null ? '—' : (g.plusMinus > 0 ? '+' : '') + g.plusMinus;
        const mini = [['MIN', num(g.min)], ['TC', g.fga != null ? `${g.fgm}-${g.fga}` : '—'], ['3P', `${num(g.tpm)}-${num(g.tpa)}`], ['TL', `${num(g.ftm)}-${num(g.fta)}`], ['+/-', pm]]
          .map(([k, v]) => `<div><span>${k}</span><b>${esc(v)}</b></div>`).join('');
        const logo = logoSvg().replace(/width="\d+"/, 'width="78"').replace(/height="\d+"/, 'height="78"');
        const src = hlFoto || String(currentCardData.headshot || '').replace(/w=\d+&h=\d+/, 'w=1040&h=760');
        const tl = currentCardData.teamLogo || '';
        cap.className = 'v2';
        cap.style.setProperty('--tc', eq.col[0]);
        cap.innerHTML = `<div class="v2-glow"></div>${tl ? `<img class="v2-wm" crossorigin="anonymous" src="${esc(tl)}" alt="">` : ''}
          <div class="v2-bar"><i style="background:#E5484D"></i><i style="background:#F59E1B"></i><i style="background:#F2C94C"></i><i style="background:#2FB86B"></i></div>
          <img class="v2-foto${hlFoto && hlFotoCubre ? ' cubre' : ''}" crossorigin="anonymous" src="${esc(src)}" alt=""><div class="v2-fade"></div>
          <div class="v2-brand">${logo}<div><b>MANZANA NBA</b><span>ESTADÍSTICAS · LESIONES</span></div></div>
          <div class="v2-tag">${esc(titulo)}</div>
          <div class="v2-card"><div class="v2-top"><div class="v2-nm"><small>${esc(currentCardData.firstName || '')}</small><b>${esc(currentCardData.lastName || '')}</b></div>${tl ? `<img class="v2-lg" crossorigin="anonymous" src="${esc(tl)}" alt="">` : ''}</div>
            <div class="v2-res">${rm ? `<em class="${gano ? 'g' : 'p'}">${gano ? 'GANÓ' : 'PERDIÓ'}</em>` : ''}<b>${marc}</b><span>· ${enCasa ? 'en casa' : 'de visita'} · ${esc(hlFechaNY(g))}</span></div>
            <div class="v2-st">${stats}</div><div class="v2-mini">${mini}</div></div>
          <div class="v2-ft"><span>manzanabasket.com</span><span>@manzanaNBA</span></div>`;
        const nm = cap.querySelector('.v2-nm b');
        const ajusta = () => { let sz = 82; nm.style.fontSize = sz + 'px'; while (nm.scrollWidth > nm.clientWidth && sz > 50) { sz -= 4; nm.style.fontSize = sz + 'px'; } };
        ajusta(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(ajusta);
      }
      function render() {
        const cap = $('hl-capture');
        const games = currentCardData.recentGames || [];
        if (!games.length) {
          cap.style.display = 'none';
          $('hl-preview').innerHTML = '<div class="hl-empty">Este jugador no tiene partidos cargados todavía. Búscalo de nuevo y espera a que termine de cargar.</div>';
          return false;
        }
        const g = games[Number($('hl-game').value) || 0];
        const keys = [$('hl-s1').value, $('hl-s2').value, $('hl-s3').value];
        const title = ($('hl-title').value || '').trim().toUpperCase() || autoTitle(g);
        if (hlEstilo === 'foto') { pintarFoto(cap, games, g, keys, title); cap.style.display = ''; fit(); return true; }
        cap.className = '';
        const first = esc(currentCardData.firstName || ''), last = esc(currentCardData.lastName || '');
        const lastSize = last.length > 13 ? 92 : last.length > 10 ? 108 : 128;
        const rm = String(g.result || '').match(/^([WL])\s*(\d+)\s*-\s*(\d+)(.*)$/);
        // marcador siempre "equipo del jugador - rival" (ESPN a veces lo entrega con el ganador primero)
        const res = rm
          ? `${rm[1] === 'W' ? 'Ganó' : 'Perdió'} ${rm[1] === 'W' ? Math.max(+rm[2], +rm[3]) : Math.min(+rm[2], +rm[3])}-${rm[1] === 'W' ? Math.min(+rm[2], +rm[3]) : Math.max(+rm[2], +rm[3])}${rm[4]}`
          : String(g.result || '').replace(/^W/, 'Ganó').replace(/^L/, 'Perdió');
        const sub = [g.opp, res, g.date].filter(Boolean).map(esc).join(' · ');
        const stats = keys.map((k) => {
          const c = HL[k];
          return `<div class="hl-stat"><div class="hl-num">${num(c.get(g))}</div><div class="hl-lab" style="color:${c.color}"><i style="background:${c.color}"></i>${c.label}</div></div>`;
        }).join('');
        const teamLogo = currentCardData.teamLogo || '';
        cap.innerHTML = `
          <div class="hl-bar"></div>
          <img class="hl-photo" crossorigin="anonymous" src="${esc(hiRes(currentCardData.headshot))}" alt="">
          <div class="hl-brand">${logoSvg()}<div><b>MANZANA NBA</b><span>ESTADÍSTICAS · LESIONES</span></div></div>
          <div class="hl-tag">${esc(title)}</div>
          <div class="hl-name"><div class="hl-first">${first}</div><div class="hl-last" style="font-size:${lastSize}px">${last}</div><div class="hl-sub">${sub}</div></div>
          <div class="hl-stats">${stats}</div>
          ${extrasHtml(g, keys) || datoHtml(keys)}
          <div class="hl-url">manzanabasket.com</div>
          <div class="hl-team"><img crossorigin="anonymous" src="${esc(teamLogo)}" alt=""></div>`;
        cap.style.display = '';
        // apellido largo: reducir hasta que quepa en el ancho disponible (960px)
        const fitName = () => {
          const ln = cap.querySelector('.hl-last');
          if (!ln) return;
          ln.style.display = 'inline-block';
          let sz = parseFloat(ln.style.fontSize) || 128;
          while (ln.offsetWidth > 940 && sz > 56) { sz -= 4; ln.style.fontSize = sz + 'px'; }
        };
        fitName();
        if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitName);
        fit();
        return true;
      }
      function fit() {
        const wrap = $('hl-preview');
        if (!wrap || !$('hl-scale')) return;
        const s = Math.min(1, wrap.clientWidth / 1080);
        $('hl-scale').style.transform = `scale(${s})`;
        wrap.style.height = Math.round(1350 * s) + 'px';
        $('hl-scale').style.width = '1080px';
      }
      function open() {
        if (!currentCardData) return;
        // restaura la estructura si se mostro el aviso de "sin partidos"
        if (!$('hl-scale')) $('hl-preview').innerHTML = '<div id="hl-scale" style="transform-origin:top left"><div id="hl-capture"></div></div>';
        fillSelects();
        modal.classList.add('hl-open'); modal.setAttribute('aria-hidden', 'false');
        render();
        fit();
      }
      function close() { modal.classList.remove('hl-open'); modal.setAttribute('aria-hidden', 'true'); }

      $('hl-estilo').addEventListener('click', (e) => {
        const bt = e.target.closest('button'); if (!bt) return;
        hlEstilo = bt.dataset.e; [...$('hl-estilo').children].forEach((x) => x.classList.toggle('on', x === bt));
        $('hl-foto-row').hidden = hlEstilo !== 'foto'; $('hl-dato-row').hidden = hlEstilo === 'foto'; render();
      });
      $('hl-foto').addEventListener('change', (e) => {
        const f = e.target.files && e.target.files[0]; if (!f) return;
        const r = new FileReader(); r.onload = () => { hlFoto = r.result; hlFotoCubre = !/png/i.test(f.type); render(); }; r.readAsDataURL(f);
      });
      $('hl-open-btn').addEventListener('click', open);
      $('hl-close').addEventListener('click', close);
      $('hl-close2').addEventListener('click', close);
      modal.addEventListener('click', (e) => { if (e.target === modal) close(); });
      ['hl-game', 'hl-s1', 'hl-s2', 'hl-s3', 'hl-dato-on'].forEach((id) => $(id).addEventListener('change', render));
      $('hl-title').addEventListener('input', render);
      window.addEventListener('resize', fit);

      $('hl-download').addEventListener('click', async () => {
        const btn = $('hl-download'); const old = btn.textContent;
        btn.textContent = 'Exportando…'; btn.disabled = true;
        const scaleEl = $('hl-scale'); const prev = scaleEl.style.transform;
        try {
          if (!$('hl-capture') || $('hl-capture').style.display === 'none') throw new Error('sin partido');
          scaleEl.style.transform = 'none';
          await window.mzLibsPNG();
          if (document.fonts && document.fonts.ready) await document.fonts.ready;
          const el = $('hl-capture'); let dataUrl = null;
          if (window.htmlToImage) {
            try {
              dataUrl = await htmlToImage.toPng(el, { pixelRatio: 1, cacheBust: true, backgroundColor: '#050506',
                filter: (n) => !(n.tagName === 'IMG' && !n.getAttribute('src')) });
            } catch (e1) { console.warn('html-to-image falló, uso html2canvas:', e1); }
          }
          if (!dataUrl) {
            const canvas = await html2canvas(el, { scale: 1, useCORS: true, allowTaint: true, backgroundColor: '#050506' });
            dataUrl = canvas.toDataURL('image/png');
          }
          // Otros formatos: la tarjeta completa se centra sobre el mismo fondo (nada se recorta)
          const fmt = ($('hl-format') || {}).value || '45';
          if (fmt !== '45') {
            const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = dataUrl; });
            const H = fmt === '11' ? 1080 : 1920, k = fmt === '11' ? 1080 / 1350 : 1, w = 1080 * k, h = 1350 * k;
            const cv = document.createElement('canvas'); cv.width = 1080; cv.height = H;
            const cx = cv.getContext('2d'); cx.fillStyle = '#050506'; cx.fillRect(0, 0, 1080, H);
            cx.drawImage(img, (1080 - w) / 2, (H - h) / 2, w, h);
            dataUrl = cv.toDataURL('image/png');
          }
          const a = document.createElement('a');
          a.download = `${currentCardData.firstName}_${currentCardData.lastName}_destacado${fmt === '45' ? '' : '_' + fmt}_Manzana_NBA.png`.toLowerCase();
          a.href = dataUrl; a.click();
          setStatus('Imagen destacada descargada');
        } catch (err) {
          console.error('Export destacado:', err);
          setStatus('Error al exportar la imagen destacada');
        } finally {
          scaleEl.style.transform = prev;
          btn.textContent = old; btn.disabled = false; fit();
        }
      });
    })();

    /*************************************************************************
     * 11. RESPONSIVE SCALING FOR MOBILE VIEWPORTS (LOCKS 560px PROPORTIONS)
     *************************************************************************/
    function handleResponsiveCardScale() {
      const wrapper = document.getElementById('card-outer-wrapper');
      const target = document.getElementById('card-scale-target');
      const cardEl = document.getElementById('stat-card-capture');
      if (!wrapper || !target || !cardEl) return;

      const availableWidth = window.innerWidth - 16;
      const cardNativeWidth = 560;

      if (availableWidth < cardNativeWidth) {
        const scale = availableWidth / cardNativeWidth;
        target.style.transform = `scale(${scale})`;
        wrapper.style.height = `${cardEl.offsetHeight * scale + 12}px`;
      } else {
        target.style.transform = 'scale(1)';
        wrapper.style.height = 'auto';
      }
    }

    window.addEventListener('resize', handleResponsiveCardScale);

    /* =====================================================================
     * CENTRO MANZANA: Destacados de ayer · Lesionados · Líderes · Comparar
     * Usa funciones que ya existen: buildBoxscoreTeams, selectPlayerFromBoxscore,
     * searchNBAPlayersLive, loadLivePlayerFromESPN, NBA_POOL_LIST, NBA_INDEX.
     * ===================================================================== */
    const MZ_API = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
    let mzTab = 'dest';
    let mzDestYmd = null;
    const mzDestCache = {};
    let mzDestItems = [];
    let mzInjCache = null;
    let mzInjAll = false;
    let mzInjSrc = 'canal';
    let mzInjStatus = 'all';
    let mzInjQ = '';
    let mzLeaderKey = 'PTS';
    const mzCmp = { a: null, b: null, c: null };

    function mzEtYmd(offsetDays) {
      return NBA_ET_FMT.format(new Date(Date.now() + offsetDays * 86400000)).replace(/-/g, '');
    }
    function mzShiftYmd(ymd, delta) {
      const d = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8)));
      d.setUTCDate(d.getUTCDate() + delta);
      return d.toISOString().slice(0, 10).replace(/-/g, '');
    }
    function mzFmtYmd(ymd) {
      const d = new Date(Date.UTC(+ymd.slice(0, 4), +ymd.slice(4, 6) - 1, +ymd.slice(6, 8), 12));
      const s = d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
      return s.charAt(0).toUpperCase() + s.slice(1);
    }
    function mzNick(name) {
      const w = String(name || '').trim().toLowerCase().split(/\s+/);
      return w[w.length - 1] || '';
    }

    function mzShowErr(msg) {
      try {
        let b = document.getElementById('mz-errbar');
        if (!b) {
          b = document.createElement('div'); b.id = 'mz-errbar';
          b.style.cssText = 'position:fixed;left:8px;right:8px;top:8px;z-index:99999;background:#7f1d1d;color:#fff;font:12px/1.4 system-ui,sans-serif;padding:8px 10px;border-radius:10px;white-space:pre-wrap;word-break:break-word';
          b.onclick = () => b.remove();
          document.body.appendChild(b);
        }
        b.textContent = 'Error: ' + msg + '  (toca para cerrar)';
      } catch (e) { /* nada */ }
    }
    window.addEventListener('error', (e) => { if (/manzana|mz|Hub|Ch\b|nba/i.test(String(e.message || '') + String(e.filename || ''))) mzShowErr(e.message); });
    function openManzanaHub(tab) {
      try {
        if (tab) mzTab = tab;
        mzUso({ inj: 'lesiones', dest: 'destacados', lead: 'lideres', fav: 'misequipos' }[mzTab]);
        const ov = document.getElementById('mz-overlay');
        if (!ov) { mzShowErr('No existe la ventana del Centro Manzana (mz-overlay).'); return; }
        ov.classList.add('open');
        ov.style.display = 'flex';
        renderManzanaHub();
      } catch (e) {
        mzShowErr('No pude abrir Lesionados: ' + (e && e.message ? e.message : e));
      }
    }
    function closeManzanaHub() {
      const ov = document.getElementById('mz-overlay');
      if (ov) { ov.classList.remove('open'); ov.style.display = ''; }
      mzTbSync();
    }
    // Barra inferior: marca la sección abierta
    function mzTbSync() {
      const open = document.getElementById('mz-overlay')?.classList.contains('open');
      document.querySelectorAll('#mz-tabbar button').forEach((b) => b.classList.toggle('on', open ? b.dataset.tb === (mzTab === 'cmp' ? 'lead' : mzTab) : b.dataset.tb === 'home'));
    }
    function mzTbHome() {
      const open = document.getElementById('mz-overlay')?.classList.contains('open');
      if (open) { closeManzanaHub(); return; }
      // v198: con una tarjeta abierta arriba, Inicio devuelve la jornada (la tarjeta queda más abajo, no se borra)
      if (document.body.classList.contains('mz-pf')) { try { mzPlayerFirst(false); } catch (e) { /* solo reordena */ } }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function setManzanaTab(t) {
      mzTab = t;
      renderManzanaHub();
    }
    // «Reintentar» de las pestañas: vuelve a dibujar la pestaña abierta (vuelve a pedir los datos)
    function mzRetryHub() { try { renderManzanaHub(); } catch (e) { /* nada */ } }
    // Esqueleto de carga para listas: filas grises animadas en vez de «Cargando…» (el texto queda para lectores de pantalla)
    // v306: un mismo diseño para todos los «no hay datos»: borde punteado, pelota gris, título y (si hay) una línea de ayuda.
    // Distinto del error (mzErrHtml): no es una falla, solo no hay nada que mostrar todavía.
    function mzVacio(txt, chico) {
      let t = String(txt || '').trim(), sub = '';
      const m = t.match(/^(.+?[.!?])\s+(.+)$/) || t.match(/^(.+?)\s+(\([^()]+\))\.?$/);
      if (m) { t = m[1]; sub = m[2].replace(/^\((.*)\)$/, '$1'); sub = sub.charAt(0).toUpperCase() + sub.slice(1); }
      t = t.replace(/\.$/, '');
      const ic = chico ? '' : '<span class="mz-vac-ic" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3v18M5.6 5.6c3 2.4 3 10.4 0 12.8M18.4 5.6c-3 2.4-3 10.4 0 12.8"/></svg></span>';
      return `<div class="mz-empty mz-vac${chico ? ' chico' : ''}" role="status">${ic}<b>${t}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
    }
    function mzSk(label, n = 5) {
      return `<div class="mz-sk" role="status" aria-live="polite"><span class="mz-sr">${bxEsc(label)}</span>${'<div class="mz-sk-r"><i></i><span><b></b><em></em></span></div>'.repeat(n)}</div>`;
    }
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeManzanaHub(); });

    /*************************************************************************
     * GESTO "ATRÁS" (Android / iPhone): cierra la ventana abierta en vez de salir de la página
     * Cada ventana que se abre agrega un paso al historial; al volver se cierra la de más arriba.
     *************************************************************************/
    (function () {
      const hide = (id) => document.getElementById(id)?.classList.add('hidden');
      // de más arriba a más abajo
      const W = [
        ['game-editor-modal', (e) => !e.classList.contains('hidden'), () => hide('game-editor-modal')],
        ['hl-modal', (e) => e.classList.contains('hl-open'), () => { const m = document.getElementById('hl-modal'); m.classList.remove('hl-open'); m.setAttribute('aria-hidden', 'true'); }],
        ['editor-modal', (e) => !e.classList.contains('hidden'), () => hide('editor-modal')],
        ['boxscore-modal', (e) => !e.classList.contains('hidden'), () => hide('boxscore-modal')],
        ['mz-overlay', (e) => e.classList.contains('open'), () => closeManzanaHub()]
      ];
      let depth = 0, byBack = 0, ignorePop = 0;
      const state = {};
      W.forEach(([id, isOpen]) => {
        const el = document.getElementById(id);
        if (!el) return;
        state[id] = isOpen(el);
        new MutationObserver(() => {
          const now = isOpen(el);
          if (now === state[id]) return;
          state[id] = now;
          if (now) { history.pushState({ mzModal: id }, ''); depth++; }
          else if (byBack) { byBack--; }
          else if (depth > 0) { depth--; ignorePop++; history.back(); }
        }).observe(el, { attributes: true, attributeFilter: ['class'] });
      });
      window.addEventListener('popstate', () => {
        if (ignorePop) { ignorePop--; return; }
        if (depth <= 0) return;
        depth--;
        const top = W.find(([id, isOpen]) => { const e = document.getElementById(id); return e && isOpen(e); });
        if (top) { byBack++; try { top[2](); } catch (e) { byBack--; } }
      });
    })();


    function mzSr(txt) {
      let el = document.getElementById('mz-sr');
      if (!el) { el = document.createElement('div'); el.id = 'mz-sr'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite'); el.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap'; document.body.appendChild(el); }
      el.textContent = txt;
    }
    (function () {
      const SEL = '[onclick]:not(button):not(a):not(input):not(select):not(textarea):not(label):not(body):not(.mz-overlay)';
      const marcar = (root) => { (root.querySelectorAll ? root.querySelectorAll(SEL) : []).forEach((el) => { if (!el.hasAttribute('tabindex')) { el.tabIndex = 0; if (!el.getAttribute('role')) el.setAttribute('role', 'button'); } }); };
      // v192: que el traductor del navegador no cambie los nombres de jugadores y equipos
      const NOM = '.bx-nm b, .mzd-nm > small, .mzd-nm > b, .mzt-nm > small, .mzt-nm > b, .mz-icm > b, .mz-ir > b, .mc-name, .pv-pl, .mzx-n, .ml-hn, .tt-nm, .bx-sn b, .sbc-t, #recent-players-container button';
      const marcarNom = (root) => { (root.querySelectorAll ? root.querySelectorAll(NOM) : []).forEach((el) => { if (!el.hasAttribute('translate')) el.setAttribute('translate', 'no'); }); };
      let pend = false;
      new MutationObserver(() => { if (pend) return; pend = true; requestAnimationFrame(() => { pend = false; marcar(document.body); marcarNom(document.body); }); }).observe(document.body, { childList: true, subtree: true });
      marcar(document.body); marcarNom(document.body);
      document.addEventListener('keydown', (e) => {
        if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches(SEL)) { e.preventDefault(); e.target.click(); }
      });
    })();

    function renderManzanaHub() {
      const nav = document.getElementById('mz-nav');
      const body = document.getElementById('mz-body');
      if (!nav || !body) return;
      // En Comparar la ventana se pega arriba para que el teclado del celular no la tape
      const ovEl = document.getElementById('mz-overlay');
      if (ovEl) ovEl.classList.toggle('mz-top', mzTab === 'cmp');
      const tabs = [['dest', '★ Destacados'], ['inj', 'Lesionados'], ['lead', 'Líderes'], ['fav', '♥ Mis equipos']];
      nav.innerHTML = tabs.map(([k, l]) => `<button type="button" class="${k === mzTab || (k === 'lead' && mzTab === 'cmp') ? 'on' : ''}" onclick="setManzanaTab('${k}')">${l}</button>`).join('');
      const mzT = { dest: ['Destacados', 'Las mejores actuaciones de la jornada'], inj: ['Lesiones', 'Reporte de lesionados por equipo'], lead: ['Líderes', 'Los mejores de la temporada'], cmp: ['Líderes', 'Comparar: hasta tres jugadores'], fav: ['Mis equipos', 'Tus equipos y jugadores en un solo lugar'] }[mzTab];
      const hd = document.querySelector('#mz-overlay .mz-head');
      if (hd && mzT) { hd.querySelector('h2').textContent = mzT[0]; hd.querySelector('p').textContent = mzT[1]; }
      mzTbSync();
      if (mzTab === 'dest') mzRenderDest(body);
      else if (mzTab === 'inj') mzRenderInj(body);
      else if (mzTab === 'lead') mzRenderLead(body);
      else if (mzTab === 'fav') mzRenderFav(body);
      else { body.innerHTML = mzLeadSeg() + '<div id="mzp-view"></div>'; mzRenderCmp(document.getElementById('mzp-view')); }
      if (mzTab !== 'cmp') mzCmpSyncUrl();
    }

    /* ---------------- 1. DESTACADOS ---------------- */
    function mzFlags(p) {
      const f = [];
      if (p.dd >= 3) f.push(['TRIPLE-DOBLE', 'gold']);
      else if (p.dd === 2 && p.pts >= 25) f.push(['DOBLE-DOBLE', 'gold2']);
      if (p.pts >= 40) f.push(['40+ PUNTOS', 'red']);
      else if (p.pts >= 30) f.push(['30+ PUNTOS', 'org']);
      if (p.ast >= 15) f.push(['15+ ASISTENCIAS', 'gold2']);
      if (p.reb >= 15) f.push(['15+ REBOTES', 'gold2']);
      if (p.stl >= 4) f.push([`${p.stl} ROBOS`, 'gold2']);
      if (p.blk >= 4) f.push([`${p.blk} BLOQUEOS`, 'gold2']);
      if (p.tp && p.tp[0] >= 6) f.push([`${p.tp[0]} TRIPLES`, 'gold2']);
      return f;
    }
    function mzGameHighlights(data) {
      const comp = data?.header?.competitions?.[0] || {};
      const comps = comp.competitors || [];
      const detail = comp.status?.type?.detail || '';
      const teams = buildBoxscoreTeams(data?.boxscore?.players || []);
      const out = [];
      teams.forEach((t) => {
        const me = comps.find((c) => String(c.team?.id) === t.id) || {};
        const opp = comps.find((c) => c !== me) || {};
        const myScore = Number(me.score), opScore = Number(opp.score);
        const won = me.winner === true || myScore > opScore;
        t.players.forEach((p) => {
          const flags = mzFlags(p);
          if (!flags.length) return;
          out.push({ p, team: t, me, opp, myScore, opScore, won, detail, flags,
            impact: p.pts + 1.2 * p.reb + 1.5 * p.ast + 2 * (p.stl + p.blk) + (p.tp ? p.tp[0] : 0) + (won ? 2 : 0) });
        });
      });
      return out;
    }
    function mzDestShift(d) {
      mzDestYmd = mzShiftYmd(mzDestYmd || mzEtYmd(-1), d);
      renderManzanaHub();
    }
    function mzRenderDest(body) {
      if (!mzDestYmd) mzDestYmd = mzEtYmd(-1);
      body.innerHTML = `
        <div class="mz-dnav"><button type="button" onclick="mzDestShift(-1)">◀</button><b>${bxEsc(mzFmtYmd(mzDestYmd))}</b><button type="button" onclick="mzDestShift(1)">▶</button></div>
        <p class="mz-hint">Las mejores actuaciones de la jornada. Toca «Crear tarjeta» para abrir la tarjeta del jugador. Las fechas van en hora de EE. UU. (Este).</p>
        <div id="mz-dest-list" class="mz-list">${mzSk('Cargando partidos y boxscores desde ESPN…')}</div>`;
      mzLoadDest(mzDestYmd);
    }
    async function mzLoadDest(ymd) {
      const box = () => document.getElementById('mz-dest-list');
      try {
        let cached = mzDestCache[ymd];
        if (!cached) {
          const sbr = await fetch(`${MZ_API}/scoreboard?dates=${ymd}`); if (!sbr.ok) throw new Error('scoreboard ' + sbr.status);
          const sb = await sbr.json();
          const evs = (sb.events || []).filter((e) => e.status?.type?.state === 'post');
          const sums = await Promise.all(evs.map((e) => fetch(`${MZ_API}/summary?event=${e.id}`).then((r) => (r.ok ? r.json() : null)).catch(() => null)));
          const items = [];
          sums.forEach((d) => { if (d) items.push(...mzGameHighlights(d)); });
          items.sort((a, b) => b.impact - a.impact);
          cached = { items, games: evs.length };
          // v302: si faltó algún partido, se muestra lo que hay pero no se guarda: la próxima vez se vuelve a pedir entero
          if (sums.every(Boolean)) mzDestCache[ymd] = cached;
        }
        if (mzTab !== 'dest' || mzDestYmd !== ymd || !box()) return;
        if (!cached.games) { box().innerHTML = mzVacio('No hay partidos terminados en esta fecha. Prueba con otro día con ◀ ▶.'); return; }
        if (!cached.items.length) { box().innerHTML = mzVacio(`${cached.games} partidos, pero ninguna actuación pasó los umbrales (triple-doble, 30+ puntos, etc.).`); return; }
        mzLoadDest._re = 0;
        mzDestItems = cached.items.slice(0, 12);
        box().innerHTML = mzDestItems.map((h, i) => mzDestCard(h, i)).join('');
      } catch (e) {
        console.warn('Destacados:', e);
        if (!mzLoadDest._re) { mzLoadDest._re = 1; setTimeout(() => { if (mzTab === 'dest' && mzDestYmd === ymd) mzLoadDest(ymd); }, 2000); return; }   // v302: un reintento solo
        mzLoadDest._re = 0;
        mzErrMide('no cargó: partidos del panel · ' + String((e && e.message) || e || '').slice(0, 40));
        if (box()) box().innerHTML = mzErrHtml('los partidos', 'mzRetryHub()', mzSugAviso((MZ_SUG_TAB[mzTab] || 'Centro') + ': no cargó'));
      }
    }
    function mzDestCard(h, i) {
      const p = h.p, t = h.team;
      const style = `--tc:${t.color};--tc2:${bxMix(t.color, '#000000', 0.45)};--tca:${bxRgba(t.color, 0.2)}`;
      const flags = h.flags.map(([l, c]) => `<span class="mz-flag ${c}">${l}</span>`).join('');
      const opAbbr = h.opp.team?.abbreviation || '';
      const res = `${h.won ? 'ganó' : 'perdió'} ${h.myScore}-${h.opScore} ${h.won ? 'a' : 'con'} ${opAbbr}${/OT/i.test(h.detail) ? ' (T.E.)' : ''}`;
      const [fn, ln] = mlSplit(p.fullName), tm = mzTeam(t.abbr || '');
      return `
        <div class="mz-card mzd${mzdExtra(p) ? ' x4' : ''}" style="${mzTc(t.abbr)}">
          ${tm ? `<img class="mzd-wm" src="${mzLgUrl(bxEsc(tm[3]), 300)}" loading="lazy" alt="" onerror="this.remove()">` : ''}
          <div class="mzd-top">
            <div class="mzd-ph"><span>${bxEsc(bxInitials(p.fullName))}</span>${p.photo ? `<img src="${bxEsc(p.photo)}" alt="" loading="lazy" onload="if(this.previousElementSibling)this.previousElementSibling.remove()" onerror="this.remove()">` : ''}</div>
            <div class="mzd-nm"><small>${bxEsc(fn)}</small><b class="${(ln || fn).length > 12 ? ((ln || fn).includes('-') ? 'l1' : 'l0') : (ln || fn).length > 9 ? 'l2' : (ln || fn).length > 6 ? 'l3' : ''}">${bxEsc(ln || fn)}</b><em>${tm ? mzTeamLogo(tm, '') : ''}<span class="mz-ab">${bxEsc(t.abbr)}</span></em></div>
            <div class="mzd-st"><div><b>${p.pts}</b><span>PTS</span></div><div><b>${p.reb}</b><span>REB</span></div><div><b>${p.ast}</b><span>AST</span></div>${mzdExtra(p)}</div>
          </div>
          <div class="mzd-res${h.won ? ' w' : ''}">${bxEsc(res.charAt(0).toUpperCase() + res.slice(1))}</div>
          ${mzdLine(p)}
          <div class="mz-flags">${flags}</div>
          <div class="mz-actions">
            <button type="button" class="g" onclick="mzMakeCard(${i})">Crear tarjeta</button>
          </div>
        </div>`;
    }
    // Robos, bloqueos y triples destacados: casilla extra grande en dorado
    function mzdExtra(p) {
      const ex = [];
      if (p.tp && p.tp[0] >= 6) ex.push([p.tp[0], '3PM']);
      if (p.stl >= 4) ex.push([p.stl, 'ROB']);
      if (p.blk >= 4) ex.push([p.blk, 'BLQ']);
      return ex.slice(0, 2).map(([v, l]) => `<div class="hot"><b>${v}</b><span>${l}</span></div>`).join('');
    }
    // Línea completa para todos: tiros, triples, robos y bloqueos (dorado si es destacado)
    function mzdLine(p) {
      const pr = (x) => (x ? `${x[0]}/${x[1]}` : '–');
      const it = (l, v, hot) => `<span${hot ? ' class="hot"' : ''}><i>${l}</i>${v}</span>`;
      return `<div class="mzd-ln">${it('TC', pr(p.fg))}${it('3P', pr(p.tp), p.tp && p.tp[0] >= 6)}${it('ROB', p.stl, p.stl >= 4)}${it('BLQ', p.blk, p.blk >= 4)}${it('MIN', p.min)}</div>`;
    }
    function mzMakeCard(i) {
      const h = mzDestItems[i];
      if (!h) return;
      closeManzanaHub();
      selectPlayerFromBoxscore(h.p.id, String(h.p.fullName).replace(/'/g, ''));
      setTimeout(() => document.getElementById('stat-card-capture')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 700);
    }

    /* ---------------- 2. LESIONADOS ---------------- */
    const MZ_INJ_ES = { Knee: 'Rodilla', Ankle: 'Tobillo', Hamstring: 'Isquiotibial', Back: 'Espalda', Calf: 'Pantorrilla', Foot: 'Pie', Hip: 'Cadera', Shoulder: 'Hombro', Wrist: 'Muñeca', Hand: 'Mano', Thumb: 'Pulgar', Finger: 'Dedo', Groin: 'Ingle', Quad: 'Cuádriceps', Quadriceps: 'Cuádriceps', Illness: 'Enfermedad', Concussion: 'Conmoción', Rest: 'Descanso', Achilles: 'Aquiles', Toe: 'Dedo del pie', Elbow: 'Codo', Neck: 'Cuello', Rib: 'Costilla', Eye: 'Ojo', Thigh: 'Muslo', Shin: 'Espinilla', Leg: 'Pierna', Head: 'Cabeza', Personal: 'Personal', Suspension: 'Suspensión', Heel: 'Talón', Abdomen: 'Abdomen', Hernia: 'Hernia', Surgery: 'Cirugía', Fracture: 'Fractura', Sprain: 'Esguince', Strain: 'Distensión', Soreness: 'Molestia', Injury: 'Lesión', Management: 'Manejo de carga' };
    const MZ_STATUS = { out: ['Baja', 'r', 0], doubtful: ['Dudoso', 'o', 1], questionable: ['En duda', 'y', 2], 'day-to-day': ['Día a día', 'y', 3], probable: ['Probable', 'g', 4] };
    function mzInjEs(txt) {
      let out = String(txt || '');
      Object.keys(MZ_INJ_ES).forEach((k) => { out = out.replace(new RegExp(`\\b${k}\\b`, 'gi'), MZ_INJ_ES[k]); });
      return out;
    }
    function mzParseInjuries(json) {
      const teams = [];
      (json?.injuries || []).forEach((t) => {
        const list = (t.injuries || []).map((i) => {
          const d = i.details || {};
          const base = d.location || d.type || '';
          return {
            name: i.athlete?.displayName || i.athlete?.fullName || '',
            status: String(i.status || i.type?.description || ''),
            part: base,
            detail: d.detail && d.detail !== base ? d.detail : '',
            side: /^(left|right)$/i.test(d.side || '') ? d.side : '',
            ret: d.returnDate || '',
            date: i.date || '',
          };
        }).filter((x) => x.name);
        if (list.length) teams.push({ name: t.displayName || t.team?.displayName || '', list });
      });
      return teams;
    }
    // Interruptor de fuente (arriba de Lesionados): noticias del canal de Telegram o parte completo de ESPN
    function mzInjToggle() {
      return `<div class="mz-seg mz-src"><button type="button" class="${mzInjSrc === 'canal' ? 'on' : ''}" onclick="mzSetInjSrc('canal')"><i class="ph ph-megaphone" aria-hidden="true"></i> Noticias del canal</button><button type="button" class="${mzInjSrc === 'espn' ? 'on' : ''}" onclick="mzSetInjSrc('espn')"><i class="ph ph-clipboard-text" aria-hidden="true"></i> Parte completo</button></div>`;
    }
    function mzSetInjSrc(s) {
      mzInjSrc = s;
      const b = document.getElementById('mz-inj');
      const body = b && b.parentElement;
      if (body) mzRenderInj(body);
    }
    function mzRenderInjEspn(body) {
      body.innerHTML = `<div id="mz-inj" class="mz-list">${mzInjToggle()}${mzSk('Cargando el parte de lesiones desde ESPN…')}</div>`;
      mzLoadInj();
    }
    async function mzLoadInj() {
      const box = () => document.getElementById('mz-inj');
      try {
        if (!mzInjCache || Date.now() - mzInjCache.t > 600000) {
          const r = await fetch(`${MZ_API}/injuries`);
          if (!r.ok) throw new Error('injuries ' + r.status);
          const teams = mzParseInjuries(await r.json());
          if (!teams.length) throw new Error('sin datos');
          mzInjCache = { t: Date.now(), teams };
        }
        await mzLoadToday();
        if (mzTab !== 'inj' || !box()) return;
        mzDrawInj();
      } catch (e) {
        console.warn('Lesionados:', e);
        mzErrMide('no cargó: lesiones');
        if (mzTab === 'inj' && box()) box().innerHTML = `${mzInjToggle()}${mzErrHtml('el parte de lesiones', 'mzInjRefresh()', `<a class="mz-link" href="${MZ_CH_LINK}" target="_blank" rel="noopener">Mira el canal de Telegram con los reportes en vivo</a>`)}`;
      }
    }
    function mzInjRefresh() {
      mzInjCache = null;
      const b = document.getElementById('mz-inj');
      if (b) b.innerHTML = `${mzInjToggle()}${mzSk('Actualizando…', 4)}`;
      mzLoadInj();
    }
    function mzSetInjAll(v) { mzInjAll = v; mzDrawInj(); }
    function mzSetInjStatus(f) { mzInjStatus = f; mzDrawInj(); }
    function mzInjSearch(v) {
      mzInjQ = v;
      const l = document.getElementById('mz-inj-list');
      if (l) l.innerHTML = mzInjListHTML();
    }
    const MZ_INJ_FILTERS = [['all', 'Todos'], ['r', 'Bajas'], ['o', 'Dudosos'], ['y', 'En duda'], ['g', 'Probables']];
    const mzInjCls = (s) => (MZ_STATUS[String(s).toLowerCase()] || [0, 'y', 9])[1];
    const mzInjRank = (s) => (MZ_STATUS[String(s).toLowerCase()] || [0, 0, 9])[2];
    const mzInjSide = (s) => (/^left$/i.test(s) ? ' izq.' : /^right$/i.test(s) ? ' der.' : '');
    function mzInjPartEs(i) {
      const base = mzInjEs(i.part);
      return `${base}${base ? mzInjSide(i.side) : ''}${i.detail ? ` (${mzInjEs(i.detail)})` : ''}`.trim();
    }
    // Partidos de HOY (independiente del día que esté mostrando el marcador principal)
    let mzToday = null; // { t, events }
    async function mzLoadToday() {
      if (mzToday && Date.now() - mzToday.t < 300000) return mzToday.events;
      try {
        // Jornada NBA = fecha de Nueva York 4 h atrás: de madrugada sigue la de anoche (partidos en curso) y en la mañana ya es la de hoy
        const jor = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(Date.now() - 4 * 36e5)).replace(/-/g, '');
        const cb = Math.floor(Date.now() / 300000);
        const r = await fetch(`${MZ_API}/scoreboard?dates=${jor}&_cb=${cb}`);
        let d = r.ok ? await r.json() : null;
        // v291: si ya pasó la medianoche de Nueva York y todos los partidos de anoche terminaron, la jornada es la de hoy
        // (antes, hasta las 4:00 de NY seguía mostrando anoche: a las 3:30 de Chile «Partidos de hoy» no coincidía con la portada)
        const hoyNY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date()).replace(/-/g, '');
        if (hoyNY !== jor && d && Array.isArray(d.events) && d.events.length && d.events.every((e) => e.status?.type?.state === 'post')) {
          try { const r2 = await fetch(`${MZ_API}/scoreboard?dates=${hoyNY}&_cb=${cb}`); const d2 = r2.ok ? await r2.json() : null; if (d2 && Array.isArray(d2.events) && d2.events.length) d = d2; } catch (e) { /* se queda con anoche */ }
        }
        if (d && Array.isArray(d.events) && d.events.length) { mzToday = { t: Date.now(), events: d.events }; return d.events; }
      } catch (e) { /* sin red: se usa el marcador de la página */ }
      return mzToday ? mzToday.events : null;
    }
    const mzTodayEvents = () => (mzToday && mzToday.events) || lastScoreboardEvents || [];
    // Equipos del parte, según el alcance elegido (juegan hoy / toda la liga)
    function mzInjScope() {
      const playing = new Set();
      mzTodayEvents().forEach((ev) => (ev.competitions?.[0]?.competitors || []).forEach((c) => {
        const tm = mzTeam(c.team?.abbreviation) || mzTeam(c.team?.displayName);
        if (tm) playing.add(tm[0]);
      }));
      const hasToday = playing.size > 0;
      const onlyToday = hasToday && !mzInjAll;
      let teams = mzInjCache.teams.map((t) => ({ ...t, tm: mzTeam(t.name) }));
      if (onlyToday) teams = teams.filter((t) => t.tm && playing.has(t.tm[0]));
      teams.sort((a, b) => (a.tm ? a.tm[1] : a.name).localeCompare(b.tm ? b.tm[1] : b.name));
      return { teams, hasToday, onlyToday };
    }
    let mzInjShown = [];
    function mzInjListHTML() {
      const { teams } = mzInjScope();
      const q = nbaNorm(mzInjQ);
      const out = [];
      teams.forEach((t) => {
        const tname = nbaNorm(t.name);
        const list = t.list
          .filter((i) => mzInjStatus === 'all' || mzInjCls(i.status) === mzInjStatus)
          .filter((i) => !q || nbaNorm(i.name).includes(q) || tname.includes(q))
          .sort((a, b) => mzInjRank(a.status) - mzInjRank(b.status) || a.name.localeCompare(b.name));
        if (list.length) out.push({ t, list });
      });
      mzInjShown = out;
      if (!out.length) return mzVacio('Nada para mostrar con este filtro.');
      return out.map(({ t, list }, idx) => {
        const rows = list.map((i) => {
          const st = MZ_STATUS[String(i.status).toLowerCase()] || [mzInjEs(i.status) || '—', 'y', 9];
          let ret = '';
          const d = i.ret ? new Date(i.ret) : null;
          if (d && !isNaN(d.getTime())) ret = `regreso estimado ${d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', timeZone: 'UTC' })}`;
          const subTx = [mzInjPartEs(i), ret].filter(Boolean).join(', '), ago = i.date ? mzAgo(i.date) : '';
          return `<div class="mz-ir"><span class="mz-st ${st[1]}">${bxEsc(st[0])}</span><b>${bxEsc(i.name)}</b>${subTx || ago ? `<small class="mz-sb">${bxEsc(subTx)}${ago ? `<i class="mz-ago">${bxEsc(ago)}</i>` : ''}</small>` : ''}</div>`;
        }).join('');
        const title = t.tm ? t.tm[1] : t.name;
        const hc = t.tm ? ` mzx-tc" style="${mzTc(t.tm[2].split(' ')[0])}` : '';
        return `<div class="mz-card"><div class="mz-th${hc}">${t.tm ? `<img class="mzx-wm" src="${mzLgUrl(bxEsc(t.tm[3]), 200)}" loading="lazy" alt="" onerror="this.remove()">` : ''}${mzTeamLogo(t.tm, '')}<b>${bxEsc(title)}</b><span class="mz-qt">${list.length}</span><button type="button" class="mz-mini" onclick="mzCopyInj(${idx},this)" aria-label="Copiar lesionados de ${bxEsc(title)}">Copiar</button></div>${rows}</div>`;
      }).join('');
    }
    // Copia el parte de un equipo en español, listo para pegar en X o Telegram
    function mzCopyInj(idx, btn) {
      const g = mzInjShown[idx];
      if (!g) return;
      const names = { r: '🔴 Baja', o: '🟠 Dudoso', y: '🟡 En duda / Día a día', g: '🟢 Probable' };
      const lines = [`🚑 Lesionados ${g.t.tm ? g.t.tm[1] : g.t.name}`];
      ['r', 'o', 'y', 'g'].forEach((c) => {
        const arr = g.list.filter((i) => mzInjCls(i.status) === c).map((i) => { const p = mzInjPartEs(i); return p ? `${i.name} (${p.toLowerCase()})` : i.name; });
        if (arr.length) lines.push(`${names[c]}: ${arr.join(', ')}`);
      });
      const text = lines.join('\n');
      const done = () => { if (btn) { const o = btn.textContent; btn.textContent = '¡Copiado!'; setTimeout(() => { btn.textContent = o; }, 1500); } };
      const fallback = () => {
        const ta = document.createElement('textarea');
        ta.value = text; ta.style.cssText = 'position:fixed;opacity:0;top:0;left:0'; document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (_) { /* sin portapapeles */ }
        ta.remove();
      };
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
      else fallback();
    }
    function mzDrawInj() {
      const box = document.getElementById('mz-inj');
      if (!box || !mzInjCache) return;
      const { teams, hasToday, onlyToday } = mzInjScope();
      const all = teams.flatMap((t) => t.list);
      const cnt = (f) => (f === 'all' ? all.length : all.filter((i) => mzInjCls(i.status) === f).length);
      const chips = MZ_INJ_FILTERS.map(([k, l]) => `<button type="button" class="${k === mzInjStatus ? 'on' : ''}" onclick="mzSetInjStatus('${k}')">${l} <i>${cnt(k)}</i></button>`).join('');
      const seg = hasToday ? `<div class="mz-seg"><button type="button" class="${onlyToday ? 'on' : ''}" onclick="mzSetInjAll(false)">Equipos que juegan hoy</button><button type="button" class="${!onlyToday ? 'on' : ''}" onclick="mzSetInjAll(true)">Toda la liga</button></div>` : '';
      const upd = mzAgo(new Date(mzInjCache.t).toISOString());
      box.innerHTML = `${mzInjToggle()}
        <div class="mz-chips">${chips}</div>${MZ_ST_LEG}
        ${seg}
        <input type="search" class="mz-search" placeholder="Buscar jugador o equipo…" value="${bxEsc(mzInjQ)}" oninput="mzInjSearch(this.value)" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="search">
        <p class="mz-hint">${all.length} jugadores en el parte de ESPN${onlyToday ? ' (equipos con partido hoy)' : ''} · actualizado ${bxEsc(upd)} <button type="button" class="mz-mini" onclick="mzInjRefresh()">↻ Actualizar</button></p>
        <div id="mz-inj-list">${mzInjListHTML()}</div>
        <a class="mz-btn" href="${MZ_CH_LINK}" target="_blank" rel="noopener">Seguir los reportes en Telegram</a>`;
    }


    /* ---------------- 2b. LESIONADOS · lector del canal de Telegram ---------------- */
    const MZ_CH_URL = 'https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-datos/main/lesiones.json';
    const MZ_CH_LINK = 'https://t.me/manzana_nba_reportinjury';
    // [clave, apodo corto, abreviaturas conocidas (ESPN y NBA.com), logo ESPN]
    const MZ_TEAMS = [
      ['hawks', 'Hawks', 'ATL', 'atl'], ['celtics', 'Celtics', 'BOS', 'bos'], ['nets', 'Nets', 'BKN', 'bkn'], ['hornets', 'Hornets', 'CHA', 'cha'],
      ['bulls', 'Bulls', 'CHI', 'chi'], ['cavaliers', 'Cavaliers', 'CLE', 'cle'], ['mavericks', 'Mavericks', 'DAL', 'dal'], ['nuggets', 'Nuggets', 'DEN', 'den'],
      ['pistons', 'Pistons', 'DET', 'det'], ['warriors', 'Warriors', 'GS GSW', 'gs'], ['rockets', 'Rockets', 'HOU', 'hou'], ['pacers', 'Pacers', 'IND', 'ind'],
      ['clippers', 'Clippers', 'LAC', 'lac'], ['lakers', 'Lakers', 'LAL', 'lal'], ['grizzlies', 'Grizzlies', 'MEM', 'mem'], ['heat', 'Heat', 'MIA', 'mia'],
      ['bucks', 'Bucks', 'MIL', 'mil'], ['timberwolves', 'Timberwolves', 'MIN', 'min'], ['pelicans', 'Pelicans', 'NO NOP', 'no'], ['knicks', 'Knicks', 'NY NYK', 'ny'],
      ['thunder', 'Thunder', 'OKC', 'okc'], ['magic', 'Magic', 'ORL', 'orl'], ['76ers', '76ers', 'PHI', 'phi'], ['suns', 'Suns', 'PHX PHO', 'phx'],
      ['blazers', 'Trail Blazers', 'POR', 'por'], ['kings', 'Kings', 'SAC', 'sac'], ['spurs', 'Spurs', 'SA SAS', 'sa'], ['raptors', 'Raptors', 'TOR', 'tor'],
      ['jazz', 'Jazz', 'UTAH UTA', 'utah'], ['wizards', 'Wizards', 'WSH WAS', 'wsh']];
    const MZ_TEAM_ALIAS = { mavs: 'mavericks', wolves: 'timberwolves', cavs: 'cavaliers', 'trail': 'blazers', trailblazers: 'blazers', blazers: 'blazers' };
    MZ_TEAM_ALIAS.sixers = '76ers';
    const MZ_TEAM_BY = {};
    MZ_TEAMS.forEach((t) => {
      MZ_TEAM_BY[t[0]] = t;
      t[2].split(' ').forEach((a) => { MZ_TEAM_BY[a.toLowerCase()] = t; });
    });
    function mzTeam(x) {
      const k = nbaNorm(x).replace(/\s+/g, '');
      if (!k) return null;
      if (MZ_TEAM_BY[k]) return MZ_TEAM_BY[k];
      if (MZ_TEAM_ALIAS[k]) return MZ_TEAM_BY[MZ_TEAM_ALIAS[k]] || null;
      const w = nbaNorm(x).split(' ');
      const last = w[w.length - 1];
      return MZ_TEAM_BY[last] || (MZ_TEAM_ALIAS[last] && MZ_TEAM_BY[MZ_TEAM_ALIAS[last]]) || null;
    }
    /* ---------------- MIS EQUIPOS (favoritos guardados solo en este teléfono) ---------------- */
    const MZ_FAV_KEY = 'manzana_favs_v1', MZ_FAV_MAX = 10;
    function mzFavGet() { try { const f = JSON.parse(localStorage.getItem(MZ_FAV_KEY) || '[]'); return Array.isArray(f) ? f.filter((t) => t && t.k) : []; } catch (e) { return []; } }
    function mzFavSet(f) { try { localStorage.setItem(MZ_FAV_KEY, JSON.stringify(f)); } catch (e) { /* modo privado: no se guarda */ } }
    /* ---------------- AVISOS DE TUS EQUIPOS (notificaciones web, fase 2: suscribir y guardar equipos) ---------------- */
    const MZ_VAPID = 'BM0Yy0HbzaP8ooDvphew1-pG2eCXVu8cdaUd6aZ43XsK8DRblx_enbJLmo6VNmpcQZa-0zD-asDT2I-DG5HmtE8';
    const MZ_PUSH_API = /(^|\.)manzanabasket\.com$/.test(location.hostname) ? '' : 'https://manzanabasket.com';   // la copia de prueba usa el servicio oficial
    let mzPushMsg = '', mzPushBusy = false, mzPushT = 0;
    function mzPushOk() { return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window; }
    function mzPushPost(ruta, cuerpo) {
      return fetch(MZ_PUSH_API + '/api/push/' + ruta, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(9000) })
        .then((r) => r.ok, () => false);
    }
    async function mzPushSub() {
      if (!mzPushOk()) return null;
      try { const reg = await navigator.serviceWorker.getRegistration(); return reg ? await reg.pushManager.getSubscription() : null; } catch (e) { return null; }
    }
    async function mzPushSync(sub) {
      const j = sub.toJSON();
      return mzPushPost('suscribir', { sub: { endpoint: j.endpoint, keys: j.keys }, equipos: mzFavGet().map((t) => t.k) });
    }
    // Al cambiar tus equipos, el servicio se entera (con una pausa por si tocas varios seguidos)
    function mzPushSyncSoon() {
      if (!mzPushOk() || Notification.permission !== 'granted') return;
      clearTimeout(mzPushT);
      mzPushT = setTimeout(async () => { const sub = await mzPushSub(); if (sub) mzPushSync(sub); }, 1200);
    }
    function mzPushHtml() {
      setTimeout(mzPushPaint, 0);
      return '<div class="mzpush" id="mzpush"></div>';
    }
    async function mzPushPaint() {
      const el = document.getElementById('mzpush'); if (!el) return;
      let h;
      if (!mzPushOk()) {
        const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
        h = ios ? '<p>🔔 Avisos de tus equipos: en iPhone, instala la página en la pantalla de inicio (Compartir → Agregar a inicio) y vuelve a abrir esta ventana.</p>' : '<p>🔔 Este navegador no permite avisos. Prueba con Chrome en Android.</p>';
      } else if (Notification.permission === 'denied') {
        h = '<p>🔔 Los avisos están bloqueados en este navegador. Actívalos en los permisos del sitio y vuelve a intentar.</p>';
      } else {
        const sub = Notification.permission === 'granted' ? await mzPushSub() : null;
        h = sub
          ? '<b><i class="ph ph-bell" aria-hidden="true"></i> Avisos activados</b><p>Quedan guardados tus equipos para avisarte. Se pueden quitar cuando quieras.</p><button type="button" class="mzpush-b off" onclick="mzPushOff()">Desactivar avisos</button>'
          : '<b><i class="ph ph-bell" aria-hidden="true"></i> Avisos de tus equipos</b><p>Activa los avisos para recibir en este teléfono lo que pase con tus equipos. Solo se guarda tu lista de equipos, sin cuenta ni datos personales.</p><button type="button" class="mzpush-b" onclick="mzPushOn()">Activar avisos</button>';
      }
      if (mzPushMsg) h += '<p class="mzpush-m">' + bxEsc(mzPushMsg) + '</p>';
      el.innerHTML = h;
      el.querySelectorAll('button').forEach((b) => { b.disabled = mzPushBusy; });
    }
    function mzPushU8(b64) { const p = '='.repeat((4 - b64.length % 4) % 4), r = atob((b64 + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); }
    async function mzPushOn() {
      if (mzPushBusy || !mzPushOk()) return;
      if (!mzFavGet().length) { mzPushMsg = 'Primero elige al menos un equipo abajo.'; mzPushPaint(); return; }
      mzPushBusy = true; mzPushMsg = ''; mzPushPaint();
      try {
        const perm = await Notification.requestPermission();
        if (perm !== 'granted') { mzPushMsg = perm === 'denied' ? 'No diste permiso, así que no se activaron.' : ''; return; }
        const reg = await navigator.serviceWorker.ready;
        const sub = (await reg.pushManager.getSubscription()) || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: mzPushU8(MZ_VAPID) });
        if (!(await mzPushSync(sub))) { mzPushMsg = 'No se pudieron guardar tus equipos. Intenta de nuevo en un rato.'; try { await sub.unsubscribe(); } catch (e) { /* ya estaba */ } }
      } catch (e) { mzPushMsg = 'No se pudieron activar los avisos en este navegador.'; }
      finally { mzPushBusy = false; mzPushPaint(); }
    }
    async function mzPushOff() {
      if (mzPushBusy) return;
      mzPushBusy = true; mzPushMsg = ''; mzPushPaint();
      try {
        const sub = await mzPushSub();
        if (sub) { await mzPushPost('baja', { endpoint: sub.endpoint }); await sub.unsubscribe(); }
        mzPushMsg = 'Avisos desactivados.';
      } catch (e) { mzPushMsg = 'No se pudieron desactivar. Intenta de nuevo.'; }
      finally { mzPushBusy = false; mzPushPaint(); }
    }
    // v202: invitar a activar los avisos: franja en Inicio (#mzpush-ask, se muestra desde index.html) y ventana
    // al terminar de elegir equipos. Una sola vez: si activa o dice «Ahora no»/✕, no vuelve a salir (mz_push_ask).
    const MZ_ASK_KEY = 'mz_push_ask';
    function mzAskPuede() {
      try { if (localStorage.getItem(MZ_ASK_KEY)) return false; } catch (e) { return false; }
      return mzPushOk() && Notification.permission === 'default' && mzFavGet().length > 0;
    }
    function mzAskNombres() { const f = mzFavGet(); return f.length <= 2 ? f.map((t) => (MZ_TEAM_BY[t.k] && MZ_TEAM_BY[t.k][1]) || t.ab).join(' y ') : `tus ${f.length} equipos`; }
    function mzAskDone(v) {
      try { localStorage.setItem(MZ_ASK_KEY, v); } catch (e) { /* modo privado */ }
      const a = document.getElementById('mzpush-ask'); if (a) a.hidden = true;
      const s = document.getElementById('mzask'); if (s) s.hidden = true;
    }
    // Actualiza la franja de Inicio (al cambiar equipos o permisos)
    function mzAskPintar() {
      const a = document.getElementById('mzpush-ask'); if (!a) return;
      const ok = mzAskPuede();
      if (ok) { const t = document.getElementById('mzpa-t'); if (t) t.textContent = 'Avisos de ' + mzAskNombres(); }
      a.hidden = !ok;
    }
    // Activa con la misma función del botón de Mis equipos. msg: dónde mostrar un error (opcional)
    async function mzAskActivar(btn, msg) {
      if (mzPushBusy) return false;
      const txt = btn ? btn.textContent : '';
      if (btn) { btn.disabled = true; btn.textContent = 'Activando…'; }
      const pr = mzPushOn();   // se llama sin esperar antes: el permiso del navegador necesita venir del toque
      await pr;
      const ok = Notification.permission === 'granted' && !!(await mzPushSub());
      if (ok) { mzAskDone('ok'); try { mzBellPaint(); } catch (e) { /* nada */ } return true; }
      if (Notification.permission === 'denied') mzAskDone('no');
      if (btn) { btn.disabled = false; btn.textContent = txt; }
      if (msg && mzPushMsg) msg.textContent = mzPushMsg;
      return false;
    }
    /* ---------- v254: SUGERENCIAS (ideas y errores de los usuarios → Telegram de Manzana NBA, worker/sugerencias.js) ---------- */
    const MZ_SUG_API = (/(^|\.)manzanabasket\.com$/.test(location.hostname) ? '' : 'https://manzanabasket.com') + '/api/sugerencia';
    const MZ_SUG_TAB = { dest: 'Destacados', inj: 'Lesiones', lead: 'Líderes', cmp: 'Comparar', fav: 'Mis equipos' };
    let mzSugPrev = null;
    const mzSugEsc = (e) => { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); mzSugCerrar(); } };
    function mzSugSeccion() {
      try {
        const bx = document.getElementById('boxscore-modal');
        if (bx && !bx.classList.contains('hidden') && currentBoxscoreEventId) return 'Partido ' + currentBoxscoreEventId;
        const ov = document.getElementById('mz-overlay');
        if (ov && ov.classList.contains('open')) return MZ_SUG_TAB[mzTab] || 'Centro';
        const j = new URLSearchParams(location.search).get('j');
        if (j) return 'Jugador ' + j.replace(/^\d+-?/, '').replace(/-/g, ' ').slice(0, 40);
      } catch (e) { /* sin sección */ }
      return 'Inicio';
    }
    function mzSugCerrar() {
      const o = document.getElementById('mzsg'); if (!o || o.hidden) return;
      o.hidden = true; document.documentElement.style.overflow = ''; document.removeEventListener('keydown', mzSugEsc, true);
      if (mzSugPrev && mzSugPrev.focus) { try { mzSugPrev.focus({ preventScroll: true }); } catch (e) { /* nada */ } }
    }
    // tipo: 'idea' | 'error' | 'otro'; sec: dónde estaba (si viene de un error, ya va marcado)
    function mzSugAbrir(tipo, sec) {
      mzSugPrev = document.activeElement;
      const seccion = sec || mzSugSeccion();
      let o = document.getElementById('mzsg');
      if (!o) {
        o = document.createElement('div'); o.id = 'mzsg'; o.className = 'mzask'; o.hidden = true;
        o.addEventListener('click', (e) => { if (e.target === o) mzSugCerrar(); });
        document.body.appendChild(o);
      }
      const F = '<div class="mzask-f" aria-hidden="true"><i style="background:#E5484D"></i><i style="background:#F59E1B"></i><i style="background:#F2C94C"></i><i style="background:#2FB86B"></i></div>';
      const t0 = ['idea', 'error', 'otro'].includes(tipo) ? tipo : 'idea';
      o.innerHTML = `<div class="mzask-s mzsg-s" role="dialog" aria-modal="true" aria-labelledby="mzsg-h">${F}
        <form novalidate>
        <h3 id="mzsg-h">Tu sugerencia</h3>
        <p>Una idea, algo que no funciona o lo que quieras contarnos.</p>
        <div class="tp" role="radiogroup" aria-label="Tipo de mensaje">${[['idea', '💡 Idea'], ['error', '🐞 Error'], ['otro', '💬 Otro']].map(([k, t]) => `<button type="button" role="radio" data-t="${k}" aria-checked="${k === t0}" class="${k === t0 ? 'on' : ''}">${t}</button>`).join('')}</div>
        <textarea name="texto" aria-label="Tu mensaje" maxlength="600" placeholder="${t0 === 'error' ? 'Cuéntanos qué pasó: qué tocaste y qué salió en pantalla…' : 'Por ejemplo: me gustaría ver los récords de cada jugador contra un equipo…'}"></textarea>
        <div class="cnt" aria-hidden="true">0 / 600</div>
        <input type="text" name="contacto" maxlength="80" autocomplete="off" aria-label="Tu contacto (opcional)" placeholder="Tu Instagram, X o correo (opcional)">
        <input type="text" name="web" class="mzsg-hp" tabindex="-1" autocomplete="off" aria-hidden="true">
        <p class="nt">Se envía junto con la versión del sitio, la sección donde estás, si usas celular o computador y tu zona horaria, para ubicar errores, y el número al azar de este teléfono, para que veas aquí nuestra respuesta. Nada más.</p>
        <button type="submit" class="si">Enviar</button><button type="button" class="no">Cancelar</button>
        <p class="m" aria-live="polite"></p>
        </form></div>`;
      const fm = o.querySelector('form'), ta = fm.querySelector('textarea'), cnt = fm.querySelector('.cnt'), msg = fm.querySelector('.m'), si = fm.querySelector('.si');
      let tipoSel = t0;
      fm.querySelectorAll('.tp button').forEach((b) => { b.onclick = () => { tipoSel = b.dataset.t; fm.querySelectorAll('.tp button').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', String(on)); }); }; });
      ta.oninput = () => { cnt.textContent = `${ta.value.length} / 600`; msg.textContent = ''; msg.classList.remove('err'); };
      fm.querySelector('.no').onclick = mzSugCerrar;
      fm.onsubmit = async (e) => {
        e.preventDefault();
        const texto = ta.value.trim();
        if (texto.length < 3) { msg.textContent = 'Escribe tu mensaje antes de enviar.'; msg.classList.add('err'); ta.focus(); return; }
        si.disabled = true; si.textContent = 'Enviando…'; msg.textContent = ''; msg.classList.remove('err');
        const ctx = { v: (document.getElementById('app-ver') || {}).textContent || '', sec: seccion, disp: matchMedia('(pointer: coarse)').matches || innerWidth < 760 ? 'cel' : 'pc', tz: (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (x) { return ''; } })() };
        let err = 'No pudimos enviarlo ahora. Revisa tu conexión e inténtalo de nuevo en un momento.';
        try {
          const ctrl = new AbortController(), tm = setTimeout(() => ctrl.abort(), 12000);
          const r = await fetch(MZ_SUG_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tipo: tipoSel, texto, contacto: fm.contacto.value.trim(), web: fm.web.value, ctx, disp: mzDisp() }), signal: ctrl.signal });
          clearTimeout(tm);
          const j = await r.json().catch(() => ({}));
          if (r.ok && j.ok) {
            if (j.cod) mzRpGuardar(j.cod);   // v296: para mostrarle aquí la respuesta de Manzana NBA
            o.querySelector('.mzask-s').innerHTML = `${F}<div class="mzsg-ok"><div class="ck" aria-hidden="true">✓</div><h3 id="mzsg-h" tabindex="-1">¡Gracias! Llegó tu mensaje</h3><p>Lo vamos a leer. ${j.cod ? 'Si te respondemos, lo verás aquí mismo cuando vuelvas a abrir la página.' : 'Si dejaste contacto y hace falta, te respondemos por ahí.'}</p></div><button type="button" class="si">Listo</button>`;
            o.querySelector('.si').onclick = mzSugCerrar; o.querySelector('h3').focus();
            return;
          }
          if (r.status === 429) err = 'Ya enviaste varios mensajes en la última hora. Inténtalo de nuevo más tarde.';
        } catch (x) { /* sin conexión o sin respuesta */ }
        si.disabled = false; si.textContent = 'Enviar'; msg.textContent = err; msg.classList.add('err');
      };
      o.hidden = false; document.documentElement.style.overflow = 'hidden'; document.addEventListener('keydown', mzSugEsc, true);
      setTimeout(() => ta.focus({ preventScroll: true }), 60);
    }
    // Enlace «Avisar del error» para los mensajes de error (abre Sugerencias ya marcado como error)
    /* ---------- v296: RESPUESTAS de Manzana NBA a las sugerencias (worker/sugerencias.js) ----------
     * Al enviar, el servidor devuelve un código (#A7K2) que queda en este teléfono. Solo si hay códigos guardados
     * la página pregunta (como máximo cada 20 min) si ya hay respuesta, y la muestra en una tarjeta flotante. */
    const MZ_RP_API = (/(^|\.)manzanabasket\.com$/.test(location.hostname) ? '' : 'https://manzanabasket.com') + '/api/respuesta';
    const mzRpLeer = () => { try { const x = JSON.parse(localStorage.getItem('mzSugCods') || '[]'); return Array.isArray(x) ? x.filter((c) => c && /^[A-HJ-NP-Z2-9]{4}$/.test(c.c) && Date.now() - c.t < 60 * 864e5) : []; } catch (e) { return []; } };
    const mzRpEscribir = (x) => { try { if (x.length) localStorage.setItem('mzSugCods', JSON.stringify(x.slice(-10))); else localStorage.removeItem('mzSugCods'); } catch (e) { /* sin almacenamiento */ } };
    function mzRpGuardar(cod) { const x = mzRpLeer().filter((c) => c.c !== cod); x.push({ c: cod, t: Date.now() }); mzRpEscribir(x); try { localStorage.removeItem('mzRpVisto'); } catch (e) { /* ok */ } }
    function mzRpMostrar(r) {
      if (!r || document.getElementById('mz-rp')) return;
      const el = document.createElement('div');
      el.id = 'mz-rp'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-labelledby', 'mz-rp-h');
      const tipo = r.tipo === 'error' ? 'tu aviso de error' : r.tipo === 'otro' ? 'tu mensaje' : 'tu idea';
      el.innerHTML = `<i class="mz-rp-f" aria-hidden="true"></i>
        <div class="mz-rp-c"><b id="mz-rp-h">Manzana NBA respondió ${tipo}</b>
        ${r.idea ? `<q>${bxEsc(String(r.idea).slice(0, 140))}${String(r.idea).length > 140 ? '…' : ''}</q>` : ''}
        <p>${bxEsc(r.resp).replace(/\n/g, '<br>')}</p>
        <div class="mz-rp-a"><button type="button" class="si">Entendido</button><button type="button" class="ot" onclick="mzSugAbrir('idea')">Responder con otra idea</button></div></div>`;
      const cerrar = () => {
        el.classList.remove('on'); setTimeout(() => el.remove(), 250);
        mzRpEscribir(mzRpLeer().filter((c) => c.c !== r.cod));
        try { fetch(MZ_RP_API + '/vista', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ disp: mzDisp(), cod: r.cod }), keepalive: true }).catch(() => {}); } catch (e) { /* ok */ }
      };
      el.querySelector('.si').onclick = cerrar; el.querySelector('.ot').addEventListener('click', cerrar);
      document.body.appendChild(el);
      requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
    }
    async function mzRpRevisar() {
      const cods = mzRpLeer(); if (!cods.length) { mzRpEscribir([]); return; }
      try { const u = Number(localStorage.getItem('mzRpVisto') || 0); if (Date.now() - u < 20 * 60e3) return; localStorage.setItem('mzRpVisto', String(Date.now())); } catch (e) { /* sigue */ }
      try {
        const r = await fetch(MZ_RP_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ disp: mzDisp(), cods: cods.map((c) => c.c) }), signal: AbortSignal.timeout(8000) });
        if (!r.ok) return;
        const j = await r.json();
        if (!j || !j.ok) return;
        // olvida los códigos que el servidor ya borró (más de 60 días)
        const vivos = new Set(j.vivos || []); mzRpEscribir(cods.filter((c) => vivos.has(c.c) || Date.now() - c.t < 864e5));
        if (j.resp && j.resp.length) mzRpMostrar(j.resp.sort((a, b) => (a.tr || 0) - (b.tr || 0))[0]);
      } catch (e) { /* sin conexión: se revisa en la próxima visita */ }
    }
    window.mzRpRevisar = mzRpRevisar;
    (() => { const ir = () => setTimeout(mzRpRevisar, 3500); if (document.readyState === 'complete') ir(); else window.addEventListener('load', ir, { once: true }); })();
    const mzSugAviso = (sec) => `<button type="button" class="mzsg-av" onclick="mzSugAbrir('error', ${bxEsc(JSON.stringify(sec || ''))})">Avisar del error</button>`;
    function mzAskVentana() {
      let o = document.getElementById('mzask');
      if (!o) {
        o = document.createElement('div'); o.id = 'mzask'; o.className = 'mzask'; o.hidden = true;
        o.addEventListener('click', (e) => { if (e.target === o) mzAskDone('no'); });
        o.addEventListener('keydown', (e) => { if (e.key === 'Escape') mzAskDone('no'); });
        document.body.appendChild(o);
      }
      const n = mzAskNombres();
      o.innerHTML = `<div class="mzask-s" role="dialog" aria-modal="true" aria-labelledby="mzask-h">
        <div class="mzask-f" aria-hidden="true"><i style="background:#E5484D"></i><i style="background:#F59E1B"></i><i style="background:#F2C94C"></i><i style="background:#2FB86B"></i></div>
        <div class="ic" aria-hidden="true"><i class="ph ph-bell" aria-hidden="true"></i></div>
        <h3 id="mzask-h">¿Te avisamos cuando jueguen?</h3>
        <p>${bxEsc(n.charAt(0).toUpperCase() + n.slice(1))}: un aviso 30 min antes de cada partido y si hay novedades de lesiones. Sin cuenta, se quitan cuando quieras.</p>
        <button type="button" class="si">Activar avisos</button>
        <button type="button" class="no">Ahora no</button>
        <p class="m" aria-live="polite"></p></div>`;
      o.querySelector('.si').onclick = (e) => { mzAskActivar(e.currentTarget, o.querySelector('.m')); };
      o.querySelector('.no').onclick = () => mzAskDone('no');
      o.hidden = false;
      setTimeout(() => { try { o.querySelector('.si').focus(); } catch (e) { /* nada */ } }, 50);
    }
    function mzFavOpen() {
      let p = document.getElementById('mzfp');
      if (!p) {
        p = document.createElement('div'); p.id = 'mzfp'; p.className = 'mzfp'; p.hidden = true;
        p.addEventListener('click', (e) => { if (e.target === p) mzFavClose(); });
        document.body.appendChild(p);
      }
      mzFavDraw(p); p.hidden = false;
    }
    function mzFavClose() {
      const p = document.getElementById('mzfp'), abierta = p && !p.hidden; if (p) p.hidden = true;
      if (typeof mzBellPaint === 'function') mzBellPaint();
      mzAskPintar();
      if (abierta && mzAskPuede()) setTimeout(mzAskVentana, 250);   // v202: al terminar de elegir equipos
    }
    function mzFavDraw(p) {
      if (!p) return;   // v304: se puede seguir un equipo sin abrir el selector (desde «Mis equipos» vacío)
      const on = new Set(mzFavGet().map((t) => t.k));
      p.innerHTML = `<div class="mzfp-s" role="dialog" aria-label="Mis equipos"><div class="mzfp-h"><h3>★ Mis equipos</h3><button type="button" class="mzfp-x" onclick="mzFavClose()" aria-label="Cerrar">✕</button></div>
        <p class="mzfp-p">Elige hasta ${MZ_FAV_MAX} equipos. Aparecen arriba en Inicio con su próximo partido. Se guardan solo en este teléfono, sin cuenta.</p>
        ${mzPushHtml()}
        ${mzFvpGet().length ? `<div class="mzfp-sec" style="margin-top:0">Jugadores que sigues</div><div class="mzfp-pl">${mzFvpGet().map((x, i) => `<button type="button" onclick="mzFvpDel(${i})">${bxEsc(x.n)} <i>✕</i></button>`).join('')}</div><div class="mzfp-sec">Equipos</div>` : ''}<div class="mzfp-g">${MZ_TEAMS.map((t) => `<button type="button" class="mzfp-t${on.has(t[0]) ? ' on' : ''}" onclick="mzFavToggle('${t[0]}')"><img class="ml-tl" style="width:34px;height:34px" src="https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/${t[3]}.png&w=80&h=80" alt="" loading="lazy"><b>${t[2].split(' ')[0]}</b><small>${bxEsc(t[1])}</small></button>`).join('')}</div></div>`;
    }
    function mzFvpDel(i) { const f = mzFvpGet(); f.splice(i, 1); mzFvpSet(f); mzFavDraw(document.getElementById('mzfp')); mzFollowSync(); if (mzCh) mzDrawChSoon(); mzFavHubRefresh(); }
    function mzFavToggle(k) {
      let f = mzFavGet();
      if (f.some((t) => t.k === k)) f = f.filter((t) => t.k !== k);
      else {
        if (f.length >= MZ_FAV_MAX) { const p = document.querySelector('#mzfp .mzfp-p'); if (p) { p.textContent = `Máximo ${MZ_FAV_MAX} equipos: quita uno para agregar otro.`; p.style.color = '#F2C94C'; } return; }
        const t = MZ_TEAM_BY[k]; if (!t) return;
        f.push({ k: t[0], ab: t[2].split(' ')[0], lg: t[3] });
      }
      mzFavSet(f); mzPushSyncSoon(); mzFavDraw(document.getElementById('mzfp')); mzFavRender(); mzFavPaint(lastScoreboardEvents || []); mzFavHubRefresh();
    }
    function mzFavRender() {
      const el = document.getElementById('mzfav-strip'); if (!el) return;
      const f = mzFavGet();
      el.hidden = !f.length;
      const add = document.getElementById('mzfav-add'); if (add) add.hidden = f.length > 0;
      el.innerHTML = f.map((t) => `<button type="button" class="mzfav-c" data-k="${bxEsc(t.k)}" onclick="mzFavGo('${bxEsc(t.k)}')"><img src="https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/${bxEsc(t.lg)}.png&w=80&h=80" width="30" height="30" alt="" onerror="this.style.visibility='hidden'"><span><b>${bxEsc(t.ab)}</b><small>·</small></span></button>`).join('') + `<button type="button" class="mzfav-h mzfav-ed" onclick="mzFavOpen()" aria-label="Editar mis equipos (${f.length}/${MZ_FAV_MAX})"><span class="t1">★</span><span class="t2">Editar</span></button>`;
      mzFavMore(el);
    }
    // Aviso visual: si hay más equipos a la derecha, la franja se desvanece al borde
    function mzFavMore(el) {
      if (!el._mw) { el._mw = 1; el.addEventListener('scroll', () => mzFavMore(el), { passive: true }); }
      el.classList.toggle('more', el.scrollWidth - el.clientWidth - el.scrollLeft > 4);
    }
    // Texto de cada equipo favorito según los partidos que se muestran en la jornada
    // Marca en la jornada los partidos de tus equipos (borde dorado y ★ junto al equipo)
    // Tus equipos primero en la Jornada (sobre el resto y sobre el partido de la noche)
    let mzFavFirst = true;
    function mzFavMark() {
      const keys = new Set(mzFavGet().map((t) => t.k));
      const st = document.getElementById('scoreboard-games-strip');
      document.querySelectorAll('#scoreboard-games-strip .sbc').forEach((c) => {
        const ks = (c.dataset.tm || '').split(' ');
        const mine = ks.filter((k) => keys.has(k));
        c.classList.toggle('fv', mine.length > 0);
        // Cinta «Juega tu equipo» arriba de la tarjeta
        let h = c.querySelector(':scope > .sbc-fvh');
        if (mine.length && !c.classList.contains('sbc-sk')) {   // cinta dorada sin texto (solo la ★)
          const nm = mine.map((k) => (MZ_TEAM_BY[k] || [])[1] || '').filter(Boolean);
          const txt = (nm.length > 1 ? 'Tus equipos · ' + nm.join(' y ') : 'Juega tu equipo · ' + nm[0]);
          if (!h) { h = document.createElement('div'); h.className = 'sbc-fvh'; c.prepend(h); }
          if (h.dataset.t !== txt) { h.dataset.t = txt; h.innerHTML = '<i>★</i>'; h.title = txt; }
        } else if (h) h.remove();
        c.querySelectorAll('.sbc-t').forEach((t) => { const b = t.querySelector('b'), tm = b && mzTeam(b.textContent); t.classList.toggle('fvt', !!(tm && keys.has(tm[0]))); });
      });
      // Orden: primero los partidos EN VIVO; el resto (terminados y por jugar) en su horario, como ESPN.
      // Dentro de cada grupo: tus equipos, luego el partido de la noche, luego el resto en su horario.
      // Al quitar un favorito, su partido vuelve a su lugar sin recargar.
      if (mzFavFirst && st) {
        const cards = [...st.children].filter((c) => c.classList.contains('sbc') && !c.classList.contains('sbc-sk'));
        if (cards.length < 2 || cards.length !== st.children.length) return;
        const evs = lastScoreboardEvents || [];
        const ord = new Map(evs.map((ev, i) => [String(ev.id), i]));
        const est = new Map(evs.map((ev) => [String(ev.id), (ev.status && ev.status.type && ev.status.type.state) || '']));
        const gr = (c) => { const e = est.get(c.dataset.ev); return c.dataset.live === '1' || e === 'in' ? 0 : 1; };
        const rk = (c) => (c.classList.contains('fv') ? 0 : c.classList.contains('star') ? 1 : 2);
        const want = cards.slice().sort((a, b) => gr(a) - gr(b) || rk(a) - rk(b) || (ord.get(a.dataset.ev) ?? 99) - (ord.get(b.dataset.ev) ?? 99));
        if (want.some((c, i) => cards[i] !== c)) st.append(...want);
      }
    }
    (function () {
      const go = () => { const st = document.getElementById('scoreboard-games-strip'); if (!st) return; const lg = document.getElementById('mz-liga'), show = () => { if (lg) lg.hidden = false; }; setTimeout(show, 6000); new MutationObserver(() => { if (!st.querySelector('.sbc-sk')) show(); try { mzFavMark(); } catch (e) { /* no afecta a la jornada */ } try { mzLiveTop(); } catch (e) { /* idem */ } try { if (mzlView === 'top') mzLigaDraw(); } catch (e) { /* idem */ } }).observe(st, { childList: true }); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    })();
    function mzFavPaint(events) {
      try { mzFavMark(); } catch (e) { /* nada */ }
      const el = document.getElementById('mzfav-strip'); if (!el || el.hidden) return;
      mzFavMore(el);
      el.querySelectorAll('.mzfav-c').forEach((b) => {
        const k = b.dataset.k; b.onclick = () => mzFavGo(k); b.classList.remove('live', 'w', 'l');
        let txt = 'Sin partido', cls = '';
        for (const ev of events || []) {
          const cs = (ev.competitions && ev.competitions[0] && ev.competitions[0].competitors) || [];
          const me = cs.find((c) => { const t = mzTeam((c.team && c.team.abbreviation) || ''); return t && t[0] === k; });
          if (!me) continue;
          const op = cs.find((c) => c !== me) || {}, ab = (op.team && op.team.abbreviation) || '', st = (ev.status && ev.status.type) || {};
          const vs = (me.homeAway === 'home' ? 'vs ' : '@ ') + ab;
          if (st.state === 'in') { txt = `En vivo ${me.score || 0}-${op.score || 0}`; cls = 'live'; }
          else if (st.completed) { txt = `${Number(me.score) > Number(op.score) ? 'G' : 'P'} ${me.score}-${op.score}`; cls = Number(me.score) > Number(op.score) ? 'w' : 'l'; }
          else txt = `${mzGameTimeEs(ev.date)} ${vs}`;
          break;
        }
        const sm = b.querySelector('small'); if (sm) sm.textContent = txt;
        if (cls) b.classList.add(cls);
        b.hidden = txt === 'Sin partido';   // solo los favoritos que juegan ese día
      });
      // v202: la cinta solo cambia de alto (aparecer o irse) si la persona tocó algo (otro día, sus equipos).
      // Si llega sola con los datos nuevos, no se mueve la página: si ya estaba a la vista y ahora no juega ninguno,
      // quedan los equipos con «Sin partido»; si estaba oculta, sigue oculta. La próxima apertura ya sale bien.
      const ninguno = !el.querySelector('.mzfav-c:not([hidden])');
      if (Date.now() - mzUserT < 2500) el.classList.toggle('none', ninguno);
      else if (ninguno && !el.classList.contains('none')) el.querySelectorAll('.mzfav-c').forEach((b) => { b.hidden = false; });
      mzFavMore(el);
    }
    var mzUserT = 0;   // var: se puede leer aunque la cinta se pinte antes de llegar a esta línea
    ['pointerdown', 'keydown'].forEach((t) => document.addEventListener(t, () => { mzUserT = Date.now(); }, { capture: true, passive: true }));
    function mzFavGo(k) {
      const c = [...document.querySelectorAll('#scoreboard-games-strip .sbc')].find((x) => (x.dataset.tm || '').split(' ').includes(k));
      if (!c) return;
      c.scrollIntoView({ behavior: 'smooth', block: 'center' });
      c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash');
    }
    /* ---------------- SEGUIR JUGADORES (guardados solo en este teléfono) ---------------- */
    const MZ_FVP_KEY = 'manzana_favp_v1', MZ_FVP_MAX = 15;
    function mzFvpGet() { try { const f = JSON.parse(localStorage.getItem(MZ_FVP_KEY) || '[]'); return Array.isArray(f) ? f.filter((x) => x && x.n) : []; } catch (e) { return []; } }
    function mzFvpSet(f) { try { localStorage.setItem(MZ_FVP_KEY, JSON.stringify(f)); } catch (e) { /* modo privado */ } }
    function mzFvpHas(name) { const k = nbaNorm(name); return !!k && mzFvpGet().some((x) => nbaNorm(x.n) === k); }
    function mzCardName() {
      const a = (document.getElementById('card-first-name') || {}).textContent || '', b = (document.getElementById('card-last-name') || {}).textContent || '';
      return (a + ' ' + b).trim().replace(/\s+/g, ' ');
    }
    // Botón «Comparar» de la tarjeta: abre Líderes > Comparar con este jugador ya cargado como Jugador A
    function mzCmpFromCard() {
      Promise.resolve(nbaDataReady).then(() => {
        const hit = getNbaPlayer(mzCardName());
        if (hit) { const otros = mzCmpLista().filter((p) => p.nombre !== hit.nombre); [hit, ...otros].slice(0, 3).concat([null, null, null]).slice(0, 3).forEach((p, i) => { mzCmp[MZ_CMP_S[i]] = p; }); }
        openManzanaHub('cmp');
      });
    }
    function mzFollowSync() {
      const btn = document.getElementById('card-follow-btn'); if (!btn) return;
      const on = mzFvpHas(mzCardName());
      btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      btn.querySelector('.s').textContent = on ? '★' : '☆'; btn.querySelector('.t').textContent = on ? 'Siguiendo' : 'Seguir'; btn.title = btn.ariaLabel = on ? 'Dejar de seguir' : 'Seguir jugador';
    }
    function mzFollowToggle() {
      const raw = mzCardName(); if (!raw) return;
      const name = raw.split(' ').map((w) => w.charAt(0) + w.slice(1).toLowerCase()).join(' ');
      let f = mzFvpGet();
      if (mzFvpHas(raw)) f = f.filter((x) => nbaNorm(x.n) !== nbaNorm(raw));
      else { if (f.length >= MZ_FVP_MAX) { alert(`Máximo ${MZ_FVP_MAX} jugadores. Quita uno en ★ Mis equipos.`); return; } f.push({ n: name }); }
      mzFvpSet(f); mzFollowSync();
      if (mzCh) mzDrawChSoon();
    }
    (function () {
      const ids = ['card-first-name', 'card-last-name'];
      const go = () => {
        if (!document.getElementById('card-last-name')) return;
        ids.forEach((i) => { const el = document.getElementById(i); if (el) new MutationObserver(mzFollowSync).observe(el, { childList: true, characterData: true, subtree: true }); });
        mzFollowSync();
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    })();
    // «Mío»: jugador que sigues o jugador de uno de tus equipos favoritos
    function mzMine(it) {
      if (!it) return false;
      if (mzFvpHas(it.jugador)) return true;
      const tk = it.tm && it.tm[0];
      return !!tk && mzFavGet().some((t) => t.k === tk);
    }
    const MZ_CH_ST = {
      baja: ['Baja', 'r', 0], dudoso: ['Dudoso', 'o', 1], gtd: ['Último momento', 'o', 2], cuestionable: ['En duda', 'y', 3],
      vuelve2: ['¿Vuelve hoy?', 'y', 3], vuelve: ['Vuelve hoy', 'g', 7], vestuario: ['Al vestuario', 'o', 4], seguimiento: ['Seguimiento', 'y', 5], aviso: ['Aviso', 'y', 6], probable: ['Probable', 'g', 7], disponible: ['Disponible', 'g', 7], regreso: ['Regresó', 'g', 8] };
    // Resumen de una línea; la explicación de los estados y el detalle quedan plegados
    function mzInjInfo(n, gen, more) {
      return `<details class="mz-info"><summary><span><b>${n}</b> ${n === 1 ? 'jugador vigente' : 'jugadores vigentes'}${gen ? ', último reporte ' + bxEsc(gen) : ''}</span><i>¿Qué significa?</i></summary>${more}</details>`;
    }
    const MZ_ST_LEG = '<p class="mz-hint" style="margin-top:-4px">Dudoso: ~25 % de jugar · En duda: ~50 % · Probable: ~75 %</p>';
    const MZ_CH_FILTERS = [['all', 'Todos'], ['baja', 'Bajas'], ['dudoso', 'Dudosos'], ['cuest', 'En duda'], ['aviso', 'Avisos'], ['quin', 'Quintetos']];
    let mzCh = null; // { t, data }
    let mzChFilter = (() => { try { return localStorage.getItem('mz_ch_filter') || 'all'; } catch (e) { return 'all'; } })();
    let mzChAll = false;

    // v233: una sola descarga a la vez (la franja de la tarjeta, la insignia y Lesiones la comparten)
    let mzChVuelo = null;
    async function mzFetchCh(force) {
      if (!force && mzCh && Date.now() - mzCh.t < 120000) return mzCh.data;
      if (!force && mzChVuelo) return mzChVuelo;
      const pr = mzFetchCh0(force); mzChVuelo = pr;
      try { return await pr; } finally { if (mzChVuelo === pr) mzChVuelo = null; }
    }
    async function mzFetchCh0(force) {
      const get = (u) => fetch(u, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      const bucket = Math.floor(Date.now() / 120000);
      let d = await get(`${MZ_CH_URL}?v=${bucket}`);
      if (!d || !Array.isArray(d.items)) d = await get(`lesiones.json?_cb=${Date.now()}`);
      if (!d || !Array.isArray(d.items) || !d.items.length) throw new Error('sin reportes del canal');
      // Avisos de equipo mal leídos como jugador ("Lakers Aún", "Pistons Aún"...): no son jugadores, se descartan
      const MZ_STOP = ['aun', 'todavia', 'ya', 'tambien', 'siguen', 'sin', 'los', 'las', 'el', 'la', 'de', 'del', 'equipo'];
      const mzNoJug = (it) => {
        if (!it || it.tipo === 'quinteto') return false;
        const w = nbaNorm(it.jugador || '').split(' ').filter((x) => x && !MZ_STOP.includes(x));
        return !w.length || w.every((x) => !!mzTeam(x));
      };
      // Posts propios del canal (bienvenida, invitación al grupo, avisos del bot): no son reportes de lesión
      const MZ_PROPIO = /manzana|bienvenid|comunidad|t\.me\/|@manzanastats|manzanabasket|encuesta|suscript|resumen de lesiones/i;
      const mzPropio = (it) => !!it && it.tipo !== 'quinteto' && (MZ_PROPIO.test(it.jugador || '') || (it.tipo === 'aviso' && MZ_PROPIO.test(it.detalle || '')));
      // Resultados que publica nuestro propio bot en el canal («Cooper Flagg (DAL) · 35 PTS · 7 REB · 13 AST»): son números de un partido, no un parte de lesión
      const MZ_STATS = /\b\d+\s*PTS\b/i;
      const mzEsStats = (it) => !!it && it.tipo !== 'quinteto' && MZ_STATS.test(it.detalle || '') && !/lesi|baja|duda|vestuario|regres/i.test(it.detalle || '');
      // Un aviso que en realidad dice que está fuera ("estará de baja al menos 6 semanas") se muestra como Baja, no como Aviso
      const MZ_OUT = /\bde baja\b|estar[aá] fuera|\bfuera (?:para|por|al menos|el resto|toda|indefinid)|se perder[aá]|descartad|no jugar[aá]|\bout for\b|cirug|operaci[oó]n|resto de la temporada|al menos \d+ (?:semanas?|meses?)/i;
      const mzReclas = (it) => (it && it.tipo === 'aviso' && it.estado === 'aviso' && MZ_OUT.test(it.detalle || '') ? Object.assign({}, it, { estado: 'baja' }) : it);
      // Rumores y traspasos (los guarda el bot con su propio tipo): van aparte, solo para el chip «Rumores»
      const mzRum = d.items.filter((it) => it && (it.tipo === 'rumor' || it.tipo === 'traspaso') && it.detalle);
      // v216: partes del cuerpo mal traducidas por el traductor automático (reportes viejos o que se le escapen al bot):
      // «back» → «de vuelta», «head» → «director/jefe», «calf» → «ternero», «Achilles» sin traducir…
      const MZ_PARTE_FIX = [[/^(?:de vuelta|atr[aá]s|regreso)$/i, 'espalda'], [/^(?:director|jefe|cabeza de)$/i, 'cabeza'], [/^(?:ternero|becerro)$/i, 'pantorrilla'],
        [/^achilles$/i, 'tendón de Aquiles'], [/^(?:por motivos personales|razones personales|asuntos personales)$/i, 'personal'], [/^mantenimiento por lesi[oó]n$/i, 'gestión de lesiones']];
      const MZ_DET_FIX = [[/\((?:de vuelta|atr[aá]s)\)/gi, '(espalda)'], [/\((?:director|jefe)\)/gi, '(cabeza)'], [/\((?:ternero|becerro)\)/gi, '(pantorrilla)']];
      const mzParteFix = (it) => {
        if (!it || it.tipo === 'quinteto') return it;
        const p0 = String(it.parte || '').trim(), fx = MZ_PARTE_FIX.find(([re]) => re.test(p0));
        let det = it.detalle || '';
        MZ_DET_FIX.forEach(([re, v]) => { det = det.replace(re, v); });
        return fx || det !== (it.detalle || '') ? Object.assign({}, it, { parte: fx ? fx[1] : it.parte, detalle: det }) : it;
      };
      d = Object.assign({}, d, { items: d.items.filter((it) => !mzNoJug(it) && !mzPropio(it) && !mzEsStats(it)).map(mzReclas).map(mzParteFix), rumores: mzRum });
      // Lista oficial de ESPN: completa a los jugadores que el canal no ha reportado (bajas largas, etc.).
      // Se ordena por fecha junto al canal, así el reporte más reciente de cada jugador es el que se muestra.
      try {
        const ej = await Promise.race([get('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries'), new Promise((r) => setTimeout(() => r(null), 5000))]);
        const PARTE = { knee: 'rodilla', ankle: 'tobillo', hamstring: 'isquiotibiales', foot: 'pie', calf: 'pantorrilla', back: 'espalda', achilles: 'tendón de Aquiles', illness: 'enfermedad', shoulder: 'hombro', toe: 'dedo del pie', groin: 'ingle', pelvis: 'pelvis', head: 'cabeza', hand: 'mano', heel: 'talón', finger: 'dedo', thumb: 'pulgar', abdomen: 'abdomen', elbow: 'codo', face: 'cara', personal: 'personal', wrist: 'muñeca', leg: 'pierna', oblique: 'oblicuo', hip: 'cadera', 'not injury related': 'motivo no médico', quadriceps: 'cuádriceps', concussion: 'conmoción', rest: 'descanso' };
        const est = (i) => { const st = String(i.status || ''), c = String(i.shortComment || ''); if (/^out/i.test(st)) return 'baja'; if (/doubtful/i.test(st + c)) return 'dudoso'; if (/probable/i.test(st + c)) return 'probable'; return 'cuestionable'; };
        // «Vuelve hoy»: ESPN lo sigue marcando «Out», pero su regreso estimado es hoy y su nota dice que está
        // probable / en duda para el partido de hoy («probable for Friday's game»). Si la nota no lo dice, queda como Baja.
        const hoyET = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
        const diaET = new Date().toLocaleDateString('en-US', { weekday: 'long', timeZone: 'America/New_York' }).toLowerCase();
        const vuelve = (i) => {
          if (!/^out/i.test(String(i.status || ''))) return '';
          const r = String((i.details && i.details.returnDate) || '');
          if (!r || new Date(r).toLocaleDateString('en-CA', { timeZone: 'UTC' }) !== hoyET) return '';
          const m = String(i.shortComment || '').toLowerCase().match(/\b(probable|questionable|doubtful) for (\w+)'s game/);
          if (!m || m[2] !== diaET) return '';
          return m[1] === 'probable' ? 'vuelve' : 'vuelve2';
        };
        const VDET = { vuelve: 'Regreso previsto hoy: ESPN lo da como probable para el partido.', vuelve2: 'Regreso previsto hoy: ESPN lo da en duda para el partido.' };
        const ex = [];
        ((ej && ej.injuries) || []).forEach((tm) => (tm.injuries || []).forEach((i, n) => {
          const nom = i.athlete && i.athlete.displayName; if (!nom || !i.date) return;
          const ty = String((i.details && i.details.type) || '').toLowerCase();
          ex.push({ id: 'e' + (i.id || n), t: i.date.length === 17 ? i.date.replace('Z', ':00Z') : i.date, tipo: 'jugador', jugador: nom, parte: PARTE[ty] || '', estado: vuelve(i) || est(i), dia: '', detalle: VDET[vuelve(i)] || 'Reporte oficial (ESPN).', equipo: tm.displayName || '', k: 'e' + (i.id || n), oficial: true, eid: ((((i.athlete.links || [])[0] || {}).href || '').match(/\/id\/(\d+)/) || [])[1] || '' });
        }));
        if (ex.length) d = Object.assign({}, d, { items: d.items.concat(ex) });
      } catch (e) { /* sin lista oficial: queda solo el canal */ }
      if (!d.items.length && !mzRum.length) throw new Error('sin reportes del canal');
      mzCh = { t: Date.now(), data: d };
      try { localStorage.setItem('mz_ch_c', JSON.stringify(mzCh)); } catch (e) { /* sin espacio: solo queda en memoria */ }   // v233: copia para pintar la franja al instante
      return d;
    }
    // Aviso en el botón Lesiones: cuántas figuras (una por equipo) están de baja según los reportes de las últimas 24 h.
    // Es un círculo sobre el ícono: no agrega alto a la página.
    const MZ_FIGURAS = ['Jalen Johnson', 'Julius Randle', 'Jayson Tatum', 'Donovan Mitchell', 'Cooper Flagg', 'Nikola Jokic', 'Cade Cunningham', 'Stephen Curry',
      'Kevin Durant', 'Tyrese Haliburton', 'Luka Doncic', 'Giannis Antetokounmpo', 'Trae Young', 'Tyler Herro', 'Anthony Edwards', 'Zion Williamson', 'Jalen Brunson',
      'Shai Gilgeous-Alexander', 'Paolo Banchero', 'Devin Booker', 'Ja Morant', 'Victor Wembanyama', 'Domantas Sabonis', 'Scottie Barnes', 'Jaren Jackson',
      'LeBron James', 'Brandon Ingram'].map((n) => nbaNorm(n));
    // Aviso «🚨 X, baja»: se pinta al instante con el último aviso guardado (si sigue vigente, menos de 3 h)
    // para que la página no salte unos segundos después de abrirla; luego se actualiza con los datos nuevos.
    // tarde = llegó con los datos nuevos, con la página ya pintada: no se mete en la página (empujaría los partidos)
    // sino que aparece flotando sobre la barra de abajo unos segundos; la próxima visita ya sale en su lugar.
    function mzAlertaPaint(alerta, tarde) {
      const al = document.getElementById('mz-alerta');
      if (!al) return;
      if (alerta && alerta.nombre && Date.now() - alerta.t < 3 * 36e5) {
        const ap = alerta.nombre.split(' ').slice(1).join(' ') || alerta.nombre;
        const html = `<span><i class="ph ph-siren" aria-hidden="true"></i></span><span><b>${bxEsc(ap)}</b>, ${alerta.e === 'baja' ? 'baja' : 'al vestuario'}</span><small>${bxEsc(mzAgo(new Date(alerta.t).toISOString()))}</small>`;
        if (!al.hidden) { al.innerHTML = html; return; }   // ya estaba en la página: mismo alto, solo cambia el texto
        if (tarde) {
          const fl = document.getElementById('mz-alerta-fl') || Object.assign(document.createElement('button'), { type: 'button', id: 'mz-alerta-fl', onclick: () => { fl.classList.remove('on'); openManzanaHub('inj'); } });
          if (!fl.isConnected) { fl.setAttribute('aria-live', 'polite'); document.body.appendChild(fl); }
          fl.innerHTML = html;
          requestAnimationFrame(() => fl.classList.add('on'));
          clearTimeout(fl._t); fl._t = setTimeout(() => fl.classList.remove('on'), 9000);
          // v298: si la persona se mueve por la página, el aviso se aparta para no tapar botones (p. ej. los de votar)
          const fuera = () => { fl.classList.remove('on'); removeEventListener('scroll', fuera); };
          setTimeout(() => addEventListener('scroll', fuera, { passive: true }), 400);
          return;
        }
        al.innerHTML = html;
        al.hidden = false;
      } else if (!tarde) { al.hidden = true; }   // con la página abierta no se quita (subiría todo); se va en la próxima visita
    }
    // v299: degradado en las filas de botones que se deslizan (.mz-chips): se marca hacia qué lado quedan más botones
    (function () {
      const marcar = (e) => { const m = e.scrollWidth - e.clientWidth; e.classList.toggle('fd-l', m > 4 && e.scrollLeft > 4); e.classList.toggle('fd-r', m > 4 && e.scrollLeft < m - 4); };
      let pend = false;
      // v302: nombres largos en las listas de Líderes (.mzt): con guion van en 2 líneas; sin guion se achica la letra hasta que cabe
      const ajustar = (b) => {
        if (b.dataset.fit === b.textContent || !b.clientWidth) return;
        b.classList.remove('dos'); b.style.fontSize = '';
        if (b.scrollWidth > b.clientWidth + 1) {
          if (b.textContent.includes('-')) b.classList.add('dos');
          else { let f = parseFloat(getComputedStyle(b).fontSize) || 24; while (b.scrollWidth > b.clientWidth + 1 && f > 15) { f -= 1; b.style.fontSize = f + 'px'; } }
        }
        b.dataset.fit = b.textContent;
      };
      const todas = () => { pend = false; document.querySelectorAll('.mz-chips').forEach(marcar); document.querySelectorAll('.mzt-nm b').forEach(ajustar); };
      const luego = () => { if (!pend) { pend = true; requestAnimationFrame(todas); } };
      document.addEventListener('scroll', (ev) => { const e = ev.target; if (e && e.classList && e.classList.contains('mz-chips')) marcar(e); }, { capture: true, passive: true });
      addEventListener('resize', luego, { passive: true });
      const go = () => { try { new MutationObserver(luego).observe(document.body, { childList: true, subtree: true }); } catch (e) { /* sin observador */ } luego(); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    })();
    (function () {
      const go = () => { try { const a = JSON.parse(localStorage.getItem('mz_alerta') || 'null'); if (a) mzAlertaPaint(a); } catch (e) { /* sin copia */ } };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    })();
    // Tablas (fase 2): cada celda lleva el nombre de su columna (en el celular la fila se ve como tarjeta)
    // y el historial se ordena tocando el encabezado: mayor → menor → menor → mayor → orden original
    (function () {
      const num = (td) => { const m = String(td ? td.textContent : '').replace(/\u2212/g, '-').match(/[-+]?\d+(?:[.,]\d+)?/); return m ? parseFloat(m[0].replace(',', '.')) : NaN; };
      const ordenar = (tabla) => {
        const tb = tabla.tBodies[0]; if (!tb) return;
        const th = tabla.querySelector('th[aria-sort]');
        const filas = [...tb.rows].filter((r) => r.dataset.o !== undefined);
        if (filas.length < 2) return;
        const col = th ? th.cellIndex : -1, dir = th ? th.getAttribute('aria-sort') : '';
        const tipo = th ? th.dataset.ord : '';
        filas.sort((a, b) => {
          const oa = +a.dataset.o, ob = +b.dataset.o;
          if (!th || tipo === 'orig') return dir === 'ascending' ? ob - oa : oa - ob;
          if (tipo === 'txt') { const t = (r) => r.cells[col].textContent.replace(/^\s*(vs\.?|@)\s*/i, '').trim(); const c = t(a).localeCompare(t(b), 'es'); return (dir === 'ascending' ? c : -c) || oa - ob; }
          const va = num(a.cells[col]), vb = num(b.cells[col]);
          if (isNaN(va) !== isNaN(vb)) return isNaN(va) ? 1 : -1;   // sin dato, siempre al final
          if (isNaN(va) || va === vb) return oa - ob;
          return dir === 'ascending' ? va - vb : vb - va;
        });
        filas.forEach((r) => tb.appendChild(r));
      };
      const preparar = (tabla) => {
        const ths = [...tabla.querySelectorAll('thead th')];
        const nombres = ths.map((h) => h.textContent.trim());
        let nuevas = false;
        [...(tabla.tBodies[0] ? tabla.tBodies[0].rows : [])].forEach((r, i) => {
          if (r.cells.length !== ths.length) return;          // fila de aviso («Sin partidos…»)
          if (r.dataset.o === undefined) { r.dataset.o = i; nuevas = true; }
          [...r.cells].forEach((c, j) => { if (nombres[j] && c.dataset.l !== nombres[j]) c.dataset.l = nombres[j]; });
        });
        if (nuevas && tabla.querySelector('th[aria-sort]')) ordenar(tabla);
      };
      const go = () => {
        document.querySelectorAll('table.mz-cards').forEach((tabla) => {
          if (tabla.classList.contains('mz-gl-t')) {
            tabla.querySelectorAll('thead th').forEach((h, j) => {
              const t = h.textContent.trim(); if (!t || t === 'Resultado') return;
              h.dataset.ord = j === 0 ? 'orig' : (t === 'Rival' ? 'txt' : 'num');
              h.tabIndex = 0; h.setAttribute('role', 'columnheader'); h.title = (h.title ? h.title + ' · ' : '') + 'Toca para ordenar';
            });
            const cambia = (h) => {
              const ant = h.getAttribute('aria-sort');
              tabla.querySelectorAll('th[aria-sort]').forEach((x) => x.removeAttribute('aria-sort'));
              const prim = h.dataset.ord === 'num' ? 'descending' : 'ascending';   // números: mayor primero; fecha y rival: al revés / A→Z
              const otro = prim === 'descending' ? 'ascending' : 'descending';
              const sig = !ant ? prim : ant === prim ? otro : '';
              if (sig) h.setAttribute('aria-sort', sig);
              ordenar(tabla);
            };
            tabla.tHead.addEventListener('click', (e) => { const h = e.target.closest('th[data-ord]'); if (h) cambia(h); });
            tabla.tHead.addEventListener('keydown', (e) => { const h = e.target.closest('th[data-ord]'); if (h && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); cambia(h); } });
          }
          preparar(tabla);
          if (tabla.tBodies[0]) new MutationObserver(() => preparar(tabla)).observe(tabla.tBodies[0], { childList: true });
        });
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    })();
    // Celdas con «—»: al tocarlas explican que ESPN no entregó ese dato (antes no decían nada)
    (function () {
      const marca = (root) => { (root || document).querySelectorAll('#workspace-grid td, #workspace-grid .mz-na-c').forEach((c) => { if (c.textContent.trim() === '—' && !c.classList.contains('mz-na')) { c.classList.add('mz-na'); c.title = 'Dato no disponible'; c.setAttribute('aria-label', 'Dato no disponible'); } }); };
      let t = null;
      const go = () => { const g = document.getElementById('workspace-grid'); if (!g) return; marca(g); new MutationObserver(() => { clearTimeout(t); t = setTimeout(() => marca(g), 120); }).observe(g, { childList: true, subtree: true }); };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
      document.addEventListener('click', (e) => {
        const c = e.target.closest && e.target.closest('.mz-na'); if (!c) return;
        if (c.closest('#gamelog-tbody')) return;           // en el historial, tocar la fila abre el editor del partido (ahí se completa el dato)
        let tip = document.getElementById('mz-tip');
        if (!tip) { tip = document.createElement('div'); tip.id = 'mz-tip'; tip.setAttribute('role', 'status'); document.body.appendChild(tip); }
        tip.textContent = 'Dato no disponible: ESPN no entregó este número.';
        const r = c.getBoundingClientRect();
        tip.style.left = Math.max(8, Math.min(innerWidth - 248, r.left + r.width / 2 - 120)) + 'px';
        tip.style.top = Math.max(8, r.top - 46) + 'px';
        tip.classList.add('on'); clearTimeout(tip._t); tip._t = setTimeout(() => tip.classList.remove('on'), 2600);
      });
    })();
    // Franja arriba de la tarjeta: último reporte vigente del canal sobre este jugador (Baja, Dudoso, En duda, Regresó...)
    let mzCardInjTok = 0;
    let mzCardInjCarga = 0;   // v233: mientras se abre otro jugador, la franja la maneja su carga (no se pinta con el anterior)
    async function mzCardInj() {
      const el = document.getElementById('card-inj'); if (!el) return;
      if (mzCardInjCarga === mzLoadTok) return;
      const c = typeof currentCardData !== 'undefined' ? currentCardData : null;
      const k = nbaNorm(c ? `${c.firstName || ''} ${c.lastName || ''}` : ''), tok = ++mzCardInjTok;
      if (!k) { el.hidden = true; return; }
      let d; try { d = await mzFetchCh(); } catch (e) { if (tok === mzCardInjTok) el.hidden = true; return; }
      if (tok !== mzCardInjTok) return;
      mzCardInjPinta(el, d, k);
    }
    // v233: la franja se pinta junto con la tarjeta con los reportes que ya hay (en memoria o la copia del teléfono, hasta 6 h);
    // así no aparece 1–2 s después empujando la tarjeta hacia abajo. Luego mzCardInj la renueva con la descarga.
    function mzCardInjYa(cargando) {   // cargando = { nombre }: el jugador que se está abriendo (aún sin datos)
      const el = document.getElementById('card-inj'); if (!el) return;
      if (!cargando && mzCardInjCarga === mzLoadTok) return;
      const c = typeof currentCardData !== 'undefined' ? currentCardData : null;
      let k = nbaNorm(cargando ? (cargando.nombre || '') : (c ? `${c.firstName || ''} ${c.lastName || ''}` : ''));
      let d = mzCh && mzCh.data;
      if (!d) { try { const x = JSON.parse(localStorage.getItem('mz_ch_c') || 'null'); if (x && x.data && Date.now() - x.t < 6 * 36e5) { d = x.data; mzCh = { t: 0, data: d }; } } catch (e) { /* sin copia */ } }
      // enlace sin nombre (?j=ID): el nombre sale del reporte oficial de ESPN, que trae el número del jugador
      if (!k && cargando && cargando.id && d) { const h = (d.items || []).find((x) => x.eid === String(cargando.id)); if (h) k = nbaNorm(h.jugador); }
      if (!k || !d) { el.hidden = true; return; }
      try { mzCardInjPinta(el, d, k); } catch (e) { el.hidden = true; }
    }
    function mzCardInjPinta(el, d, k) {
      const it = mzChBuild(d).players.find((p) => mzJugKey(p.jugador) === mzJugKey(k) || (p.nomOf && mzJugKey(p.nomOf) === mzJugKey(k)));
      const verde = it && ['regreso', 'disponible', 'probable'].includes(it.estado);
      if (!it || it.old || (verde && Date.now() - new Date(it.t).getTime() > 24 * 36e5)) { el.hidden = true; return; }
      const st = MZ_CH_ST[it.estado] || MZ_CH_ST.aviso;
      const dia = it.dia ? mzCap('para ' + mzDia(it.dia).replace(/^el hoy$/, 'hoy')) : '';
      const linea = it.parte ? mzCap(it.parte) : (it.detalle ? mzCap(it.detalle) : 'Reporte del canal');
      const sub = mzCap([dia, 'reporte ' + mzAgo(it.t)].filter(Boolean).join(' · '));
      el.className = st[1] === 'r' ? '' : st[1];
      el.innerHTML = `<span class="ci-st">${bxEsc(st[0])}</span><span class="ci-tx"><b>${bxEsc(linea)}</b><small>${bxEsc(sub)}</small></span><i class="ci-go">Lesiones</i>`;
      el.setAttribute('aria-label', `${st[0]}: ${linea}. Ver lesiones`);
      el.hidden = false;
    }
    async function mzBadgeLes() {
      try {
        const d = await mzFetchCh();
        const desde = Date.now() - 864e5;
        const ult = {};
        (d.items || []).forEach((it) => {
          if (!it || it.tipo !== 'jugador' || !it.jugador) return;
          const t = new Date(it.t).getTime();
          if (!(t >= desde)) return;
          const k = mzJugKey(it.jugador);
          if (!MZ_FIGURAS.some((f) => k === f || k.startsWith(f + ' '))) return;
          if (!ult[k] || t > ult[k].t) ult[k] = { t, e: it.estado, nombre: String(it.jugador) };
        });
        const n = Object.values(ult).filter((x) => x.e === 'baja').length;
        // Alerta: el reporte más reciente (últimas 3 h) de una figura que queda de baja o se va al vestuario
        let alerta = null;
        Object.keys(ult).forEach((k) => { const x = ult[k]; if ((x.e === 'baja' || x.e === 'vestuario') && Date.now() - x.t < 3 * 36e5 && (!alerta || x.t > alerta.t)) alerta = Object.assign({ n: x.nombre }, x); });
        try { localStorage.setItem('mz_alerta', JSON.stringify(alerta ? { nombre: alerta.nombre, e: alerta.e, t: alerta.t } : null)); } catch (e) { /* sin almacenamiento */ }
        mzAlertaPaint(alerta, true);
        document.querySelectorAll('.mzb-chip, #mz-tabbar .tbc').forEach((c) => {
          const b = c.closest('button.inj, button[data-tb="inj"]');
          if (!b) return;
          let dot = c.querySelector('.mz-dot');
          if (!n) { if (dot) dot.remove(); b.removeAttribute('title'); return; }
          if (!dot) { dot = document.createElement('i'); dot.className = 'mz-dot'; c.appendChild(dot); }
          dot.textContent = String(n);
          b.title = n + (n === 1 ? ' figura de baja' : ' figuras de baja') + ' en las últimas 24 h';
        });
        try { mzCardInj(); } catch (e) { /* la franja no afecta al resto */ }
      } catch (e) { /* sin datos: no se muestra nada */ }
    }
    setTimeout(mzBadgeLes, 4000);
    setInterval(mzBadgeLes, 300000);

    function mzAgo(iso) {
      const t = new Date(iso);
      if (isNaN(t.getTime())) return '';
      const m = Math.max(0, Math.round((Date.now() - t.getTime()) / 60000));
      if (m < 2) return 'ahora';
      if (m < 60) return `hace ${m} min`;
      if (m < 60 * 24) return `hace ${Math.round(m / 60)} h`;
      return t.toLocaleString('es-CL', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
    }
    function mzDia(d) {
      d = String(d || '').toLowerCase();
      if (d === 'hoy' || d === 'manana') return d === 'hoy' ? 'hoy' : 'mañana';
      return 'el ' + d.replace('miercoles', 'miércoles').replace('sabado', 'sábado');
    }
    function mzCap(s) {
      s = String(s || '').trim();
      return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
    }
    // Equipo de un jugador: datos NBA.com por nombre; si no, apellido unico; si no, lo que diga el reporte
    function mzSeasonPlayer(it) {
      let p = getNbaPlayer(it.jugador);
      if (!p) {
        // Respaldo por apellido: solo si coincide también la inicial del nombre (evita asignar "Jordan Miller" al "Brandon Miller" de otro equipo)
        const parts = nbaNorm(it.jugador).split(' ');
        const last = parts.pop();
        const ini = parts[0] ? parts[0][0] : '';
        const okName = (x) => nbaNorm(x.nombre).split(' ').pop() === last && (!ini || nbaNorm(x.nombre)[0] === ini);
        // Se busca en todos los jugadores con datos (también suplentes de pocos minutos); si hay más de uno, se prefieren los del grupo principal
        let hits = last ? Object.values(NBA_INDEX).filter(okName) : [];
        if (hits.length > 1) hits = hits.filter((x) => NBA_POOL_LIST.includes(x));
        if (hits.length === 1) p = hits[0];
      }
      return p || null;
    }
    /* ---------------- MERCADO: movimientos oficiales de la liga (ESPN), traducidos ---------------- */
    // Ciudad -> equipo, para leer «from Brooklyn» / «to the Phoenix Suns» (Los Angeles solo si viene el nombre del equipo)
    const MZ_CITY = { atlanta: 'hawks', boston: 'celtics', brooklyn: 'nets', charlotte: 'hornets', chicago: 'bulls', cleveland: 'cavaliers', dallas: 'mavericks',
      denver: 'nuggets', detroit: 'pistons', 'golden state': 'warriors', houston: 'rockets', indiana: 'pacers', 'la clippers': 'clippers', 'l a clippers': 'clippers', memphis: 'grizzlies',
      miami: 'heat', milwaukee: 'bucks', minnesota: 'timberwolves', 'new orleans': 'pelicans', 'new york': 'knicks', 'oklahoma city': 'thunder', orlando: 'magic',
      philadelphia: '76ers', phoenix: 'suns', portland: 'blazers', sacramento: 'kings', 'san antonio': 'spurs', toronto: 'raptors', utah: 'jazz', washington: 'wizards' };
    function mzTeamTx(s) {
      const t = mzTeam(s); if (t) return t;
      const k = nbaNorm(s);
      const c = Object.keys(MZ_CITY).sort((a, b) => b.length - a.length).find((x) => k === x || k.startsWith(x + ' '));
      return c ? MZ_TEAM_BY[MZ_CITY[c]] : null;
    }
    // Lista en inglés -> español (posiciones fuera; elecciones de draft y dinero traducidos)
    const MZ_NUM = { two: 'dos', three: 'tres', four: 'cuatro' };
    function mzTxLista(s) {
      return String(s || '').replace(/\b(?:Gs|Fs|Cs)\.?\s+/g, '').replace(/\b(?:guard|forward|center)\s+(?=[A-Z])/g, '')
        .replace(/\b(?:PG|SG|SF|PF|G|F|C|G-F|F-G|F-C|C-F)\s+(?=[A-Z])/g, '')
        .replace(/\ba (?:future )?second-round pick swap\b/gi, 'un intercambio de segundas rondas').replace(/\ba (?:future )?first-round pick swap\b/gi, 'un intercambio de primeras rondas')
        .replace(/\bcash considerations\b/gi, 'dinero').replace(/\bdraft considerations?\b/gi, 'consideraciones de draft')
        .replace(/\ba (\d{4}) (first|second)-round pick\b/gi, (m, y, r) => `una ${r.toLowerCase() === 'first' ? 'primera' : 'segunda'} ronda de ${y}`)
        .replace(/\b(two|three|four) (\d{4}) (first|second)-round picks\b/gi, (m, n, y, r) => `${MZ_NUM[n.toLowerCase()]} ${r.toLowerCase() === 'first' ? 'primeras' : 'segundas'} rondas de ${y}`)
        .replace(/\ba future first-round pick\b/gi, 'una primera ronda futura').replace(/\ba future second-round pick\b/gi, 'una segunda ronda futura')
        .replace(/\b(a|two|three|four) (?:future )?second-round picks?\b/gi, (m, n) => (n.toLowerCase() === 'a' ? 'una segunda ronda' : `${MZ_NUM[n.toLowerCase()]} segundas rondas`))
        .replace(/\b(a|two|three|four) (?:future )?first-round picks?\b/gi, (m, n) => (n.toLowerCase() === 'a' ? 'una primera ronda' : `${MZ_NUM[n.toLowerCase()]} primeras rondas`))
        .replace(/\bthe rights to\b/gi, 'los derechos de').replace(/,? and /g, ' y ').replace(/\s+/g, ' ').trim();
    }
    // Nombres de jugadores dentro de una lista ya traducida (sin elecciones ni dinero)
    const mzTxNombres = (s) => String(s || '').split(/, | y /).map((x) => x.trim()).filter((x) => x && !/ronda|dinero|draft|derechos/i.test(x));
    // Un movimiento de ESPN en español. trs: partes de traspaso { recibe, otro (equipo o texto), da }.
    // Frases de trámite (G League, opciones, garantías, conversiones) o desconocidas se omiten: nunca se muestra inglés
    function mzTxEs(desc) {
      const out = [], trs = [], cortes = []; let tipo = '';
      const eq = (s) => mzTeamTx(s) || String(s || '').trim();
      const nom = (t) => (Array.isArray(t) ? t[1] : t);
      for (const s0 of String(desc || '').split(/(?<=[a-z0-9)]\.)\s+(?=[A-Z])/)) {
        const s = s0.replace(/\.$/, '').trim();
        let m;
        if ((m = s.match(/^Acquired (.+?) in an? (three|four|3|4)-team (?:trade|deal)(?: that sent (.+?) to (?:the )?(.+))?$/i))) {
          const p = m[1].split(/ from (?:the )?([A-Z][A-Za-z.' ]*?)(?=,? and |, |$)/);
          const fr = [];
          for (let i = 0; i + 1 < p.length; i += 2) { const r = mzTxLista(p[i].replace(/^,?\s*(?:and\s+)?/, '')); if (r) { const o = eq(p[i + 1]); fr.push(`a ${r} desde ${nom(o)}`); trs.push({ recibe: r, otro: o, da: '' }); } }
          if (!fr.length) continue;
          const env = m[3] ? mzTxLista(m[3]) : '', o4 = m[4] ? eq(m[4]) : '';
          if (env) trs.push({ recibe: '', otro: o4, da: env, sale: 1 });
          out.push(`Recibe ${fr.join(' y ')} en un traspaso entre ${/four|4/i.test(m[2]) ? 'cuatro' : 'tres'} equipos${env ? ` (${nom(o4)} recibe a ${env})` : ''}.`); tipo = 'tr';
        } else if ((m = s.match(/^Acquired (.+?) from (?:the )?(.+?)(?: (?:in exchange for|for) (.+))?$/i))) {
          const t = { recibe: mzTxLista(m[1]), otro: eq(m[2]), da: m[3] ? mzTxLista(m[3]) : '' }; trs.push(t); tipo = 'tr';
          out.push(`Recibe a ${t.recibe} desde ${nom(t.otro)}${t.da ? ` a cambio de ${t.da}` : ''}.`);
        } else if ((m = s.match(/^Traded (.+?) to (?:the )?(.+?)(?: (?:in exchange for|for) (.+))?$/i))) {
          const t = { da: mzTxLista(m[1]), otro: eq(m[2]), recibe: m[3] ? mzTxLista(m[3]) : '' }; trs.push(t); tipo = 'tr';
          out.push(`Envía a ${t.da} a ${nom(t.otro)}${t.recibe ? ` a cambio de ${t.recibe}` : ''}.`);
        } else if ((m = s.match(/^(Re-)?[Ss]igned (.+?)(?: to (?:a |an )?(.+))?$/))) {
          const c = (m[3] || '').toLowerCase();
          if (/extension/.test(c)) out.push(`Extiende el contrato de ${mzTxLista(m[2])}${/rookie/.test(c) ? ' (extensión de novato)' : ''}.`);
          else {
            const ct = /two-way/.test(c) ? 'contrato dual' : /10-day/.test(c) ? 'contrato de 10 días' : /rest-of-season|remainder of the season/.test(c) ? 'contrato hasta final de temporada' : /multi|year/.test(c) ? 'contrato de varios años' : '';
            out.push(`${m[1] ? 'Renueva' : 'Firma'} a ${mzTxLista(m[2])}${ct ? ` (${ct})` : ''}.`);
          }
          tipo = tipo || 'fi';
        } else if ((m = s.match(/^Waived (.+)$/i))) { const l = mzTxLista(m[1]); cortes.push(...mzTxNombres(l)); out.push(`Corta a ${l}.`); tipo = tipo || 'co'; }
        else if ((m = s.match(/^Claimed (.+?) off waivers(?: from (?:the )?(.+))?$/i))) { out.push(`Reclama a ${mzTxLista(m[1])}${m[2] ? `, cortado por ${nom(eq(m[2]))}` : ' tras ser cortado'}.`); tipo = tipo || 'fi'; }
        else if ((m = s.match(/^Fired head coach (.+)$/i))) { out.push(`Despide al entrenador ${m[1]}.`); tipo = tipo || 'en'; }
        else if ((m = s.match(/^(?:Named|Hired) (.+?) (?:as )?(?:the )?(?:interim )?head coach$/i))) { out.push(`Nombra entrenador a ${m[1]}.`); tipo = tipo || 'en'; }
      }
      return out.length ? { tipo, txt: out.join(' '), trs, cortes } : null;
    }
    // Traspasos acordados que el registro oficial todavía no incluye (ESPN lo actualiza con días de atraso):
    // se leen de las noticias de ESPN con la forma «The Nuggets are trading A to the Clippers for B» y se guardan 14 días en el teléfono
    function mzNewsTrade(a) {
      const d = String((a && a.description) || '').trim().replace(/\.$/, '');
      let m, da, rec, va, vuelve;
      if ((m = d.match(/^The ([A-Z][A-Za-z0-9. ]+?) (?:are|have agreed to|agreed to|will be) (?:trading|trade|sending|send) (.+?) to the ([A-Z][A-Za-z0-9. ]+?) (?:for|in exchange for) (.+)$/))) { da = m[1]; va = m[2]; rec = m[3]; vuelve = m[4]; }
      else if ((m = d.match(/^The ([A-Z][A-Za-z0-9. ]+?) (?:are|have agreed to|agreed to|will be) (?:acquiring|acquire) (.+?) from the ([A-Z][A-Za-z0-9. ]+?) (?:for|in exchange for) (.+)$/))) { rec = m[1]; va = m[2]; da = m[3]; vuelve = m[4]; }
      else return null;
      const tDa = mzTeamTx(da), tRec = mzTeamTx(rec);
      if (!tDa || !tRec || tDa[0] === tRec[0] || /\b(?:three|four)-team\b/i.test(d)) return null;
      const f = Date.parse(a.published || '');
      if (!f) return null;
      return { f, tm: tRec, tipo: 'tr', acordado: 1, cortes: [], txt: '', trs: [{ recibe: mzTxLista(va), otro: tDa, da: mzTxLista(vuelve) }] };
    }
    function mzNewsTrades(news) {
      let guard = {};
      try { guard = JSON.parse(localStorage.getItem('mz_tx_news') || '{}'); } catch (e) { /* sin almacenamiento */ }
      (news?.articles || []).forEach((a) => { const t = mzNewsTrade(a); if (t) guard[[t.tm[0], t.trs[0].otro[0]].sort().join('-') + '-' + new Date(t.f).toISOString().slice(0, 10)] = { f: t.f, d: a.description, p: a.published }; });
      const lim = Date.now() - 14 * 864e5;
      Object.keys(guard).forEach((k) => { if (!(guard[k].f > lim)) delete guard[k]; });
      try { localStorage.setItem('mz_tx_news', JSON.stringify(guard)); } catch (e) { /* ok */ }
      return Object.values(guard).map((g) => mzNewsTrade({ description: g.d, published: g.p })).filter(Boolean);
    }
    // Toda la temporada (desde el draft, 20 de junio) en una sola consulta; se renueva cada 30 min. Si ESPN falla, la pestaña sigue con lo del canal.
    let mzTx = null, mzTxP = null, mzTxEq = '';
    const mzYmd = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(d).replace(/-/g, '');
    function mzTxLoad() {
      if (mzTx && Date.now() - mzTx.t < 30 * 6e4) return Promise.resolve(mzTx);
      if (mzTxP) return mzTxP;
      const hoy = mzYmd(new Date());
      const y = +hoy.slice(0, 4), ini = `${hoy.slice(4) >= '0620' ? y : y - 1}0620`;
      const cb = Math.floor(Date.now() / 18e5);
      const noticias = fetch(`${MZ_API}/news?limit=50&_cb=${cb}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      mzTxP = fetch(`${MZ_API}/transactions?dates=${ini}-${hoy}&limit=1000&_cb=${cb}`).then((r) => (r.ok ? r.json() : null)).then(async (d) => {
        const news = await noticias;
        const lim30 = Date.now() - 30 * 864e5;
        const list = [], vistos = new Set();
        (d?.transactions || []).forEach((x) => {
          const tm = mzTeam(x?.team?.abbreviation) || mzTeam(x?.team?.displayName);
          const f = Date.parse(String(x?.date || '').slice(0, 10) + 'T12:00:00Z');   // ESPN da el día del movimiento; se toma al mediodía para no correrlo por zona horaria
          if (!tm || !f) return;
          const es = mzTxEs(x.description);
          if (!es) return;
          // ESPN repite a veces el mismo movimiento con días de diferencia: se muestra una vez
          const k = tm[0] + '|' + x.description;
          if (vistos.has(k)) return;
          vistos.add(k);
          const e = { f, tm, ...es };
          if (es.trs.length === 1) {
            // Un mismo traspaso aparece una vez por cada equipo: se junta en una sola tarjeta (completando el lado que falte)
            const p = es.trs[0], ot = Array.isArray(p.otro) ? p.otro : null;
            const gem = ot && list.find((o) => o.trs.length === 1 && Array.isArray(o.trs[0].otro) && o.tm[0] === ot[0] && o.trs[0].otro[0] === tm[0] && Math.abs(o.f - f) < 3 * 864e5);
            // Solo si las dos versiones calzan (lo que uno recibe es lo que el otro entrega); si no, son operaciones distintas y van por separado
            const q = gem && gem.trs[0];
            if (q && (!q.da || !p.recibe || q.da === p.recibe) && (!q.recibe || !p.da || q.recibe === p.da)) { if (!q.da && p.recibe) q.da = p.recibe; if (!q.recibe && p.da) q.recibe = p.da; return; }
          }
          list.push(e);
        });
        // Acordados según noticias: solo si el registro oficial aún no tiene un traspaso entre esos dos equipos (±10 días)
        mzNewsTrades(news).forEach((t) => {
          const a = t.tm[0], b = t.trs[0].otro[0];
          const ya = list.some((e) => e.trs.length && Math.abs(e.f - t.f) < 10 * 864e5 && mzTxToca(e, a) && mzTxToca(e, b));
          if (!ya) list.push(t);
        });
        list.sort((a, b) => b.f - a.f);
        // Jugadores que llegaron por traspaso en los últimos 30 días (y no fueron cortados después por su nuevo equipo)
        const nuevo = {};
        [...list].reverse().forEach((e) => {
          e.trs.forEach((p) => {
            const llegan = (lista, dest) => { if (dest && Array.isArray(dest) && e.f >= lim30) mzTxNombres(lista).forEach((n) => { nuevo[nbaNorm(n)] = { tm: dest, f: e.f }; }); };
            llegan(p.recibe, p.sale ? null : e.tm); llegan(p.da, p.otro);
          });
          e.cortes.forEach((n) => { const v = nuevo[nbaNorm(n)]; if (v && v.tm[0] === e.tm[0]) delete nuevo[nbaNorm(n)]; });
        });
        mzTx = { t: Date.now(), list, nuevo, ini };
        mzTxP = null;
        if (document.getElementById('mz-inj')) mzDrawChSoon();
        return mzTx;
      }).catch(() => { mzTxP = null; return null; });
      return mzTxP;
    }
    // Equipo nuevo de un jugador traspasado (últimos 30 días) o null
    function mzTxNuevo(nombre) { return (mzTx && mzTx.nuevo[nbaNorm(nombre)]) || null; }
    function mzTxDia(f) {
      const d = Math.floor((mzDayKey(new Date()) - mzDayKey(new Date(f))) / 864e5);
      return d <= 0 ? 'hoy' : d === 1 ? 'ayer' : d < 30 ? `hace ${d} días` : new Date(f).toLocaleDateString('es-CL', { day: 'numeric', month: 'short', timeZone: 'UTC' });
    }
    const mzTxTrades = () => ((mzTx && mzTx.list) || []).filter((e) => e.trs.length);
    const mzTxToca = (e, k) => e.tm[0] === k || e.trs.some((p) => Array.isArray(p.otro) && p.otro[0] === k);
    function mzSetTxEq(v) { mzTxEq = v; mzDrawCh(true); }
    function mzTxHtml() {
      const l = (mzTx && mzTx.list) || [];
      if (!l.length) return '';
      const eqs = {}; mzTxTrades().forEach((e) => { eqs[e.tm[0]] = e.tm; e.trs.forEach((p) => { if (Array.isArray(p.otro)) eqs[p.otro[0]] = p.otro; }); });
      if (mzTxEq && !eqs[mzTxEq]) mzTxEq = '';
      const trs = mzTxTrades().filter((e) => !mzTxEq || mzTxToca(e, mzTxEq));
      const otros = l.filter((e) => !e.trs.length && Date.now() - e.f < 30 * 864e5 && (!mzTxEq || e.tm[0] === mzTxEq)).slice(0, 15);
      const fila = (tm, que, lista) => `<div class="mzx-tl">${Array.isArray(tm) ? mzTeamLogo(tm, 'mzx-tlg') : '<span class="mzx-tlg"></span>'}<span><b>${bxEsc(Array.isArray(tm) ? tm[1] : tm)}</b> ${que}<br>${bxEsc(lista)}</span></div>`;
      const card = (e) => {
        let h = '';
        if (e.trs.length === 1 && e.trs[0].recibe && e.trs[0].da) { const p = e.trs[0]; h = fila(e.tm, 'recibe', p.recibe) + fila(p.otro, 'recibe', p.da); }
        else e.trs.forEach((p) => {
          const de = Array.isArray(p.otro) ? p.otro[1] : p.otro;
          if (p.sale) h += fila(p.otro, 'recibe', p.da);
          else if (p.recibe) h += fila(e.tm, 'recibe', `${p.recibe} (de ${de})`) + (p.da ? fila(p.otro, 'recibe', p.da) : '');
          else if (p.da) h += fila(p.otro, 'recibe', `${p.da} (de ${e.tm[1]})`);
        });
        return `<div class="mz-rum mzx-trd${e.acordado ? ' acd' : ''}"><div class="mz-rum-h"><b>${e.acordado ? '<i class="ph ph-handshake" aria-hidden="true"></i> Traspaso acordado' : `<i class="ph ph-arrows-left-right" aria-hidden="true"></i> Traspaso${e.trs.length > 1 ? ' múltiple' : ''}`}</b><small>${bxEsc(mzTxDia(e.f))}</small></div>${h}${e.acordado ? '<em>Anunciado por ESPN; aún falta que la NBA lo registre como oficial.</em>' : ''}</div>`;
      };
      let trHtml = '', mes = '';
      trs.forEach((e) => {
        const m = new Date(e.f).toLocaleDateString('es-CL', { month: 'long', year: 'numeric', timeZone: 'UTC' });
        if (m !== mes) { mes = m; trHtml += `<h4 class="mzx-tm">${bxEsc(mzCap(m.replace(' de ', ' ')))}</h4>`; }
        trHtml += card(e);
      });
      const sel = `<select class="mzx-tsel" onchange="mzSetTxEq(this.value)"><option value="">Todos los equipos</option>${Object.values(eqs).sort((a, b) => (a[1] < b[1] ? -1 : 1)).map((t) => `<option value="${bxEsc(t[0])}"${t[0] === mzTxEq ? ' selected' : ''}>${bxEsc(t[1])}</option>`).join('')}</select>`;
      const ico = { fi: '<i class="ph ph-pencil-simple" aria-hidden="true"></i>', co: '<i class="ph ph-scissors" aria-hidden="true"></i>', en: '<i class="ph ph-clipboard-text" aria-hidden="true"></i>' };
      const otHtml = otros.length ? `<div class="mz-card"><div class="mz-th"><b>Fichajes y cortes</b><span class="mz-qt">últimos 30 días</span></div>`
        + otros.map((e) => `<div class="mzx-tr">${mzTeamLogo(e.tm, 'mzx-tlg')}<span><b>${bxEsc(mzAb(e.tm))}</b> ${ico[e.tipo] || ''} ${bxEsc(e.txt)}</span><small>${bxEsc(mzTxDia(e.f))}</small></div>`).join('') + '</div>' : '';
      const y0 = +mzTx.ini.slice(0, 4);
      const nAc = trs.filter((e) => e.acordado).length, nOf = trs.length - nAc;
      return `<div class="mzx-th"><div><b>Traspasos de la temporada ${y0}-${String(y0 + 1).slice(2)}</b><small>${nOf} ${nOf === 1 ? 'operación oficial' : 'operaciones oficiales'}${nAc ? ` + ${nAc} ${nAc === 1 ? 'acordada' : 'acordadas'}` : ''} desde el draft · NBA vía ESPN</small></div>${sel}</div>`
        + (trHtml || mzVacio('Este equipo no tiene traspasos esta temporada.', 1)) + otHtml;
    }
    function mzPlayerTeam(it) {
      const p = mzSeasonPlayer(it);
      // 1) Traspaso oficial posterior al reporte. 2) Equipo que trae el reporte. 3) "de los X" en el detalle.
      // 4) Equipo actual según ESPN (si el reporte no lo trae). 5) Arreglos a mano. 6) Equipo de la base de temporada (puede estar desactualizado si hubo traspaso).
      const official = nbaNorm(p ? p.nombre : (NBA_NICK[nbaNorm(it.jugador)] || it.jugador));
      const nv = mzTxNuevo(official) || mzTxNuevo(it.jugador);
      if (nv && nv.f > Date.parse(it.t || 0) - 864e5) return nv.tm;
      const tm = mzTeam(it.equipo) || mzTeam((String(it.detalle || '').match(/de los ([A-Za-z0-9]+)/) || [])[1]) || (nv && nv.tm) || null;
      if (tm) return tm;
      return mzLookupTeam(p ? p.nombre : it.jugador) || (MZ_TEAM_FIX[official] && mzTeam(MZ_TEAM_FIX[official])) || (p && mzTeam(p.equipo)) || null;
    }
    // Traspasos recientes que la base de temporada aún no refleja (nombre oficial en minúsculas -> equipo). Se pueden agregar más líneas.
    const MZ_TEAM_FIX = { 'moritz wagner': 'Nets' };
    // Jugadores sin datos de temporada ni equipo en el reporte (ej. no han jugado aún): se consulta su equipo a ESPN una sola vez y se recuerda
    const MZ_TEAM_CACHE = (() => { try { return JSON.parse(localStorage.getItem('mzTeamCache') || '{}'); } catch (_) { return {}; } })();
    const MZ_TEAM_PENDING = {};
    function mzLookupTeam(name) {
      const key = nbaNorm(name);
      if (!key) return null;
      const hit = MZ_TEAM_CACHE[key];
      // En época de traspasos el equipo se vuelve a consultar cada 24 h
      if (hit && hit.d > Date.now() - 864e5) return mzTeam(hit.t);
      if (MZ_TEAM_PENDING[key]) return hit ? mzTeam(hit.t) : null;
      MZ_TEAM_PENDING[key] = true;
      fetch(`https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(name)}&limit=5&type=player&sport=basketball&league=nba`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const items = (d && d.items) || [];
          const it = items.find((x) => nbaNorm(x.displayName) === key) || (items.length === 1 ? items[0] : null);
          const team = it && it.teamRelationships && it.teamRelationships[0] && it.teamRelationships[0].core && it.teamRelationships[0].core.displayName;
          if (team && mzTeam(team)) {
            MZ_TEAM_CACHE[key] = { t: team, d: Date.now() };
            try { localStorage.setItem('mzTeamCache', JSON.stringify(MZ_TEAM_CACHE)); } catch (_) {}
            const ov = document.getElementById('mz-overlay');
            if (ov && ov.classList.contains('open') && typeof mzDrawCh === 'function' && document.getElementById('mz-inj')) mzDrawChSoon();
          }
        })
        .catch(() => {});
      return null;
    }
    // Reporte vencido: el dia al que apunta ya pasó (el dia cambia a las 06:00 hora local, porque los partidos terminan de madrugada en Chile)
    const MZ_WD = { domingo: 0, lunes: 1, martes: 2, miercoles: 3, jueves: 4, viernes: 5, sabado: 6 };
    const MZ_LONG = /semanas?\b|\bmes(es)?\b|temporada|indefinid|cirug|operaci|al menos|resto de(?!l (partido|juego|encuentro))/i;   // «resto del partido» (salió en el juego) no es baja larga
    function mzDayKey(d) {
      const x = new Date(d.getTime() - 6 * 36e5);
      return Date.UTC(x.getFullYear(), x.getMonth(), x.getDate());
    }
    function mzStale(it) {
      if (it.oficial) return false;   // la lista oficial de ESPN siempre es la vigente
      const t = new Date(it.t);
      if (isNaN(t.getTime())) return false;
      const post = mzDayKey(t), today = mzDayKey(new Date()), days = (today - post) / 864e5;
      if (it.estado === 'baja' && MZ_LONG.test(`${it.parte || ''} ${it.detalle || ''}`) && days < 14) return false; // bajas largas siguen vigentes un tiempo
      const dia = nbaNorm(it.dia || '');
      let target = null;
      if (dia === 'hoy') target = post;
      else if (dia === 'manana') target = post + 864e5;
      else if (MZ_WD[dia] != null) target = post + ((MZ_WD[dia] - new Date(post).getUTCDay() + 7) % 7) * 864e5;
      if (target == null) return days >= 2; // sin día: solo vale el de hoy y el de ayer
      return target < today;
    }
    const MZ_ALIAS_JUG = { 'deuce mcbride': 'Miles McBride', 'moe wagner': 'Moritz Wagner' };
    // Clave de un jugador en los reportes: sin Jr., Sr., II, III, IV («Jimmy Butler» del canal y «Jimmy Butler III» de ESPN son el mismo)
    // v205: también sin puntos ni apóstrofos («P.J.» = «PJ»)
    function mzJugKey(n) { return nbaNorm(String(n || '').replace(/[.'\u2019]/g, '')).replace(/ (?:jr|sr|ii|iii|iv|v)$/, ''); }
    // Mismo apellido y el nombre con una sola letra distinta («Derek» / «Dereck» Lively): el canal a veces lo escribe mal.
    // Solo se usa junto con el equipo, para no juntar a dos jugadores distintos.
    function mzJugParecido(a, b) {
      if (a === b) return true;
      const A = a.split(' '), B = b.split(' ');
      if (A.length < 2 || B.length < 2 || A.slice(1).join(' ') !== B.slice(1).join(' ')) return false;
      const x = A[0], y = B[0];
      if (x[0] !== y[0] || Math.min(x.length, y.length) < 4 || Math.abs(x.length - y.length) > 1) return false;
      let i = 0, j = 0, dif = 0;
      while (i < x.length && j < y.length) {
        if (x[i] === y[j]) { i++; j++; continue; }
        if (++dif > 1) return false;
        if (x.length > y.length) i++; else if (y.length > x.length) j++; else { i++; j++; }
      }
      return dif + (x.length - i) + (y.length - j) <= 1;
    }
    function mzChBuild(d) {
      const players = {}, lineups = {};
      const items = [...d.items].sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : (a.id || 0) - (b.id || 0)));
      items.forEach((it0) => {
        // Un mismo jugador con su apodo en un reporte y su nombre real en otro (Deuce / Miles McBride) cuenta como uno solo
        const it = it0.jugador && MZ_ALIAS_JUG[nbaNorm(it0.jugador)] ? { ...it0, jugador: MZ_ALIAS_JUG[nbaNorm(it0.jugador)] } : it0;
        if (it.tipo === 'quinteto') {
          const tm = mzTeam(it.equipo);
          if (tm && Date.now() - new Date(it.t).getTime() < 24 * 36e5) lineups[tm[0]] = { ...it, tm }; // quintetos de hace más de 24 h ya no sirven
        } else if (it.jugador) {
          const tm = mzPlayerTeam(it);
          let key = mzJugKey(it.jugador);
          if (!players[key] && tm) key = Object.keys(players).find((k) => players[k].tm && players[k].tm[0] === tm[0] && mzJugParecido(k, key)) || key;
          const prev = players[key];
          // con dos grafías, se muestra la de ESPN (la oficial)
          const nombre = it.oficial || !prev ? it.jugador : (prev.nomOf || prev.jugador);
          players[key] = { ...it, parte: it.parte || (prev && prev.parte) || '', jugador: nombre, nomOf: it.oficial ? it.jugador : (prev && prev.nomOf) || '', tm, antes: prev && prev.estado !== it.estado ? prev.estado : (prev && prev.antes) || '' };
          players[key].old = mzStale(players[key]);
        }
      });
      return { players: Object.values(players), lineups: Object.values(lineups) };
    }
    function mzChFilterOk(it, f) {
      if (f === 'all') return true;
      if (f === 'baja') return it.estado === 'baja';
      if (f === 'dudoso') return it.estado === 'dudoso';
      if (f === 'cuest') return it.estado === 'cuestionable' || it.estado === 'gtd' || it.estado === 'vuelve2';
      if (f === 'aviso') return !['baja', 'dudoso', 'cuestionable', 'gtd', 'vuelve2'].includes(it.estado);
      if (f === 'mine') return mzMine(it);
      return true;
    }
    // BAJAS QUE PESAN: por equipo, cuántos puntos por partido quedan fuera (baja) o en duda (dudoso / en duda / último momento).
    // Cruza los reportes vigentes del canal con los promedios de temporada; no cuenta a quien ya volvió a jugar después del reporte.
    let mzPesoAll = false;
    function mzPesoToggle() { mzPesoAll = !mzPesoAll; mzDrawCh(true); }
    function mzPesoCalc(players, playing) {
      const ny = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(t));
      const eq = {};
      players.forEach((it) => {
        const fuera = it.estado === 'baja', duda = ['dudoso', 'cuestionable', 'gtd', 'vuelve2'].includes(it.estado);
        if ((!fuera && !duda) || !it.tm || /traspas/i.test(it.parte || '')) return;
        if (playing && !playing.has(it.tm[0])) return;
        const sp = mzSeasonPlayer(it);
        const pts0 = sp && sp.stats && sp.stats.PTS && sp.stats.PTS.valor;
        const pts = typeof pts0 === 'number' && sp.pj > 0 ? pts0 : 0;   // sin minutos esta temporada: cuenta como baja, pero sin peso en puntos
        const dRep = ny(it.t);
        if (sp && (sp.juegos || []).some((g) => g.f > dRep)) return;   // jugó después del reporte: ya volvió
        const e = eq[it.tm[0]] || (eq[it.tm[0]] = { tm: it.tm, f: 0, d: 0, min: 0, js: [] });
        if (fuera) e.f += pts; else e.d += pts;
        e.min += (sp && sp.min) || 0;
        e.js.push({ n: (sp && sp.nombre) || it.jugador, pts, fuera, ab: (sp && sp.equipo) || '' });
      });
      return Object.values(eq).filter((e) => e.f + e.d >= 1 || e.js.length).sort((a, b) => (b.f + b.d) - (a.f + a.d) || b.f - a.f);
    }
    // Modo de mostrar «Bajas que pesan»: 'partido' (en la cabecera de cada partido / equipo) o 'chip' (filtro propio). En prueba.
    const mzPesoModo = 'partido';   // «Bajas que pesan» va dentro de cada partido (el ranking completo queda para un chip, hoy apagado)
    const mzF1 = (v) => v.toFixed(1).replace('.', ',');
    // Franja dentro de la cabecera de un partido o equipo: cuántos puntos por partido le faltan a cada uno
    function mzPesoStrip(byTm, tms) {
      const xs = tms.filter(Boolean).map((t) => ({ t, e: byTm[t[0]] }));
      if (!xs.some((x) => x.e)) return '';
      return `<div class="mzw-gs">${xs.map(({ t, e }) => {
        const tot = e ? e.f + e.d : 0;
        const cls = !e ? 'z' : e.f >= e.d ? 'f' : 'd';
        const quien = e ? e.js.slice().sort((a, b) => b.pts - a.pts).slice(0, 2).map((j) => j.n.split(' ').slice(1).join(' ') || j.n).join(', ') : 'completo';
        return `<span class="mzw-gp ${cls}">${mzTeamLogo(t, 'mzw-pl')}<b>${bxEsc(mzAb(t))}</b><strong>${!e ? 'sin bajas' : tot >= 0.1 ? '−' + mzF1(tot) + '<small> pts</small>' : e.js.length + (e.js.length === 1 ? ' baja' : ' bajas')}</strong><em>${bxEsc(quien)}</em></span>`;
      }).join('')}</div>`;
    }
    function mzBajasPesoHtml(arr, playing) {
      if (!arr.length) return mzVacio('Ningún equipo tiene bajas con puntos de temporada en este momento.');
      const max = Math.max(...arr.map((e) => e.f + e.d));
      const f1 = (v) => v.toFixed(1).replace('.', ',');
      const LIM = 6, ver = mzPesoAll ? arr : arr.slice(0, LIM);
      const fila = (e) => {
        const col = ((CX_COL[e.tm[0]] || ['#64748B'])[0]);
        const js = e.js.sort((a, b) => b.pts - a.pts);
        const caras = js.slice(0, 3).map((j) => `<span class="mzw-ph${j.fuera ? '' : ' du'}" data-hs="${bxEsc(j.n)}" data-tm="${bxEsc(j.ab || '')}">${bxEsc(bxInitials(j.n))}</span>`).join('');
        const nombres = js.slice(0, 3).map((j) => `<span class="${j.fuera ? 'f' : 'd'}">${bxEsc(j.n.split(' ').slice(1).join(' ') || j.n)} ${f1(j.pts)}</span>`).join(' · ') + (js.length > 3 ? ` · +${js.length - 3}` : '');
        return `<div class="mzw-r" style="--tc:${col}"><div class="mzw-t">${mzTeamLogo(e.tm, 'mzw-lg')}<b>${bxEsc(mzAb(e.tm))}</b><div class="mzw-fc">${caras}</div><strong>−${f1(e.f + e.d)}<small> pts</small></strong></div>`
          + `<div class="mzw-b"><i class="f" style="width:${(e.f / max) * 100}%"></i><i class="d" style="width:${(e.d / max) * 100}%"></i></div>`
          + `<div class="mzw-n">${nombres}</div></div>`;
      };
      return `<div class="mz-card mzw"><div class="mzw-h"><b>Bajas que pesan</b><span>${playing ? 'equipos que juegan' : 'toda la liga'} · pts por partido que faltan</span></div>`
        + `<div class="mzw-lg2"><span><i class="f"></i>Fuera</span><span><i class="d"></i>En duda</span></div>${ver.map(fila).join('')}`
        + (arr.length > LIM ? `<button type="button" class="mzw-more" onclick="mzPesoToggle()">${mzPesoAll ? 'Ver menos' : `Ver los ${arr.length} equipos`}</button>` : '') + '</div>';
    }
    function mzTeamLogo(tm, cls) {
      return tm ? `<img class="${cls || 'mz-lg'}" src="${mzLgUrl(bxEsc(tm[3]), 64)}" alt="" loading="lazy" onerror="if(this.dataset.f)this.remove();else{this.dataset.f=1;this.src='https://a.espncdn.com/i/teamlogos/nba/500/${bxEsc(tm[3])}.png'}">` : '';
    }
    function mzChCard(it) {
      const st = MZ_CH_ST[it.estado] || MZ_CH_ST.aviso;
      const subTx = [it.parte ? mzCap(it.parte) : '', it.dia ? 'para ' + mzDia(it.dia).replace(/^el hoy$/,'hoy') : ''].filter(Boolean).join(', ');
      const sub = `${it.tm ? `<span class="mz-ab">${bxEsc(mzAb(it.tm))}</span>` : ''}${bxEsc(subTx)}<i class="mz-ago">${bxEsc(mzAgo(it.t))}</i>`;
      const extra = it.detalle && (it.tipo === 'aviso' || (it.estado !== 'baja' && it.estado !== 'dudoso')) ? `<em>${bxEsc(mzCap(it.detalle))}</em>` : '';
      const antes = it.antes && MZ_CH_ST[it.antes] && it.estado === 'regreso' ? `<span class="mz-was">antes: ${bxEsc(MZ_CH_ST[it.antes][0])}</span>` : '';
      const nv = it.tm && mzTxNuevo(it.jugador);
      const nuevo = nv && nv.tm[0] === it.tm[0] ? `<span class="mz-nw"><i class="ph ph-arrows-left-right" aria-hidden="true"></i> Nuevo en ${bxEsc(it.tm[1])} · llegó ${bxEsc(mzTxDia(nv.f))}</span>` : '';
      return `<a class="mz-ic" href="${MZ_CH_LINK}/${bxEsc(it.id)}" target="_blank" rel="noopener">
        <span class="mz-icw"><span class="mz-icph" data-hs="${bxEsc(it.jugador)}"${it.tm ? ` data-tm="${bxEsc(it.tm[2].split(' ')[0])}"` : ''}>${mzTeamLogo(it.tm)}</span>${it.tm ? mzTeamLogo(it.tm, 'mz-icb') : ''}</span>
        <span class="mz-icm"><b>${mzFvpHas(it.jugador) ? '<span class="mz-fv">★</span>' : ''}${bxEsc(it.jugador)}</b><small class="mz-sb">${sub}</small>${extra}${antes}${nuevo}</span>
        <span class="mz-st ${st[1]}">${bxEsc(st[0])}</span></a>`;
    }
    // v220 «Sin él» (versión liviana): bajo cada baja confirmada de 15+ pts, el récord de su equipo con y sin él esta temporada.
    // Datos: manzanabasket.com/api/sinel.json (bot/sin-el.mjs, 2 veces al día). Si no llegan, Lesiones queda igual que antes.
    let mzSinEl = null, mzSinElP = null;
    const mzSeK = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.'\u2019]/g, '').replace(/ (jr|sr|ii|iii|iv)$/, '').trim();
    function mzSinElLoad() {
      if (!mzSinElP) {
        mzSinElP = fetch('https://manzanabasket.com/api/sinel.json', { signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined })
          .then((r) => (r.ok ? r.json() : null)).then((d) => {
            if (!d || !d.j) return null;
            const por = {}; Object.entries(d.j).forEach(([id, v]) => { if (v && v.n && v.con && v.sin) por[mzSeK(v.n)] = { id, ...v }; });
            mzSinEl = { desde: d.desde, por };   // si llega tarde no se redibuja (no mover la lista): sale en el próximo dibujo
            return mzSinEl;
          }).catch(() => null);
      }
      return mzSinElP;
    }
    // Se pide con la página ya quieta (12 KB), para que al abrir Lesiones ya esté
    window.addEventListener('load', () => setTimeout(() => { try { mzSinElLoad(); } catch (e) { /* sin «Sin él» */ } }, 3500));
    const mzSeRec = (r) => `${r[0]}-${r[1]}`;
    // v268: quién sube sin él (puntos, tiros, rebotes, asistencias con → sin) y sus últimos partidos sin él
    const mzSeF = (x) => String(x).replace('.', ',');
    // v269: barras (como las de percentiles): gris = con él; verde = lo que sube sin él; rojo = lo que baja
    function mzSeLey() { return '<p class="mzse-ley"><span><i></i>Con él</span><span><i class="g"></i>Lo que sube sin él</span><span><i class="r"></i>Lo que baja</span></p>' + mzSeGlosa(); }
    // v275: «¿Cómo se lee?»: glosario corto que se abre al tocarlo (pedido de Camilo: la estadística era confusa)
    function mzSeGlosa() {
      return '<details class="mz-gl"><summary>¿Cómo se lee?</summary><dl>'
        + '<dt>Con él / Sin él</dt><dd>Partidos de esta temporada en que jugó o faltó.</dd>'
        + '<dt>Récord</dt><dd>Partidos ganados y perdidos: 10-14 es 10 ganados y 14 perdidos.</dd>'
        + '<dt>Anota / Recibe</dt><dd>Puntos por partido del equipo y del rival.</dd>'
        + '<dt>Con él → sin él</dt><dd>El promedio de cada jugador: 7,8 → 11,9 es que pasa de 7,8 a 11,9. En verde lo que sube y en rojo lo que baja.</dd>'
        + '<dt>Número grande</dt><dd>Cuántos puntos más (o menos) por partido mete ese jugador sin él.</dd>'
        + '<dt>Tiros</dt><dd>Tiros de campo intentados por partido (sin contar los tiros libres).</dd>'
        + '<dt>Titular</dt><dd>Empezó el partido en cancha.</dd>'
        + '</dl></details>';
    }
    // v275: una frase simple con lo que más cambia («Sin Smith juega 7,8 minutos más y mete 4,1 puntos más.»)
    function mzSeFrase(t, ape) {
      const d = (a) => (Array.isArray(a) ? Math.round((a[1] - a[0]) * 10) / 10 : 0);
      const parte = (x, sing, plu) => `${mzSeF(Math.abs(x))} ${Math.abs(x) === 1 ? sing : plu} ${x > 0 ? 'más' : 'menos'}`;
      const l = [];
      const dm = d(t.m), dp = d(t.p), dr = d(t.r), da = d(t.a);
      if (Math.abs(dm) >= 1) l.push(`juega ${parte(dm, 'minuto', 'minutos')}`);
      if (Math.abs(dp) >= 0.5) l.push(`mete ${parte(dp, 'punto', 'puntos')}`);
      const otro = Math.abs(dr) >= Math.abs(da) ? (Math.abs(dr) >= 1 ? `toma ${parte(dr, 'rebote', 'rebotes')}` : '') : (Math.abs(da) >= 1 ? `da ${parte(da, 'asistencia', 'asistencias')}` : '');
      if (otro) l.push(otro);
      if (!l.length) return '';
      const txt = l.length > 1 ? l.slice(0, -1).join(', ') + ' y ' + l[l.length - 1] : l[0];
      return `<p class="mzse-fr">Sin ${bxEsc(ape)} ${txt} por partido.</p>`;
    }
    const mzSeApe = (v) => String(v.n || '').split(' ').slice(1).join(' ') || v.n;
    const MZ_SE_TOPE = { Min: 40, Pts: 32, Tiros: 24, Reb: 13, Ast: 11 };
    const MZ_SE_NOM = { Min: 'Minutos', Pts: 'Puntos', Tiros: 'Tiros', Reb: 'Rebotes', Ast: 'Asistencias' };
    const mzSeBars = (t, tiros) => '<div class="mzse-b">' + [['Min', t.m], ['Pts', t.p], ['Tiros', tiros], ['Reb', t.r], ['Ast', t.a]].filter(([, a]) => Array.isArray(a)).map(([k, a]) => {
      const top = Math.max(MZ_SE_TOPE[k], a[0], a[1]), w = (x) => Math.max(0, Math.min(100, (x / top) * 100)).toFixed(1);
      const d = Math.round((a[1] - a[0]) * 10) / 10, cl = d >= 0.5 ? 'g' : d <= -0.5 ? 'r' : '';
      return `<div class="mzse-br ${cl}"><span class="k">${MZ_SE_NOM[k]}</span><span class="tr"><i style="width:${w(Math.min(a[0], a[1]))}%"></i><i class="d" style="width:${w(Math.abs(a[1] - a[0]))}%"></i></span>`
        + `<span class="v">${mzSeF(a[0])}<i>→</i><b>${mzSeF(a[1])}</b></span></div>`;
    }).join('') + '</div>';
    // v268: quién entra de titular cuando él falta (y cuánto promedia sin él)
    // v271 (opción C): en la ficha del compañero: si la figura de su equipo está de baja o en duda, cuánto promedia él sin esa figura
    async function mzInjGet() {
      if (!mzInjCache || Date.now() - mzInjCache.t > 600000) {
        const r = await fetch(`${MZ_API}/injuries`);
        if (!r.ok) return null;
        const teams = mzParseInjuries(await r.json());
        if (teams.length) mzInjCache = { t: Date.now(), teams };
      }
      return mzInjCache;
    }
    async function mzSinElFicha(ab, pid) {
      const [se, inj] = await Promise.all([mzSinElLoad(), mzInjGet().catch(() => null)]);
      if (!se || !inj || !ab || !pid) return '';
      const est = {};
      inj.teams.forEach((t) => t.list.forEach((x) => { est[mzSeK(x.name)] = /^out$/i.test(x.status) ? 'baja' : /day-to-day|questionable|doubtful/i.test(x.status) ? 'en duda' : ''; }));
      let best = null;
      Object.values(se.por).forEach((v) => {
        if (String(v.eq || '').toUpperCase() !== String(ab).toUpperCase() || String(v.id) === String(pid) || !est[mzSeK(v.n)]) return;
        const t = v.reemplazo && String(v.reemplazo.id) === String(pid) ? { ...v.reemplazo, tit: v.reemplazo.tit } : (v.tiran || []).find((x) => String(x.id) === String(pid));
        if (t && (!best || v.ppg > best.v.ppg)) best = { v, t, e: est[mzSeK(v.n)] };
      });
      if (!best) return '';
      const { v, t, e } = best, ape = bxEsc(String(v.n).split(' ').slice(1).join(' ') || v.n);
      const yo = bxEsc(String(currentCardData?.lastName || '').toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()) || 'Él');
      const p = t.p || null, dp = p ? Math.round((p[1] - p[0]) * 10) / 10 : null;
      const frase = Array.isArray(t.tit)
        ? `Sin ${ape}, ${yo} fue titular en ${t.tit[2]} de ${t.tit[3]} partidos${p ? ` y promedia <strong>${mzSeF(p[1])} pts</strong> (${dp >= 0 ? '+' : '−'}${mzSeF(Math.abs(dp))})` : ''}.`
        : p ? `Sin ${ape}, ${yo} promedia <strong>${mzSeF(p[1])} pts</strong> (${dp >= 0 ? '+' : '−'}${mzSeF(Math.abs(dp))}) en ${t.pj} partidos.` : `Sin ${ape}, ${yo} tira ${mzSeF(t.sin)} veces por partido (${mzSeF(t.con)} con él).`;
      return `<div class="mzk-se"><div class="mzk-se-h"><img src="https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${encodeURIComponent(v.id)}.png&w=96&h=70" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`
        + `<div><b>Su equipo juega sin ${bxEsc(v.n)}</b><em class="${e === 'baja' ? 'r' : 'y'}">${e === 'baja' ? 'Baja' : 'En duda'} · ${mzSeF(v.ppg)} pts por partido</em></div></div>`
        + `<p class="mzk-se-f">${frase}</p>${mzSeBars(t, t.t || [t.con, t.sin])}${mzSeLey()}`
        + `<p class="mzk-dn">Esta temporada. Récord del equipo sin él: ${mzSeRec(v.sin.r)} (con él: ${mzSeRec(v.con.r)}).</p></div>`;
    }
    function mzSeTitular(v, excluir) {
      const t = v.reemplazo;
      if (!t || (excluir && excluir.has(mzSeK(t.n)))) return '';
      const dp = Math.round((t.p[1] - t.p[0]) * 10) / 10;
      return `<p class="mzse-h">Entra de titular</p><div class="mzse-t mzse-tit"><img src="https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${encodeURIComponent(t.id)}.png&w=96&h=70" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`
        + `<span><b>${bxEsc(t.n)}</b><em>Titular en ${t.tit[2]} de ${t.tit[3]} partidos sin él${t.tit[1] ? ` (con él: ${t.tit[0]} de ${t.tit[1]})` : ''}</em></span>`
        + `<strong class="${dp >= 0 ? '' : 'r'}">${dp >= 0 ? '+' : '−'}${mzSeF(Math.abs(dp))}<small>pts por partido</small></strong>${mzSeFrase(t, mzSeApe(v))}${mzSeBars(t, t.t)}</div>`;
    }
    function mzSeSuben(v, max, excluir) {
      const tit = v.reemplazo && !(excluir && excluir.has(mzSeK(v.reemplazo.n))) ? v.reemplazo.id : '';
      return (v.tiran || []).filter((t) => (!excluir || !excluir.has(mzSeK(t.n))) && t.id !== tit).slice(0, max).map((t) => {
        const dp = t.p ? Math.round((t.p[1] - t.p[0]) * 10) / 10 : null;
        return `<div class="mzse-t"><img src="https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${encodeURIComponent(t.id)}.png&w=96&h=70" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`
          + `<span><b>${bxEsc(t.n)}</b><em>${t.pj} partidos sin él</em></span>`
          + (dp !== null ? `<strong class="${dp >= 0 ? '' : 'r'}">${dp >= 0 ? '+' : '−'}${mzSeF(Math.abs(dp))}<small>pts por partido</small></strong>` : `<strong>+${mzSeF(t.d)}<small>tiros por partido</small></strong>`) + mzSeFrase(t, mzSeApe(v)) + mzSeBars(t, [t.con, t.sin]) + '</div>';
      }).join('');
    }
    function mzSeUlt(v) {
      if (!(v.ult || []).length) return '';
      const f = (d) => { const x = new Date(d + 'T12:00:00Z'); return isNaN(x) ? '' : x.toLocaleDateString('es-CL', { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', ''); };
      return `<p class="mzse-h">Últimos partidos sin él</p><div class="mzse-u">${v.ult.map(([g, pf, pc, riv, casa, d]) => `<span class="${g ? 'g' : 'p'}"><b>${g ? 'G' : 'P'}</b>${pf}-${pc}<em>${casa ? 'vs' : '@'} ${bxEsc(riv)} · ${f(d)}</em></span>`).join('')}</div>`;
    }
    function mzSinElRow(it) {
      if (!mzSinEl || it.estado !== 'baja' || !it.jugador) return '';
      const v = mzSinEl.por[mzSeK(it.jugador)];
      if (!v || !(v.ppg >= 15)) return '';
      const pct = (r) => r[0] / Math.max(1, r[0] + r[1]), dif = pct(v.sin.r) - pct(v.con.r);
      return `<div class="mzse" data-k="${bxEsc(mzSeK(it.jugador))}"><span>Sin él <b class="${dif <= -0.1 ? 'p' : dif >= 0.1 ? 'g' : ''}">${mzSeRec(v.sin.r)}</b> <i>·</i> con él ${mzSeRec(v.con.r)}</span>`
        + `<button type="button" aria-expanded="false" onclick="mzSinElTog(this)">Ver ▾</button></div>`;
    }
    function mzSinElTog(btn) {
      const row = btn.closest('.mzse'); if (!row || !mzSinEl) return;
      const v = mzSinEl.por[row.dataset.k]; if (!v) return;
      const ab = row.classList.toggle('on');
      btn.setAttribute('aria-expanded', ab); btn.textContent = ab ? 'Cerrar ▴' : 'Ver ▾';
      if (!ab) { if (row.nextElementSibling?.classList.contains('mzse-p')) row.nextElementSibling.remove(); return; }
      const f1 = (x) => String(x).replace('.', ',');
      const bajasHoy = new Set([...document.querySelectorAll('#mz-inj .mz-ic')].filter((a) => a.querySelector('.mz-st.r')).map((a) => mzSeK(a.querySelector('.mz-icm b')?.textContent.replace('★', ''))));
      const tir = (v.tiran || []).filter((t) => !bajasHoy.has(mzSeK(t.n)));
      const sinN = v.sin.r[0] + v.sin.r[1];
      row.insertAdjacentHTML('afterend', `<div class="mzse-p"><div class="mzse-v"><div><small>Con él</small><b>${mzSeRec(v.con.r)}</b><em>ganados-perdidos<br>Anota ${f1(v.con.pf)} · Recibe ${f1(v.con.pc)}</em></div>`
        + `<div class="s"><small>Sin él</small><b>${mzSeRec(v.sin.r)}</b><em>ganados-perdidos<br>Anota ${f1(v.sin.pf)} · Recibe ${f1(v.sin.pc)}</em></div></div>`
        + (sinN < 5 ? `<p class="mzse-mc">Muestra chica: solo ${sinN} partidos sin él.</p>` : '')
        + mzSeLey() + mzSeTitular(v, bajasHoy)
        + (mzSeSuben(v, 3, bajasHoy) ? `<p class="mzse-h">${mzSeTitular(v, bajasHoy) ? 'Quién más sube sin él' : 'Quién sube sin él'}</p>` + mzSeSuben(v, 3, bajasHoy) : '')
        + mzSeUlt(v)
        + `<p class="mzse-n">Récord de su equipo esta temporada. También influyen los rivales y otras bajas.</p></div>`);
    }
    // Quintetos: lista vertical con foto, posición y nombre completo (plantilla de ESPN)
    const MZ_POS_ORD = { PG: 0, G: 1, SG: 2, GF: 3, SF: 4, F: 5, PF: 6, FC: 7, C: 8 };
    const mzRosterCache = {};
    function mzRoster(tm) {
      if (!mzRosterCache[tm[3]]) {
        mzRosterCache[tm[3]] = fetch(`${MZ_API}/teams/${tm[3]}/roster`).then((r) => (r.ok ? r.json() : null)).then((d) => {
          const out = [];
          const add = (a) => { if (a && a.displayName) out.push(a); };
          (d?.athletes || []).forEach((a) => (Array.isArray(a.items) ? a.items.forEach(add) : add(a)));
          return out;
        }).catch(() => { delete mzRosterCache[tm[3]]; return []; });
      }
      return mzRosterCache[tm[3]];
    }
    function mzQnClean(n) { return String(n || '').replace(/\s*(v[ií]a|via)\s*@\S+.*$/i, '').replace(/\s*@\S+\s*$/, '').trim(); }
    function mzChLineup(l) {
      const tag = l.nota === 'titulares' ? 'Titulares' : 'Iniciales';
      const raw = (l.jugadores || []);
      const via = raw.some((n) => /@\S+/.test(n));
      const names = raw.map(mzQnClean).filter(Boolean);
      const col = ((l.tm && CX_COL[l.tm[0]]) || ['#222222'])[0];
      const hdr = `--tcx:${col}`;   // v194: el brillo lo pone el CSS
      return `<a class="mz-card mz-qn" href="${MZ_CH_LINK}/${bxEsc(l.id)}" target="_blank" rel="noopener">
        <div class="mz-th mzx-tc" style="${hdr}"><img class="mzx-wm" src="${mzLgUrl(bxEsc(l.tm[3]), 200)}" loading="lazy" alt="" onerror="this.remove()">${mzTeamLogo(l.tm, '')}<b>${bxEsc(l.tm[1])}</b><span class="mz-qt">${tag}${l.dia ? ' · ' + bxEsc(mzDia(l.dia)) : ''} · ${bxEsc(mzAgo(l.t))}</span></div>
        <div class="mz-q5v" data-tm="${bxEsc(l.tm[2].split(' ')[0])}">${names.map((n) => `<div class="mz-qr" data-n="${bxEsc(n)}"><span class="mz-qph">${bxEsc(n.slice(0, 2).toUpperCase())}</span><em class="mz-qpos">–</em><b>${bxEsc(n)}</b></div>`).join('')}</div>
        ${via ? '<div class="mz-qvia">Vía @manzanaNBA</div>' : ''}</a>`;
    }
    // Completa fotos, posiciones y nombres; ordena de base a pívot
    function mzQnFill(root) {
      (root || document).querySelectorAll('.mz-q5v[data-tm]').forEach(async (box) => {
        const tm = mzTeam(box.getAttribute('data-tm'));
        if (!tm) return;
        const ros = await mzRoster(tm);
        if (!ros.length || !box.isConnected) return;
        const rows = [...box.querySelectorAll('.mz-qr')];
        rows.forEach((row) => {
          const q = nbaNorm(row.getAttribute('data-n'));
          const a = ros.find((x) => nbaNorm(x.lastName || '') === q) || ros.find((x) => nbaNorm(x.displayName) === q)
            || ros.find((x) => nbaNorm(x.displayName).endsWith(' ' + q)) || ros.find((x) => nbaNorm(x.displayName).includes(q));
          if (!a) return;
          const pos = a.position?.abbreviation || '';
          row.dataset.o = pos in MZ_POS_ORD ? MZ_POS_ORD[pos] : 9;
          row.querySelector('.mz-qpos').textContent = pos || '–';
          row.querySelector('b').textContent = a.displayName;
          const href = a.headshot?.href;
          if (href) {
            const im = new Image();
            im.alt = '';
            im.onload = () => { const ph = row.querySelector('.mz-qph'); ph.textContent = ''; ph.appendChild(im); };
            im.src = href;
          }
        });
        rows.sort((x, y) => Number(x.dataset.o ?? 9) - Number(y.dataset.o ?? 9)).forEach((r) => box.appendChild(r));
      });
    }
    function mzSetChFilter(f) {
      mzChFilter = f;
      try { localStorage.setItem('mz_ch_filter', f); } catch (e) { /* sin almacenamiento */ }
      mzDrawCh();
      const sc = document.getElementById('mz-body'), ch = document.querySelector('#mz-inj .mz-chips');
      if (sc && ch && sc.scrollTop > ch.offsetTop) sc.scrollTop = ch.offsetTop;
    }
    function mzSetChAll(v) { mzChAll = v; mzDrawCh(); }
    function mzDismissChBanner() {
      try { localStorage.setItem('mz_ch_banner', '1'); } catch (e) { /* sin almacenamiento */ }
      document.getElementById('mz-chb')?.remove();
    }
    function mzRenderInj(body) {
      if (mzInjSrc === 'espn') { mzRenderInjEspn(body); return; }
      body.innerHTML = `<div id="mz-inj" class="mz-list">${mzInjToggle()}${mzSk('Cargando reportes del canal…')}</div>`;
      (async () => {
        try {
          const d = await mzFetchCh();
          await nbaDataReady;
          // Mercado: se espera poco a ESPN; si tarda, la lista sale igual y se completa al llegar
          await Promise.all([mzLoadToday(), Promise.race([mzTxLoad(), new Promise((r) => setTimeout(r, 1500))]), Promise.race([mzSinElLoad(), new Promise((r) => setTimeout(r, 1500))])]);
          if (mzTab !== 'inj' || !document.getElementById('mz-inj')) return;
          mzDrawCh();
        } catch (e) {
          console.warn('Lesionados (canal):', e);
          if (mzTab !== 'inj') return;
          mzInjSrc = 'espn';
          mzRenderInjEspn(body);
          const b = document.getElementById('mz-inj');
          if (b) b.insertAdjacentHTML('beforebegin', '<p class="mz-hint">No pude leer el canal ahora; te muestro el parte de ESPN.</p>');
        }
      })();
    }
    const mzAb = (t) => t[2].split(' ').find((x) => x.length === 3) || t[2].split(' ')[0];
    // Redibujo automático (llegan equipos en segundo plano): agrupa varios en uno y no mueve la lista
    let mzDrawChT = null;
    function mzDrawChSoon() { clearTimeout(mzDrawChT); mzDrawChT = setTimeout(() => mzDrawCh(true), 600); }
    function mzDrawCh(keepScroll) {
      const box = document.getElementById('mz-inj');
      if (!box || !mzCh) return;
      const scEl = document.getElementById('mz-body'), scTop = scEl ? scEl.scrollTop : 0;
      const built = mzChBuild(mzCh.data);
      const { lineups } = built;
      const players = built.players.filter((p) => !p.old), oldPlayers = built.players.filter((p) => p.old);
      // Partidos de hoy segun la pizarra
      const games = [];
      mzTodayEvents().forEach((ev) => {
        const cs = ev.competitions?.[0]?.competitors || [];
        const aw = cs.find((c) => c.homeAway === 'away'), hm = cs.find((c) => c.homeAway === 'home');
        const a = mzTeam(aw?.team?.abbreviation) || mzTeam(aw?.team?.displayName), h = mzTeam(hm?.team?.abbreviation) || mzTeam(hm?.team?.displayName);
        if (a && h) games.push({ a, h });
      });
      const playing = new Set(); games.forEach((g) => { playing.add(g.a[0]); playing.add(g.h[0]); });
      const hasGames = games.length > 0;
      const byGames = hasGames && !mzChAll;
      const sortIt = (x, y) => ((MZ_CH_ST[x.estado] || [0, 0, 9])[2] - (MZ_CH_ST[y.estado] || [0, 0, 9])[2]) || (x.t < y.t ? 1 : -1);

      const rumores = [...(mzCh.data.rumores || [])].sort((a, b) => (a.t < b.t ? 1 : -1));
      // Jugadores que el canal marca con «traspaso pendiente» (llegan como parte de lesiones): también van al chip Traspasos
      const pend = built.players.filter((p) => /traspas/i.test(p.parte || '')).sort((a, b) => (a.t < b.t ? 1 : -1));
      const txList = (mzTx && mzTx.list) || [];
      const nTras = rumores.length + pend.length + txList.filter((e) => e.trs.length).length || txList.length;
      const hasMine = mzFvpGet().length > 0 || mzFavGet().length > 0;
      if (mzChFilter === 'rum' && !nTras) mzChFilter = 'all';
      if (mzChFilter === 'mine' && !hasMine) mzChFilter = 'all';
      const pesoArr = mzPesoCalc(players, byGames ? playing : null);
      const pesoBy = {}; pesoArr.forEach((e) => { pesoBy[e.tm[0]] = e; });
      if (mzChFilter === 'peso' && mzPesoModo !== 'chip') mzChFilter = 'all';
      const cnt = (f) => (f === 'quin' ? lineups.length : f === 'rum' ? nTras : f === 'peso' ? pesoArr.length : players.filter((p) => mzChFilterOk(p, f)).length);
      const chips = (hasMine ? [['mine', '★ Míos']] : []).concat(MZ_CH_FILTERS.slice(0, 1), mzPesoModo === 'chip' && pesoArr.length ? [['peso', '<i class="ph ph-trend-down" aria-hidden="true"></i> Pesan']] : [], MZ_CH_FILTERS.slice(1), nTras ? [['rum', 'Traspasos']] : []).map(([k, l]) => `<button type="button" class="${k === mzChFilter ? 'on' : ''}" onclick="mzSetChFilter('${k}')">${l} <i>${cnt(k)}</i></button>`).join('');
      const seg = hasGames ? `<div class="mz-seg"><button type="button" class="${byGames ? 'on' : ''}" onclick="mzSetChAll(false)">Partidos de hoy</button><button type="button" class="${!byGames ? 'on' : ''}" onclick="mzSetChAll(true)">Toda la liga</button></div>` : '';
      const gen = mzCh.data.generado ? mzAgo(mzCh.data.generado) : '';
      let dismissed = false; try { dismissed = localStorage.getItem('mz_ch_banner') === '1'; } catch (e) { /* ok */ }
      const banner = dismissed ? '' : `<div class="mz-chb" id="mz-chb"><span><i class="ph ph-megaphone" aria-hidden="true"></i> Lesiones al minuto, resultados y encuestas diarias (¿quién gana?, MVP de la noche) en nuestro canal de Telegram.</span><a class="mz-link" href="${MZ_CH_LINK}" target="_blank" rel="noopener">Abrir canal</a><button type="button" aria-label="Cerrar" onclick="mzDismissChBanner()">✕</button></div>`;
      let dayTxt = '';
      if (byGames) { const e0 = mzTodayEvents()[0]; const d0 = e0 && new Date(e0.date); if (d0 && !isNaN(d0.getTime())) dayTxt = `Partidos del ${d0.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'long' })} · `; }
      const fresh = `<p class="mz-hint">${dayTxt}${players.length} jugadores vigentes${oldPlayers.length ? ` (+${oldPlayers.length} reportes anteriores abajo)` : ''} · último reporte nuevo del canal ${gen ? bxEsc(gen) : ''}. Toca una tarjeta para ver el mensaje original.</p>`;

      let body = '';
      if (mzChFilter === 'rum') {
        const pendHtml = pend.length ? `<div class="mz-card"><div class="mz-th"><b>⏳ Traspaso pendiente</b><span class="mz-qt">${pend.length}</span></div>${pend.map(mzChCard).join('')}</div>` : '';
        body = pendHtml + (rumores.length ? '<p class="mz-hint">Del canal: rumores y traspasos al minuto.</p>' : '') + rumores.map((r) => `<div class="mz-rum"><div class="mz-rum-h"><b>${r.tipo === 'traspaso' ? '<i class="ph ph-check-circle" aria-hidden="true"></i> Traspaso' : '<i class="ph ph-arrows-clockwise" aria-hidden="true"></i> Rumor'}</b><small>${bxEsc(mzAgo(r.t))}</small></div><p>${bxEsc(r.detalle)}</p>${r.tipo === 'traspaso' ? '' : '<em>Aún no confirmado: se informa según fuentes.</em>'}</div>`).join('') + mzTxHtml();
        if (!body) body = mzVacio('Sin movimientos por ahora.', 1);
      } else if (mzChFilter === 'peso') {
        body = mzBajasPesoHtml(pesoArr, byGames ? playing : null);
      } else if (mzChFilter === 'quin') {
        let ls = lineups;
        if (byGames) { const inG = ls.filter((l) => playing.has(l.tm[0])); ls = inG.length ? inG : ls; }
        ls = [...ls].sort((a, b) => (a.t < b.t ? 1 : -1));
        body = ls.length ? ls.map(mzChLineup).join('') : mzVacio('No hay quintetos de las últimas 24 horas. Se publican cerca de cada partido.');
      } else {
        const list = players.filter((p) => mzChFilterOk(p, mzChFilter)).sort(sortIt);
        const col = (t) => ((t && CX_COL[t[0]]) || ['#222222'])[0];
        const tcBg = (ta, tb) => (ta ? `--tcx:${col(ta)}${tb ? `;--tcy:${col(tb)}` : ''}` : '');   // v194: el brillo lo pone el CSS
        const wm = (t) => (t ? `<img class="mzx-wm" src="${mzLgUrl(bxEsc(t[3]), 200)}" loading="lazy" alt="" onerror="this.remove()">` : '');
        const verPeso = mzPesoModo === 'partido' && ['all', 'baja', 'dudoso'].includes(mzChFilter);
        const group = (title, logos, arr, ta, tb) => (arr.length ? `<div class="mz-card"><div class="mz-th${ta ? ' mzx-tc' : ''}${tb ? ' two' : ''}" style="${tcBg(ta, tb)}">${ta && !tb ? wm(ta) : ''}${logos}<b>${bxEsc(title)}</b>${verPeso && ta && !tb && pesoBy[ta[0]] ? `<span class="mzw-hb${pesoBy[ta[0]].d > pesoBy[ta[0]].f ? ' d' : ''}">−${mzF1(pesoBy[ta[0]].f + pesoBy[ta[0]].d)} pts</span>` : ''}<span class="mz-qt">${arr.length}</span></div>${verPeso && ta && tb ? mzPesoStrip(pesoBy, [ta, tb]) : ''}${arr.map((p) => mzChCard(p) + mzSinElRow(p)).join('')}</div>` : '');
        const used = new Set();
        if (byGames) {
          games.forEach((g) => {
            const arr = list.filter((p) => p.tm && (p.tm[0] === g.a[0] || p.tm[0] === g.h[0])).sort((x, y) => (x.tm[0] === y.tm[0] ? 0 : x.tm[0] === g.a[0] ? -1 : 1));
            arr.forEach((p) => used.add(p));
            body += group(`${mzAb(g.a)} @ ${mzAb(g.h)}`, mzTeamLogo(g.a, '') + mzTeamLogo(g.h, ''), arr, g.a, g.h);
          });
          const otros = list.filter((p) => !used.has(p) && p.tm);
          const byTeam = {}; otros.forEach((p) => { (byTeam[p.tm[1]] = byTeam[p.tm[1]] || []).push(p); });
          const resto = Object.keys(byTeam).sort().map((n) => byTeam[n]).flat();
          body += group('Otros equipos (no juegan hoy)', '', resto);
        } else {
          const byTeam = {};
          list.filter((p) => p.tm).forEach((p) => { (byTeam[p.tm[1]] = byTeam[p.tm[1]] || []).push(p); });
          Object.keys(byTeam).sort().forEach((n) => { body += group(n, mzTeamLogo(byTeam[n][0].tm, ''), byTeam[n], byTeam[n][0].tm); });
        }
        body += group('Equipo por confirmar', '', list.filter((p) => !p.tm));
        if (!body) body = mzVacio('Nada para mostrar con este filtro.');
        const oldList = oldPlayers.filter((p) => mzChFilterOk(p, mzChFilter)).sort((x, y) => (x.t < y.t ? 1 : -1));
        if (oldList.length) body += `<details class="mz-old"><summary>Reportes anteriores (${oldList.length}) · ya pasó el día</summary>${oldList.map(mzChCard).join('')}</details>`;
      }
      box.innerHTML = mzInjToggle() + banner + `<div class="mz-chips">${chips}</div>` + (mzChFilter === 'rum' ? '' : seg + mzInjInfo(players.length, gen, MZ_ST_LEG + fresh)) + body +
        `<a class="mz-btn" href="${MZ_CH_LINK}" target="_blank" rel="noopener">Seguir los reportes en Telegram</a>`;
      mlFillPhotos(box);
      mzQnFill(box);
      const chOn = box.querySelector('.mz-chips .on'); if (chOn) chOn.parentNode.scrollLeft = Math.max(0, chOn.offsetLeft - 60);
      if (keepScroll && scEl) { scEl.scrollTop = scTop; requestAnimationFrame(() => { scEl.scrollTop = scTop; }); }
    }

    /* ---------------- 3. LÍDERES ---------------- */
    const MZ_LEADS = [['PTS', 'Puntos', ''], ['REB', 'Rebotes', ''], ['AST', 'Asistencias', ''], ['FG3M', 'Triples', ''], ['BLK', 'Bloqueos', ''], ['STL', 'Robos', ''],
      ['FG_PCT', '% Tiros', '%'], ['FG3_PCT', '% Triples', '%'], ['FG3A', 'Triples intentados', ''], ['FTM', 'Libres', ''], ['PLUS_MINUS', '+/-', ''], ['DD', 'Dobles-dobles', 'n'], ['TD', 'Triples-dobles', 'n']];
    // Valor de una estadística; "FG3M" (triples anotados por partido) se calcula con intentados x porcentaje
    function mzLeadVal(p, k) {
      const st = p && p.stats;
      if (!st) return null;
      if (k === 'FG3M') {
        const a = st.FG3A && st.FG3A.valor, pc = st.FG3_PCT && st.FG3_PCT.valor;
        return typeof a === 'number' && typeof pc === 'number' ? Math.round(a * pc) / 100 : null;
      }
      const v = st[k] && st[k].valor;
      return typeof v === 'number' ? v : null;
    }
    function mzSetLead(k) {
      mzLeaderKey = k;
      mzRenderLead();
    }
    /* Líderes: Estadísticas | Posiciones | Calientes y fríos */
    let mzLeadView = 'stats', mzPosConf = 'E', mzStandCache = null, mzStandAt = 0;
    const MZ_LV = [['stats', 'Estadísticas'], ['pos', 'Posiciones'], ['hot', 'Calientes'], ['nov', 'Novatos'], ['cmp', 'Comparar']];
    // v293: etiqueta «Nuevo» en lo que casi nadie encontró (Novatos, Ataque y defensa, Dobles-dobles). Se apaga sola el 9 de
    // enero o, para cada persona, apenas abre esa sección. Un punto naranja en «Líderes» (barra de abajo) avisa que hay algo nuevo.
    const MZ_NUEVO_HASTA = new Date(2027, 0, 9).getTime(), MZ_NUEVOS = ['nov', 'ataque', 'dobles'];
    function mzVistos() { try { return JSON.parse(localStorage.getItem('mzVisto') || '{}') || {}; } catch (e) { return {}; } }
    function mzNuevo(k) { return Date.now() < MZ_NUEVO_HASTA && !mzVistos()[k]; }
    function mzVisto(k) {
      const v = mzVistos(); if (v[k] || Date.now() >= MZ_NUEVO_HASTA) return;
      v[k] = 1; try { localStorage.setItem('mzVisto', JSON.stringify(v)); } catch (e) { /* nada */ }
      mzNuevoNav();
    }
    const mzNvTag = (k) => (mzNuevo(k) ? '<span class="mz-nv">Nuevo</span>' : '');
    function mzNuevoNav() {
      const b = document.querySelector('#mz-tabbar [data-tb="lead"] .tbc'); if (!b) return;
      const on = MZ_NUEVOS.some(mzNuevo) && !mzVistos().lider;   // el punto se va al abrir Líderes una vez
      let d = b.querySelector('.mz-nvdot');
      if (on && !d) { d = document.createElement('i'); d.className = 'mz-nvdot'; d.setAttribute('aria-hidden', 'true'); b.appendChild(d); } else if (!on && d) d.remove();
    }
    try { mzNuevoNav(); } catch (e) { /* nada */ }
    function mzNuevoAviso() {
      if (!MZ_NUEVOS.some(mzNuevo) || mzVistos().aviso) return '';
      const l = [['nov', 'Novatos', "mzSetLeadView('nov')"], ['ataque', 'Ataque y defensa', "mzLeadView='pos';mzPosConf='L';mzRenderLead()"], ['dobles', 'Dobles-dobles', "mzLeadView='stats';mzSetLead('DD')"]]
        .map(([k, t, f]) => `<button type="button" class="${mzNuevo(k) ? '' : 'visto'}" onclick="${f}">${t}</button>`).join('');
      return `<div class="mz-nvav" role="note"><p><b>Nuevo en Líderes.</b> Tócalos para verlos:</p><div>${l}</div><button type="button" class="x" aria-label="Cerrar aviso" onclick="mzVisto('aviso');this.parentNode.remove()">×</button></div>`;
    }
    function mzLeadSeg() {
      const cur = mzTab === 'cmp' ? 'cmp' : mzLeadView;
      return `<div class="mz-seg mzp-seg mzp-seg4 mzp-seg5">${MZ_LV.map(([k, l]) => `<button type="button" class="${k === cur ? 'on' : ''}" onclick="mzSetLeadView('${k}')">${l}${k === 'nov' ? mzNvTag('nov') : ''}</button>`).join('')}</div>`;
    }
    function mzSetLeadView(v) {
      if (v === 'cmp') mzTab = 'cmp'; else { mzTab = 'lead'; mzLeadView = v; }
      renderManzanaHub();
    }
    function mzRenderLead() {
      const body = document.getElementById('mz-body');
      if (!body) return;
      // v293: lo que se está mirando deja de ser «nuevo» para esta persona
      if (mzTab === 'lead') { mzVisto('lider'); if (mzLeadView === 'nov') mzVisto('nov'); else if (mzLeadView === 'pos' && mzPosConf === 'L') mzVisto('ataque'); else if (mzLeadView === 'stats' && (mzLeaderKey === 'DD' || mzLeaderKey === 'TD')) mzVisto('dobles'); }
      body.innerHTML = mzNuevoAviso() + mzLeadSeg() + '<div id="mzp-view"></div>';
      const box = document.getElementById('mzp-view');
      if (mzLeadView === 'pos') mzRenderPos(box);
      else if (mzLeadView === 'hot') mzRenderHot(box);
      else if (mzLeadView === 'nov') mzRenderNov(box);
      else mzRenderLeadStats(box);
    }
    // v272: tabla de posiciones de ESPN con reintento y copia guardada en el teléfono (antes, si ESPN fallaba una vez,
    // «Posiciones» y la hoja de cada equipo mostraban «No pudimos cargar»). La copia guarda solo lo que se usa (~40 KB).
    const MZ_STAND_KEY = 'mz_stand_v1';
    let mzStandRawP = null, mzStandRawAt = 0;
    function mzStandRaw() {
      if (mzStandRawP && Date.now() - mzStandRawAt < 600000) return mzStandRawP;
      mzStandRawAt = Date.now();
      const url = 'https://site.api.espn.com/apis/v2/sports/basketball/nba/standings';
      const una = (q) => fetch(url + q, { signal: AbortSignal.timeout ? AbortSignal.timeout(9000) : undefined }).then((r) => { if (!r.ok) throw new Error('standings ' + r.status); return r.json(); })
        .then((j) => { if (!(j && j.children && j.children.length)) throw new Error('standings vacio'); return j; });
      mzStandRawP = una('').catch(() => new Promise((ok) => setTimeout(ok, 1200)).then(() => una('?_=' + Date.now()))).then((j) => {
        try {
          const lite = { children: j.children.map((c) => ({ name: c.name, standings: { entries: ((c.standings && c.standings.entries) || []).map((e) => ({ team: { id: e.team.id, abbreviation: e.team.abbreviation }, stats: (e.stats || []).map((x) => ({ name: x.name, type: x.type, value: x.value, displayValue: x.displayValue })) })) } })) };
          localStorage.setItem(MZ_STAND_KEY, JSON.stringify({ t: Date.now(), j: lite }));
        } catch (e) { /* sin copia */ }
        return j;
      }).catch((err) => {
        mzStandRawP = null;
        try { const c = JSON.parse(localStorage.getItem(MZ_STAND_KEY) || 'null'); if (c && c.j && Date.now() - c.t < 3 * 864e5) return { ...c.j, _copia: c.t }; } catch (e) { /* sin copia */ }
        throw err;
      });
      return mzStandRawP;
    }
    async function mzGetStand() {
      if (mzStandCache && Date.now() - mzStandAt < 600000) return mzStandCache;
      const j = await mzStandRaw(), out = {};
      (j.children || []).forEach((c) => {
        out[/^east/i.test(c.name) ? 'E' : 'W'] = c.standings.entries.map((e) => {
          const s = {}; e.stats.forEach((x) => { s[x.name] = x.displayValue; });
          return { id: e.team.id, ab: e.team.abbreviation, s };
        }).sort((a, b) => (+a.s.playoffSeed) - (+b.s.playoffSeed));
      });
      if (!out.E || !out.W) throw new Error('standings vacio');
      if (j._copia) { out._copia = j._copia; return out; }   // copia guardada: no se deja en caché, así el próximo intento vuelve a ESPN
      mzStandCache = out; mzStandAt = Date.now();
      return out;
    }
    // Victorias proyectadas a 82 juegos si el equipo mantiene su porcentaje actual (no es un pronóstico)
    function mzProj(r) { const w = +r.s.wins, l = +r.s.losses; return w + l > 0 ? Math.round((w / (w + l)) * 82) : '–'; }
    const mzPosRach = (v) => String(v || '-').replace('W', 'G').replace('L', 'P');
    function mzSetPosConf(c) { mzPosConf = c; mzRenderLead(); }
    // v308: la barra de Posiciones suma «Por posición» (defensa por posición: lo que permite cada equipo a bases, aleros y pívots)
    function mzPosSeg() {
      const b = (k, l) => `<button type="button" class="${mzPosConf === k ? 'on' : ''}" onclick="mzSetPosConf('${k}')">${l}</button>`;
      return `<div class="mz-seg mzp-seg mzp-seg4 mzdp-seg">${b('E', 'Este')}${b('W', 'Oeste')}${b('L', 'Ataque y defensa' + mzNvTag('ataque'))}${b('D', 'Por posición')}</div>`;
    }
    function mzRenderPos(box) {
      if (mzPosConf === 'D') { mzRenderDefPos(box); return; }
      box.innerHTML = mzSk('Cargando posiciones…', 8);
      mzGetStand().then((st) => {
        if (mzTab !== 'lead' || mzLeadView !== 'pos') return;
        const seg = mzPosSeg();
        if (mzPosConf === 'L') {
          mzUso('ataque');
          if (mzLigaBase !== '100') { box.innerHTML = seg + mzLigaHtml(st); return; }
          box.innerHTML = seg + mzSk('Calculando las posesiones…', 6);
          mzByTeam().then((bt) => { if (mzTab === 'lead' && mzLeadView === 'pos' && mzPosConf === 'L') box.innerHTML = seg + mzLigaHtml(st, bt); })
            .catch(() => { mzErrMide('no cargó: posesiones'); mzLigaBase = 'pj'; box.innerHTML = seg + '<p class="mzp-cah">No pudimos calcular las posesiones ahora: se muestran los puntos por partido.</p>' + mzLigaHtml(st); });
          return;
        }
        const rows = st[mzPosConf];
        let h = seg;
        h += `<p class="mzp-cah">${MZ_CAL_IC}Toca un equipo para ver su calendario, descargarlo en imagen o agregarlo a tu calendario.</p>` + '<div class="mzp-t"><div class="mzp-h"><span>#</span><span class="l">Equipo</span><span>G</span><span>P</span><span title="Victorias proyectadas a 82 juegos al ritmo actual">Proy.</span><span>DIF</span><span>Rach.</span><span>U10</span></div>';
        rows.forEach((r, i) => {
          if (i === 6) h += '<div class="mzp-sep">Play-In</div>';
          if (i === 10) h += '<div class="mzp-sep">Fuera de zona</div>';
          const sk = mzPosRach(r.s.streak);
          h += `<div class="mzp-r${i < 6 ? ' po' : i < 10 ? ' pi' : ''}" onclick="mzToggleCal('${r.id}',this)" aria-expanded="false"><span class="rk">${bxEsc(r.s.playoffSeed)}</span><span class="l">${mlLogo(r.ab, 22)}<b>${bxEsc(r.ab)}</b>${MZ_CAL_IC}</span><span>${bxEsc(r.s.wins)}</span><span>${bxEsc(r.s.losses)}</span><span class="pj">${mzProj(r)}</span><span>${bxEsc(r.s.differential)}</span><span class="${sk[0] === 'G' ? 'w' : 'lo'}">${bxEsc(sk)}</span><span>${bxEsc(r.s['Last Ten Games'] || '-')}</span></div><div class="mzp-cal" hidden></div>`;
        });
        h += '</div><div class="mzp-leg"><span><i style="background:#34C77B"></i>Clasificados (1–6)</span><span><i style="background:#F2C94C"></i>Play-In (7–10)</span></div><p class="mz-hint">Proy. = victorias proyectadas a 82 juegos al ritmo actual (no es un pronóstico). Fuente: ESPN.</p>';
        box.innerHTML = h;
      }).catch(() => { mzErrMide('no cargó: posiciones'); box.innerHTML = mzErrHtml('las posiciones', 'mzRetryHub()', mzSugAviso((MZ_SUG_TAB[mzTab] || 'Centro') + ': no cargó')); });
    }
    // v286: «Ataque y defensa»: los 30 equipos ordenados por puntos a favor, en contra o diferencia (por partido, de ESPN).
    // El color de cada número es su lugar en la liga: verde los mejores, rojo los peores (como los percentiles).
    // v287: «Cada 100 posesiones»: ataque y defensa sin el efecto del ritmo (un equipo que juega rápido anota y recibe más por partido).
    // Posesiones = tiros de campo − rebotes ofensivos + pérdidas + 0,44 × tiros libres (promedio del equipo y de sus rivales). ESPN byteam (~25 KB, solo al elegirlo).
    let mzLigaOrden = 'dif', mzLigaBase = 'pj', mzByTeamP = null, mzByTeamAt = 0;
    function mzSetLigaOrden(o) { mzLigaOrden = o; mzRenderLead(); }
    function mzSetLigaBase(b) { mzLigaBase = b; if (b !== '100' && mzLigaOrden === 'rit') mzLigaOrden = 'dif'; mzRenderLead(); }
    function mzByTeam() {
      if (mzByTeamP && Date.now() - mzByTeamAt < 1800000) return mzByTeamP;
      mzByTeamAt = Date.now();
      mzByTeamP = fetch('https://site.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byteam?limit=40', { signal: AbortSignal.timeout ? AbortSignal.timeout(9000) : undefined })
        .then((r) => { if (!r.ok) throw new Error('byteam ' + r.status); return r.json(); })
        .then((d) => {
          const nm = {}; (d.categories || []).forEach((c) => { if (c.names) nm[c.name] = c.names; });
          const out = {};
          (d.teams || []).forEach((t) => {
            const own = {}, opp = {}, vis = new Set();
            (t.categories || []).forEach((c) => { const D = vis.has(c.name) ? opp : own; vis.add(c.name); const v = c.totals || c.values || []; (nm[c.name] || []).forEach((n, i) => { if (!(n in D)) D[n] = parseFloat(String(v[i]).replace('+', '')); }); });
            const pos = (D) => D.avgFieldGoalsAttempted - D.avgOffensiveRebounds + D.avgTurnovers + 0.44 * D.avgFreeThrowsAttempted;
            const P = (pos(own) + pos(opp)) / 2;
            if (Number.isFinite(P) && P > 50 && Number.isFinite(own.avgPoints) && Number.isFinite(opp.avgPoints)) out[String(t.team?.id || '')] = { at: (own.avgPoints / P) * 100, de: (opp.avgPoints / P) * 100, rit: P };
          });
          if (Object.keys(out).length < 28) throw new Error('byteam incompleto');
          return out;
        });
      mzByTeamP.catch(() => { mzByTeamP = null; });
      return mzByTeamP;
    }
    function mzLigaHtml(st, bt) {
      const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return Number.isFinite(n) ? n : null; };
      const c100 = !!bt;
      const eq = [...(st.E || []), ...(st.W || [])].map((r) => { const b = c100 ? bt[String(r.id)] : null;
        return { r, af: c100 ? (b ? +b.at.toFixed(1) : null) : num(r.s.avgPointsFor), ec: c100 ? (b ? +b.de.toFixed(1) : null) : num(r.s.avgPointsAgainst), rit: b ? +b.rit.toFixed(1) : null, w: +r.s.wins || 0, l: +r.s.losses || 0 }; })
        .filter((x) => x.af != null && x.ec != null).map((x) => ({ ...x, dif: +(x.af - x.ec).toFixed(1) }));
      if (!eq.length) return mzVacio('ESPN todavía no tiene los puntos de los equipos.');
      // lugar en la liga de cada número (1 = mejor); en defensa, menos puntos recibidos es mejor
      const lugar = (k, menos) => { const o = [...eq].sort((a, b) => (menos ? a[k] - b[k] : b[k] - a[k])); eq.forEach((x) => { x['p' + k] = o.findIndex((y) => y === x) + 1; }); };
      lugar('af', false); lugar('ec', true); lugar('dif', false); if (c100) lugar('rit', false);
      const k = mzLigaOrden === 'af' ? 'af' : mzLigaOrden === 'ec' ? 'ec' : mzLigaOrden === 'rit' && c100 ? 'rit' : 'dif';
      eq.sort((a, b) => a['p' + k] - b['p' + k]);
      const n = eq.length, col = (p) => (p <= Math.ceil(n / 4) ? 'g' : p <= Math.ceil(n / 2) ? 'y' : p <= Math.ceil((3 * n) / 4) ? 'o' : 'r');
      const f1 = (v) => v.toFixed(1).replace('.', ','), fd = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + f1(Math.abs(v));
      const max = Math.max(...eq.map((x) => Math.abs(x.dif)), 1);
      const ORD = [['dif', c100 ? 'Neto' : 'Diferencia'], ['af', 'Mejor ataque'], ['ec', 'Mejor defensa']].concat(c100 ? [['rit', 'Ritmo']] : []);
      const exp = c100
        ? { dif: 'Neto = puntos que anota menos puntos que recibe, cada 100 posesiones.', af: 'Ataque = puntos que anota cada 100 posesiones.', ec: 'Defensa = puntos que recibe cada 100 posesiones (menos es mejor).', rit: 'Ritmo = posesiones por partido: más alto, juega más rápido.' }[k]
        : { dif: 'Diferencia = puntos a favor menos puntos en contra, por partido.', af: 'Ataque = puntos que anota por partido.', ec: 'Defensa = puntos que recibe por partido (menos es mejor).' }[k];
      let h = `<div class="mzlg-base" role="group" aria-label="Cómo se mide"><button type="button" class="${c100 ? '' : 'on'}" aria-pressed="${!c100}" onclick="mzSetLigaBase('pj')">Por partido</button><button type="button" class="${c100 ? 'on' : ''}" aria-pressed="${c100}" onclick="mzSetLigaBase('100')">Cada 100 posesiones</button></div>`;
      h += `<div class="mzlg-ord" role="group" aria-label="Ordenar por">${ORD.map(([o, l]) => `<button type="button" class="${o === k ? 'on' : ''}" aria-pressed="${o === k}" onclick="mzSetLigaOrden('${o}')">${l}</button>`).join('')}</div>`;
      h += `<p class="mzp-cah">${MZ_CAL_IC}${exp} Toca un equipo para ver su calendario.</p>`;
      h += `<div class="mzp-t mzlg"><div class="mzp-h"><span>#</span><span class="l">Equipo</span><span class="${k === 'af' ? 'on' : ''}">${c100 ? 'Ataque' : 'A favor'}</span><span class="${k === 'ec' ? 'on' : ''}">${c100 ? 'Defensa' : 'En contra'}</span><span class="${k === 'dif' || k === 'rit' ? 'on' : ''}">${k === 'rit' ? 'Ritmo' : c100 ? 'Neto' : 'Dif.'}</span></div>`;
      eq.forEach((x, i) => {
        const w = Math.round((Math.abs(x.dif) / max) * 50);
        h += `<div class="mzp-r" onclick="mzToggleCal('${x.r.id}',this)" aria-expanded="false"><span class="rk">${i + 1}</span><span class="l">${mlLogo(x.r.ab, 22)}<b>${bxEsc(x.r.ab)}</b><em>${x.w}-${x.l}</em></span>`
          + `<span class="v ${col(x.paf)}${k === 'af' ? ' on' : ''}">${f1(x.af)}</span><span class="v ${col(x.pec)}${k === 'ec' ? ' on' : ''}">${f1(x.ec)}</span>`
          + (k === 'rit' ? `<span class="v rit on">${f1(x.rit)}</span>` : `<span class="d ${x.dif >= 0 ? 'mas' : 'menos'}${k === 'dif' ? ' on' : ''}"><i style="${x.dif >= 0 ? 'left:50%' : `right:50%`};width:${w}%"></i><b>${fd(x.dif)}</b></span>`) + '</div><div class="mzp-cal" hidden></div>';
      });
      h += '</div><div class="mzp-leg"><span><i style="background:#2FB86B"></i>Top 8</span><span><i style="background:#F2C94C"></i>9–15</span><span><i style="background:#F59E1B"></i>16–23</span><span><i style="background:#E5484D"></i>24–30</span></div>'
        + `<p class="mz-hint">${c100 ? 'Cada 100 posesiones, en toda la temporada: así se comparan equipos que juegan a distinto ritmo. Posesiones estimadas con tiros de campo, rebotes ofensivos, pérdidas y tiros libres.' : 'Puntos por partido en toda la temporada.'} El color es el lugar del equipo en la liga en ese número. Fuente: ESPN${st._copia ? ' (copia guardada)' : ''}.</p>`;
      return h;
    }
    window.mzSetLigaOrden = mzSetLigaOrden; window.mzSetLigaBase = mzSetLigaBase;
    const mzCalCache = {};
    /* ---------------- FICHA DE EQUIPO (desde el buscador) ---------------- */
    const MZ_CIUDAD = { hawks: 'atlanta', celtics: 'boston', nets: 'brooklyn', hornets: 'charlotte', bulls: 'chicago', cavaliers: 'cleveland', mavericks: 'dallas', nuggets: 'denver', pistons: 'detroit', warriors: 'golden state', rockets: 'houston', pacers: 'indiana', clippers: 'los angeles clippers', lakers: 'los angeles lakers', grizzlies: 'memphis', heat: 'miami', bucks: 'milwaukee', timberwolves: 'minnesota', pelicans: 'new orleans', knicks: 'new york', thunder: 'oklahoma city', magic: 'orlando', '76ers': 'philadelphia filadelfia', suns: 'phoenix', blazers: 'portland', kings: 'sacramento', spurs: 'san antonio', raptors: 'toronto', jazz: 'utah', wizards: 'washington' };
    // v310: también en español y por apodo («nueva york», «nueva orleans», «sixers», «dubs», «nola»…)
    const MZ_EQ_BUSQ = { knicks: 'nueva york', nets: 'nueva york', pelicans: 'nueva orleans nola', warriors: 'dubs golden', suns: 'fenix', '76ers': 'sixers', timberwolves: 'wolves', cavaliers: 'cavs', mavericks: 'mavs', blazers: 'trail portland', lakers: 'la lakers', clippers: 'la clippers', thunder: 'okc', spurs: 'san antonio' };
    function mzBuscarEquipos(q) {
      const qn = nbaNorm(q).trim(); if (qn.length < 2) return [];
      return MZ_TEAMS.filter((t) => {
        const ws = [t[0], nbaNorm(t[1]), ...t[2].toLowerCase().split(' '), ...(MZ_CIUDAD[t[0]] || '').split(' '), ...(MZ_EQ_BUSQ[t[0]] || '').split(' ')];
        const full = (MZ_CIUDAD[t[0]] || '') + ' ' + nbaNorm(t[1]) + ' ' + (MZ_EQ_BUSQ[t[0]] || '');
        return ws.some((w) => w && w.startsWith(qn)) || (qn.length >= 4 && full.includes(qn)) || MZ_TEAM_ALIAS[qn] === t[0];
      }).slice(0, 3);
    }
    // v310: récord y puesto (de la tabla de posiciones si ya está en memoria) y partido de hoy del equipo
    function mzEqSub(t) {
      const abs = t[2].split(' ');
      const st = mzStandCache; let r = null, conf = '';
      if (st) ['E', 'W'].forEach((c) => (st[c] || []).forEach((e) => { if (!r && abs.includes(e.ab)) { r = e; conf = c === 'E' ? 'Este' : 'Oeste'; } }));
      return r ? `${r.s.wins}-${r.s.losses} · ${r.s.playoffSeed}.º del ${conf}` : 'Ficha del equipo';
    }
    function mzEqHoy(t) {
      const abs = t[2].split(' ');
      for (const ev of (lastScoreboardEvents || [])) {
        const cs = ev.competitions?.[0]?.competitors || [], me = cs.find((c) => abs.includes(String(c.team?.abbreviation || '').toUpperCase()));
        if (!me) continue;
        const op = cs.find((c) => c !== me), oa = String(op?.team?.abbreviation || ''), stt = ev.status?.type?.state;
        if (stt === 'in') return { live: true, txt: `${me.score}-${op?.score} ${me.homeAway === 'home' ? 'vs' : '@'} ${oa}` };
        // la portada puede estar mostrando otro día: solo cuenta un partido de hoy (o terminado hace menos de 14 horas)
        if (stt === 'post') { if (Date.now() - Date.parse(ev.date) > 14 * 36e5) continue; return { txt: `${+me.score > +op?.score ? 'Ganó' : 'Perdió'} ${me.score}-${op?.score}` }; }
        const h = mzGameTimeEs(ev.date);
        if (!/^Hoy · /.test(h)) continue;
        return { txt: `${h.replace(/^Hoy · /, '')} ${me.homeAway === 'home' ? 'vs' : '@'} ${oa}` };
      }
      return null;
    }
    function mzEqPlantel(t) {
      const v = (p) => Number(p.stats?.PTS?.valor) || 0, vistos = new Set();
      return Object.values(NBA_INDEX).filter((p) => { const x = mzTeam(p.equipo || ''); if (!x || x[0] !== t[0] || vistos.has(p.nombre)) return false; vistos.add(p.nombre); return true; })
        .sort((a, b) => v(b) - v(a)).slice(0, 5).map((p) => ({ n: p.nombre, tm: p.equipo, p, id: null, pos: '', typo: false }));
    }
    const mzEqFotoC = {};
    function mzEqFotos(t) {
      if (!mzEqFotoC[t[0]]) mzEqFotoC[t[0]] = fetch(`${MZ_API}/teams/${t[3]}/roster`).then((r) => (r.ok ? r.json() : null)).then((d) => {
        const m = {}; (d?.athletes || []).forEach((a) => { m[nbaNorm(a.displayName || '')] = { id: String(a.id), pos: a.position?.abbreviation || '' }; }); return m;
      }).catch(() => { delete mzEqFotoC[t[0]]; return null; });
      return mzEqFotoC[t[0]];
    }
    function mzEqNombre(t) { const c = (MZ_CIUDAD[t[0]] || '').replace(/ (clippers|lakers)$/, '').replace(' filadelfia', ''); return c.replace(/\b\w/g, (m) => m.toUpperCase()).replace('Los Angeles', 'Los Ángeles') + ' ' + t[1]; }
    async function mzEquipoAbrir(k) {
      const t = MZ_TEAM_BY[k]; if (!t) return;
      let ov = document.getElementById('mz-eq');
      if (!ov) { ov = document.createElement('div'); ov.id = 'mz-eq'; ov.onclick = (e) => { if (e.target === ov) mzEquipoCerrar(); }; document.body.appendChild(ov); }
      const col = (CX_COL[t[0]] || ['#222222'])[0];
      const head = (rec) => `<div class="eq-hero" style="background:linear-gradient(120deg,${col},${mlMix(col, 40, '#090909')})"><img class="eq-wm" src="${mzLgUrl(t[3], 200)}" alt=""><button type="button" class="eq-x" onclick="mzEquipoCerrar()" aria-label="Cerrar">×</button><img class="eq-lg" src="${mzLgUrl(t[3], 200)}" alt=""><div class="eq-n"><small>${bxEsc(t[2].split(' ')[0])}</small><b>${bxEsc(mzEqNombre(t))}</b>${rec || ''}</div></div>`;
      ov.innerHTML = `<div class="eq-in">${head('<em>Cargando…</em>')}<div class="eq-body">${mzSk('Cargando estadísticas…', 4)}</div></div>`;
      ov.classList.add('open'); document.body.classList.add('mz-eq-open');
      const ab = t[3];
      try {
        const [stj, sj] = await Promise.all([
          mzStandRaw(),
          fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${ab}/statistics`).then((r) => (r.ok ? r.json() : null)).catch(() => null),
        ]);
        const abs = t[2].split(' ');
        let ent = null, conf = '';
        ((stj && stj.children) || []).forEach((c) => ((c.standings && c.standings.entries) || []).forEach((e) => { if (!ent && abs.includes(e.team.abbreviation)) { ent = e; conf = /east/i.test(c.name) ? 'Este' : 'Oeste'; } }));
        if (!ent) throw new Error('team');
        const st = {}; (ent.stats || []).forEach((x) => { st[x.type || x.name] = x; });
        const sv = (n) => { const x = st[n.toLowerCase()]; return x ? Number(x.value) : null; };
        const recOf = (ty) => (st[ty] && st[ty].displayValue) || '–';
        const tm = { id: ent.team.id };
        const seed = sv('playoffSeed'), stkTxt = (st.streak && st.streak.displayValue) || '–', dif = sv('differential');
        const rec = `<em>${bxEsc(recOf('total'))}${seed ? ` · ${seed}º del ${conf}` : ''}</em>`;
        const cats = {}; ((sj && sj.results && sj.results.stats && sj.results.stats.categories) || []).forEach((c) => (c.stats || []).forEach((s) => { const key = c.name + ':' + s.abbreviation; if (!(key in cats)) cats[key] = s.displayValue; }));
        const g = (c, a) => cats[c + ':' + a] || '–';
        const pa = sv('avgPointsAgainst');
        const tile = (v, l, c, d) => `<div class="eq-t"><b${c ? ` class="${c}"` : ''}>${bxEsc(v)}</b><small>${l}</small>${d ? `<i>${d}</i>` : ''}</div>`;
        const recC = (r) => { const m = String(r).match(/(\d+)-(\d+)/); return !m ? '' : +m[1] > +m[2] ? 'up' : +m[1] < +m[2] ? 'dn' : ''; };
        const stk = stkTxt.replace(/^W/, 'G').replace(/^L/, 'P');
        const resumen = [tile(recOf('home'), 'Local', recC(recOf('home')), 'Ganados y perdidos en casa'), tile(recOf('road'), 'Visita', recC(recOf('road')), 'Ganados y perdidos fuera'), tile(stk, 'Racha', /^G/.test(stk) ? 'up' : /^P/.test(stk) ? 'dn' : '', 'G: ganados<br>P: perdidos<br>seguidos'), tile(dif == null ? '–' : (dif > 0 ? '+' : '') + dif.toFixed(1), 'Diferencia', dif > 0 ? 'up' : dif < 0 ? 'dn' : '', 'Puntos a favor menos en contra')].join('');
        const prom = [tile(g('offensive', 'PTS'), 'Puntos'), tile(pa == null ? '–' : pa.toFixed(1), 'Puntos en contra'), tile(g('general', 'REB'), 'Rebotes'), tile(g('offensive', 'AST'), 'Asistencias'), tile(g('offensive', 'FG%') + '%', 'Tiro de campo'), tile(g('offensive', '3P%') + '%', 'Triples'), tile(g('defensive', 'STL'), 'Robos'), tile(g('defensive', 'BLK'), 'Tapones'), tile(g('offensive', 'TO'), 'Pérdidas')].join('');
        const v = (p, key) => { const x = Number(p.stats && p.stats[key] && p.stats[key].valor); return isNaN(x) ? 0 : x; };
        const jug = Object.values(NBA_INDEX).filter((p, i, a) => { const x = mzTeam(p.equipo || ''); return x && x[0] === t[0] && a.findIndex((q) => q.nombre === p.nombre) === i; }).sort((a, b) => v(b, 'PTS') - v(a, 'PTS')).slice(0, 6);
        const lid = jug.map((p) => `<button type="button" class="eq-p" onclick="mzEquipoCerrar();mzBusqAbrirNombre('${bxEsc(p.nombre).replace(/'/g, '&#39;')}')"><span><b>${bxEsc(p.nombre)}</b><small>${p.pj} PJ · ${p.min} min</small></span><em><i>${v(p, 'PTS').toFixed(1)}</i><u>PTS</u> ${v(p, 'REB').toFixed(1)}<u>REB</u> ${v(p, 'AST').toFixed(1)}<u>AST</u></em></button>`).join('');
        ov.querySelector('.eq-in').innerHTML = `${head(rec)}<div class="eq-body"><div class="eq-g4">${resumen}</div><div class="eq-h">Calendario</div><div class="mzp-r eq-hid"></div><div class="mzp-cal" hidden></div><div class="eq-h">Promedios por partido</div><div class="eq-g3">${prom}</div>${lid ? `<div class="eq-h">Jugadores del equipo</div><div class="eq-ps">${lid}</div>` : ''}<p class="mz-hint">Fuente: ESPN y NBA.com. Toca un jugador para ver su tarjeta.</p></div>`;
        mzToggleCal(tm.id, ov.querySelector('.eq-hid'));
        ov.dataset.k = k;
        mzDefPosLoad().then((dp) => { const h = mzDefPosEquipoHtml(dp, t[2].split(' ')[0]); const a = ov.querySelector('.eq-g3'); if (h && a && ov.dataset.k === k && !ov.querySelector('.mzdp-e')) a.insertAdjacentHTML('afterend', h); }).catch(() => { /* sin el bloque */ });
      } catch (e) {
        mzErrMide('no cargó: equipo ' + k);
        ov.querySelector('.eq-body').innerHTML = mzErrHtml('el equipo', `mzEquipoAbrir('${bxEsc(k)}')`);
      }
    }
    function mzEquipoCerrar() { const ov = document.getElementById('mz-eq'); if (ov) ov.classList.remove('open'); document.body.classList.remove('mz-eq-open'); }
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') mzEquipoCerrar(); });
    async function mzToggleCal(id, row) {
      const panel = row.nextElementSibling;
      if (!panel || !panel.classList.contains('mzp-cal')) return;
      if (!panel.hidden) { panel.hidden = true; row.classList.remove('open'); row.setAttribute('aria-expanded', 'false'); return; }
      document.querySelectorAll('.mzp-cal').forEach((p) => { p.hidden = true; });
      document.querySelectorAll('.mzp-r.open').forEach((r) => { r.classList.remove('open'); r.setAttribute('aria-expanded', 'false'); });
      row.classList.add('open'); panel.hidden = false; if (!row.classList.contains('eq-hid')) row.setAttribute('aria-expanded', 'true');
      panel.innerHTML = mzSk('Cargando calendario…', 4);
      try {
        let ev = mzCalCache[id];
        if (!ev || Date.now() - ev.t > 600000) {
          const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/${encodeURIComponent(id)}/schedule`);
          if (!r.ok) throw new Error('sched');
          const j = await r.json();
          ev = mzCalCache[id] = { t: Date.now(), ab: (j.team && j.team.abbreviation) || '', nom: (j.team && (j.team.shortDisplayName || j.team.name)) || '', list: (j.events || []).map((e) => {
            const c = e.competitions && e.competitions[0]; if (!c) return null;
            const me = c.competitors.find((x) => String(x.team.id) === String(id)), op = c.competitors.find((x) => String(x.team.id) !== String(id));
            if (!me || !op) return null;
            const sc = (x) => { const v = x.score; return v && typeof v === 'object' ? v.displayValue : v; };
            return { d: new Date(e.date), home: me.homeAway === 'home', opp: op.team.abbreviation, done: !!(c.status && c.status.type && c.status.type.completed), w: !!me.winner, a: sc(me), b: sc(op),
              id: String(e.id || ''), oppNom: op.team.shortDisplayName || op.team.name || op.team.abbreviation, venue: (c.venue && c.venue.fullName) || '' };
          }).filter(Boolean) };
        }
        if (panel.hidden) return;
        const fmtD = (d) => d.toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' }).replace('.', '');
        const line = (g) => `<div class="mzp-g"><span class="dt">${bxEsc(fmtD(g.d))}</span><span class="o">${mlLogo(g.opp, 20)}<b>${g.home ? 'vs' : '@'} ${bxEsc(g.opp)}</b></span>${g.done ? `<span class="rs"><i class="${g.w ? 'W' : 'L'}">${g.w ? 'G' : 'P'}</i>${bxEsc(g.a)}–${bxEsc(g.b)}</span>` : `<span class="rs h">${bxEsc(g.d.toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }))}</span>`}</div>`;
        const past = ev.list.filter((g) => g.done).slice(-5).reverse(), next = ev.list.filter((g) => !g.done).slice(0, 5);
        panel.innerHTML = mzCalAcciones(id, ev) + `<div class="mzp-gt">Últimos 5</div>${past.map(line).join('') || mzVacio('Sin partidos jugados.', 1)}<div class="mzp-gt">Próximos 5</div>${next.map(line).join('') || mzVacio('Sin partidos programados.', 1)}`;
        if (!row.classList.contains('eq-hid')) { const acc = panel.querySelector('.mzcal-acc') || panel; const rr = acc.getBoundingClientRect(); if (rr.bottom > innerHeight - 90) acc.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); }
      } catch (e) { mzErrMide('no cargó: calendario'); panel.innerHTML = mzErrHtml('el calendario', '', '', 'Toca el equipo otra vez para reintentar.'); }
    }
    /* ---------- v249: CALENDARIO DEL MES (imagen 1080×1350) Y «AGREGAR A MI CALENDARIO» (.ics) ----------
       Datos: calendario oficial del equipo en ESPN. Cada partido va en su día de la NBA (hora del Este) y muestra la hora del teléfono;
       si en el teléfono ya es el día siguiente (pasada la medianoche) lleva un asterisco. */
    const MZ_CAL_IC = '<svg class="mzp-ci" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
    const MZ_MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
    const mzYmdEn = (d, tz) => d.toLocaleDateString('en-CA', tz ? { timeZone: tz } : undefined);   // 'AAAA-MM-DD'
    let mzCalCur = null;
    function mzCalAcciones(id, ev) {
      const hoy = mzYmdEn(new Date(), 'America/New_York').slice(0, 7);
      const meses = [...new Set(ev.list.map((g) => mzYmdEn(g.d, 'America/New_York').slice(0, 7)))].filter((m) => m >= hoy).slice(0, 2);
      const futuros = ev.list.filter((g) => !g.done).length;
      if (!meses.length && !futuros) return '';
      const cal = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>';
      return `<div class="mzcal-acc"><div class="mzcal-ms">${meses.map((m) => `<button type="button" onclick="mzCalAbrir('${bxEsc(id)}','${m}',this)">${cal}Calendario de ${MZ_MESES[+m.slice(5) - 1]}</button>`).join('')}</div>`
        + (futuros ? `<button type="button" class="mzcal-ics" onclick="mzCalIcs('${bxEsc(id)}',this)">${cal}Agregar a mi calendario</button>` : '')
        + '<p class="mzcal-msg" aria-live="polite"></p></div><div class="mzcal-prev" hidden></div>';
    }
    function mzCalColores(ab) {
      const t = mzTeam(ab), cc = (t && CX_COL[t[0]]) || ['#333333', '#F2C94C'];
      const luz = (h) => { const x = String(h || '').replace('#', ''); if (x.length !== 6) return 0; const [r, g, b] = [0, 2, 4].map((i) => parseInt(x.slice(i, i + 2), 16)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      return { t, c1: cc[0], c2: luz(cc[1]) > 70 ? cc[1] : '#F2C94C' };
    }
    function mzCalBuild(ev, ym) {
      const { t, c1, c2 } = mzCalColores(ev.ab);
      const nom = (t && t[1]) || ev.nom, ciudad = t ? mzEqNombre(t).replace(new RegExp('\\s*' + t[1] + '$'), '') : '';
      const lg = (ab, w) => { const x = mzTeam(ab); return x ? mzLgUrl(x[3], w) : ''; };
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone, enChile = /^America\/(Santiago|Punta_Arenas)$/.test(tz || '');
      const dias = new Set(ev.list.map((g) => mzYmdEn(g.d, 'America/New_York')));
      const mes = {}; ev.list.forEach((g) => { const k = mzYmdEn(g.d, 'America/New_York'); if (k.slice(0, 7) === ym) mes[k] = g; });
      const [Y, M] = ym.split('-').map(Number), primero = new Date(Y, M - 1, 1), ult = new Date(Y, M, 0).getDate();
      const ini = new Date(Y, M - 1, 1 - ((primero.getDay() + 6) % 7)), celdas = [];
      const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      let seg = 0, casa = 0;
      for (let d = new Date(ini); ; d.setDate(d.getDate() + 1)) {
        if (d.getMonth() !== M - 1 && d > primero && d.getDay() === 1) break;
        const k = ymd(d), g = mes[k];
        if (!g) { celdas.push(`<div class="c${d.getMonth() !== M - 1 ? ' fuera' : ''}"><b class="n">${d.getDate()}</b></div>`); continue; }
        const ayer = new Date(d); ayer.setDate(d.getDate() - 1);
        const esSeg = dias.has(ymd(ayer)); if (esSeg) seg++; if (g.home) casa++;
        const hora = g.d.toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
        const madr = mzYmdEn(g.d) > k;
        const pie = g.done ? `<span class="h ${g.w ? 'gw' : 'gl'}">${g.w ? 'G' : 'P'} ${bxEsc(g.a)}-${bxEsc(g.b)}</span>` : `<span class="h${madr ? ' m' : ''}">${hora}</span>`;
        celdas.push(`<div class="c g ${g.home ? 'casa' : 'visita'}"><b class="n">${d.getDate()}</b>${esSeg ? '<i class="seg">Seguido</i>' : ''}<img src="${lg(g.opp, 160)}" crossorigin="anonymous" alt=""><span class="r">${g.home ? 'vs' : '@'} ${bxEsc(g.opp)}</span>${pie}<em class="lv-b">${g.home ? 'LOCAL' : 'VISITA'}</em></div>`);
      }
      const n = Object.keys(mes).length, filas = celdas.length / 7;
      return { n, casa, seg, nom, mesTxt: MZ_MESES[M - 1], Y, html: `<div id="cal-capture" class="mzcal-cap" style="--c1:${c1};--c2:${c2};--fil:${filas}">
        <div class="card"><img class="wm" src="${lg(ev.ab, 500)}" crossorigin="anonymous" alt="">
        <div class="top"><img class="tl" src="${lg(ev.ab, 320)}" crossorigin="anonymous" alt=""><h1><small>${bxEsc(ciudad)}</small>${bxEsc(nom)}</h1><div class="mes"><b>${MZ_MESES[M - 1]}</b><span>${Y}</span></div></div>
        <div class="dias">${['LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB', 'DOM'].map((x) => `<span>${x}</span>`).join('')}</div>
        <div class="grid">${celdas.join('')}</div>
        <div class="pie"><div><div class="res"><b>${n} partido${n === 1 ? '' : 's'}</b> · ${casa} de local · ${n - casa} de visita</div>
        ${seg ? `<div class="ley"><span><i class="ls"></i>Seguido: jugó el día anterior (${seg})</span></div>` : ''}
        <div class="nota">${enChile ? 'Hora de Chile' : 'Hora de tu teléfono'}. * Pasada la medianoche: se juega la madrugada siguiente.</div></div>
        <div class="firma"><div><b>MANZANA NBA</b><span>@manzanaNBA</span><span>manzanabasket.com</span></div><img src="icon-192.png" alt=""></div></div></div></div>` };
    }
    function mzCalAbrir(id, ym, btn) {
      const ev = mzCalCache[id], panel = btn && btn.closest('.mzp-cal'), box = panel && panel.querySelector('.mzcal-prev');
      if (!ev || !box) return;
      document.querySelectorAll('.mzcal-prev').forEach((b) => { if (b !== box) { b.hidden = true; b.innerHTML = ''; } });
      panel.querySelectorAll('.mzcal-ms button').forEach((b) => b.classList.toggle('on', b === btn));
      const r = mzCalBuild(ev, ym);
      mzCalCur = r; box.hidden = false;
      const sc = mlShowPreview(box, r.html, 'mzCalExport');
      const hint = box.querySelector('.mz-hint'); if (hint) hint.textContent = 'Los logos tardan unos segundos en aparecer. Al compartir, el texto también se copia: solo pégalo.';
      Promise.resolve(mlPrepare('cal-capture')).catch(() => {});
      setTimeout(() => sc.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 60);
    }
    function mzCalTexto() {
      const r = mzCalCur; if (!r) return '';
      return `📅 ${r.nom}: calendario de ${r.mesTxt} ${r.Y}\n\n${r.n} partidos · ${r.casa} de local · ${r.n - r.casa} de visita${r.seg ? ` · ${r.seg} en días seguidos` : ''}\n\n📊 manzanabasket.com\n#NBA #NBAenEspañol #ManzanaNBA`;
    }
    function mzCalExport(share) { const r = mzCalCur; if (!r) return; return mlSend('cal-capture', `manzana_calendario_${nbaNorm(r.nom).replace(/[^a-z0-9]+/g, '_')}_${r.mesTxt}_${r.Y}.png`, `${r.nom} · ${r.mesTxt} ${r.Y} · Manzana NBA`, mzCalTexto(), share, 'mzCalExport-msg'); }
    function mzCalExportCopiar() { return mlCopyText(mzCalTexto(), 'mzCalExport-msg'); }
    // Archivo .ics con los partidos que faltan: se abre con Google Calendar o el calendario del teléfono (aviso 30 min antes)
    function mzCalIcs(id, btn) {
      const ev = mzCalCache[id]; if (!ev) return;
      const msg = btn && btn.parentElement.querySelector('.mzcal-msg');
      const { t } = mzCalColores(ev.ab), nom = (t && t[1]) || ev.nom;
      const f = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
      const esc = (x) => String(x || '').replace(/\\/g, '\\\\').replace(/[,;]/g, (m) => '\\' + m).replace(/\n/g, '\\n');
      const ahora = f(new Date()), fut = ev.list.filter((g) => !g.done && g.d > new Date(Date.now() - 3 * 3600e3));
      if (!fut.length) { if (msg) msg.textContent = 'No quedan partidos por jugar esta temporada.'; return; }
      const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Manzana NBA//Calendario//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${esc(nom)} · Manzana NBA`];
      fut.forEach((g) => {
        const fin = new Date(g.d.getTime() + 150 * 60000);
        L.push('BEGIN:VEVENT', `UID:${g.id || f(g.d) + '-' + g.opp}@manzanabasket.com`, `DTSTAMP:${ahora}`, `DTSTART:${f(g.d)}`, `DTEND:${f(fin)}`,
          `SUMMARY:${esc(`🏀 ${nom} ${g.home ? 'vs' : '@'} ${g.oppNom || g.opp}`)}`, ...(g.venue ? [`LOCATION:${esc(g.venue)}`] : []),
          `DESCRIPTION:${esc('Previa, marcador en vivo y boxscore en español: https://manzanabasket.com')}`, 'URL:https://manzanabasket.com',
          'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:-PT30M', `DESCRIPTION:${esc(`${nom} juega en 30 minutos`)}`, 'END:VALARM', 'END:VEVENT');
      });
      L.push('END:VCALENDAR');
      // Líneas de máximo 75 bytes (norma de los calendarios): las largas siguen en la línea de abajo con un espacio al inicio
      const te = new TextEncoder(), doblar = (l) => { const out = []; let cur = '', n = 0; for (const ch of l) { const w = te.encode(ch).length; if (n + w > (out.length ? 74 : 75)) { out.push(cur); cur = ''; n = 0; } cur += ch; n += w; } out.push(cur); return out.join('\r\n '); };
      const blob = new Blob([L.map(doblar).join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `manzana_${nbaNorm(nom).replace(/[^a-z0-9]+/g, '_')}_calendario.ics`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      if (msg) msg.textContent = `Listo: abre el archivo descargado y tu calendario sumará los ${fut.length} partidos que faltan, con aviso 30 minutos antes. Si la NBA cambia un horario, descárgalo de nuevo.`;
    }
    // Filas de «Calientes y fríos»: acierto de los últimos 5 partidos frente al promedio de la temporada
    function mzHotRows() {
      const rows = [];
      // Solo jugadores en actividad: su último partido debe estar a 7 días o menos del partido más reciente de la liga
      // (un lesionado de larga duración no tiene "últimos 5 partidos" de ahora, son de hace semanas).
      let ultimo = '';
      (NBA_POOL_LIST || []).forEach((p) => (p.juegos || []).forEach((x) => { if (x && x.f && x.f > ultimo) ultimo = x.f; }));
      const limite = ultimo ? new Date(Date.parse(ultimo + 'T12:00:00Z') - 7 * 864e5).toISOString().slice(0, 10) : '';
      (NBA_POOL_LIST || []).forEach((p) => {
        const g = (p.juegos || []).filter((x) => x && x.f).sort((a, b) => (a.f < b.f ? 1 : -1)).slice(0, 5);
        const sea = p.stats && p.stats.FG_PCT && p.stats.FG_PCT.valor;
        if (g.length < 5 || (p.pj || 0) < 12 || (p.min || 0) < 24 || typeof sea !== 'number') return;
        if (limite && g[0].f < limite) return;
        const fgm = g.reduce((a, x) => a + (x.fgm || 0), 0), fga = g.reduce((a, x) => a + (x.fga || 0), 0);
        if (fga < 45) return;
        const l5 = (100 * fgm) / fga;
        rows.push({ p, l5, sea, d: l5 - sea, pts: p.stats.PTS && p.stats.PTS.valor });
      });
      return rows;
    }
    function mzHotCard(r, hot) {
      return `<div class="mzp-hc" onclick="mzLoadByName('${bxEsc(r.p.nombre).replace(/&#39;/g, '')}')"><span class="ph" data-hs="${bxEsc(r.p.nombre)}" data-tm="${bxEsc(r.p.equipo)}">${mlLogo(r.p.equipo, 30)}</span><div class="n"><b>${bxEsc(r.p.nombre)}</b><small>${bxEsc(r.p.equipo || '')}${typeof r.pts === 'number' ? ' · ' + r.pts.toFixed(1) + ' PTS por juego' : ''}</small></div><div class="v"><strong class="${hot ? 'up' : 'dn'}">${r.l5.toFixed(1)}%</strong><em>últ. 5 · prom. ${r.sea.toFixed(1)}% (${r.d > 0 ? '+' : ''}${r.d.toFixed(1)})</em></div></div>`;
    }
    function mzRenderHot(box) {
      box.innerHTML = mzSk('Calculando rachas…', 6);
      Promise.resolve(nbaDataReady).then(() => {
        if (mzTab !== 'lead' || mzLeadView !== 'hot') return;
        const rows = mzHotRows();
        if (rows.length < 10) { box.innerHTML = mzVacio('Aún no hay datos suficientes. Vuelve en un momento.'); return; }
        rows.sort((a, b) => b.d - a.d);
        const card = mzHotCard;
        box.innerHTML = `<p class="mz-hint" style="margin-top:0">Acierto en tiros de campo en los últimos 5 partidos frente a su promedio de la temporada. Mínimo 12 partidos jugados y 45 tiros. Solo jugadores que han jugado en la última semana.</p>
          <div class="mzp-ttl"><i class="ph ph-fire" aria-hidden="true"></i> Calientes</div><div class="mz-card mzp-box">${rows.slice(0, 5).map((r) => card(r, true)).join('')}</div>
          <div class="mzp-ttl"><i class="ph ph-snowflake" aria-hidden="true"></i> Fríos</div><div class="mz-card mzp-box">${rows.slice(-5).reverse().map((r) => card(r, false)).join('')}</div>`;
        mlFillPhotos(box);
      });
    }
    // v300: Líderes en TOTALES de la temporada (no promedio). ESPN ordena por el total exacto (no promedio × partidos).
    let mzLeadModo = 'avg';
    const MZ_LTOT = { PTS: ['offensive', 'points'], REB: ['general', 'rebounds'], AST: ['offensive', 'assists'], FG3M: ['offensive', 'threePointFieldGoalsMade'],
      BLK: ['defensive', 'blocks'], STL: ['defensive', 'steals'], FG3A: ['offensive', 'threePointFieldGoalsAttempted'], FTM: ['offensive', 'freeThrowsMade'] };
    const mzTotP = {};
    function mzTotales(k) {
      const c = MZ_LTOT[k], hit = mzTotP[k];
      if (hit && Date.now() - hit.t < 1800000) return hit.p;
      const u = `https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete?region=us&lang=en&contentorigin=espn&isqualified=false&page=1&limit=15&sort=${c[0]}.${c[1]}:desc&seasontype=2`;
      const p = fetch(u, { signal: AbortSignal.timeout ? AbortSignal.timeout(9000) : undefined }).then((r) => { if (!r.ok) throw new Error('totales ' + r.status); return r.json(); }).then((d) => {
        const cats = d.categories || [], ci = cats.findIndex((x) => x.name === c[0]), gi = cats.findIndex((x) => x.name === 'general');
        const ni = ci >= 0 ? cats[ci].names.indexOf(c[1]) : -1, pji = gi >= 0 ? cats[gi].names.indexOf('gamesPlayed') : -1;
        const rows = (d.athletes || []).map((a) => {
          const cat = (a.categories || [])[ci], g = (a.categories || [])[gi], n = a.athlete?.displayName || '';
          const pool = (NBA_POOL_LIST || []).find((q) => nbaNorm(q.nombre) === nbaNorm(n));
          const tm = pool ? pool.equipo : (TEAM_ABBR_ALIASES[a.athlete?.teamShortName] || a.athlete?.teamShortName || '');
          return { n: pool ? pool.nombre : n, tm, v: cat ? Number(cat.totals[ni]) : NaN, pj: g ? Number(g.totals[pji]) || 0 : 0 };
        }).filter((r) => r.n && Number.isFinite(r.v));
        if (!rows.length) throw new Error('totales vacio');
        return rows;
      });
      mzTotP[k] = { t: Date.now(), p }; p.catch(() => { delete mzTotP[k]; });
      return p;
    }
    function mzSetLeadModo(m) { mzLeadModo = m; mzRenderLead(); }
    function mzRenderLeadTot(meta) {
      const box = document.getElementById('mz-lead'); const k = mzLeaderKey;
      const ab = mlCat(k)?.u || meta[1].toUpperCase();
      const una = () => mzTotales(k).catch(() => new Promise((ok) => setTimeout(ok, 1500)).then(() => mzTotales(k)));
      una().then((rows) => {
        const b = document.getElementById('mz-lead'); if (!b || mzTab !== 'lead' || mzLeaderKey !== k || mzLeadModo !== 'tot') return;
        b.innerHTML = rows.map((r, i) => { const [fn, ln] = mlSplit(r.n); return `
          <div class="mzt" style="${mzTc(r.tm)}" onclick="mzLoadByName('${bxEsc(r.n).replace(/&#39;/g, '')}')">
            ${ttWm(r.tm, 'mzt-wm')}
            <span class="mzt-rk">${i + 1}</span>
            <div class="mzt-ph" data-hs="${bxEsc(r.n)}" data-tm="${bxEsc(r.tm)}">${mlLogo(r.tm, 34)}</div>
            <div class="mzt-nm"><small>${bxEsc(fn)}</small><b>${bxEsc(ln)}</b><em>${mlLogo(r.tm, 13)}<span class="mz-ab">${bxEsc(r.tm)}</span><span class="mz-mt">${r.pj} PJ${r.pj ? ' · ' + (r.v / r.pj).toFixed(1) + ' x PJ' : ''}</span></em></div>
            <span class="mzt-v">${new Intl.NumberFormat('es').format(r.v)}<small>${bxEsc(ab)}</small></span>
          </div>`; }).join('') + `<p class="mz-hint">Totales de la temporada regular, sin mínimo de partidos. Fuente: ESPN. Toca un jugador para abrir su tarjeta.</p>` + mlActions();
        mlFillPhotos(b);
      }).catch(() => {
        const b = document.getElementById('mz-lead'); if (!b || mzLeadModo !== 'tot') return;
        mzErrMide('no cargó: líderes totales');
        b.innerHTML = mzErrHtml('los totales', 'mzRenderLead()');
      });
    }
    function mzRenderLeadStats(body) {
      const tabs = MZ_LEADS.map(([k, l]) => `<button type="button" class="${k === mzLeaderKey ? 'on' : ''}" onclick="mzSetLead('${k}')">${l}${k === 'DD' ? mzNvTag('dobles') : ''}</button>`).join('');
      const conTot = !!MZ_LTOT[mzLeaderKey];
      const modo = conTot ? `<div class="mz-seg mzp-seg mzl-cf mz-modo"><button type="button" class="${mzLeadModo !== 'tot' ? 'on' : ''}" onclick="mzSetLeadModo('avg')">Promedio</button><button type="button" class="${mzLeadModo === 'tot' ? 'on' : ''}" onclick="mzSetLeadModo('tot')">Total</button></div>` : '';
      body.innerHTML = `<div class="mz-chips">${tabs}</div>${modo}<div id="mz-lead" class="mz-list">${mzSk('Cargando datos de la temporada…')}</div>`;
      if (mzLeaderKey === 'DD' || mzLeaderKey === 'TD') { mzRenderDobles(mzLeaderKey); return; }
      if (conTot && mzLeadModo === 'tot') { mzRenderLeadTot(MZ_LEADS.find((x) => x[0] === mzLeaderKey)); return; }
      Promise.resolve(nbaDataReady).then(() => {
        const box = document.getElementById('mz-lead');
        if (!box || mzTab !== 'lead') return;
        const meta = MZ_LEADS.find((x) => x[0] === mzLeaderKey) || MZ_LEADS[0];
        const unit = meta[2];
        const rows = (NBA_POOL_LIST || [])
          .map((p) => { const v = mzLeadVal(p, mzLeaderKey), o = p.stats?.[mzLeaderKey]; return { p, s: v === null ? null : { valor: v, pct: o ? o.pct : 0 } }; })
          .filter((x) => x.s && typeof x.s.valor === 'number' && (unit === '%' ? x.s.pct !== null && x.s.pct !== undefined : true))
          .sort((a, b) => b.s.valor - a.s.valor)
          .slice(0, 15);
        if (!rows.length) { box.innerHTML = mzVacio('Aún no hay datos de la temporada. Vuelve en un momento.'); return; }
        const ab = mlCat(mzLeaderKey)?.u || (unit === '%' ? '%' : meta[1].toUpperCase());
        box.innerHTML = rows.map((r, i) => { const [fn, ln] = mlSplit(r.p.nombre); return `
          <div class="mzt" style="${mzTc(r.p.equipo)}" onclick="mzLoadByName('${bxEsc(r.p.nombre).replace(/&#39;/g, '')}')">
            ${ttWm(r.p.equipo, 'mzt-wm')}
            <span class="mzt-rk">${i + 1}</span>
            <div class="mzt-ph" data-hs="${bxEsc(r.p.nombre)}" data-tm="${bxEsc(r.p.equipo)}">${mlLogo(r.p.equipo, 34)}</div>
            <div class="mzt-nm"><small>${bxEsc(fn)}</small><b>${bxEsc(ln)}</b><em>${mlLogo(r.p.equipo, 13)}<span class="mz-ab">${bxEsc(r.p.equipo || '')}</span><span class="mz-mt">${r.p.pj} PJ</span></em></div>
            <span class="mzt-v">${unit === '%' ? r.s.valor.toFixed(1) + '%' : (r.s.valor > 0 && mzLeaderKey === 'PLUS_MINUS' ? '+' : '') + r.s.valor.toFixed(1)}<small>${bxEsc(ab)}</small></span>
          </div>`; }).join('') + `<p class="mz-hint">Promedios por partido de jugadores con minutos y partidos suficientes. Toca un jugador para abrir su tarjeta.</p>` + mlActions();
        mlFillPhotos(box);
      });
    }
    // v286: Carrera al Novato. Quiénes son novatos: manzanabasket.com/api/novatos.json (bot/novatos.mjs, plantillas de ESPN).
    // Sus números: datos_nba.json (NBA.com). Orden: índice propio de producción (sin el +/-, que en novatos depende mucho del equipo).
    // No es un pronóstico del premio.
    let mzNovP = null, mzNovAt = 0;
    function mzNovatos() {
      if (mzNovP && Date.now() - mzNovAt < 1800000) return mzNovP;
      mzNovAt = Date.now();
      const una = (u) => fetch(u, { signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined })
        .then((r) => { if (!r.ok) throw new Error('novatos ' + r.status); return r.json(); })
        .then((d) => { if (!d || !Array.isArray(d.j) || !d.j.length) throw new Error('novatos vacio'); return d; });
      // si /api/ no responde, la copia fija publicada con la página (los novatos casi no cambian en la temporada)
      mzNovP = una('https://manzanabasket.com/api/novatos.json').catch(() => una('novatos.json'));
      mzNovP.catch(() => { mzNovP = null; });
      return mzNovP;
    }
    function mzRenderNov(box) {
      box.innerHTML = mzSk('Cargando novatos…', 6);
      mzUso('novatos');
      Promise.all([mzNovatos(), Promise.resolve(nbaDataReady)]).then(([nv]) => {
        if (mzTab !== 'lead' || mzLeadView !== 'nov') return;
        const v = (p, k) => Number(p.stats?.[k]?.valor) || 0;
        const J = Object.values(NBA_INDEX), maxPj = J.reduce((m, p) => Math.max(m, p.pj || 0), 0), seen = new Set();
        const rows = nv.j.map((x) => ({ x, p: NBA_INDEX[nbaNorm(x.n)] })).filter((r) => r.p && (r.p.pj || 0) >= Math.max(8, maxPj * 0.4) && !seen.has(r.p.nombre) && seen.add(r.p.nombre))
          .map((r) => ({ ...r, s: v(r.p, 'PTS') + 1.2 * v(r.p, 'REB') + 1.5 * v(r.p, 'AST') + 2 * (v(r.p, 'STL') + v(r.p, 'BLK')) }))
          .sort((a, b) => b.s - a.s).slice(0, 10);
        mzNovRows = rows; mzNovMinPj = Math.max(8, Math.ceil(maxPj * 0.4));
        if (!rows.length) { box.innerHTML = mzVacio('Todavía no hay novatos con partidos suficientes.'); return; }
        const col = (pct) => (pct >= 75 ? 'g' : pct >= 50 ? 'y' : pct >= 25 ? 'o' : 'r');
        const f1 = (x) => x.toFixed(1).replace('.', ',');
        const st = (p, k, l) => { const o = p.stats?.[k]; return o ? `<span class="${col(o.pct || 0)}"><b>${f1(+o.valor || 0)}</b>${l}</span>` : ''; };
        box.innerHTML = '<p class="mzp-cah mznv-cah">La nueva camada: los novatos con más producción esta temporada. El color de cada número es su percentil entre todos los jugadores de la liga.</p>'
          + rows.map((r, i) => { const [fn, ln] = mlSplit(r.p.nombre); return `
          <div class="mzt mznv" style="${mzTc(r.p.equipo)}" onclick="mzLoadByName('${bxEsc(r.p.nombre).replace(/&#39;/g, '')}')">
            ${ttWm(r.p.equipo, 'mzt-wm')}
            <span class="mzt-rk">${i + 1}</span>
            <div class="mzt-ph" data-hs="${bxEsc(r.p.nombre)}" data-tm="${bxEsc(r.p.equipo)}">${mlLogo(r.p.equipo, 34)}</div>
            <div class="mzt-nm"><small>${bxEsc(fn)}</small><b>${bxEsc(ln)}</b><em>${mlLogo(r.p.equipo, 13)}<span class="mz-ab">${bxEsc(r.p.equipo || '')}</span><span class="mz-mt">${r.p.pj} PJ</span></em></div>
            <div class="mznv-st">${st(r.p, 'PTS', 'PTS')}${st(r.p, 'REB', 'REB')}${st(r.p, 'AST', 'AST')}</div>
          </div>`; }).join('')
          + '<div class="mzp-leg"><span><i style="background:#2FB86B"></i>Percentil 75+</span><span><i style="background:#F2C94C"></i>50–74</span><span><i style="background:#F59E1B"></i>25–49</span><span><i style="background:#E5484D"></i>menos de 25</span></div>'
          + `<p class="mz-hint">Orden: índice propio con puntos, rebotes, asistencias, robos y tapones por partido (novatos con ${Math.max(8, Math.ceil(maxPj * 0.4))} partidos o más). No es un pronóstico del premio. Fuente: ESPN y NBA.com. Toca un jugador para abrir su tarjeta.</p>`
          + '<div class="ml-act"><button type="button" class="mz-btn ml-b2" style="--c:#2FB86B" onclick="mlOpen(\'nov\')">Crear imagen · Carrera al Novato</button></div><div id="ml-prev"></div>';
        mlFillPhotos(box);
      }).catch(() => { mzErrMide('no cargó: novatos'); box.innerHTML = mzErrHtml('los novatos', 'mzRetryHub()'); });
    }
    // v286: dobles-dobles y triples-dobles de la temporada (totales). ESPN los ordena; se pide solo al tocar la pestaña (~15 KB).
    const mzDoblesCache = {};
    function mzDobles(k) {
      const c = mzDoblesCache[k];
      if (c && Date.now() - c.t < 1800000) return c.p;
      const campo = k === 'TD' ? 'tripleDouble' : 'doubleDouble';
      const p = fetch(`https://site.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete?isqualified=false&limit=15&sort=general.${campo}:desc`)
        .then((r) => { if (!r.ok) throw new Error('dobles ' + r.status); return r.json(); })
        .then((d) => {
          const gen = (d.categories || []).find((x) => x.name === 'general'), nm = (gen && gen.names) || [];
          const iv = nm.indexOf(campo), ij = nm.indexOf('gamesPlayed');
          if (iv < 0) throw new Error('dobles sin campo');
          return (d.athletes || []).map((x) => { const g = (x.categories || []).find((y) => y.name === 'general'), t = (g && g.totals) || [];
            return { n: x.athlete?.displayName || '', id: String(x.athlete?.id || ''), ab: x.athlete?.teamShortName || '', v: +t[iv] || 0, pj: +t[ij] || 0 }; }).filter((x) => x.n && x.v > 0);
        });
      mzDoblesCache[k] = { t: Date.now(), p }; p.catch(() => { delete mzDoblesCache[k]; });
      return p;
    }
    function mzRenderDobles(k) {
      const box = document.getElementById('mz-lead'); if (!box) return;
      mzUso('dobles');
      mzDobles(k).then((rows) => {
        if (mzTab !== 'lead' || mzLeaderKey !== k || !document.getElementById('mz-lead')) return;
        if (!rows.length) { box.innerHTML = mzVacio(`Todavía nadie tiene ${k === 'TD' ? 'triples-dobles' : 'dobles-dobles'} esta temporada.`); return; }
        const que = k === 'TD' ? 'triples-dobles' : 'dobles-dobles';
        box.innerHTML = rows.map((r, i) => { const [fn, ln] = mlSplit(r.n); const pr = r.pj ? Math.round((r.v / r.pj) * 100) : 0; return `
          <div class="mzt" style="${mzTc(r.ab)}" onclick="mzLoadByName('${bxEsc(r.n).replace(/&#39;/g, '')}')">
            ${ttWm(r.ab, 'mzt-wm')}
            <span class="mzt-rk">${i + 1}</span>
            <div class="mzt-ph" data-hs="${bxEsc(r.n)}" data-tm="${bxEsc(r.ab)}">${mlLogo(r.ab, 34)}</div>
            <div class="mzt-nm"><small>${bxEsc(fn)}</small><b>${bxEsc(ln)}</b><em>${mlLogo(r.ab, 13)}<span class="mz-ab">${bxEsc(r.ab)}</span><span class="mz-mt">${r.pj} PJ · ${pr}% de sus partidos</span></em></div>
            <span class="mzt-v">${r.v}<small>${k === 'TD' ? 'TD' : 'DD'}</small></span>
          </div>`; }).join('') + `<p class="mz-hint">Total de ${que} en la temporada. ${k === 'TD' ? 'Triple-doble: 10 o más en tres de estas: puntos, rebotes, asistencias, robos o tapones.' : 'Doble-doble: 10 o más en dos de estas: puntos, rebotes, asistencias, robos o tapones.'} Fuente: ESPN. Toca un jugador para abrir su tarjeta.</p>`;
        mlFillPhotos(box);
      }).catch(() => { mzErrMide('no cargó: dobles-dobles'); box.innerHTML = mzErrHtml('esta lista', 'mzRetryHub()'); });
    }
    async function mzLoadByName(name) {
      closeManzanaHub();
      try {
        const items = await searchNBAPlayersLive(name);
        const n = nbaNorm(name);
        const it = items.find((x) => nbaNorm(x.displayName) === n) || items[0];
        if (it) {
          loadLivePlayerFromESPN(it.id, it);
          setTimeout(() => document.getElementById('stat-card-capture')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 700);
        }
      } catch (e) { console.warn('mzLoadByName', e); }
    }

    /* ---------------- 3b. IMÁGENES DE LÍDERES (1080 x 1350, lista para redes) ---------------- */
    const ML_CATS = [
      { k: 'PTS', t: 'Puntos', u: 'PTS', c: '#F59E1B' },
      { k: 'REB', t: 'Rebotes', u: 'REB', c: '#2FB86B' },
      { k: 'AST', t: 'Asistencias', u: 'AST', c: '#38BDF8' },
      { k: 'FG3M', t: 'Triples', u: '3PM', c: '#F2C94C' },
      { k: 'BLK', t: 'Bloqueos', u: 'BLQ', c: '#A78BFA' },
      { k: 'STL', t: 'Robos', u: 'ROB', c: '#E5484D' }
    ];
    const mlCat = (k) => ML_CATS.find((c) => c.k === k);
    function mlActions() {
      const c = mlCat(mzLeaderKey);
      return `<div class="ml-act">
          <button type="button" class="mz-btn ml-b1" onclick="mlOpen('all')">Crear imagen · Líderes en 6 categorías</button>
          ${c ? `<button type="button" class="mz-btn ml-b2" style="--c:${c.c}" onclick="mlOpen('${c.k}', 20)">Crear imagen · Top 20 de ${c.t.toLowerCase()} (colores de equipo)</button>
          <button type="button" class="mz-btn ml-b2" style="--c:${c.c}" onclick="mlOpen('${c.k}')">Crear imagen · Top 10 de ${c.t.toLowerCase()}</button>` : ''}
        </div><div id="ml-prev"></div>`;
    }
    // Ranking con empates: mismo valor mostrado = mismo puesto (1, 2, 2, 4...)
    function mlRanking(k, n) {
      const rows = (NBA_POOL_LIST || []).map((p) => ({ p, v: mzLeadVal(p, k) })).filter((r) => r.v !== null)
        .sort((a, b) => b.v - a.v || (b.p.pj || 0) - (a.p.pj || 0));
      let rk = 0, prev = null;
      rows.forEach((r, i) => { const d = r.v.toFixed(1); if (d !== prev) { rk = i + 1; prev = d; } r.rk = rk; });
      return rows.slice(0, n);
    }
    function mlSplit(name) {
      const w = String(name || '').trim().split(/\s+/);
      return w.length > 1 ? [w[0], w.slice(1).join(' ')] : ['', w[0] || ''];
    }
    function mlLogo(abbr, size) {
      const tm = mzTeam(abbr);
      return tm ? `<img class="ml-tl" style="width:${size}px;height:${size}px" src="${mzLgUrl(bxEsc(tm[3]), Math.min(500, Math.ceil(size * 2 / 40) * 40))}" crossorigin="anonymous" alt="" onerror="this.style.visibility='hidden'">` : '';
    }
    // Foto del jugador (ESPN); si no aparece, queda el logo del equipo
    // Fotos: el id de ESPN de cada jugador se guarda en el teléfono (30 días) para no buscarlo de nuevo.
    // Las búsquedas van de a 4 a la vez, con reintento, y un fallo no se recuerda (se vuelve a intentar).
    const mlIdCache = (() => { try { const c = JSON.parse(localStorage.getItem('mlHsIds') || '{}'); const lim = Date.now() - 30 * 864e5; Object.keys(c).forEach((k) => { if (!c[k] || c[k].d < lim) delete c[k]; }); return c; } catch (e) { return {}; } })();
    const mlPending = {};
    let mlActive = 0; const mlQueue = [];
    const mlSlot = () => new Promise((ok) => { if (mlActive < 4) { mlActive++; ok(); } else mlQueue.push(ok); });
    const mlFree = () => { const nx = mlQueue.shift(); if (nx) nx(); else mlActive--; };
    const mlUrl = (id) => `https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/${id}.png&w=350&h=254`;
    async function mlSearchId(name, k) {
      for (let intento = 0; intento < 2; intento++) {
        const ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const to = setTimeout(() => ctl && ctl.abort(), 9000);
        try {
          const r = await fetch(`https://site.web.api.espn.com/apis/common/v3/search?query=${encodeURIComponent(name)}&limit=5&type=player&sport=basketball&league=nba`, ctl ? { signal: ctl.signal } : {});
          if (r.ok) {
            const d = await r.json();
            const items = d.items || [];
            const it = items.find((x) => nbaNorm(x.displayName) === k) || items[0];
            clearTimeout(to);
            return it && it.id ? String(it.id) : '';
          }
        } catch (e) { /* reintento */ }
        clearTimeout(to);
        await new Promise((r) => setTimeout(r, 800));
      }
      return null; // no se pudo consultar (red lenta): no se guarda
    }
    // Nombre comparable sin importar el orden ("Murray Dejounte" = "Dejounte Murray") ni sufijos (Jr., III)
    const mlTok = (n) => nbaNorm(n).replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w && !/^(jr|sr|ii|iii|iv)$/.test(w)).sort().join(' ');
    async function mlRosterId(name, tmAbbr) {
      const tm = tmAbbr ? mzTeam(tmAbbr) : null;
      if (!tm || typeof mzRoster !== 'function') return '';
      const list = await mzRoster(tm);
      const k = mlTok(name);
      const it = list.find((a) => mlTok(a.displayName) === k || mlTok(a.fullName || '') === k);
      return it && it.id ? String(it.id) : '';
    }
    // v289: saludo de Año Nuevo para todos (31-dic al 2-ene, hora del teléfono). Tarjeta flotante sobre la barra de abajo:
    // no mueve la página; se cierra con la X y no vuelve a salir en ese teléfono.
    (function mzAnoNuevo() {
      const d = new Date(), m = d.getMonth(), dia = d.getDate(), y = d.getFullYear();
      const antes = y === 2026 && m === 11 && dia === 31, despues = y === 2027 && m === 0 && dia <= 2;
      if (!antes && !despues) return;
      try { if (localStorage.getItem('mz_ano2027') === '1') return; } catch (e) { /* sin almacenamiento: se muestra igual */ }
      const poner = () => {
        if (document.getElementById('mz-ano')) return;
        const el = document.createElement('div');
        el.id = 'mz-ano';
        el.setAttribute('role', 'status');
        el.innerHTML = `<i class="mz-ano-f" aria-hidden="true"></i>
          <div class="mz-ano-t"><b>${antes ? '¡Feliz Año Nuevo!' : '¡Feliz 2027!'}</b>
          <span>${antes ? 'Gracias por acompañar a Manzana NBA en 2026. Nos vemos en 2027.' : 'Gracias por acompañar a Manzana NBA. Que venga un gran año de básquet.'}</span></div>
          <button type="button" class="mz-ano-x" aria-label="Cerrar saludo">×</button>`;
        el.querySelector('.mz-ano-x').onclick = () => { try { localStorage.setItem('mz_ano2027', '1'); } catch (e) { /* ok */ } el.classList.remove('on'); setTimeout(() => el.remove(), 250); };
        document.body.appendChild(el);
        requestAnimationFrame(() => requestAnimationFrame(() => el.classList.add('on')));
      };
      const ir = () => setTimeout(poner, 1200);
      if (document.readyState === 'complete') ir(); else window.addEventListener('load', ir, { once: true });
    })();
    // v288: lista de números de ESPN de todos los jugadores (bot/novatos.mjs, una vez al día, ~7 KB): las caras salen
    // sin bajar la plantilla de cada equipo. Queda guardada 3 días en el teléfono; si no llega en 3 s, se sigue como antes.
    let mzIdsP = null;
    function mzIdsMapa() {
      if (mzIdsP) return mzIdsP;
      try { const c = JSON.parse(localStorage.getItem('mzIdsMapa') || 'null'); if (c && c.m && Date.now() - c.t < 3 * 864e5) return (mzIdsP = Promise.resolve(c.m)); } catch (e) { /* sin copia */ }
      const una = (u) => fetch(u, { signal: AbortSignal.timeout ? AbortSignal.timeout(6000) : undefined }).then((r) => { if (!r.ok) throw new Error('ids ' + r.status); return r.json(); })
        .then((d) => { if (!d || !Array.isArray(d.j) || d.j.length < 300) throw new Error('ids vacio'); return d; });
      mzIdsP = una('https://manzanabasket.com/api/jugadores.json').catch(() => una('jugadores.json')).then((d) => {
        const m = {}; d.j.forEach((x) => { const k = nbaNorm(x[0]); if (k && x[1]) m[k] = x[1]; });
        try { localStorage.setItem('mzIdsMapa', JSON.stringify({ t: Date.now(), m })); } catch (e) { /* lleno */ }
        return m;
      }).catch(() => null);
      return mzIdsP;
    }
    async function mlHeadshot(name, tmAbbr) {
      const k = nbaNorm(name);
      if (!k) return '';
      if (mlIdCache[k]) return mlUrl(mlIdCache[k].id);
      if (mlPending[k]) return mlPending[k];
      mlPending[k] = (async () => {
        // 0) lista de números de jugadores (una sola descarga para todas las caras)
        const mapa = await Promise.race([mzIdsMapa(), new Promise((ok) => setTimeout(() => ok(null), 3000))]);
        if (mapa && mapa[k]) {
          mlIdCache[k] = { id: mapa[k], d: Date.now() };
          delete mlPending[k];
          return mlUrl(mapa[k]);
        }
        // 1) plantilla del equipo (una consulta por equipo, la misma conexión de los marcadores)
        let rid = '';
        try { rid = await mlRosterId(name, tmAbbr); } catch (e) { /* sigue con la búsqueda */ }
        if (rid) {
          mlIdCache[k] = { id: rid, d: Date.now() };
          try { localStorage.setItem('mlHsIds', JSON.stringify(mlIdCache)); } catch (e) { /* lleno */ }
          delete mlPending[k];
          return mlUrl(rid);
        }
        // 2) respaldo: buscador de ESPN por nombre
        await mlSlot();
        try {
          const id = await mlSearchId(name, k);
          if (id) {
            mlIdCache[k] = { id, d: Date.now() };
            try { localStorage.setItem('mlHsIds', JSON.stringify(mlIdCache)); } catch (e) { /* lleno */ }
            return mlUrl(id);
          }
          return '';
        } finally { mlFree(); delete mlPending[k]; }
      })();
      return mlPending[k];
    }
    // v252: en listas (Lesiones, Líderes, Mis equipos…) cada foto se busca y descarga cuando su fila se acerca a la pantalla:
    // Lesiones pedía ~140 fotos de una vez. Las imágenes para descargar (Líderes, Comparar) siguen cargándolas todas antes.
    // v253: el margen se mide contra el panel que hace scroll (Lesiones, Líderes…), no contra la pantalla: así las fotos
    // se piden ~2 pantallas antes de llegar a ellas y ya están cuando la fila aparece. Las 8 primeras se piden al tiro.
    const mlIOs = new Map();
    function mlScrollRoot(el) {
      for (let e = el.parentElement; e && e !== document.body; e = e.parentElement) { const o = getComputedStyle(e).overflowY; if ((o === 'auto' || o === 'scroll') && e.clientHeight < e.scrollHeight + 1) return e; }
      return null;
    }
    function mlFillPhotos(el) {
      if (!el) return;
      const boxes = [...el.querySelectorAll('[data-hs]')];
      const ahora = !('IntersectionObserver' in window) || /capture|cmp-card/.test(el.id || '');
      if (!ahora) {
        const root = mlScrollRoot(el);
        let io = mlIOs.get(root);
        if (!io) { io = new IntersectionObserver((en) => en.forEach((x) => { if (x.isIntersecting) { io.unobserve(x.target); mlFillOne(x.target); } }), { root, rootMargin: '1600px 0px' }); mlIOs.set(root, io); }
        boxes.forEach((b, i) => { if (i < 8) mlFillOne(b); else io.observe(b); });
        el._mlReady = Promise.resolve();
        return;
      }
      el._mlReady = Promise.all(boxes.map((b) => mlFillOne(b).catch(() => null)));
    }
    function mlFillOne(box) {
      return (async () => {
        // v288: caras chicas (hasta 64 px) con la foto de 192×140 (~29 KB en vez de ~98 KB); las imágenes para redes, con la grande
        const w = box.offsetWidth || parseFloat(getComputedStyle(box).width) || 0;   // si el panel aún no se ve, el tamaño fijado en el CSS
        const chica = w > 0 && w <= 64 && !box.closest('[id$="capture"], .ml-cap, .tt-cap, .cx-cap');
        let url = await mlHeadshot(box.getAttribute('data-hs'), box.getAttribute('data-tm') || box.closest('[data-tm]')?.getAttribute('data-tm'));
        if (!url) return;
        if (!box.isConnected) return;   // la lista se volvió a dibujar mientras se buscaba el número: esta caja ya no está
        if (chica) url = url.replace('&w=350&h=254', '&w=192&h=140');
        await new Promise((ok) => {
          const im = new Image();
          im.crossOrigin = 'anonymous';
          im.className = 'ml-hs';
          im.alt = '';   // la foto acompaña al nombre, que ya está escrito al lado
          im.onload = () => { box.innerHTML = ''; box.appendChild(im); box.classList.add('has-hs'); ok(); };
          im.onerror = () => ok();
          im.src = url;
        });
      })();
    }
    function mlFecha() {
      const t = window.NBA_ACTUALIZADO ? new Date(window.NBA_ACTUALIZADO) : new Date();
      const d = isNaN(t.getTime()) ? new Date() : t;
      return d.toLocaleDateString('es-CL', { day: 'numeric', month: 'short', year: 'numeric' }).replace(/\./g, '');
    }
    function mlLogoMarca() {
      const sv = document.querySelector('header svg[viewBox="0 0 100 100"]');
      return sv ? sv.outerHTML.replace(/width="\d+"/, 'width="96"').replace(/height="\d+"/, 'height="96"') : '';
    }
    // Mezcla de color (sin color-mix, para que la exportación funcione en todos los navegadores)
    function mlMix(hex, pct, base) {
      const h = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
      const a = h(hex), b = h(base || '#050506'), t = pct / 100;
      return `rgb(${a.map((v, i) => Math.round(v * t + b[i] * (1 - t))).join(',')})`;
    }
    const mlIni = (n) => String(n || '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
    const mlAv = (p) => `<div class="ml-av" data-hs="${bxEsc(p.nombre)}" data-tm="${bxEsc(p.equipo)}">${bxEsc(mlIni(p.nombre))}</div>`;
    function mlFrame(c, titulo, dato, inner, notaFija) {
      const nota = notaFija || `Mín. 15 min${window.NBA_MIN_PJ ? ` y ${window.NBA_MIN_PJ} PJ` : ''}`;
      return `<div id="ml-capture" class="ml-cap" style="--c:${c}">
          <div class="ml-hd">${mlLogoMarca().replace(/width="96"/, 'width="100"').replace(/height="96"/, 'height="100"')}
            <h1>${titulo}</h1>
            <div class="ml-dt"><b>Temporada ${bxEsc(mzTemporada())}</b><br>${dato}</div>
          </div>
          ${inner}
          <div class="ml-ft"><span><b>MANZANA NBA</b> · manzanabasket.com</span><span>${nota} · NBA.com · @manzanaNBA</span></div>
        </div>`;
    }
    const mlVal = (v) => v.toFixed(1);
    function mlPanel(cat) {
      const rows = mlRanking(cat.k, 5);
      const bg = `background:linear-gradient(145deg,${cat.c} 0%,${mlMix(cat.c, 45)} 55%,#0D0D10 100%)`;
      if (!rows.length) return `<div class="ml-c" style="${bg}"></div>`;
      const L = rows[0], n = L.p.nombre || '';
      const fs = n.length <= 16 ? 25 : n.length <= 19 ? 21 : 18;
      return `<div class="ml-c" style="${bg}"><div class="ml-wm">${cat.u}</div>
          <div class="ml-top"><h2>${cat.t}</h2><div class="v">${mlVal(L.v)}</div></div>
          <div class="ml-ld">${mlAv(L.p)}<div><b style="font-size:${fs}px">${bxEsc(n)}</b><i>${bxEsc(L.p.equipo || '')} · ${L.p.pj} PJ · ${cat.u}/partido</i></div></div>
          <ol>${rows.slice(1).map((r) => `<li><em>${r.rk}</em><span>${bxEsc(r.p.nombre)}</span><b>${mlVal(r.v)}</b></li>`).join('')}</ol>
        </div>`;
    }
    function mlBuildAll() {
      return mlFrame('#F59E1B', 'Líderes<br><span>NBA</span>', `Top 5 · ${bxEsc(mlFecha())}`,
        `<div class="ml-grid">${ML_CATS.map(mlPanel).join('')}</div>`);
    }
    function mlBuildTop(cat) {
      const rows = mlRanking(cat.k, 10);
      if (!rows.length) return '';
      const L = rows[0], [fn, ln] = mlSplit(L.p.nombre);
      const hero = `<div class="ml-hero" style="background:linear-gradient(120deg,${cat.c},${mlMix(cat.c, 35)} 70%)">
          <div class="ml-wm">${cat.u}</div>${mlAv(L.p)}
          <div class="ml-hn"><small>N.º 1 · ${bxEsc(fn)}</small><b style="font-size:${ln.length <= 10 ? 60 : ln.length <= 14 ? 48 : 38}px">${bxEsc(ln)}</b>
            <i>${bxEsc(L.p.equipo || '')} · ${L.p.pj} partidos · ${L.p.min} min</i></div>
          <div class="v">${mlVal(L.v)}</div>
        </div>`;
      const list = rows.slice(1).map((r, i) => `<div class="ml-row" style="background:linear-gradient(90deg,${mlMix(cat.c, Math.max(12, 60 - i * 6), '#0D0D10')},#0D0D10 85%)">
          <em>${r.rk}</em>${mlAv(r.p)}
          <span class="ml-rn"><b>${bxEsc(r.p.nombre)}</b><i>${mlLogo(r.p.equipo, 18)}${bxEsc(r.p.equipo || '')} · ${r.p.pj} PJ</i></span>
          <strong>${mlVal(r.v)}</strong>
        </div>`).join('');
      return mlFrame(cat.c, `Top 10<br><span class="solo">${cat.t}</span>`, `${cat.u} por partido · ${bxEsc(mlFecha())}`,
        `${hero}<div class="ml-list">${list}</div>`);
    }
    // v287: imagen «Carrera al Novato» (los 10 de la vista Novatos; número grande = puntos)
    let mzNovRows = [], mzNovMinPj = 0;
    function mlBuildNov() {
      const rows = mzNovRows;
      if (!rows.length) return '';
      const c = '#2FB86B', f1 = (x) => (+x || 0).toFixed(1);
      const v = (p, k) => p.stats?.[k]?.valor;
      const tres = (p) => ['PTS', 'REB', 'AST'].map((k) => `<span><b>${f1(v(p, k))}</b><small>${k}</small></span>`).join('');
      const L = rows[0].p, [fn, ln] = mlSplit(L.nombre);
      const hero = `<div class="ml-hero" style="background:linear-gradient(120deg,${c},${mlMix(c, 35)} 70%)">
          <div class="ml-wm">NOVATO</div>${mlAv(L)}
          <div class="ml-hn"><small>N.º 1 · ${bxEsc(fn)}</small><b style="font-size:${ln.length <= 10 ? 60 : ln.length <= 14 ? 48 : 38}px">${bxEsc(ln)}</b>
            <i>${bxEsc(L.equipo || '')} · ${L.pj} partidos · ${f1(L.min)} min</i></div>
          <div class="mlnv3 hero">${tres(L)}</div>
        </div>`;
      const list = rows.slice(1).map((r, i) => `<div class="ml-row" style="background:linear-gradient(90deg,${mlMix(c, Math.max(12, 60 - i * 6), '#0D0D10')},#0D0D10 85%)">
          <em>${i + 2}</em>${mlAv(r.p)}
          <span class="ml-rn"><b>${bxEsc(r.p.nombre)}</b><i>${mlLogo(r.p.equipo, 18)}${bxEsc(r.p.equipo || '')} · ${r.p.pj} PJ</i></span>
          <div class="mlnv3">${tres(r.p)}</div>
        </div>`).join('');
      return mlFrame(c, 'Carrera al<br><span class="solo">Novato</span>', `Por partido · ${bxEsc(mlFecha())}`,
        `${hero}<div class="ml-list">${list}</div>`, `Índice propio · mín. ${mzNovMinPj} PJ`);
    }
    function mlTexto() {
      const tag = '\n\n📊 manzanabasket.com\n#NBA #NBAenEspañol #ManzanaNBA';
      if (mlCurrent === 'nov') {
        const f1 = (x) => (+x || 0).toFixed(1);
        return `🏀 Carrera al Novato · Temporada ${mzTemporada()}\n\n${mzNovRows.slice(0, 5).map((r, i) => `${i + 1}. ${r.p.nombre} (${r.p.equipo}) ${f1(r.p.stats?.PTS?.valor)} pts · ${f1(r.p.stats?.REB?.valor)} reb · ${f1(r.p.stats?.AST?.valor)} ast`).join('\n')}${tag}`;
      }
      if (mlCurrent === 'dp' && mzDefPos) {
        const pn = MZ_DP_POS.find((x) => x[0] === mzDpPos), sn = MZ_DP_ST.find((x) => x[0] === mzDpSt);
        const fl = Object.entries(mzDefPos.equipos).map(([ab, e]) => ({ ab, v: e[mzDpPos] && e[mzDpPos][mzDpSt] })).filter((x) => x.v).sort((a, b) => b.v[1] - a.v[1]);
        const li = (xs) => xs.map((x) => { const t = mzTeam(x.ab); return `${x.v[1]}. ${t ? t[1] : x.ab} ${mzDpF(x.v[0])}`; }).join('\n');
        return `🏀 ${sn[1]} que permite cada equipo a los ${pn[2]} rivales (cada 48 min) · Temporada ${mzTemporada()}\n\nMás permiten:\n${li(fl.slice(0, 3))}\n\nMenos permiten:\n${li(fl.slice(-3).reverse())}${tag}`;
      }
      if (mlCurrent === 'all') {
        const ls = ML_CATS.map((c) => { const r = mlRanking(c.k, 1)[0]; return r ? `${c.t}: ${r.p.nombre} (${mlVal(r.v)})` : ''; }).filter(Boolean);
        return `🏀 Líderes NBA · Temporada ${mzTemporada()}\n\n${ls.join('\n')}${tag}`;
      }
      const c = mlCat(mlCurrent), rows = mlRanking(c.k, mlN);
      return `🏀 Top ${mlN} en ${c.t.toLowerCase()} · Temporada ${mzTemporada()} (${c.u} por partido)\n\n${rows.slice(0, 5).map((r) => `${r.rk}. ${r.p.nombre} ${mlVal(r.v)}`).join('\n')}${tag}`;
    }
    function mlExportCopiar() { return mlCopyText(mlTexto(), 'mlExport-msg'); }
    async function mlCopiar() {
      const msg = document.getElementById('mlExport-msg');
      try { await navigator.clipboard.writeText(mlTexto()); if (msg) msg.textContent = 'Texto copiado. Pégalo en tu publicación.'; }
      catch (e) { if (msg) msg.textContent = 'No pude copiar el texto.'; }
    }
    let mlCurrent = 'all';
    let mlN = 10;
    // v311: imagen «Defensa por posición»: los 5 que más permiten y los 5 que menos, con la vista elegida
    function mlBuildDefPos() {
      const dp = mzDefPos; if (!dp || !dp.liga || !dp.liga[mzDpPos]) return '';
      const lg = dp.liga[mzDpPos][mzDpSt], pn = MZ_DP_POS.find((x) => x[0] === mzDpPos), sn = MZ_DP_ST.find((x) => x[0] === mzDpSt);
      const fl = Object.entries(dp.equipos).map(([ab, e]) => ({ ab, v: e[mzDpPos] && e[mzDpPos][mzDpSt] })).filter((x) => x.v).sort((a, b) => b.v[1] - a.v[1]);
      if (fl.length < 10) return '';
      const row = (x, c, i) => { const t = mzTeam(x.ab), d = x.v[0] - lg;
        return `<div class="ml-row mldp-r" style="background:linear-gradient(90deg,${mlMix(c, Math.max(14, 52 - i * 8), '#0D0D10')},#0D0D10 88%)"><em>${x.v[1]}</em>${mlLogo(x.ab, 54)}
          <span class="ml-rn"><b>${bxEsc(t ? mzEqNombre(t) : x.ab)}</b><i>${d >= 0 ? '+' : '−'}${mzDpF(Math.abs(d))} vs la liga</i></span><strong>${mzDpF(x.v[0])}</strong></div>`; };
      const sec = (tit, sub, c, xs) => `<div class="mldp-h" style="--k:${c}"><b>${tit}</b><span>${sub}</span></div><div class="ml-list">${xs.map((x, i) => row(x, c, i)).join('')}</div>`;
      const st = sn[1].toLowerCase(), big = pn[1].length > 10 ? 58 : 70;
      return mlFrame('#F59E1B', `Defensa a los<br><span class="solo" style="font-size:${big}px">${bxEsc(pn[1])}</span>`, `${bxEsc(sn[1])} cada 48 min · ${bxEsc(mlFecha())}`,
        sec(`Los que más ${st} permiten`, 'más fácil para el atacante', '#2FB86B', fl.slice(0, 5)) + sec(`Los que menos ${st} permiten`, 'más difícil para el atacante', '#E5484D', fl.slice(-5).reverse()),
        `Liga: ${mzDpF(lg)} · puesto de 30 · ESPN`);
    }
    function mlOpen(k, n) {
      const box = document.getElementById('ml-prev');
      if (!box) return;
      mlCurrent = k;
      mlN = n === 20 ? 20 : 10;
      const html = k === 'dp' ? mlBuildDefPos() : k === 'nov' ? mlBuildNov() : k === 'all' ? mlBuildAll() : mlN === 20 ? ttBuild(mlCat(k)) : mlBuildTop(mlCat(k));
      if (!html) { box.innerHTML = mzVacio('Aún no hay datos de la temporada.'); return; }
      if (k === 'dp') mzUso('defpos-imagen');
      const sc = mlShowPreview(box, html, 'mlExport');
      if (k === 'dp') { const m = document.getElementById('mlExport-msg'); if (m) m.textContent = 'La imagen muestra la posición y el dato que elegiste arriba. Al compartir, el texto también se copia: solo pégalo.'; }
      mlFillPhotos(document.getElementById('ml-capture'));
      Promise.resolve(mlPrepare()).catch(() => {});
      setTimeout(() => sc.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
    // Pasa cada foto/logo a imagen interna (data:) para que el PNG no dependa de volver a descargarlas
    async function mlInline(el) {
      for (const img of [...el.querySelectorAll('img')]) {
        if (img.src.startsWith('data:')) continue;
        try {
          if (!img.complete) await new Promise((ok) => { img.onload = ok; img.onerror = ok; setTimeout(ok, 4000); });
          if (!img.naturalWidth) throw new Error('sin imagen');
          const cv = document.createElement('canvas');
          cv.width = img.naturalWidth; cv.height = img.naturalHeight;
          cv.getContext('2d').drawImage(img, 0, 0);
          img.removeAttribute('crossorigin');
          img.src = cv.toDataURL('image/png');
          if (img.decode) await img.decode().catch(() => {});
        } catch (e) {
          const box = img.closest('.ml-av');
          img.remove();
          if (box && !box.querySelector('img')) { box.classList.remove('has-hs'); box.textContent = mlIni(box.getAttribute('data-hs')); }
        }
      }
    }
    async function mlMake(el) {
      await window.mzLibsPNG();
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      if (el._mlReady) await Promise.race([el._mlReady, new Promise((ok) => setTimeout(ok, 6000))]);
      await mlInline(el);
      let url = null;
      if (window.htmlToImage) {
        try {
          url = await htmlToImage.toPng(el, { pixelRatio: 1, width: 1080, height: 1350, cacheBust: false, backgroundColor: '#050506', style: { transform: 'none' } });
        } catch (e1) { console.warn('Líderes html-to-image:', e1); }
      }
      if (!url && window.html2canvas) {
        const canvas = await html2canvas(el, { scale: 1, width: 1080, height: 1350, useCORS: true, backgroundColor: '#050506' });
        url = canvas.toDataURL('image/png');
      }
      if (!url) throw new Error('sin generador');
      const blob = await (await fetch(url)).blob();
      return { url, blob };
    }
    // La imagen se prepara apenas se abre la vista previa: así "Compartir" responde al instante
    function mlPrepare(id) {
      const el = document.getElementById(id || 'ml-capture');
      if (!el) return null;
      if (!el._mlPng) el._mlPng = mlMake(el).catch((e) => { el._mlPng = null; throw e; });
      return el._mlPng;
    }
    // Descarga o comparte (con texto) la imagen ya preparada
    async function mlSend(id, name, title, texto, share, msgId) {
      const el = document.getElementById(id);
      const msg = document.getElementById(msgId);
      if (!el) return;
      if (share) { try { await navigator.clipboard.writeText(texto); } catch (e) { /* sin portapapeles */ } }
      let png;
      try {
        if (msg) msg.textContent = 'Generando imagen…';
        png = await mlPrepare(id);
      } catch (e) {
        console.warn('PNG:', e);
        if (msg) msg.textContent = `No pude generar la imagen (${(e && (e.message || e.name)) || 'error'}). Toca de nuevo o haz una captura de pantalla.`;
        return;
      }
      if (share && navigator.share) {
        const file = new File([png.blob], name, { type: 'image/png' });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ files: [file], title, text: texto });
            if (msg) msg.textContent = 'Listo. El texto quedó copiado: pégalo en la descripción.';
          } catch (e) {
            if (e && e.name === 'AbortError') { if (msg) msg.textContent = ''; return; }
            // El celular pide que el toque sea inmediato: la imagen ya está lista, el segundo toque funciona
            if (msg) msg.textContent = 'La imagen ya está lista: toca «Compartir» otra vez.';
          }
          return;
        }
      }
      const a = document.createElement('a');
      a.download = name;
      a.href = png.url;
      document.body.appendChild(a); a.click(); a.remove();
      if (msg) msg.textContent = share ? 'Tu navegador no permite compartir imágenes: la descargué para que la subas.' : 'Imagen descargada.';
    }
    async function mlCopyText(texto, msgId) {
      const msg = document.getElementById(msgId);
      try { await navigator.clipboard.writeText(texto); if (msg) msg.textContent = 'Texto copiado. Pégalo en tu publicación.'; }
      catch (e) { if (msg) msg.textContent = 'No pude copiar el texto.'; }
    }
    function mlExport(share) {
      if (mlCurrent === 'dp') return mlSend('ml-capture', `manzana_defensa_${mzDpPos.toLowerCase()}_${mzDpSt}_${new Date().toISOString().slice(0, 10)}.png`, 'Defensa por posición · Manzana NBA', mlTexto(), share, 'mlExport-msg');
      const name = `manzana_lideres_${mlCurrent === 'all' ? 'nba' : `${(mlCat(mlCurrent)?.t || mlCurrent).toLowerCase()}_top${mlN}`}_${new Date().toISOString().slice(0, 10)}.png`;
      return mlSend('ml-capture', name, 'Líderes NBA · Manzana NBA', mlTexto(), share, 'mlExport-msg');
    }
    // Vista previa escalada al ancho de la pantalla + botones
    function mlShowPreview(box, html, fns) {
      box.innerHTML = `<div class="ml-scale"><div class="ml-inner">${html}</div></div>
        <div class="ml-act">
          <button type="button" class="mz-btn ml-b1" onclick="${fns}(false)">Descargar imagen (PNG)</button>
          ${navigator.share ? `<button type="button" class="mz-btn ml-b2" style="--c:#2FB86B" onclick="${fns}(true)">Compartir en redes (Instagram, X, WhatsApp…)</button>` : ''}
          <button type="button" class="mz-btn ml-b2" style="--c:#38BDF8" onclick="${fns}Copiar()">Copiar texto para la publicación</button>
        </div><p class="mz-hint" id="${fns}-msg">Las fotos de los jugadores tardan unos segundos en aparecer. Al compartir, el texto también se copia: solo pégalo.</p>`;
      const sc = box.querySelector('.ml-scale'), inner = box.querySelector('.ml-inner');
      const fit = () => { const s = sc.clientWidth / 1080; inner.style.transform = `scale(${s})`; sc.style.height = `${1350 * s}px`; };
      fit();
      requestAnimationFrame(fit);
      return sc;
    }

    /* ---------------- 3c. IMAGEN DE COMPARACIÓN (estilo transmisión) ---------------- */
    const CX_COL = { hawks: ['#E03A3E', '#C1D32F'], celtics: ['#007A33', '#BA9653'], nets: ['#1A1A1A', '#FFFFFF'], hornets: ['#1D1160', '#00788C'],
      bulls: ['#CE1141', '#FFFFFF'], cavaliers: ['#860038', '#FDBB30'], mavericks: ['#00538C', '#B8C4CA'], nuggets: ['#0E2240', '#FEC524'],
      pistons: ['#C8102E', '#1D42BA'], warriors: ['#1D428A', '#FFC72C'], rockets: ['#CE1141', '#C4CED4'], pacers: ['#002D62', '#FDBB30'],
      clippers: ['#C8102E', '#1D428A'], lakers: ['#552583', '#FDB927'], grizzlies: ['#5D76A9', '#12173F'], heat: ['#98002E', '#F9A01B'],
      bucks: ['#00471B', '#EEE1C6'], timberwolves: ['#0C2340', '#78BE20'], pelicans: ['#0C2340', '#85714D'], knicks: ['#006BB6', '#F58426'],
      thunder: ['#007AC1', '#EF3B24'], magic: ['#0077C0', '#C4CED4'], '76ers': ['#006BB6', '#ED174C'], suns: ['#1D1160', '#E56020'],
      blazers: ['#E03A3E', '#FFFFFF'], kings: ['#5A2D81', '#63727A'], spurs: ['#3A3F47', '#C4CED4'], raptors: ['#CE1141', '#A1A1A4'],
      jazz: ['#002B5C', '#F9A01B'], wizards: ['#002B5C', '#E31837'] };
    const CX_ROWS = [['PTS', 'Puntos', 'PTS'], ['REB', 'Rebotes', 'REB'], ['AST', 'Asistencias', 'AST'], ['FG3M', 'Triples', '3PM'],
      ['STL', 'Robos', 'ROB'], ['BLK', 'Bloqueos', 'BLQ'], ['FG_PCT', '% Tiros', '%TC'], ['FG3_PCT', '% Triples', '%3P']];
    function cxTeam(p) {
      const t = mzTeam(p.equipo || '');
      const [c1, c2] = (t && CX_COL[t[0]]) || ['#222222', '#9CA3AF'];
      const h = c2.replace('#', ''), lum = (0.299 * parseInt(h.slice(0, 2), 16) + 0.587 * parseInt(h.slice(2, 4), 16) + 0.114 * parseInt(h.slice(4, 6), 16));
      return { c1, c2, ct: lum > 150 ? '#0B0B0B' : '#FFFFFF', name: t ? t[1] : (p.equipo || '') };
    }
    function cxDiff(a, b) {
      if (a === null || b === null) return ['', 'cx-eq'];
      const d = Math.round((a - b) * 10) / 10;
      return [(d > 0 ? '+' : '') + d.toFixed(1), d > 0 ? 'cx-up' : d < 0 ? 'cx-dn' : 'cx-eq'];
    }
    function cxWins(a, b) {
      let wa = 0, wb = 0;
      CX_ROWS.forEach(([k]) => { const x = mzLeadVal(a, k), y = mzLeadVal(b, k); if (x === null || y === null) return; if (x > y) wa++; else if (y > x) wb++; });
      return [wa, wb];
    }
    function cxPanel(p, o) {
      const tm = cxTeam(p), [fn, ln] = mlSplit(p.nombre);
      const f = (v) => (v === null ? '–' : v.toFixed(1));
      const big = CX_ROWS.slice(0, 3).map(([k, t]) => { const v = mzLeadVal(p, k), [d, c] = cxDiff(v, mzLeadVal(o, k));
        return `<div><small class="cx-bb">${t.toUpperCase()}</small><b class="cx-bb">${f(v)}</b><i class="cx-bb ${c}">${d || '&nbsp;'}</i></div>`; }).join('');
      const cols = [['PJ', String(p.pj ?? '–'), ''], ['MIN', String(p.min ?? '–'), '']].concat(CX_ROWS.slice(3).map(([k, , u]) => {
        const v = mzLeadVal(p, k), [d, c] = cxDiff(v, mzLeadVal(o, k)); return [u, f(v), `<span class="${c}">${d}</span>`]; }));
      const nl = ln.length, nfs = nl <= 9 ? 64 : nl <= 13 ? 52 : nl <= 17 ? 42 : 34;
      return `<div class="cx-pn" style="background:linear-gradient(90deg,${mlMix(tm.c1, 100)} 0,#101010 330px);--c2:${tm.c2};--ct:${tm.ct}">
          <div class="cx-ph" style="background:linear-gradient(160deg,${tm.c1},#0B0B0B)" data-hs="${bxEsc(p.nombre)}" data-tm="${bxEsc(p.equipo)}">${mlLogo(p.equipo, 170)}</div>
          <div class="cx-bd">
            <div class="cx-nm"><div class="cx-bb"><small>${bxEsc(fn.toUpperCase())}</small><b style="font-size:${nfs}px">${bxEsc(ln.toUpperCase())}</b></div>
              <span class="cx-tm cx-bb">${mlLogo(p.equipo, 34)}${bxEsc(tm.name.toUpperCase())}</span></div>
            <div class="cx-bx">${big}</div>
            <div class="cx-tb cx-bb"><div class="r h">${cols.map((c) => `<div>${c[0]}</div>`).join('')}</div>
              <div class="r x">${cols.map((c) => `<div>${c[1]}</div>`).join('')}</div>
              <div class="r y">${cols.map((c) => `<div>${c[2] || '&nbsp;'}</div>`).join('')}</div></div>
          </div>
        </div>`;
    }
    function cxBuild(a, b) {
      const [wa, wb] = cxWins(a, b), tot = CX_ROWS.length;
      const la = mlSplit(a.nombre)[1] || a.nombre, lb = mlSplit(b.nombre)[1] || b.nombre;
      const vd = wa === wb ? `<b>EMPATE</b> · ${wa} CATEGORÍAS CADA UNO`
        : `<b>${bxEsc((wa > wb ? la : lb).toUpperCase())}</b> GANA ${Math.max(wa, wb)} DE ${tot} CATEGORÍAS`;
      return `<div id="cx-capture" class="cx-cap">
          <div class="cx-hd cx-bb"><div class="k">COMPARACIÓN · TEMPORADA ${bxEsc(mzTemporada())}</div><h1>¿QUIÉN <em>DOMINA</em>?</h1>
            <div class="s" style="font-size:${(a.nombre + b.nombre).length > 30 ? 26 : 30}px">${bxEsc(a.nombre.toUpperCase())} VS. ${bxEsc(b.nombre.toUpperCase())}</div>
            ${mlLogoMarca()}<div class="dt">${bxEsc(mlFecha().toUpperCase())}</div></div>
          <div class="cx-vd cx-bb"><i></i>${vd}</div>
          ${cxPanel(a, b)}${cxPanel(b, a)}
          <div class="cx-ft cx-bb"><span><b>MANZANA NBA</b> · MANZANABASKET.COM</span><span>POR PARTIDO · MÍN. 15 MIN · NBA.COM · @MANZANANBA</span></div>
        </div>`;
    }
    function cxTexto() {
      const a = mzCmp.a, b = mzCmp.b;
      if (!a || !b) return '';
      const [wa, wb] = cxWins(a, b);
      const f = (v) => (v === null ? '–' : v.toFixed(1));
      const ls = CX_ROWS.map(([k, t]) => `${t}: ${f(mzLeadVal(a, k))} vs ${f(mzLeadVal(b, k))}`);
      const ver = wa === wb ? 'Empate en categorías' : `${wa > wb ? a.nombre : b.nombre} gana ${Math.max(wa, wb)} de ${CX_ROWS.length} categorías`;
      return `🏀 ${a.nombre} vs ${b.nombre} · Temporada ${mzTemporada()}\n\n${ls.join('\n')}\n\n👉 ${ver}\n\n📊 manzanabasket.com\n#NBA #NBAenEspañol #ManzanaNBA`;
    }
    function cxOpen() {
      const box = document.getElementById('cx-prev');
      if (!box || !mzCmp.a || !mzCmp.b) return;
      const sc = mlShowPreview(box, cxBuild(mzCmp.a, mzCmp.b), 'cxExport');
      mlFillPhotos(document.getElementById('cx-capture'));
      Promise.resolve(mlPrepare('cx-capture')).catch(() => {});
      setTimeout(() => sc.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
    }
    function cxExport(share) {
      const slug = (s) => nbaNorm(s).replace(/[^a-z0-9]+/g, '_');
      return mlSend('cx-capture', `manzana_comparacion_${slug(mzCmp.a.nombre)}_vs_${slug(mzCmp.b.nombre)}.png`, 'Comparación · Manzana NBA', cxTexto(), share, 'cxExport-msg');
    }
    function cxExportCopiar() { return mlCopyText(cxTexto(), 'cxExport-msg'); }

    /* ---------------- 3d. TOP 20 CON COLORES DE EQUIPO ---------------- */
    function ttColor(abbr) {
      const t = mzTeam(abbr || '');
      return ((t && CX_COL[t[0]]) || ['#222222'])[0];
    }
    // v194: tarjetas del sitio en negro con brillo del color del equipo (las imágenes para redes siguen con ttBg)
    const mzTc = (abbr) => `--tcx:${ttColor(abbr)}`;
    const ttBg = (abbr) => { const c = ttColor(abbr); return `background:linear-gradient(90deg,${c} 0%,${mlMix(c, 62, '#050505')} 100%)`; };
    // Marca de agua decorativa en tamaño reducido (no sirve para capturas: no pide CORS)
    function mzWmSm(abbr, cls, w) {
      const tm = mzTeam(abbr || '');
      return tm ? `<img class="${cls}" src="${mzLgUrl(tm[3], w)}" alt="" loading="lazy" onerror="this.remove()">` : '';
    }
    function ttWm(abbr, cls) {
      const tm = mzTeam(abbr || '');
      return tm ? `<img class="${cls}" src="${mzLgUrl(bxEsc(tm[3]), 400)}" crossorigin="anonymous" alt="" onerror="this.remove()">` : '';
    }
    function ttBuild(cat) {
      const rows = mlRanking(cat.k, 20);
      if (!rows.length) return '';
      const title = `${cat.t.toUpperCase()} POR PARTIDO`;
      const fs = Math.min(118, Math.floor(850 / (title.length * 0.42)));
      const cells = rows.map((r) => {
        const [fn, ln] = mlSplit(r.p.nombre), n = ln.length, nfs = n <= 9 ? 46 : n <= 11 ? 40 : n <= 13 ? 34 : n <= 17 ? 29 : 26;
        return `<div class="tt-r" style="${ttBg(r.p.equipo)}">${ttWm(r.p.equipo, 'tt-wm')}
            <span class="tt-rk tt-bb">${r.rk}</span>
            <div class="tt-ph" data-hs="${bxEsc(r.p.nombre)}" data-tm="${bxEsc(r.p.equipo)}">${mlLogo(r.p.equipo, 60)}</div>
            <div class="tt-nm tt-bb"><small>${bxEsc(fn.toUpperCase())}</small><b style="font-size:${nfs}px">${bxEsc(ln.toUpperCase())}</b>
              <em>${mlLogo(r.p.equipo, 20)}${bxEsc(r.p.equipo || '')} · ${r.p.pj} PJ</em></div>
            <div class="tt-v tt-bb">${mlVal(r.v)}<small>${cat.u}</small></div>
          </div>`;
      }).join('');
      const nota = `MÍN. 15 MIN${window.NBA_MIN_PJ ? ` Y ${window.NBA_MIN_PJ} PJ` : ''}`;
      return `<div id="ml-capture" class="tt-cap" style="--c:${cat.c}">
          <div class="tt-hd tt-bb"><h1 style="font-size:${fs}px">${bxEsc(cat.t.toUpperCase())} <em>POR PARTIDO</em></h1>
            <p>TEMPORADA ${bxEsc(mzTemporada())} · TOP 20 · ${nota}</p>${mlLogoMarca()}<div class="dt">${bxEsc(mlFecha().toUpperCase())}</div></div>
          <div class="tt-g">${cells}</div>
          <div class="tt-ft tt-bb"><span><b>MANZANA NBA</b> · MANZANABASKET.COM</span><span>NBA.COM · @MANZANANBA</span></div>
        </div>`;
    }

    /* ---------------- MIS EQUIPOS (pestaña de la barra) ---------------- */
    let mzFavView = 'pos';
    const MZ_FV = [['pos', 'Posiciones'], ['inj', 'Bajas'], ['hot', 'Calientes y fríos']];
    function mzSetFavView(v) { mzFavView = v; mzRenderFav(document.getElementById('mz-body')); }
    // Botón 🔔 de «Mis equipos»: se marca en verde cuando los avisos están activados en este teléfono
    async function mzBellPaint() {
      const b = document.getElementById('mzf-bell'); if (!b) return;
      const on = mzPushOk() && Notification.permission === 'granted' && !!(await mzPushSub());
      b.classList.toggle('on', on); b.innerHTML = on ? '<i class="ph ph-bell" aria-hidden="true"></i> Avisos activos' : '<i class="ph ph-bell" aria-hidden="true"></i> Avisos';
    }
    function mzFavHubRefresh() { if (mzTab === 'fav' && document.getElementById('mz-overlay')?.classList.contains('open')) mzRenderFav(document.getElementById('mz-body')); }
    function mzRenderFav(body) {
      if (!body) return;
      const teams = mzFavGet(), pls = mzFvpGet();
      if (!teams.length && !pls.length) {
        // v304: en vez de una pantalla vacía, equipos para seguir con un toque (los que juegan hoy primero) y qué verás de cada uno
        const hoy = [], vistos = new Set();
        (lastScoreboardEvents || []).forEach((ev) => (ev?.competitions?.[0]?.competitors || []).forEach((c) => { const t = MZ_TEAM_BY[String(c?.team?.abbreviation || '').toLowerCase()]; if (t && !vistos.has(t[0])) { vistos.add(t[0]); hoy.push(t); } }));
        const lista = (hoy.length >= 4 ? hoy : hoy.concat(['lakers', 'warriors', 'celtics', 'knicks', 'spurs', 'thunder', 'heat', 'bulls'].map((k) => MZ_TEAM_BY[k]).filter((t) => !vistos.has(t[0])))).slice(0, 8);
        const chip = (t) => `<button type="button" class="mzf-q" onclick="mzFavToggle('${t[0]}')" aria-label="Seguir a ${bxEsc(t[1])}">${mlLogo(t[2].split(' ')[0], 30)}<span>${bxEsc(t[1])}</span><i aria-hidden="true">+</i></button>`;
        body.innerHTML = `<div class="mzf-empty"><div class="mzf-ic"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg></div>
          <h3>Elige tus equipos favoritos</h3>
          <p>Toca un equipo para seguirlo. Se guarda solo en este teléfono, sin cuenta.</p></div>
          <div class="mzf-qt">${hoy.length >= 4 ? 'Juegan hoy' : 'Para empezar'}</div>
          <div class="mzf-qs">${lista.map(chip).join('')}</div>
          <button type="button" class="mzf-all" onclick="mzFavOpen()">Ver los 30 equipos</button>
          <div class="mzf-qt">Lo que verás de cada equipo</div>
          <div class="mzf-ej">
            <div><b style="color:#2FB86B">#3</b><span>Su puesto en la tabla y la racha</span></div>
            <div><b style="color:#E5484D">2</b><span>Bajas del día: quién no juega</span></div>
            <div><b style="color:#F59E1B">🔥</b><span>Quién viene caliente y quién frío</span></div>
          </div>`;
        return;
      }
      const logos = teams.map((t) => `<span>${mlLogo(t.ab, 30)}<em>${bxEsc(t.ab)}</em></span>`).join('');
      const pchips = pls.length ? `<div class="mzf-pl"><small>Jugadores que sigues</small>${pls.map((x) => `<button type="button" onclick="mzLoadByName('${bxEsc(x.n).replace(/&#39;/g, '')}')">${bxEsc(x.n)}</button>`).join('')}</div>` : '';
      body.innerHTML = `<div class="mz-card mzf-top"><div class="mzf-h"><b>Tus equipos<em>${teams.length}/${MZ_FAV_MAX}</em></b><span class="mzf-bt"><button type="button" class="mzf-ed mzf-bell" id="mzf-bell" onclick="mzFavOpen()" aria-label="Avisos de tus equipos"><i class="ph ph-bell" aria-hidden="true"></i> Avisos</button><button type="button" class="mzf-ed" onclick="mzFavOpen()"><i class="ph ph-pencil-simple" aria-hidden="true"></i> Editar</button></span></div>${teams.length ? `<div class="mzf-g">${logos}</div>` : '<p class="mz-hint" style="margin:0">Aún no sigues equipos. Toca «Editar» para elegirlos.</p>'}${pchips}</div>
        <div class="mz-card mzsem" id="mzf-sem"></div>
        <div class="mz-seg mzp-seg mzp-seg3">${MZ_FV.map(([k, l]) => `<button type="button" class="${k === mzFavView ? 'on' : ''}" onclick="mzSetFavView('${k}')">${l}</button>`).join('')}</div><div id="mzf-view"></div>`;
      mzBellPaint();
      try { mzFavSemana(document.getElementById('mzf-sem')); } catch (e) { /* v268: sin semana, el resto sigue */ }
      const box = document.getElementById('mzf-view');
      if (mzFavView === 'inj') mzFavInj(box); else if (mzFavView === 'hot') mzFavHot(box); else mzFavPos(box);
    }
    // v268: «Tu semana»: lunes a domingo (hora de Chile) de cada equipo favorito: resultado, en vivo o la hora
    const mzSemCache = {};
    const mzDiaCL = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date(ms));
    function mzSemSched(lg) {
      const c = mzSemCache[lg];
      if (c && Date.now() - c.t < 6e5) return c.p;
      const p = fetch(`${MZ_API}/teams/${encodeURIComponent(lg)}/schedule`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      mzSemCache[lg] = { t: Date.now(), p };
      return p;
    }
    async function mzFavSemana(el) {
      if (!el) return;
      const teams = mzFavGet();
      if (!teams.length) { el.hidden = true; return; }
      const base = Date.parse(mzDiaCL(Date.now()) + 'T12:00:00Z'), dow = (new Date(base).getUTCDay() + 6) % 7, lunes = base - dow * 864e5;
      const dias = [...Array(7)].map((_, i) => mzDiaCL(lunes + i * 864e5)), hoy = mzDiaCL(Date.now());
      const nd = (d) => +d.slice(8, 10), mes = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('es-CL', { month: 'short', timeZone: 'UTC' }).replace('.', '');
      const L = ['L', 'M', 'M', 'J', 'V', 'S', 'D'];
      const cab = `<div class="mzsem-h"><b>Tu semana</b><span>${nd(dias[0])} ${mes(dias[0])} – ${nd(dias[6])} ${mes(dias[6])}</span></div>`
        + `<div class="mzsem-g mzsem-d"><span></span>${dias.map((d, i) => `<span class="${d === hoy ? 'hoy' : ''}">${L[i]}<b>${nd(d)}</b></span>`).join('')}</div>`;
      el.hidden = false;
      el.innerHTML = cab + teams.map((t) => `<div class="mzsem-g"><span class="eq">${mlLogo(t.ab, 24)}</span>${dias.map(() => '<span class="c sk"></span>').join('')}</div>`).join('');
      const filas = await Promise.all(teams.map(async (t) => {
        const d = await mzSemSched(t.lg);
        const porDia = {};
        (d?.events || []).forEach((e) => { const k = mzDiaCL(Date.parse(e.date)); if (dias.includes(k)) porDia[k] = e; });
        let g = 0, p = 0;
        const celdas = dias.map((k) => {
          const e = porDia[k];
          if (!e) return `<span class="c v${k === hoy ? ' hoy' : ''}">·</span>`;
          const c = e.competitions?.[0] || {}, cs = c.competitors || [];
          const me = cs.find((x) => String(x.team?.abbreviation || '').toLowerCase() === String(t.lg).toLowerCase()) || cs.find((x) => mzTeam(x.team?.abbreviation)?.[0] === t.k) || cs[0];
          const op = cs.find((x) => x !== me) || {};
          const sc = (x) => { const v = x?.score; return v && typeof v === 'object' ? v.displayValue : v; };
          const st = c.status?.type?.state || (Date.parse(e.date) > Date.now() ? 'pre' : 'post');
          const vivo = (lastScoreboardEvents || []).find((x) => String(x.id) === String(e.id));
          const lg = mlLogo(String(op.team?.abbreviation || ''), 20), donde = me?.homeAway === 'home' ? 'vs' : '@';
          let tx, cl = '';
          if (st === 'post' || vivo?.status?.type?.completed) { const w = !!me?.winner; w ? g++ : p++; cl = w ? 'g' : 'p'; tx = `<b>${w ? 'G' : 'P'}</b><em>${bxEsc(sc(me) || '')}-${bxEsc(sc(op) || '')}</em>`; }
          else if (st === 'in' || vivo?.status?.type?.state === 'in') { const vc = vivo?.competitions?.[0]?.competitors || []; const vm = vc.find((x) => x.team?.abbreviation === me?.team?.abbreviation), vo = vc.find((x) => x !== vm); cl = 'in'; tx = `<b>VIVO</b><em>${vm ? bxEsc(vm.score) + '-' + bxEsc(vo?.score || '') : ''}</em>`; }
          else { tx = `<b class="h">${new Date(e.date).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'America/Santiago' })}</b><em>${donde}</em>`; }
          return `<button type="button" class="c ${cl}${k === hoy ? ' hoy' : ''}" onclick="openGameBoxscoreModal('${bxEsc(String(e.id))}')" aria-label="${bxEsc(t.ab)} ${donde} ${bxEsc(op.team?.abbreviation || '')}">${lg}${tx}</button>`;
        });
        return `<div class="mzsem-g"><span class="eq">${mlLogo(t.ab, 24)}<em>${g || p ? `${g}-${p}` : ''}</em></span>${celdas.join('')}</div>`;
      }));
      if (!el.isConnected) return;
      el.innerHTML = cab + filas.join('') + '<p class="mzsem-n">Toca un partido para ver la previa o el resultado. Al lado del logo, cómo va la semana (G-P).</p>';
    }
    function mzFavPos(box) {
      const keys = new Set(mzFavGet().map((t) => t.k));
      if (!keys.size) { box.innerHTML = mzVacio('Elige al menos un equipo para ver su posición en la tabla.'); return; }
      box.innerHTML = mzSk('Cargando posiciones…', 8);
      mzGetStand().then((st) => {
        if (mzTab !== 'fav' || mzFavView !== 'pos' || !document.getElementById('mzf-view')) return;
        let h = `<p class="mzp-cah">${MZ_CAL_IC}Toca un equipo para ver su calendario, descargarlo en imagen o agregarlo a tu calendario.</p>` + '<div class="mzp-t"><div class="mzp-h"><span>#</span><span class="l">Equipo</span><span>G</span><span>P</span><span title="Victorias proyectadas a 82 juegos al ritmo actual">Proy.</span><span>DIF</span><span>Rach.</span><span>U10</span></div>';
        [['E', 'Este'], ['W', 'Oeste']].forEach(([c, nm]) => {
          const rows = st[c].filter((r) => { const t = mzTeam(r.ab); return t && keys.has(t[0]); });
          if (!rows.length) return;
          h += `<div class="mzp-sep">${nm}</div>`;
          rows.forEach((r) => {
            const i = (+r.s.playoffSeed) - 1, sk = mzPosRach(r.s.streak);
            h += `<div class="mzp-r${i < 6 ? ' po' : i < 10 ? ' pi' : ''}" onclick="mzToggleCal('${r.id}',this)" aria-expanded="false"><span class="rk">${bxEsc(r.s.playoffSeed)}</span><span class="l">${mlLogo(r.ab, 22)}<b>${bxEsc(r.ab)}</b>${MZ_CAL_IC}</span><span>${bxEsc(r.s.wins)}</span><span>${bxEsc(r.s.losses)}</span><span class="pj">${mzProj(r)}</span><span>${bxEsc(r.s.differential)}</span><span class="${sk[0] === 'G' ? 'w' : 'lo'}">${bxEsc(sk)}</span><span>${bxEsc(r.s['Last Ten Games'] || '-')}</span></div><div class="mzp-cal" hidden></div>`;
          });
        });
        h += '</div><div class="mzp-leg"><span><i style="background:#34C77B"></i>Clasificados (1–6)</span><span><i style="background:#F2C94C"></i>Play-In (7–10)</span></div><p class="mz-hint">Proy. = victorias proyectadas a 82 juegos al ritmo actual (no es un pronóstico). Fuente: ESPN.</p>';
        box.innerHTML = h;
      }).catch(() => { mzErrMide('no cargó: posiciones'); box.innerHTML = mzErrHtml('las posiciones', 'mzRetryHub()', mzSugAviso((MZ_SUG_TAB[mzTab] || 'Centro') + ': no cargó')); });
    }
    function mzFavInj(box) {
      box.innerHTML = mzSk('Cargando reportes del canal…');
      (async () => {
        try {
          const d = await mzFetchCh();
          await nbaDataReady;
          await mzLoadToday();
          if (mzTab !== 'fav' || mzFavView !== 'inj' || !document.getElementById('mzf-view')) return;
          const ord = (x) => (MZ_CH_ST[x.estado] || [0, 0, 9])[2];
          const list = mzChBuild(d).players.filter((p) => !p.old && mzMine(p)).sort((a, b) => (ord(a) - ord(b)) || (a.t < b.t ? 1 : -1));
          box.innerHTML = (list.length ? `<div class="mz-list">${list.map(mzChCard).join('')}</div>${MZ_ST_LEG}` : mzVacio('Ahora mismo no hay reportes de lesión de tus equipos ni de los jugadores que sigues.'))
            + '<button type="button" class="mzf-all" onclick="mzChFilter = \'mine\'; try { localStorage.setItem(\'mz_ch_filter\', \'mine\'); } catch (e) {} setManzanaTab(\'inj\')">Ver todas las lesiones de la liga</button>';
          mlFillPhotos(box);
        } catch (e) {
          mzErrMide('no cargó: lesiones de mis equipos');
          if (document.getElementById('mzf-view')) box.innerHTML = mzErrHtml('las lesiones', 'mzRetryHub()', mzSugAviso((MZ_SUG_TAB[mzTab] || 'Centro') + ': no cargó'));
        }
      })();
    }
    function mzFavHot(box) {
      box.innerHTML = mzSk('Calculando rachas…', 6);
      Promise.resolve(nbaDataReady).then(() => {
        if (mzTab !== 'fav' || mzFavView !== 'hot' || !document.getElementById('mzf-view')) return;
        const keys = new Set(mzFavGet().map((t) => t.k));
        const mine = mzHotRows().filter((r) => { const t = mzTeam(r.p.equipo); return (t && keys.has(t[0])) || mzFvpHas(r.p.nombre); });
        mine.sort((a, b) => b.d - a.d);
        const hot = mine.filter((r) => r.d > 0).slice(0, 5), cold = mine.filter((r) => r.d < 0).slice(-5).reverse();
        if (!hot.length && !cold.length) { box.innerHTML = mzVacio('Todavía no hay jugadores de tus equipos con datos suficientes (mínimo 12 partidos y 45 tiros).'); return; }
        const sec = (t, a, h) => (a.length ? `<div class="mzp-ttl">${t}</div><div class="mz-card mzp-box">${a.map((r) => mzHotCard(r, h)).join('')}</div>` : '');
        box.innerHTML = `<p class="mz-hint" style="margin-top:0">Acierto en tiros de campo en los últimos 5 partidos frente a su promedio de la temporada, solo de tus equipos y de los jugadores que sigues.</p>${sec('<i class="ph ph-fire" aria-hidden="true"></i> Calientes', hot, true)}${sec('<i class="ph ph-snowflake" aria-hidden="true"></i> Fríos', cold, false)}`;
        mlFillPhotos(box);
      });
    }

    // Destacado en vivo: el mejor anotador de los partidos que se estan jugando (dato del marcador, sin llamadas extra)
    // La franja va dentro de la lista, como primera fila: se pinta junto con los partidos y no los empuja (sin salto)
    let mzLtEl = null;
    function mzLiveTop() {
      const bt = mzLtEl || (mzLtEl = document.getElementById('mz-livetop')), st = document.getElementById('scoreboard-games-strip'); if (!bt || !st) return;
      if (st.firstChild !== bt && st.querySelector('.sbc')) st.prepend(bt);
      let best = null;
      st.querySelectorAll('.sbc[data-live="1"]').forEach((c) => { const m = c._mz; if (m && m.who && m.pts >= 20 && (!best || m.pts > best.m.pts)) best = { c, m }; });
      if (!best) { bt.hidden = true; return; }
      const ab = [...best.c.querySelectorAll('.sbc-t b')].map((b) => b.textContent).join(' - ');
      bt.innerHTML = `<span class="dot"></span><span class="t"><b>${bxEsc(best.m.who)}</b> <em>${best.m.pts} PTS</em> <i>· ${bxEsc(ab)}</i></span><i>EN VIVO</i>`;
      bt.onclick = () => openGameBoxscoreModal(best.c.dataset.ev, false, [...best.c.querySelectorAll('.sbc-t b')].map((b) => b.textContent));
      bt.hidden = false;
    }

    // Top de la jornada: mejores jugadores del dia por PTS + REB + AST (boxscores de los partidos ya jugados o en curso)
    const mzTopCache = {};
    async function mzTopNight() {
      const cards = [...document.querySelectorAll('#scoreboard-games-strip .sbc[data-ev]')].filter((c) => c._mz && (c._mz.done || c.dataset.live));
      const out = [];
      let malos = 0;
      // v300: cada partido por separado; si uno no carga (red, ESPN), se muestran los demás en vez de caer la lista entera
      await Promise.all(cards.map(async (c) => { try {
        const id = c.dataset.ev, hit = mzTopCache[id];
        let pl;
        if (hit && (c._mz.done ? hit.done : Date.now() - hit.t < 45000)) pl = hit.pl;
        else {
          const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/basketball/nba/summary?event=${id}`); if (!r.ok) { malos++; if (hit) hit.pl.forEach((q) => out.push(q)); return; }
          const d = await r.json(); pl = [];
          buildBoxscoreTeams(d.boxscore?.players || []).forEach((t) => t.players.forEach((q) => pl.push({ id: q.id, n: q.fullName, ab: t.abbr, ph: q.photo, pts: q.pts, reb: q.reb, ast: q.ast, stl: q.stl, blk: q.blk })));
          mzTopCache[id] = { t: Date.now(), done: !!c._mz.done, pl };
        }
        pl.forEach((q) => out.push(q));
      } catch (e) { malos++; const hit = mzTopCache[c.dataset.ev]; if (hit) hit.pl.forEach((q) => out.push(q)); } }));
      if (cards.length && malos === cards.length && !out.length) throw new Error('ningún partido cargó');
      const seen = new Set();
      return { list: out.map((q) => ({ ...q, v: q.pts + q.reb + q.ast })).sort((a, b) => b.v - a.v).filter((q) => { if (!q.id || seen.has(q.id)) return false; seen.add(q.id); return true; }).slice(0, 10), games: cards.length };
    }
    function mzTopHtml(res) {
      if (!res.games) return mzVacio('Todavía no hay partidos jugados en esta jornada.');
      const rows = res.list.map((q, i) => `<div class="mzt-r" onclick="loadLivePlayerFromESPN('${bxEsc(q.id)}',{displayName:'${bxEsc(q.n).replace(/&#39;/g, '')}'})"><span class="rk">${i + 1}</span><span class="av">${q.ph ? `<img src="${bxEsc(q.ph)}" alt="" loading="lazy" onerror="this.remove()">` : ''}${bxEsc(bxInitials(q.n))}</span><div class="n"><b>${bxEsc(q.n)}</b><small>${bxEsc(q.ab)}${q.stl ? ' · ' + q.stl + ' ROB' : ''}${q.blk ? ' · ' + q.blk + ' TAP' : ''}</small></div><div class="v">${q.pts} PTS<small>${q.reb} REB · ${q.ast} AST</small></div></div>`).join('');
      return `<div class="mz-card mzp-box" style="padding:0">${rows}</div><p class="mz-hint" style="margin:8px 0 0">Ordenados por PTS + REB + AST de los partidos de la jornada que se muestra arriba. Fuente: ESPN.</p>`;
    }

    /* ---------------- LA LIGA HOY (Inicio) ---------------- */
    let mzlView = 'pos', mzlConf = null, mzlTok = 0;
    function mzLigaSet(v) { mzlView = v; mzLigaDraw(); }
    function mzLigaConf(c) { mzlConf = c; mzLigaDraw(); }
    function mzLigaOpen() {
      if (mzlView === 'pos') { mzLeadView = 'pos'; mzPosConf = mzlConf || 'E'; } else if (mzlView !== 'top') mzLeadView = 'hot';
      openManzanaHub('lead');
    }
    async function mzLigaDraw() {
      const box = document.getElementById('mzl-body'); if (!box) return;
      const tok = ++mzlTok;
      document.querySelectorAll('#mzl-seg button').forEach((b, i) => b.classList.toggle('on', ['pos', 'top', 'hot', 'cold'][i] === mzlView));
      const fail = (e) => {
        // v300: antes de mostrar el error, un reintento solo a los 2,5 s (la mayoría de las fallas son un corte de red pasajero)
        if (!mzLigaDraw._re) { mzLigaDraw._re = 1; setTimeout(() => { if (tok === mzlTok) mzLigaDraw(); }, 2500); return; }
        mzErrMide('no cargó: mi liga · ' + mzlView + ' · ' + String((e && e.message) || e || '').slice(0, 40));
        if (tok === mzlTok) box.innerHTML = mzErrHtml('«La liga hoy»', 'mzLigaDraw()'); };
      try {
        if (mzlView === 'pos') {
          const st = await mzGetStand(); if (tok !== mzlTok) return;
          const favs = new Set(mzFavGet().map((t) => t.k));
          if (!mzlConf) mzlConf = (st.W.some((r) => { const t = mzTeam(r.ab); return t && favs.has(t[0]); }) && !st.E.some((r) => { const t = mzTeam(r.ab); return t && favs.has(t[0]); })) ? 'W' : 'E';
          let h = `<div class="mz-seg mzp-seg mzl-cf"><button type="button" class="${mzlConf === 'E' ? 'on' : ''}" onclick="mzLigaConf('E')">Este</button><button type="button" class="${mzlConf === 'W' ? 'on' : ''}" onclick="mzLigaConf('W')">Oeste</button></div>`;
          h += '<div class="mzp-t"><div class="mzp-h"><span>#</span><span class="l">Equipo</span><span>G</span><span>P</span><span title="Victorias proyectadas a 82 juegos al ritmo actual">Proy.</span><span>DIF</span><span>Rach.</span><span>U10</span></div>';
          st[mzlConf].slice(0, 6).forEach((r) => {
            const sk = mzPosRach(r.s.streak), t = mzTeam(r.ab);
            h += `<div class="mzp-r po${t && favs.has(t[0]) ? ' fv' : ''}" onclick="mzToggleCal('${r.id}',this)" aria-expanded="false"><span class="rk">${bxEsc(r.s.playoffSeed)}</span><span class="l">${mlLogo(r.ab, 22)}<b>${bxEsc(r.ab)}</b>${MZ_CAL_IC}</span><span>${bxEsc(r.s.wins)}</span><span>${bxEsc(r.s.losses)}</span><span class="pj">${mzProj(r)}</span><span>${bxEsc(r.s.differential)}</span><span class="${sk[0] === 'G' ? 'w' : 'lo'}">${bxEsc(sk)}</span><span>${bxEsc(r.s['Last Ten Games'] || '-')}</span></div><div class="mzp-cal" hidden></div>`;
          });
          box.innerHTML = h + '</div><p class="mz-hint" style="margin:8px 0 0">Toca un equipo para ver su calendario y descargarlo. Los 6 primeros de cada conferencia. Proy. = victorias proyectadas a 82 juegos al ritmo actual. Tus equipos van marcados con ★. Fuente: ESPN.</p>';
        } else if (mzlView === 'top') {
          box.innerHTML = '<div class="bxsk" style="padding:4px 0"><div class="l"></div><div class="l"></div><div class="l"></div><div class="l"></div><div class="l"></div><div class="l"></div></div>';
          const res = await mzTopNight(); if (tok !== mzlTok) return;
          box.innerHTML = mzTopHtml(res);
        } else {
          await nbaDataReady; if (tok !== mzlTok) return;
          const rows = mzHotRows().sort((a, b) => b.d - a.d);
          if (rows.length < 10) { box.innerHTML = mzVacio('Aún no hay datos suficientes. Vuelve en un momento.'); return; }
          const hot = mzlView === 'hot', list = hot ? rows.slice(0, 5) : rows.slice(-5).reverse();
          box.innerHTML = `<div class="mz-card mzp-box">${list.map((r) => mzHotCard(r, hot)).join('')}</div><p class="mz-hint" style="margin:8px 0 0">Acierto en tiros de campo en los últimos 5 partidos frente a su promedio de la temporada.</p>`;
          mlFillPhotos(box);
        }
        mzLigaDraw._re = 0;   // cargó bien: el próximo corte vuelve a tener su reintento
      } catch (e) { fail(e); }
    }
    (function () {
      const go = () => {
        const el = document.getElementById('mz-liga'); if (!el) return;
        if (!('IntersectionObserver' in window)) { mzLigaDraw(); return; }
        const io = new IntersectionObserver((en) => { if (en.some((x) => x.isIntersecting)) { io.disconnect(); mzLigaDraw(); } }, { rootMargin: '400px' });
        io.observe(el);
      };
      if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go); else go();
    })();

    /* ---------------- 4. COMPARAR (hasta 3 jugadores, con enlace: ?cmp=lebron-james,stephen-curry) ---------------- */
    const MZ_CMP_ROWS = [['PTS', 'Puntos', 1], ['REB', 'Rebotes', 1], ['AST', 'Asistencias', 1], ['STL', 'Robos', 1], ['BLK', 'Bloqueos', 1],
      ['FG_PCT', '% Tiros', 1, '%'], ['FG3_PCT', '% Triples', 1, '%'], ['PLUS_MINUS', '+/-', 1]];
    const MZ_CMP_S = ['a', 'b', 'c'], MZ_CMP_FALL = ['#F2C94C', '#2FB86B', '#5AB0F0'];
    const mzCmpLista = () => MZ_CMP_S.map((s) => mzCmp[s]).filter(Boolean);
    // Deja los elegidos en orden (a, b, c) sin huecos ni repetidos
    function mzCmpCompactar() {
      const vistos = new Set(), l = mzCmpLista().filter((p) => { const k = nbaNorm(p.nombre); if (vistos.has(k)) return false; vistos.add(k); return true; });
      MZ_CMP_S.forEach((s, i) => { mzCmp[s] = l[i] || null; });
    }
    // Un color por jugador, distinto entre ellos y legible sobre fondo oscuro
    function mzCmpCols(l) {
      const usados = [];
      return l.map((p, i) => {
        const hex = (h) => h.replace('#', '').toLowerCase();
        const cerca = (x, y) => { const a = hex(x), b = hex(y); return [0, 2, 4].reduce((s, j) => s + Math.abs(parseInt(a.slice(j, j + 2), 16) - parseInt(b.slice(j, j + 2), 16)), 0) < 90; };
        let c = mzxBright(p, MZ_CMP_FALL[i]);
        if (usados.some((u) => cerca(u, c))) c = MZ_CMP_FALL.find((f) => !usados.some((u) => cerca(u, f))) || c;
        usados.push(c);
        return c;
      });
    }
    function mzCmpQuery() { return mzCmpLista().map((p) => mzSlug(p.nombre)).join(','); }
    function mzCmpDesdeUrl(q) {
      const porSlug = {};
      Object.values(NBA_INDEX).forEach((p) => { porSlug[mzSlug(p.nombre)] = p; });
      return String(q || '').split(',').map((s) => porSlug[mzSlug(s)] || getNbaPlayer(s.replace(/-/g, ' '))).filter(Boolean).slice(0, 3);
    }
    // La dirección del navegador refleja la comparación abierta (así se puede copiar o recargar)
    function mzCmpSyncUrl() {
      // Después del paso de historial que agrega la ventana al abrirse (así «atrás» deja la dirección como estaba)
      setTimeout(mzCmpSyncUrlYa, 0);
    }
    function mzCmpSyncUrlYa() {
      try {
        const sp = new URLSearchParams(location.search);
        const abierta = mzTab === 'cmp' && document.getElementById('mz-overlay')?.classList.contains('open') && mzCmpLista().length >= 2;
        if (abierta) sp.set('cmp', mzCmpQuery()); else if (sp.has('cmp')) sp.delete('cmp'); else return;
        const qs = sp.toString().replace(/%2C/gi, ',');
        const u = location.pathname + (qs ? '?' + qs : '');
        if (u !== location.pathname + location.search) history.replaceState(history.state, '', u);
      } catch (e) { /* sin historial: no pasa nada */ }
    }
    function mzRenderCmp(body) {
      if (!mzCmp.a) {
        const cur = `${currentCardData?.firstName || ''} ${currentCardData?.lastName || ''}`.trim();
        const hit = cur ? getNbaPlayer(cur) : null;
        if (hit) mzCmp.a = hit;
      }
      body.innerHTML = `
        <p class="mz-hint">Elige hasta tres jugadores. Comparte el enlace o crea la imagen para publicar.</p>
        <div class="mzk">
          <div class="mzk-ch" id="mz-cmp-ch"></div>
          <div class="mzk-in"><input id="mz-in" type="text" autocomplete="off" aria-label="Buscar jugador para comparar"><div id="mz-sg" class="mz-sg"></div></div>
        </div>
        <div id="mz-cmp-out" style="min-height:300px"></div>`;
      const inp = body.querySelector('#mz-in'), sg = body.querySelector('#mz-sg');
      inp.addEventListener('input', () => mzSuggest());
      inp.addEventListener('keydown', (e) => {
        const its = [...sg.querySelectorAll('button[data-k]')];
        if (!its.length) return;
        let i = its.findIndex((x) => x.classList.contains('act'));
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          i = e.key === 'ArrowDown' ? (i + 1) % its.length : (i <= 0 ? its.length - 1 : i - 1);
          its.forEach((x, j) => x.classList.toggle('act', j === i));
        } else if (e.key === 'Enter') { e.preventDefault(); mzPick(its[Math.max(0, i)].dataset.k); }
        else if (e.key === 'Escape') { sg.innerHTML = ''; }
      });
      sg.addEventListener('click', (e) => { const b = e.target.closest('button[data-k]'); if (b) mzPick(b.dataset.k); });
      body.querySelector('#mz-cmp-ch').addEventListener('click', (e) => {
        const x = e.target.closest('button[data-x]'); if (!x) return;
        mzCmp[x.dataset.x] = null; mzCmpCompactar(); mzDrawCmp();
        document.getElementById('mz-in')?.focus();
      });
      Promise.resolve(nbaDataReady).then(() => mzDrawCmp());
    }
    // Sugerencias con el mismo buscador de la portada (tolera errores: «lebrom», «curri»)
    function mzSuggest() {
      const input = document.getElementById('mz-in'), box = document.getElementById('mz-sg');
      if (!input || !box) return;
      if (nbaNorm(input.value).length < 2) { box.innerHTML = ''; return; }
      const ya = new Set(mzCmpLista().map((p) => nbaNorm(p.nombre)));
      const found = mzBuscarLocal(input.value).filter((x) => !ya.has(nbaNorm(x.p.nombre))).slice(0, 6);
      box.innerHTML = found.map((x, i) => `<button type="button" class="${i ? '' : 'act'}" data-k="${bxEsc(nbaNorm(x.p.nombre))}"><b>${bxEsc(x.p.nombre)}</b><small>${bxEsc(x.p.equipo || '')}</small></button>`).join('') || '<div class="none">Sin resultados</div>';
    }
    function mzPick(k) {
      const p = NBA_INDEX[k] || getNbaPlayer(k);
      if (!p) return;
      const s = MZ_CMP_S.find((x) => !mzCmp[x]);
      if (!s) return;
      mzCmp[s] = p; mzCmpCompactar();
      const input = document.getElementById('mz-in'), box = document.getElementById('mz-sg');
      if (input) input.value = '';
      if (box) box.innerHTML = '';
      mzDrawCmp();
      if (input && !input.disabled && mzCmpLista().length < 2) input.focus();
    }
    function mzSplitName(n) {
      const parts = String(n).trim().split(/\s+/);
      return [parts[0] || '', parts.slice(1).join(' ')];
    }
    // Color del equipo que se lee bien sobre fondo oscuro
    function mzxBright(p, def) {
      const t = mzTeam(p.equipo || ''); if (!t || !CX_COL[t[0]]) return def;
      const lum = (h) => { h = h.replace('#', ''); return 0.299 * parseInt(h.slice(0, 2), 16) + 0.587 * parseInt(h.slice(2, 4), 16) + 0.114 * parseInt(h.slice(4, 6), 16); };
      const best = CX_COL[t[0]].reduce((a, b) => (lum(b) > lum(a) ? b : a));
      return lum(best) < 90 ? def : best;
    }
    function mzxHead(p, side) {
      const t = mzTeam(p.equipo || ''), c = ((t && CX_COL[t[0]]) || ['#222222'])[0], [f, l] = mzSplitName(p.nombre);
      return `<div class="mzx-p ${side}" style="--tcx:${c}">${t ? `<img class="mzx-wm2" src="${mzLgUrl(bxEsc(t[3]), 200)}" loading="lazy" alt="" onerror="this.remove()">` : ''}
          <div class="mzx-ph" data-hs="${bxEsc(p.nombre)}" data-tm="${bxEsc(p.equipo)}">${mlLogo(p.equipo, 40)}</div>
          <div class="mzx-n"><small>${bxEsc(f)}</small><b>${bxEsc(l || f)}</b><em>${bxEsc(p.equipo || '')} · ${p.pj} PJ<span class="mzx-mn"> · ${p.min} min</span></em></div></div>`;
    }
    // v242: los dos apellidos del Comparador en una línea y del mismo tamaño (el que le quepa al más largo);
    // si ni así cabe (celulares chicos), los compuestos se parten en el guion
    function mzxFit(root) {
      const bs = [...(root?.querySelectorAll('.mzx-p .mzx-n b') || [])]; if (!bs.length) return;
      const pon = (fs) => bs.forEach((b) => { b.style.fontSize = fs + 'px'; });
      const pasa = () => bs.some((b) => b.scrollWidth > b.clientWidth + 0.5);
      bs.forEach((b) => b.classList.remove('gu'));
      let fs = 30; pon(fs);
      while (fs > 16 && pasa()) pon(--fs);
      if (pasa()) bs.forEach((b) => b.classList.add('gu'));
    }
    // Tamaño del apellido en la vista de tres: se achica según el largo; los compuestos se parten en el guion
    function mzx3Tam(n) {
      const t = String(n), largo = Math.max(...t.split(/[\s-]/).map((x) => x.length));
      return largo > 11 ? 'xl' : largo > 8 || t.length > 10 ? 'lg' : '';
    }
    // Cabecera vertical para la vista de tres
    function mzxHead3(p, col, lidera) {
      const t = mzTeam(p.equipo || ''), c = ((t && CX_COL[t[0]]) || ['#222222'])[0], [f, l] = mzSplitName(p.nombre);
      return `<div class="mzx-q" style="--tcx:${c};--c:${col}">${t ? `<img class="mzx-wm2" src="${mzLgUrl(bxEsc(t[3]), 200)}" loading="lazy" alt="" onerror="this.remove()">` : ''}
          <div class="mzx-ph" data-hs="${bxEsc(p.nombre)}" data-tm="${bxEsc(p.equipo)}">${mlLogo(p.equipo, 36)}</div>
          <div class="mzx-n"><small>${bxEsc(f)}</small><b class="${mzx3Tam(l || f)}">${bxEsc(l || f)}</b><em>${bxEsc(p.equipo || '')} · ${p.pj} PJ</em></div>
          <span class="mzx-ld">Lidera <b>${lidera}</b></span></div>`;
    }
    function mzCmpFmt(k, unit, v) { return unit === '%' ? v.toFixed(1) + '%' : (k === 'PLUS_MINUS' && v > 0 ? '+' : '') + v.toFixed(1); }
    function mzDrawCmp() {
      const out = document.getElementById('mz-cmp-out');
      if (!out || mzTab !== 'cmp') return;
      const L = mzCmpLista(), cols = mzCmpCols(L);
      // Fichas de los elegidos y buscador
      const ch = document.getElementById('mz-cmp-ch'), inp = document.getElementById('mz-in');
      if (ch) ch.innerHTML = L.map((p, i) => `<span class="mzk-c" style="--c:${cols[i]}"><i aria-hidden="true"></i><b>${bxEsc(p.nombre)}</b><button type="button" data-x="${MZ_CMP_S[i]}" aria-label="Quitar a ${bxEsc(p.nombre)}">×</button></span>`).join('');
      if (inp) {
        const lleno = L.length >= 3;
        inp.disabled = lleno;
        inp.placeholder = lleno ? 'Máximo 3: quita uno para cambiarlo' : L.length ? (L.length === 1 ? 'Agrega otro jugador' : 'Agrega un tercero (opcional)') : 'Busca un jugador';
      }
      mzCmpSyncUrl();
      if (L.length < 2) { out.innerHTML = mzVacio(`${L.length ? 'Agrega otro jugador para ver la comparación.' : 'Busca dos o tres jugadores para compararlos.'}`); return; }
      const acts = (img) => `<div class="ml-act">${img}<button type="button" class="mz-btn ml-b2" style="--c:#38BDF8" onclick="mzCmpShare()">Compartir enlace de esta comparación</button></div><p class="mz-hint" id="mz-cmp-msg" role="status"></p>`;
      if (L.length === 2) {
        const [A, B] = L;
        const rows = MZ_CMP_ROWS.map(([k, label, , unit]) => {
          const va = A.stats?.[k]?.valor, vb = B.stats?.[k]?.valor;
          if (typeof va !== 'number' || typeof vb !== 'number') return '';
          const scale = Math.max(Math.abs(va), Math.abs(vb), 0.0001);
          const w = (v) => (v <= 0 ? 4 : Math.max(4, (v / scale) * 100));
          const wa = va > vb ? ' w' : '', wb = vb > va ? ' w' : '';
          // v241: bajo cada número, la barra de percentil del jugador frente a la liga (la misma de la tarjeta)
          return `<div class="mzc-r"><div class="v a${wa}">${mzCmpFmt(k, unit, va)}${mzBarra(mzPctDe(A, k), 'mzc-pb')}</div><div class="m"><span>${label}</span></div><div class="v b${wb}">${mzCmpFmt(k, unit, vb)}${mzBarra(mzPctDe(B, k), 'mzc-pb')}</div></div>`;
        }).join('');
        out.innerHTML = `
        <div id="mz-cmp-card" class="mzc" style="--ca:${cols[0]};--cb:${cols[1]}">
          <div class="mzc-bar"></div>
          <div class="mzx-h">${mzxHead(A, 'a')}${mzxHead(B, 'b')}</div>
          ${rows}
          <div class="mzc-f"><span>MANZANA NBA</span><span>@manzanaNBA · temporada ${bxEsc(mzTemporada())}</span></div>
        </div>
        ${acts('<button type="button" class="mz-btn ml-b1" onclick="cxOpen()">Crear imagen para redes · ¿Quién domina?</button>')}
        <div id="cx-prev" style="margin-top:12px"></div>`;
      } else {
        const lid = [0, 0, 0];
        const rows = MZ_CMP_ROWS.map(([k, label, , unit]) => {
          const v = L.map((p) => p.stats?.[k]?.valor);
          if (v.some((x) => typeof x !== 'number')) return '';
          const top = Math.max(...v), scale = Math.max(...v.map(Math.abs), 0.0001);
          const unico = v.filter((x) => x === top).length === 1;
          if (unico) lid[v.indexOf(top)]++;
          const w = (x) => (x <= 0 ? 4 : Math.max(4, (x / scale) * 100));
          return `<div class="mzc-r3"><span>${label}</span>${v.map((x, i) => `<div class="c${x === top && unico ? ' w' : ''}" style="--c:${cols[i]}"><b>${mzCmpFmt(k, unit, x)}</b>${mzBarra(mzPctDe(L[i], k), 'mzc-pb')}</div>`).join('')}</div>`;
        }).join('');
        out.innerHTML = `
        <div id="mz-cmp-card" class="mzc tri">
          <div class="mzc-bar"></div>
          <div class="mzx-h3">${L.map((p, i) => mzxHead3(p, cols[i], lid[i])).join('')}</div>
          ${rows}
          <div class="mzc-f"><span>MANZANA NBA</span><span>@manzanaNBA · temporada ${bxEsc(mzTemporada())}</span></div>
        </div>
        ${acts('<button type="button" class="mz-btn ml-b1" onclick="mzCmpImg()">Descargar imagen (PNG)</button>')}`;
      }
      const card = document.getElementById('mz-cmp-card');
      mlFillPhotos(card);
      mzxFit(card);
      try { document.fonts?.ready.then(() => mzxFit(document.getElementById('mz-cmp-card'))); } catch (e) {}
    }
    function mzCmpTexto() {
      const L = mzCmpLista(); if (L.length < 2) return '';
      const ls = MZ_CMP_ROWS.map(([k, t, , u]) => { const v = L.map((p) => p.stats?.[k]?.valor); return v.every((x) => typeof x === 'number') ? `${t}: ${v.map((x) => mzCmpFmt(k, u, x)).join(' · ')}` : ''; }).filter(Boolean);
      return `🏀 ${L.map((p) => p.nombre).join(' vs ')} · Temporada ${mzTemporada()}\n\n${ls.join('\n')}\n\n📊 manzanabasket.com\n#NBA #NBAenEspañol #ManzanaNBA`;
    }
    async function mzCmpShare() {
      const L = mzCmpLista(); if (L.length < 2) return;
      const u = `${location.origin}${location.pathname}?cmp=${mzCmpQuery()}`, msg = document.getElementById('mz-cmp-msg');
      const titulo = `${L.map((p) => p.nombre).join(' vs ')} · Manzana NBA`;
      if (navigator.share) { try { await navigator.share({ title: titulo, text: `${L.map((p) => p.nombre).join(' vs ')}: comparación en Manzana NBA`, url: u }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(u); if (msg) msg.textContent = 'Enlace copiado: pégalo donde quieras compartirlo.'; } catch (e) { prompt('Copia este enlace:', u); }
    }
    // Imagen de la tarjeta tal como se ve (vista de tres)
    async function mzCmpImg() {
      const el = document.getElementById('mz-cmp-card'), msg = document.getElementById('mz-cmp-msg');
      if (!el) return;
      try {
        if (msg) msg.textContent = 'Generando imagen…';
        await window.mzLibsPNG();
        if (document.fonts && document.fonts.ready) await document.fonts.ready;
        await mlInline(el);
        const url = await htmlToImage.toPng(el, { pixelRatio: 3, cacheBust: false, backgroundColor: '#050506' });
        const a = document.createElement('a');
        a.download = `manzana_comparacion_${mzCmpLista().map((p) => nbaNorm(p.nombre).replace(/[^a-z0-9]+/g, '_')).join('_vs_')}.png`;
        a.href = url; a.click();
        if (msg) msg.textContent = 'Imagen descargada.';
      } catch (e) {
        console.warn('Comparación PNG:', e);
        if (msg) msg.textContent = 'No pude generar la imagen; haz una captura de pantalla de la comparación.';
      }
    }
    // Marcador con el equipo del jugador primero ("L 119-114" -> "L 114-119"). Solo cambia lo que se muestra.
    function mzMarcadorPropio(r) {
      const m = String(r || '').match(/^([WL])\s*(\d+)\s*-\s*(\d+)(.*)$/i);
      if (!m) return r;
      const hi = Math.max(+m[2], +m[3]), lo = Math.min(+m[2], +m[3]);
      const gano = m[1].toUpperCase() === 'W';
      return `${m[1].toUpperCase()} ${gano ? hi : lo}-${gano ? lo : hi}${m[4]}`;
    }
    function mzTemporada() {
      return (typeof NBA_TEMPORADA !== 'undefined' && NBA_TEMPORADA) || '2026-27';
    }



    // Botón "volver arriba": aparece al bajar un buen tramo
    (function () {
      var b = document.getElementById('to-top');
      if (!b) return;
      var tick = false;
      window.addEventListener('scroll', function () {
        if (tick) return; tick = true;
        requestAnimationFrame(function () { tick = false; b.classList.toggle('show', window.scrollY > 900); });
      }, { passive: true });
      b.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });
    })();

    // Initialize Application on Load
    /* ---------- ENLACE DIRECTO A CADA JUGADOR: manzanabasket.com/?j=3032977-giannis-antetokounmpo ----------
       El número es el id de ESPN (lo que se usa para cargarlo); el nombre es solo para que el enlace se lea bien. */
    // Nombre para textos compartidos con las mayúsculas reales («LeBron», «DeMar»): de la base diaria; si no está, se capitaliza
    function mzNombreBonito(c) {
      const crudo = `${(c && c.firstName) || ''} ${(c && c.lastName) || ''}`.trim();
      const hit = crudo && typeof getNbaPlayer === 'function' ? getNbaPlayer(crudo) : null;
      if (hit && nbaNorm(hit.nombre) === nbaNorm(crudo)) return hit.nombre;
      return crudo.toLowerCase().replace(/(^|\s)\S/g, (x) => x.toUpperCase());
    }
    function mzSlug(s) { return String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''); }
    function mzPlayerLink() {
      const c = currentCardData || {}, id = c.espnId || c.id;
      if (!id || !/^\d+$/.test(String(id))) return '';
      return `${location.origin}${location.pathname}?j=${id}-${mzSlug(`${c.firstName || ''} ${c.lastName || ''}`)}`;
    }
    function mzSetPlayerUrl() {
      try { const u = mzPlayerLink(); if (u && u !== location.href) history.replaceState(history.state, '', u); } catch (e) { /* sin historial: no pasa nada */ }
    }
    function mzLinkPlayerId() {
      const m = /^(\d{3,10})(?:-([a-z0-9-]*))?/i.exec(new URLSearchParams(location.search).get('j') || '');
      return m ? { id: m[1], name: (m[2] || '').split('-').filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join(' ') } : null;
    }
    document.getElementById('share-link-btn')?.addEventListener('click', async () => {
      const u = mzPlayerLink(); if (!u) return;
      const c = currentCardData || {};
      const nombre = mzNombreBonito(c);
      if (navigator.share) { try { await navigator.share({ title: `${nombre} · Manzana NBA`, text: `${nombre}: percentiles, últimos partidos y análisis en Manzana NBA`, url: u }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
      try { await navigator.clipboard.writeText(u); setStatus('Enlace copiado: pégalo donde quieras compartirlo.'); } catch (e) { prompt('Copia este enlace:', u); }
    });
    window.addEventListener('DOMContentLoaded', () => {
      try { if (mzLinkPlayerId()) mzFetchCh().catch(() => {}); } catch (e) { /* v233: con enlace de jugador, Lesiones se baja de inmediato para su franja */ }
      loadRecentHistoryFromStorage();
      let cardClosed = false;
      try { cardClosed = localStorage.getItem('manzana_card_closed') === '1'; } catch (e) { /* sin almacenamiento */ }
      if (recentPlayersHistory.length > 0 && !cardClosed) {
        currentCardData = JSON.parse(JSON.stringify(recentPlayersHistory[0]));
      } else if (!document.body.classList.contains('mz-link')) {
        document.body.classList.add('welcome');
      }
      const picker = document.getElementById('scoreboard-date-picker');
      if (picker) picker.value = formatInputDate(currentScoreboardDate);

      renderRecentPlayersBar();
      renderCard();
      setTimeout(handleResponsiveCardScale, 50);

      // Jornada: abre en «Anoche» si hoy todavía no empieza ningún partido
      sbSmartStart();
      const enlace = mzLinkPlayerId();
      // v233: enlace sin nombre (?j=ID, como los del bot): si ya lo viste, el nombre sale de tu historial (así la franja de lesión se pinta desde el inicio)
      if (enlace && !enlace.name) { try { const h = recentPlayersHistory.find((x) => String(x.espnId || x.id || '') === enlace.id); if (h) enlace.name = `${h.firstName || ''} ${h.lastName || ''}`.trim(); } catch (e) { /* sin historial */ } }
      if (!enlace && location.search.includes('j=')) { try { history.replaceState(history.state, '', location.pathname); } catch (e) { /* idem */ } }
      if (enlace) {
        // No se muestra el último jugador visto mientras carga el del enlace
        if (String(currentCardData?.espnId || currentCardData?.id || '') !== enlace.id && !document.body.classList.contains('mz-link')) document.body.classList.add('welcome');
        loadLivePlayerFromESPN(enlace.id, { displayName: enlace.name }).then(() => {
          // Quien llega por un enlace va directo a la tarjeta del jugador
          if (String(currentCardData?.espnId || '') === enlace.id && window.scrollY < 80) setTimeout(() => document.getElementById('stat-card-capture')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 400);
        });
      } else if (recentPlayersHistory.length > 0 && !cardClosed && (currentCardData.espnId || currentCardData.id)) {
        syncCurrentPlayerPostGameday(currentCardData.espnId || currentCardData.id, true);
      }
      // Enlace a un partido (?partido=...): abre su boxscore
      const partidoQ = (new URLSearchParams(location.search).get('partido') || '').replace(/\D/g, '');
      if (partidoQ) openGameBoxscoreModal(partidoQ);
      else if (location.search.includes('partido=')) mzPartidoUrl('');
      // Enlace a una comparación (?cmp=...): abre Comparar con esos jugadores
      const cmpQ = new URLSearchParams(location.search).get('cmp');
      if (cmpQ) {
        try { const sp = new URLSearchParams(location.search); sp.delete('cmp'); const qs = sp.toString(); history.replaceState(history.state, '', location.pathname + (qs ? '?' + qs : '')); } catch (e) { /* idem */ }
        Promise.resolve(nbaDataReady).then(() => {
          const ps = mzCmpDesdeUrl(cmpQ);
          if (!ps.length) return;
          MZ_CMP_S.forEach((s, i) => { mzCmp[s] = ps[i] || null; });
          openManzanaHub('cmp');
        });
      }
      startLiveAutoRefresh();
    });
    function mzAvisoVersion() {
      try {
        if (document.getElementById('mz-upd')) return;
        const d = document.createElement('div');
        d.id = 'mz-upd'; d.className = 'mz-upd'; d.setAttribute('role', 'status');
        d.innerHTML = '<span><i class="ph ph-sparkle" aria-hidden="true"></i> Hay una versión nueva</span><button type="button" id="mz-upd-go">Actualizar</button><button type="button" id="mz-upd-x" aria-label="Cerrar">✕</button>';
        document.body.appendChild(d);
        document.getElementById('mz-upd-go').onclick = () => location.reload();
        document.getElementById('mz-upd-x').onclick = () => d.remove();
      } catch (e) { location.reload(); }
    }
    // v223: cinta de marcadores de hoy. Usa la jornada guardada (se pinta al instante) y la renueva de ESPN;
    // con partidos en vivo se actualiza cada 60 s. Tocar un partido abre su ficha; tocar la cinta la detiene 5 s.
    const mzCinta = (() => {
      let ult = '', timer = null, quietaT = null;
      const pista = () => document.getElementById('mzc-pista');
      const ymdNY = () => { const d = new Date(Date.now() - 4 * 3600e3).toLocaleDateString('en-CA', { timeZone: 'America/New_York' }); return d.replace(/-/g, ''); };
      function item(ev) {
        const c = ev.competitions?.[0] || {}, cs = c.competitors || [];
        const aw = cs.find((x) => x.homeAway === 'away'), hm = cs.find((x) => x.homeAway === 'home');
        if (!aw || !hm) return '';
        const st = ev.status?.type || {}, est = st.state;
        const fav = (() => { try { const f = mzFavGet().map((t) => String(t.ab || '').toUpperCase()); return f.includes(aw.team?.abbreviation) || f.includes(hm.team?.abbreviation); } catch (e) { return false; } })();
        const lg = (t) => `<img src="https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/${bxEsc(String(t.team?.abbreviation || '').toLowerCase())}.png&w=40&h=40" alt="" loading="lazy" onerror="this.style.visibility='hidden'">`;
        const ab = (t) => `<span class="ab">${bxEsc(t.team?.abbreviation || '')}</span>`;
        let medio;
        if (est === 'pre') {
          const h = new Date(ev.date).toLocaleTimeString('es-CL', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
          medio = `<span class="es hora">${bxEsc(h)}</span>`;
        } else {
          const a = +aw.score || 0, b = +hm.score || 0, fin = est === 'post';
          medio = `<span class="pt${fin && a < b ? ' pierde' : ''}">${a}</span><span class="es${fin ? '' : ' vivo'}">${fin ? 'Final' : bxEsc(mzStatusEs(mzDetFix(ev.status, st.shortDetail)) || 'En vivo')}</span><span class="pt${fin && b < a ? ' pierde' : ''}">${b}</span>`;
        }
        const hint = JSON.stringify([aw.team?.abbreviation, hm.team?.abbreviation, est]).replace(/"/g, '&quot;');
        return `<button type="button" class="mzc-it${fav ? ' fv' : ''}" onclick="mzCinta.abrir('${bxEsc(ev.id)}', ${hint})" aria-label="${bxEsc((aw.team?.displayName || '') + ' contra ' + (hm.team?.displayName || ''))}">${lg(aw)}${ab(aw)}${medio}${ab(hm)}${lg(hm)}</button>`;
      }
      function pintar(data) {
        const p = pista(); if (!p || !data) return;
        const evs = (data.events || []).slice().sort((x, y) => { const o = { in: 0, pre: 1, post: 1 }; return (o[x.status?.type?.state] ?? 3) - (o[y.status?.type?.state] ?? 3) || new Date(x.date) - new Date(y.date); });
        const html = evs.map(item).filter(Boolean).join('<span class="mzc-sep"></span>');
        const firma = html; if (firma === ult) return; ult = firma;
        if (!html) { p.className = 'mzc-pista'; p.innerHTML = '<span class="mzc-vacio">Hoy no hay partidos NBA</span>'; return; }
        p.className = 'mzc-pista'; p.style.removeProperty('--dur');
        p.innerHTML = html;
        const vp = p.parentElement;
        if (p.scrollWidth > vp.clientWidth + 8 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
          const w = p.scrollWidth;
          p.innerHTML = html + '<span class="mzc-sep"></span>' + html.replace(/<button /g, '<button tabindex="-1" aria-hidden="true" ');
          p.style.setProperty('--dur', Math.round(w / 38) + 's'); p.classList.add('anda');
        }
        clearTimeout(timer);
        if (evs.some((e) => e.status?.type?.state === 'in')) timer = setTimeout(cargar, 60000);
        else if (evs.some((e) => e.status?.type?.state === 'pre')) timer = setTimeout(cargar, 5 * 60000);
      }
      async function cargar() {
        try {
          const d = await mzSbGet(ymdNY());
          if (d) pintar(d);
        } catch (e) { /* sin red: queda lo último */ }
      }
      function iniciar() {
        try { const c = JSON.parse(localStorage.getItem('mz_sb_c') || 'null'); if (c && c.ymd === ymdNY() && c.data) pintar(c.data); } catch (e) { /* sin copia */ }
        cargar();
        const caja = document.getElementById('mzcinta');
        if (caja) caja.addEventListener('touchstart', () => { caja.classList.add('quieta'); clearTimeout(quietaT); quietaT = setTimeout(() => caja.classList.remove('quieta'), 5000); }, { passive: true });
        document.addEventListener('visibilitychange', () => { if (!document.hidden) cargar(); });
      }
      // v232: al abrir un partido se suelta el botón tocado (si no, al volver la cinta seguía quieta en el teléfono)
      return { iniciar, abrir: (id, hint) => { try { const a = document.activeElement; if (a && a.closest && a.closest('#mzcinta')) a.blur(); } catch (e) { /* nada */ } try { openGameBoxscoreModal(id, false, hint); } catch (e) { /* nada */ } } };
    })();
    window.mzCinta = mzCinta;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mzCinta.iniciar()); else mzCinta.iniciar();
    // La noche en corto: los partidos de anoche (fecha de Nueva York de ayer) resumidos con la jornada de ESPN.
    // Una sola descarga (la jornada), copia en el teléfono para pintarse al instante. Tocar una tarjeta abre el partido.
    const mzNoche = (() => {
      const SING = new Set(['Heat', 'Magic', 'Jazz', 'Thunder']);
      const art = (n) => (SING.has(n) ? 'el ' : 'los ') + n, Art = (n) => (SING.has(n) ? 'El ' : 'Los ') + n;
      const al = (n) => (SING.has(n) ? 'al ' : 'a los ') + n;
      const vb = (n, pl, sg) => (SING.has(n) ? sg : pl);
      const ayerNY = () => { const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })); d.setDate(d.getDate() - 1); return d; };
      const ymd = (d) => '' + d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
      const ES = { PTS: 'pts', REB: 'reb', AST: 'ast', STL: 'rob', BLK: 'tap' };
      function linea(dv) {   // "22 PTS, 14 REB, 14 AST, 3 STL" -> partes en español + cuántas de dos dígitos
        const ps = String(dv || '').split(',').map((x) => x.trim().match(/^(\d+)\s+(\w+)$/)).filter(Boolean);
        return { txt: ps.map((m) => `${m[1]} ${ES[m[2]] || m[2].toLowerCase()}`).join(' · '), dobles: ps.filter((m) => +m[1] >= 10).length, pts: +((ps.find((m) => m[2] === 'PTS') || [])[1] || 0) };
      }
      const lider = (c, k) => (c.leaders || []).find((l) => l.name === k)?.leaders?.[0];
      function tarjeta(ev) {
        const c = ev.competitions?.[0] || {}, cs = c.competitors || [];
        if (ev.status?.type?.state !== 'post' || cs.length !== 2) return '';
        const g = cs.find((x) => x.winner) || cs.slice().sort((x, y) => y.score - x.score)[0], p = cs.find((x) => x !== g);
        const G = g.team?.shortDisplayName || g.team?.name || '', P = p.team?.shortDisplayName || p.team?.name || '';
        const a = +g.score, b = +p.score, dif = a - b, ls = (x) => (x.linescores || []).map((l) => +l.value || 0);
        const lg = ls(g), lp = ls(p), prorroga = lg.length > 4, visita = g.homeAway === 'away';
        let tit;
        if (dif >= 20) tit = `${Art(G)} ${vb(G, 'arrasaron', 'arrasó')} ${a}-${b} ${al(P)}`;
        else if (dif <= 3) tit = `${Art(G)} le ${vb(G, 'ganaron', 'ganó')} ${a}-${b} ${al(P)}`;
        else tit = `${Art(G)} ${vb(G, 'vencieron', 'venció')} ${a}-${b} ${al(P)}`;
        tit += (visita ? ' de visita' : '') + (prorroga ? ' en prórroga' : '') + (dif <= 3 && !prorroga ? ', en un final cerrado' : '') + '.';
        // figura del ganador (la mejor línea de ESPN) y, si es otro, su goleador con 25+
        const rg = lider(g, 'rating'), pg = lider(g, 'points'), rp = lider(p, 'rating'), pp = lider(p, 'points');
        let fig = '';
        // v290: 🔥 si la figura (o el goleador) hizo su mejor partido de la temporada; solo con los máximos ya guardados en el teléfono
        const vals = (dv) => { const o = {}; String(dv || '').split(',').forEach((x) => { const m = x.trim().match(/^(\d+)\s+(\w+)$/); if (m) o[m[2].toLowerCase()] = +m[1]; }); return o; };
        const mxTag = (id, v) => { if (ev.season?.type !== 2) return ''; const l = mzMaxDe(String(id || ''), ev.id, v); return l.length ? `<span class="mznc-tag mx" title="${bxEsc(mzMaxTxt(l))}">🔥 ${l.some((x) => x.tipo === 'max') ? 'Su mejor del año' : 'Iguala su mejor'}</span>` : ''; };
        if (rg) {
          const l = linea(rg.displayValue), tag = l.dobles >= 3 ? '<span class="mznc-tag">Triple-doble</span>' : l.pts >= 40 ? '<span class="mznc-tag o">40+</span>' : l.dobles === 2 ? '<span class="mznc-tag o">Doble-doble</span>' : '';
          fig = `<div class="mznc-fig"><strong>${bxEsc(rg.athlete?.shortName || '')}</strong><span>${bxEsc(l.txt)}</span>${tag}${mxTag(rg.athlete?.id, vals(rg.displayValue))}</div>`;
          if (pg && pg.athlete?.id !== rg.athlete?.id && +pg.value >= 25) fig += `<div class="mznc-fig"><strong>${bxEsc(pg.athlete?.shortName || '')}</strong><span>${bxEsc(pg.displayValue)} pts</span>${mxTag(pg.athlete?.id, { pts: +pg.value })}</div>`;
        }
        const op = (pp && +pp.value >= 20 ? pp : rp);
        const otro = op ? `<div class="mznc-otro">Por ${bxEsc(art(P))}: ${bxEsc(op.athlete?.shortName || '')} ${bxEsc(op === pp ? op.displayValue + ' pts' : linea(op.displayValue).txt)}</div>` : '';
        // el dato: remontada al descanso o el cuarto que lo definió
        let dato = '';
        if (lg.length >= 4 && lp.length >= 4) {
          const mt = lg[0] + lg[1] - (lp[0] + lp[1]);
          if (mt < 0) dato = `${vb(G, 'Remontaron: perdían', 'Remontó: perdía')} por ${-mt} al descanso`;
          else { let best = 0, q = -1; for (let i = 0; i < 4; i++) { const d = lg[i] - lp[i]; if (d > best) { best = d; q = i; } } if (q >= 0) dato = `${vb(G, 'Ganaron', 'Ganó')} el ${['1.er', '2.º', '3.er', '4.º'][q]} cuarto ${lg[q]}-${lp[q]}`; }
        }
        const logo = (x) => `<img src="https://a.espncdn.com/combiner/i?img=/i/teamlogos/nba/500/${bxEsc(String(x.team?.abbreviation || '').toLowerCase())}.png&w=44&h=44" alt="" loading="lazy">`;
        const fila = (x, gana) => `${logo(x)}<span class="${gana ? '' : 'pi'}"><b>${bxEsc(x.team?.abbreviation || '')}</b></span><span class="pt${gana ? '' : ' pi'}">${x.score}</span>`;
        const oscuro = (h) => { const n = parseInt(String(h || '').replace('#', ''), 16); return isNaN(n) || ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) < 45; };
        const col = '#' + String(oscuro(g.team?.color) ? (oscuro(g.team?.alternateColor) ? 'F59E1B' : g.team.alternateColor) : g.team.color).replace('#', '');
        const hint = JSON.stringify([cs.find((x) => x.homeAway === 'away')?.team?.abbreviation, cs.find((x) => x.homeAway === 'home')?.team?.abbreviation, 'post']).replace(/"/g, '&quot;');
        const aw = cs.find((x) => x.homeAway === 'away'), hm = cs.find((x) => x.homeAway === 'home');
        return `<button type="button" class="mznc-c" style="--tc:${bxEsc(col)}" onclick="try{openGameBoxscoreModal('${bxEsc(ev.id)}',false,${hint})}catch(e){}" aria-label="${bxEsc(tit)}">
          <div class="mznc-m">${fila(aw, aw === g)}${fila(hm, hm === g)}</div>
          <div class="mznc-tit">${bxEsc(tit)}</div>${fig}${otro}${dato ? `<div class="mznc-dato"><i></i>${bxEsc(dato)}</div>` : ''}</button>`;
      }
      // v248: flechas ‹ › para pasar los partidos en el computador (con mouse); en el teléfono se desliza con el dedo
      function mzNcFlechas() {
        const l = document.getElementById('mznc-l'), fl = document.getElementById('mznc-fl'); if (!l || !fl) return;
        const [ant, sig] = fl.querySelectorAll('button');
        const ver = () => { const hay = matchMedia('(hover: hover) and (pointer: fine)').matches && l.scrollWidth > l.clientWidth + 4; fl.hidden = !hay;
          ant.disabled = l.scrollLeft <= 4; sig.disabled = l.scrollLeft + l.clientWidth >= l.scrollWidth - 4; };
        if (!fl.dataset.ok) {
          fl.dataset.ok = '1';
          fl.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const c = l.querySelector('.mznc-c'); const paso = c ? c.getBoundingClientRect().width + 10 : 292;
            l.scrollBy({ left: Number(b.dataset.d) * Math.max(paso, Math.floor(l.clientWidth / paso) * paso), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); });
          l.addEventListener('scroll', () => requestAnimationFrame(ver), { passive: true });
          addEventListener('resize', ver, { passive: true });
        }
        ver();
      }
      let mzNcMx = 0;
      function pintar(data, d) {
        const l = document.getElementById('mznc-l'); if (!l) return;
        document.getElementById('mznc-d').textContent = d.toLocaleDateString('es-CL', { weekday: 'long', day: 'numeric', month: 'short' }).replace('.', '');
        const evs = (data?.events || []).slice().sort((x, y) => new Date(x.date) - new Date(y.date));
        const html = evs.map(tarjeta).join('');
        l.innerHTML = html || '<div class="mznc-vacio">Anoche no hubo partidos NBA.</div>';
        // v290: deja los máximos de la temporada guardados en el teléfono para la próxima vez (no se vuelve a pintar: evita saltos)
        if (!mzNcMx) { mzNcMx = 1; (window.requestIdleCallback || ((f) => setTimeout(f, 2500)))(() => mzMaximos().catch(() => {})); }
        try { mzNcFlechas(); } catch (e) { /* sin flechas: se desliza como siempre */ }
      }
      async function iniciar() {
        const d = ayerNY(), k = ymd(d);
        try { const c = JSON.parse(localStorage.getItem('mz_noche') || 'null'); if (c && c.k === k) { pintar(c.data, d); return; } } catch (e) { /* sin copia */ }
        try {
          const data = await mzSbGet(k, 60000);
          if (!data) return; pintar(data, d);
          if ((data.events || []).every((e) => e.status?.type?.state === 'post')) {
            const min = { events: (data.events || []).map((e) => ({ id: e.id, date: e.date, status: { type: { state: e.status?.type?.state } }, competitions: [{ competitors: (e.competitions?.[0]?.competitors || []).map((x) => ({ homeAway: x.homeAway, winner: x.winner, score: x.score, linescores: x.linescores, leaders: x.leaders, team: { abbreviation: x.team?.abbreviation, shortDisplayName: x.team?.shortDisplayName, name: x.team?.name, color: x.team?.color, alternateColor: x.team?.alternateColor } })) }] })) };
            try { localStorage.setItem('mz_noche', JSON.stringify({ k, data: min })); } catch (e) { /* sin espacio */ }
          }
        } catch (e) { /* sin red: quedan los esqueletos */ }
      }
      return { iniciar };
    })();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => mzNoche.iniciar()); else mzNoche.iniciar();
    // PWA: registrar el service worker (si falla, la web funciona igual)
    window.addEventListener('load', () => {
      try {
        const okHost = location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';
        if ('serviceWorker' in navigator && okHost) {
          const hadCtl = !!navigator.serviceWorker.controller;
          let reloaded = false;
          // Si ya había una versión instalada y entra una nueva, recarga una sola vez para mostrarla
          // Si ya había una versión instalada y entra una nueva, avisa con un cartel (no recarga de golpe mientras lees)
          if (hadCtl) navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded) return; reloaded = true; mzAvisoVersion(); });
          navigator.serviceWorker.register('sw.js').then((reg) => {
            const chk = () => { try { reg.update().catch(() => {}); } catch (e) { /* sin red */ } };
            chk();
            document.addEventListener('visibilitychange', () => { if (!document.hidden) chk(); });
          }).catch((e) => console.warn('SW:', e && e.message));
        }
      } catch (e) { console.warn('SW:', e); }
    });
