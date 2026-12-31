// «Carrera al Novato» (Líderes > Novatos): lista de los novatos de la temporada según las plantillas de ESPN
// (experience.years === 0). Se sube a manzanabasket.com/api/novatos.json (worker/sinel.js, KV AVISOS); la página
// cruza esa lista con datos_nba.json para ordenar a los novatos por su producción.
// v288: de paso sube jugadores.json (nombre → número de ESPN de los ~530 jugadores) para que las caras de la página
// salgan sin bajar la plantilla de cada equipo (Lesiones, Líderes...). Si una de las dos subidas falla, la otra igual se intenta.
// Uso: node bot/novatos.mjs [--carpeta <dir>]   (con --carpeta solo guarda novatos.json, sin subir; para probar)
// Necesita ENVIO_TOKEN para subir. Sin dependencias.
import fs from 'node:fs';
import path from 'node:path';

const SITIO = process.env.OG_SITIO || 'https://manzanabasket.com';
const API = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
const args = process.argv.slice(2);
const CARPETA = args.includes('--carpeta') ? args[args.indexOf('--carpeta') + 1] : '';
const get = async (u) => { for (let i = 0; i < 3; i++) { try { const r = await fetch(u, { signal: AbortSignal.timeout(20000) }); if (r.ok) return r.json(); } catch (e) { /* reintenta */ } await new Promise((o) => setTimeout(o, 1500 * (i + 1))); } return null; };

const eq = await get(`${API}/teams`);
const equipos = (eq?.sports?.[0]?.leagues?.[0]?.teams || []).map((x) => x.team).filter((t) => t && t.id);
if (equipos.length < 30) throw new Error(`ESPN devolvió ${equipos.length} equipos, no se sube`);
const j = [], todos = [];
let malos = 0;
for (const t of equipos) {
  const r = await get(`${API}/teams/${t.id}/roster`);
  if (!r) { malos++; continue; }
  for (const a of r.athletes || []) {
    if (!a || !a.id) continue;
    if (a.displayName) todos.push([a.displayName, String(a.id), t.abbreviation || '']);
    if (a.experience && a.experience.years === 0) j.push({ id: String(a.id), n: a.displayName || a.fullName || '', ab: t.abbreviation || '' });
  }
}
if (malos > 2) throw new Error(`No se pudieron leer ${malos} plantillas, no se sube`);
if (j.length < 10) throw new Error(`Solo ${j.length} novatos, no se sube`);
const ahora = new Date().toISOString();
const archivos = [['novatos', { generado: ahora, j }]];
if (todos.length >= 300) archivos.push(['jugadores', { generado: ahora, j: todos }]); else console.log(`jugadores: solo ${todos.length}, no se sube`);
let fallas = 0;
for (const [nom, out] of archivos) {
  const txt = JSON.stringify(out);
  console.log(`${nom}: ${out.j.length} jugadores de ${equipos.length - malos} equipos · ${txt.length} bytes`);
  if (CARPETA) { fs.mkdirSync(CARPETA, { recursive: true }); fs.writeFileSync(path.join(CARPETA, nom + '.json'), txt); continue; }
  if (!process.env.ENVIO_TOKEN) throw new Error('Falta ENVIO_TOKEN');
  try {
    const r = await fetch(`${SITIO}/api/${nom}.json`, { method: 'PUT', headers: { Authorization: `Bearer ${process.env.ENVIO_TOKEN}`, 'Content-Type': 'application/json' }, body: txt, signal: AbortSignal.timeout(20000) });
    const res = await r.json().catch(() => ({}));
    if (!r.ok || !res.ok) throw new Error(`HTTP ${r.status} ${res.error || ''}`);
    console.log(`Subido ${nom}.json`);
  } catch (e) { fallas++; console.log(`No se pudo subir ${nom}.json (${e.message})`); }
}
if (fallas) process.exit(1);
