// Piezas compartidas por los avisos del sitio (lesiones y partidos): claves de equipo, registro de lo ya avisado y envío al Worker.
const fs = require('fs');
const path = require('path');

const URL_BASE = (process.env.AVISOS_URL || 'https://manzanabasket.com').replace(/\/$/, '');
const TOKEN = process.env.ENVIO_TOKEN || '';
const MAX_PAGINAS = 300;

// Claves de equipo = las mismas de «Mis equipos» en el sitio
const CLAVES = {
  ATL: 'hawks', BOS: 'celtics', BKN: 'nets', CHA: 'hornets', CHI: 'bulls', CLE: 'cavaliers', DAL: 'mavericks', DEN: 'nuggets', DET: 'pistons',
  GSW: 'warriors', GS: 'warriors', HOU: 'rockets', IND: 'pacers', LAC: 'clippers', LAL: 'lakers', MEM: 'grizzlies', MIA: 'heat', MIL: 'bucks',
  MIN: 'timberwolves', NOP: 'pelicans', NO: 'pelicans', NYK: 'knicks', NY: 'knicks', OKC: 'thunder', ORL: 'magic', PHI: '76ers', PHX: 'suns', PHO: 'suns',
  POR: 'blazers', SAC: 'kings', SAS: 'spurs', SA: 'spurs', TOR: 'raptors', UTA: 'jazz', UTAH: 'jazz', WAS: 'wizards', WSH: 'wizards',
};
const APODOS = { hawks: 'Hawks', celtics: 'Celtics', nets: 'Nets', hornets: 'Hornets', bulls: 'Bulls', cavaliers: 'Cavaliers', mavericks: 'Mavericks', nuggets: 'Nuggets', pistons: 'Pistons', warriors: 'Warriors', rockets: 'Rockets', pacers: 'Pacers', clippers: 'Clippers', lakers: 'Lakers', grizzlies: 'Grizzlies', heat: 'Heat', bucks: 'Bucks', timberwolves: 'Timberwolves', pelicans: 'Pelicans', knicks: 'Knicks', thunder: 'Thunder', magic: 'Magic', '76ers': '76ers', suns: 'Suns', blazers: 'Trail Blazers', kings: 'Kings', spurs: 'Spurs', raptors: 'Raptors', jazz: 'Jazz', wizards: 'Wizards' };

// Registro de lo ya avisado (carpeta estado/, que el workflow guarda en la caché de Actions)
const registro = (nombre) => {
  const archivo = path.join(process.cwd(), 'estado', nombre);
  return {
    cargar() { try { return JSON.parse(fs.readFileSync(archivo, 'utf8')); } catch (e) { return null; } },
    guardar(vistos) { fs.mkdirSync(path.dirname(archivo), { recursive: true }); fs.writeFileSync(archivo, JSON.stringify({ vistos: vistos.slice(-600), t: new Date().toISOString() })); },
  };
};

async function enviar(aviso) {
  let cursor = null, tot = { enviados: 0, muertos: 0, fallos: 0 };
  for (let i = 0; i < MAX_PAGINAS; i++) {
    let r;
    for (let intento = 1; intento <= 2; intento++) {
      try {
        r = await fetch(URL_BASE + '/api/push/enviar', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + TOKEN }, body: JSON.stringify({ ...aviso, cursor }), signal: AbortSignal.timeout(30000) });
        break;
      } catch (e) { if (intento === 2) throw e; await new Promise((ok) => setTimeout(ok, 3000)); }
    }
    if (r.status === 503) throw new Error('El servicio de avisos no está configurado en Cloudflare (faltan VAPID_PRIVADA o ENVIO_TOKEN).');
    if (r.status === 401) throw new Error('El servicio rechazó el token (ENVIO_TOKEN no coincide con el de Cloudflare).');
    if (!r.ok) throw new Error('El servicio respondió ' + r.status);
    const j = await r.json();
    tot.enviados += j.enviados || 0; tot.muertos += j.muertos || 0; tot.fallos += j.fallos || 0;
    if (!j.siguiente) return tot;
    cursor = j.siguiente;
  }
  return tot;
}


module.exports = { URL_BASE, TOKEN, CLAVES, APODOS, registro, enviar };
