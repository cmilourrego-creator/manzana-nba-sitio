// Chequeo automático de avisos, cada 5 min con el reloj de Cloudflare (Cron Trigger en wrangler.jsonc).
// Reemplaza a los workflows de GitHub, que GitHub ejecutaba con horas de atraso.
//  - Lesiones: lee lesiones.json (lo escribe el bot de la VM, que no se toca) y avisa las nuevas de las últimas 3 h.
//  - Partidos: lee la agenda de ESPN y avisa ~30 min antes a quienes siguen a cualquiera de los dos equipos.
// Lo ya avisado se guarda en KV (cfg:vistos-les, cfg:vistos-par). El resultado de la última vuelta queda en cfg:ultimo.
import { enviarUno } from './push.js';

const DATOS = 'https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-datos/main/';
const ESPN = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/scoreboard?dates=';
const VENTANA_LES_MS = 3 * 3600e3, MAX_LES = 10, ANTES_MIN = 31, MAX_ENVIOS = 40;

export const CLAVES = {
  ATL: 'hawks', BOS: 'celtics', BKN: 'nets', CHA: 'hornets', CHI: 'bulls', CLE: 'cavaliers', DAL: 'mavericks', DEN: 'nuggets', DET: 'pistons',
  GSW: 'warriors', GS: 'warriors', HOU: 'rockets', IND: 'pacers', LAC: 'clippers', LAL: 'lakers', MEM: 'grizzlies', MIA: 'heat', MIL: 'bucks',
  MIN: 'timberwolves', NOP: 'pelicans', NO: 'pelicans', NYK: 'knicks', NY: 'knicks', OKC: 'thunder', ORL: 'magic', PHI: '76ers', PHX: 'suns', PHO: 'suns',
  POR: 'blazers', SAC: 'kings', SAS: 'spurs', SA: 'spurs', TOR: 'raptors', UTA: 'jazz', UTAH: 'jazz', WAS: 'wizards', WSH: 'wizards',
};
export const APODOS = { hawks: 'Hawks', celtics: 'Celtics', nets: 'Nets', hornets: 'Hornets', bulls: 'Bulls', cavaliers: 'Cavaliers', mavericks: 'Mavericks', nuggets: 'Nuggets', pistons: 'Pistons', warriors: 'Warriors', rockets: 'Rockets', pacers: 'Pacers', clippers: 'Clippers', lakers: 'Lakers', grizzlies: 'Grizzlies', heat: 'Heat', bucks: 'Bucks', timberwolves: 'Timberwolves', pelicans: 'Pelicans', knicks: 'Knicks', thunder: 'Thunder', magic: 'Magic', '76ers': '76ers', suns: 'Suns', blazers: 'Trail Blazers', kings: 'Kings', spurs: 'Spurs', raptors: 'Raptors', jazz: 'Jazz', wizards: 'Wizards' };
export const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').replace(/\b(jr|sr|ii|iii|iv)\b/g, '').replace(/\s+/g, ' ').trim();
const POR_NOMBRE = {};
Object.entries(APODOS).forEach(([k, n]) => { POR_NOMBRE[norm(n)] = k; });
Object.assign(POR_NOMBRE, { sixers: '76ers', mavs: 'mavericks', wolves: 'timberwolves', cavs: 'cavaliers' });
const TEXTO_ESTADO = { baja: 'es baja', dudoso: 'es duda', cuestionable: 'es duda', regreso: 'vuelve a jugar' };
const PARTES = { 'de vuelta': 'espalda' };   // error del traductor del canal («back»)

const leer = async (env, k, def) => { try { const v = await env.AVISOS.get(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } };
async function json(url, f) { const r = await f(url, { signal: AbortSignal.timeout(10000), cf: { cacheTtl: 60 } }); if (!r.ok) throw new Error(url.split('?')[0].split('/').pop() + ' ' + r.status); return r.json(); }
const fechaNY = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(ms)).replace(/-/g, '');

// Jugador → equipo. La lista completa (530 KB) se lee como mucho cada 12 h y se guarda un resumen chico en KV.
async function mapaJugadores(env, ahora, f) {
  const m = await leer(env, 'cfg:mapa', null);
  if (m && ahora - m.t < 12 * 3600e3) return m.m;
  try {
    const d = await json(DATOS + 'datos_nba.json', f), mm = {};
    for (const p of d.jugadores || []) { const k = CLAVES[String(p.equipo || '').toUpperCase()]; if (k) mm[norm(p.nombre)] = k; }
    await env.AVISOS.put('cfg:mapa', JSON.stringify({ t: ahora, m: mm }));
    return mm;
  } catch (e) { return m ? m.m : {}; }
}

// Dispositivos por equipo (una sola lectura de la lista por vuelta)
async function suscriptores(env) {
  const porEquipo = {}; let cursor;
  do {
    const l = await env.AVISOS.list({ prefix: 's:', cursor });
    for (const k of l.keys) for (const e of (k.metadata && k.metadata.eq) || []) (porEquipo[e] = porEquipo[e] || []).push(k.name);
    cursor = l.list_complete ? null : l.cursor;
  } while (cursor);
  return porEquipo;
}

export async function revisar(env, opts = {}) {
  const ahora = opts.ahora || Date.now(), f = opts.fetch || fetch, pushFetch = opts.pushFetch || fetch;
  const r = { t: new Date(ahora).toISOString(), lesiones: 0, partidos: 0, enviados: 0, muertos: 0, fallos: 0, errores: [] };
  if (!env.AVISOS || !env.VAPID_PRIVADA) { r.errores.push('sin-configurar'); return r; }
  const avisos = [];   // { id, tipo, equipos: [..], payload }
  const ensayo = !!opts.ensayo;   // ensayo: solo dice qué avisaría (no envía ni anota nada)

  // ---- Lesiones ----
  const vLes = await leer(env, 'cfg:vistos-les', []), setLes = new Set(vLes);
  try {
    const les = await json(DATOS + 'lesiones.json', f);
    const nuevos = (les.items || [])
      .filter((it) => it.tipo === 'jugador' && it.jugador && TEXTO_ESTADO[it.estado] && ahora - Date.parse(it.t) <= VENTANA_LES_MS && !setLes.has(String(it.k || it.id)))
      .sort((a, b) => (a.t < b.t ? -1 : 1));
    const ultimo = new Map(); nuevos.forEach((it) => ultimo.set(norm(it.jugador), it));
    nuevos.forEach((it) => { if (ultimo.get(norm(it.jugador)) !== it) setLes.add(String(it.k || it.id)); });   // actualizaciones viejas del mismo jugador: no se avisan
    const mapa = ultimo.size ? await mapaJugadores(env, ahora, f) : {};
    for (const it of [...ultimo.values()].slice(-MAX_LES)) {
      const eq = mapa[norm(it.jugador)] || POR_NOMBRE[norm(it.equipo)];
      const id = String(it.k || it.id);
      if (!eq) { setLes.add(id); continue; }
      const parte = it.estado !== 'regreso' && it.parte ? ` (${PARTES[it.parte] || it.parte})` : '';
      avisos.push({ id, tipo: 'les', equipos: [eq], payload: { titulo: `🍎 ${APODOS[eq]} · lesión`, texto: `${it.jugador} ${TEXTO_ESTADO[it.estado]}${parte}${it.dia ? ' · ' + it.dia : ''}`, url: '/', tag: 'les-' + norm(it.jugador).replace(/ /g, '-') } });
    }
    r.lesiones = avisos.length;
  } catch (e) { r.errores.push('lesiones: ' + e.message); }

  // ---- Partidos ----
  const vPar = await leer(env, 'cfg:vistos-par', []), setPar = new Set(vPar);
  try {
    const evs = new Map();
    for (const d of [fechaNY(ahora), fechaNY(ahora + 864e5)]) for (const e of (await json(ESPN + d, f)).events || []) evs.set(e.id, e);
    for (const e of evs.values()) {
      const comp = (e.competitions || [])[0], ini = Date.parse(e.date), falta = (ini - ahora) / 6e4;
      if (!comp || e.status?.type?.state !== 'pre' || !(falta > 0 && falta <= ANTES_MIN) || setPar.has(e.id)) continue;
      const cs = comp.competitors || [], ks = cs.map((t) => CLAVES[String(t.team?.abbreviation).toUpperCase()]);
      if (cs.length !== 2 || ks.some((k) => !k)) { setPar.add(e.id); continue; }
      const local = ks[cs.findIndex((t) => t.homeAway === 'home')] || ks[0], visita = ks.find((k) => k !== local);
      // Sin hora en el texto: cada teléfono agrega la suya con «inicio» (sw.js)
      avisos.push({ id: e.id, tipo: 'par', equipos: ks, payload: { titulo: '', texto: `${APODOS[visita]} en ${APODOS[local]} · empieza en ${Math.round(falta)} min`, url: '/', tag: 'partido-' + e.id, inicio: new Date(ini).toISOString() } });
      r.partidos++;
    }
  } catch (e) { r.errores.push('partidos: ' + e.message); }

  if (ensayo) { r.avisos = avisos.map((a) => ({ equipos: a.equipos, texto: a.payload.texto, inicio: a.payload.inicio })); return r; }
  // ---- Envío ----
  if (avisos.length) {
    const porEquipo = await suscriptores(env), subs = new Map();
    let envios = 0;
    for (const a of avisos) {
      // Un dispositivo recibe el aviso una sola vez aunque siga a los dos equipos; el título lleva su equipo
      const destino = new Map();
      for (const eq of a.equipos) for (const k of porEquipo[eq] || []) if (!destino.has(k)) destino.set(k, eq);
      if (envios + destino.size > MAX_ENVIOS && envios > 0) break;   // el resto, en la próxima vuelta (no se marca)
      await Promise.all([...destino].map(async ([k, eq]) => {
        if (!subs.has(k)) subs.set(k, leer(env, k, null));
        const v = await subs.get(k);
        if (!v || !v.sub) return;
        const payload = a.tipo === 'par' ? { ...a.payload, titulo: `🍎 ${APODOS[eq]} · partido pronto` } : a.payload;
        const x = await enviarUno(env, v.sub, payload, pushFetch);
        if (x === 'ok') r.enviados++; else if (x === 'muerta') { r.muertos++; await env.AVISOS.delete(k); } else r.fallos++;
      }));
      envios += destino.size;
      (a.tipo === 'les' ? setLes : setPar).add(a.id);
    }
  }
  if (setLes.size !== vLes.length) await env.AVISOS.put('cfg:vistos-les', JSON.stringify([...setLes].slice(-600)));
  if (setPar.size !== vPar.length) await env.AVISOS.put('cfg:vistos-par', JSON.stringify([...setPar].slice(-300)));
  // Latido cada ~30 min (para saber que el reloj corre) y siempre que hubo avisos o errores
  if (avisos.length || r.errores.length || new Date(ahora).getUTCMinutes() % 30 < 5) await env.AVISOS.put('cfg:ultimo', JSON.stringify(r));
  return r;
}
