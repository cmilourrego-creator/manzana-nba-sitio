// Defensa por posición: baja cada partido terminado de la temporada con posición (G/F/C) y estadísticas de cada jugador
import fs from 'node:fs';
const API = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
const C = new URL('./cache/', import.meta.url).pathname;
const get = async (u) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return r.json(); } catch (e) {} await new Promise((o) => setTimeout(o, 1000 * (i + 1))); } return null; };
const ymd = (d) => d.toISOString().slice(0, 10).replace(/-/g, '');
const ids = [];
for (let d = new Date('2026-10-20T12:00:00Z'); d < new Date(); d = new Date(d.getTime() + 864e5)) {
  const sb = await get(`${API}/scoreboard?dates=${ymd(d)}`);
  (sb?.events || []).forEach((e) => { if (e.status?.type?.completed && e.season?.type === 2) ids.push(e.id); });
}
const cola = ids.filter((id) => !fs.existsSync(C + id + '.json'));
await Promise.all([...Array(6)].map(async () => { while (cola.length) { const id = cola.shift(); const s = await get(`${API}/summary?event=${id}`); if (!s) continue;
  const jug = (s.boxscore?.players || []).map((t) => { const st = t.statistics?.[0] || {}; const k = st.keys || [];
    const ix = (n) => k.indexOf(n);
    return { ab: t.team.abbreviation, a: (st.athletes || []).filter((a) => a.stats?.length).map((a) => { const v = (n) => a.stats[ix(n)];
      return { id: a.athlete.id, pos: a.athlete.position?.abbreviation || '', min: +v('minutes') || 0, pts: +v('points') || 0, reb: +v('rebounds') || 0, ast: +v('assists') || 0,
        tp: +String(v('threePointFieldGoalsMade-threePointFieldGoalsAttempted') || '0-0').split('-')[0] || 0, stl: +v('steals') || 0, blk: +v('blocks') || 0 }; }) }; });
  fs.writeFileSync(C + id + '.json', JSON.stringify({ id, jug })); } }));
console.log('partidos', ids.length, 'en caché', fs.readdirSync(C).length);
