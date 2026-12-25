// Por equipo que defiende: lo que permite a cada posición rival (G/F/C) por 48 minutos, con puesto 1..30 (1 = el que menos permite)
import fs from 'node:fs';
const C = new URL('./cache/', import.meta.url).pathname;
const K = ['pts', 'reb', 'ast', 'tp', 'stl', 'blk'];
const acc = {}; // acc[def][pos] = {min, pts...}
for (const f of fs.readdirSync(C)) {
  const g = JSON.parse(fs.readFileSync(C + f));
  if (g.jug.length !== 2) continue;
  g.jug.forEach((t, i) => { const def = g.jug[1 - i].ab;
    t.a.forEach((p) => { const pos = p.pos[0]; if (!'GFC'.includes(pos) || !pos) return;
      const o = ((acc[def] ||= {})[pos] ||= { min: 0, pj: 0, ...Object.fromEntries(K.map((k) => [k, 0])) });
      o.min += p.min; K.forEach((k) => (o[k] += p[k])); }); });
}
const out = { equipos: {}, liga: {} };
for (const pos of 'GFC') {
  for (const k of K) {
    const arr = Object.keys(acc).map((t) => [t, acc[t][pos][k] / acc[t][pos].min * 48]).sort((a, b) => a[1] - b[1]);
    const tot = Object.values(acc).reduce((s, t) => [s[0] + t[pos][k], s[1] + t[pos].min], [0, 0]);
    (out.liga[pos] ||= {})[k] = +(tot[0] / tot[1] * 48).toFixed(1);
    arr.forEach(([t, v], i) => { ((out.equipos[t] ||= {})[pos] ||= {})[k] = [+v.toFixed(1), i + 1]; });
  }
}
fs.writeFileSync(new URL('./defpos.json', import.meta.url), JSON.stringify(out));
console.log('equipos', Object.keys(out.equipos).length, 'tamaño', JSON.stringify(out).length, 'bytes');
console.log('liga', JSON.stringify(out.liga));
for (const t of ['BOS', 'MIN', 'NY', 'LAL', 'GS']) console.log(t, JSON.stringify(out.equipos[t]));
