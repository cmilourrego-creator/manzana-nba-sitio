// «Carrera al Novato» (Líderes > Novatos): lista de los novatos de la temporada según las plantillas de ESPN
// (experience.years === 0). Se sube a manzanabasket.com/api/novatos.json (worker/sinel.js, KV AVISOS); la página
// cruza esa lista con datos_nba.json para ordenar a los novatos por su producción.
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
const j = [];
let malos = 0;
for (const t of equipos) {
  const r = await get(`${API}/teams/${t.id}/roster`);
  if (!r) { malos++; continue; }
  for (const a of r.athletes || []) if (a && a.id && a.experience && a.experience.years === 0) j.push({ id: String(a.id), n: a.displayName || a.fullName || '', ab: t.abbreviation || '' });
}
if (malos > 2) throw new Error(`No se pudieron leer ${malos} plantillas, no se sube`);
if (j.length < 10) throw new Error(`Solo ${j.length} novatos, no se sube`);
const out = { generado: new Date().toISOString(), j };
const txt = JSON.stringify(out);
console.log(`novatos: ${j.length} jugadores de ${equipos.length - malos} equipos · ${txt.length} bytes`);
if (CARPETA) { fs.mkdirSync(CARPETA, { recursive: true }); fs.writeFileSync(path.join(CARPETA, 'novatos.json'), txt); process.exit(0); }
if (!process.env.ENVIO_TOKEN) throw new Error('Falta ENVIO_TOKEN');
const r = await fetch(`${SITIO}/api/novatos.json`, { method: 'PUT', headers: { Authorization: `Bearer ${process.env.ENVIO_TOKEN}`, 'Content-Type': 'application/json' }, body: txt, signal: AbortSignal.timeout(20000) });
const res = await r.json().catch(() => ({}));
if (!r.ok || !res.ok) throw new Error(`No se pudo subir novatos.json (HTTP ${r.status} ${res.error || ''})`);
console.log('Subido novatos.json');
