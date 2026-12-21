// Aviso «tu equipo juega pronto» (notificaciones web de manzanabasket.com): unos 30 min antes de cada partido.
// Lee la agenda de ESPN (hoy y mañana en hora de Nueva York) y, para los partidos que empiezan en los próximos 35 min,
// le pide al Worker (/api/push/enviar) que avise a quienes siguen a cualquiera de los dos equipos.
// Cada partido se avisa una sola vez (registro estado/avisos-partidos.json, en la caché de Actions).
//
// Uso:  node bot/avisos-partidos.js [--solo-ver] [--datos carpeta-con-scoreboard.json]
// El aviso lleva la hora de inicio (UTC): cada teléfono la muestra en su propia zona horaria (no se escribe la hora de Chile en el texto).
// Variables: ENVIO_TOKEN (secreto) · AVISOS_URL (por defecto https://manzanabasket.com) · AHORA (ISO, solo para pruebas)

const c = require('./comun');
const { TOKEN, CLAVES, APODOS, registro, enviar } = require('./avisos-comun');

const SOLO_VER = process.argv.includes('--solo-ver');
const ANTES_MIN = 35;   // se avisa cuando faltan 35 min o menos (el cron corre cada 10 y GitHub puede atrasarse)
const reg = registro('avisos-partidos.json');
const ahora = process.env.AHORA ? new Date(process.env.AHORA).getTime() : Date.now();

(async () => {
  const previo = reg.cargar();
  const vistos = new Set(previo ? previo.vistos : []);
  const eventos = new Map();
  for (const f of [c.hoyNY(0), c.hoyNY(1)]) {
    try { ((await c.scoreboard(f)).events || []).forEach((e) => eventos.set(e.id, e)); } catch (e) { console.warn('No pude leer la agenda de ' + f + ': ' + e.message); }
  }
  const avisos = [];
  for (const e of eventos.values()) {
    const comp = (e.competitions || [])[0];
    const falta = (new Date(e.date).getTime() - ahora) / 60000;
    if (!comp || (e.status && e.status.type && e.status.type.state !== 'pre') || !(falta > 0 && falta <= ANTES_MIN) || vistos.has(e.id)) continue;
    const eq = (comp.competitors || []).map((t) => ({ ab: t.team && t.team.abbreviation, ha: t.homeAway }));
    const claves = eq.map((t) => CLAVES[String(t.ab).toUpperCase()]);
    if (claves.length !== 2 || claves.some((k) => !k)) { console.log(`Partido ${e.id}: equipos desconocidos (${eq.map((t) => t.ab)}), no se avisa.`); vistos.add(e.id); continue; }
    const local = claves[eq.findIndex((t) => t.ha === 'home')] || claves[0], visita = claves.find((k) => k !== local);
    const mins = Math.round(falta);
    const texto = `${APODOS[visita]} en ${APODOS[local]} · empieza en ${mins} min`;   // la hora la agrega cada teléfono (inicio), en su zona horaria
    avisos.push({ id: e.id, avisos: claves.map((k) => ({ equipo: k, titulo: `🍎 ${APODOS[k]} · partido pronto`, texto, inicio: new Date(e.date).toISOString(), tag: 'partido-' + e.id })) });
  }
  console.log(`${eventos.size} partidos en agenda · ${avisos.length} por avisar${SOLO_VER ? ' (modo solo-ver: no se envía nada)' : ''}`);
  avisos.forEach((a) => console.log(' - ' + a.avisos[0].texto + ' · inicio ' + a.avisos[0].inicio + ' (' + c.horaCL(a.avisos[0].inicio) + ' Chile, solo para este registro)'));
  if (SOLO_VER) return;
  if (!TOKEN) { console.log('Falta el secreto ENVIO_TOKEN: no se envía nada (se reintentará cuando exista).'); return; }

  let fallo = null;
  for (const a of avisos) {
    try {
      let tot = 0;
      // Un dispositivo que sigue a los dos equipos recibe el mismo aviso dos veces, pero con la misma etiqueta: se reemplaza, no se duplica.
      for (const av of a.avisos) tot += (await enviar(av)).enviados;
      console.log(`   ${a.avisos[0].texto} → enviados ${tot}`);
      vistos.add(a.id);
    } catch (e) { fallo = e; console.error('   ' + e.message); break; }
  }
  reg.guardar([...vistos]);
  if (fallo) process.exit(1);
})().catch((e) => { console.error(e); process.exit(1); });
