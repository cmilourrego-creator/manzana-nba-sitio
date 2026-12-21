// Avisos de lesión de tus equipos (notificaciones web de manzanabasket.com).
// Lee lesiones.json (lo escribe el bot de lesiones de la VM, que NO se toca), busca lesiones nuevas de las últimas 3 h
// y le pide al Worker de Cloudflare (/api/push/enviar) que avise a los dispositivos que siguen a ese equipo.
// Cada aviso se manda una sola vez (registro en estado/avisos-lesiones.json, que el workflow guarda en la caché de Actions).
//
// Uso:  node bot/avisos-lesiones.js [--solo-ver] [--datos carpeta-con-lesiones.json-y-datos_nba.json]
// Variables: ENVIO_TOKEN (secreto) · AVISOS_URL (por defecto https://manzanabasket.com)

const c = require('./comun');
const { TOKEN, CLAVES, APODOS, registro, enviar } = require('./avisos-comun');

const SOLO_VER = process.argv.includes('--solo-ver');
const VENTANA_H = 3, MAX_AVISOS = 10;
const reg = registro('avisos-lesiones.json');

const POR_NOMBRE = {};
Object.entries(APODOS).forEach(([k, n]) => { POR_NOMBRE[c.norm(n)] = k; });
POR_NOMBRE.sixers = '76ers'; POR_NOMBRE.mavs = 'mavericks'; POR_NOMBRE.wolves = 'timberwolves'; POR_NOMBRE.cavs = 'cavaliers';
// Estados que avisan (no «probable», que casi siempre juega)
// El traductor del canal a veces deja «de vuelta» por «back» (espalda): se corrige solo en el texto del aviso
const PARTES = { 'de vuelta': 'espalda' };
const TEXTO_ESTADO = { baja: 'es baja', dudoso: 'es duda', cuestionable: 'es duda', regreso: 'vuelve a jugar' };

function equipoDe(it, porJugador) {
  const d = porJugador.get(c.norm(it.jugador));
  if (d && CLAVES[String(d).toUpperCase()]) return CLAVES[String(d).toUpperCase()];
  return POR_NOMBRE[c.norm(it.equipo)] || null;
}

(async () => {
  const [les, datos] = await Promise.all([c.lesiones(), c.datosNBA()]);
  if (!les || !Array.isArray(les.items)) { console.log('No pude leer lesiones.json: no hay nada que avisar.'); return; }
  const porJugador = new Map(((datos && datos.jugadores) || []).map((p) => [c.norm(p.nombre), p.equipo]));
  const previo = reg.cargar();
  const vistos = new Set(previo ? previo.vistos : []);
  const idDe = (it) => String(it.k || it.id);

  // Primera vez (sin registro): se anota todo lo que ya existe y no se avisa nada, para no mandar lesiones viejas de golpe.
  if (!previo && !SOLO_VER) {
    les.items.forEach((it) => vistos.add(idDe(it)));
    reg.guardar([...vistos]);
    console.log(`Primer uso: ${vistos.size} lesiones anotadas como ya vistas, sin avisar. Desde ahora se avisa solo lo nuevo.`);
    return;
  }

  const lim = Date.now() - VENTANA_H * 3600e3;
  const nuevos = les.items
    .filter((it) => it.tipo === 'jugador' && it.jugador && TEXTO_ESTADO[it.estado] && new Date(it.t).getTime() >= lim && !vistos.has(idDe(it)))
    .sort((a, b) => (a.t < b.t ? -1 : 1));
  // Si un mismo jugador tiene varias actualizaciones nuevas, solo se avisa la última
  const ultimo = new Map(); nuevos.forEach((it) => ultimo.set(c.norm(it.jugador), it));
  const lista = [...ultimo.values()].slice(-MAX_AVISOS);

  const avisos = [];
  for (const it of lista) {
    const eq = equipoDe(it, porJugador);
    if (!eq) { console.log(`Sin equipo para ${it.jugador}: no se avisa.`); continue; }
    const parte = it.estado !== 'regreso' && it.parte ? ` (${PARTES[it.parte] || it.parte})` : '';
    const dia = it.dia ? ` · ${it.dia}` : '';
    avisos.push({ it, aviso: { equipo: eq, titulo: `🍎 ${APODOS[eq]} · lesión`, texto: `${it.jugador} ${TEXTO_ESTADO[it.estado]}${parte}${dia}`, tag: 'les-' + c.norm(it.jugador).replace(/ /g, '-') } });
  }
  console.log(`${nuevos.length} lesiones nuevas · ${avisos.length} avisos${SOLO_VER ? ' (modo solo-ver: no se envía nada)' : ''}`);
  avisos.forEach((a) => console.log(` - [${a.aviso.equipo}] ${a.aviso.texto}`));
  if (SOLO_VER) return;
  if (!TOKEN) { console.log('Falta el secreto ENVIO_TOKEN: no se envía nada (se reintentará cuando exista).'); return; }

  let fallo = null;
  for (const a of avisos) {
    try {
      const t = await enviar(a.aviso);
      console.log(`   ${a.aviso.texto} → enviados ${t.enviados}, caídos ${t.muertos}, fallos ${t.fallos}`);
      vistos.add(idDe(a.it));
    } catch (e) { fallo = e; console.error('   ' + e.message); break; }   // sin marcar: se reintenta en la próxima vuelta (mientras siga dentro de las 3 h)
  }
  // Lo que no genera aviso (sin equipo) también se anota, para no revisarlo siempre
  nuevos.forEach((it) => { if (!ultimo.has(c.norm(it.jugador)) || ultimo.get(c.norm(it.jugador)) !== it) vistos.add(idDe(it)); });
  lista.forEach((it) => { if (!equipoDe(it, porJugador)) vistos.add(idDe(it)); });
  reg.guardar([...vistos]);
  if (fallo) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
