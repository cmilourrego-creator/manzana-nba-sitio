// Encuesta semanal en el canal de Telegram de Manzana NBA. Rota cada semana:
//   mvp       👑 ¿Quién es tu MVP de la temporada?
//   campeon   🏆 ¿Qué equipo será campeón?
//   anotador  🎯 ¿Quién termina como máximo anotador?
//   defensor  🛡️ ¿Quién es el mejor defensor?
//
// Variables: TELEGRAM_BOT_TOKEN, TELEGRAM_CANAL, TELEGRAM_PRUEBA (ver telegram.js), TIPO (auto | uno de los de arriba)
// Opciones:  --solo-imagen (solo muestra la encuesta, no publica) · --datos carpeta

const c = require('./comun');
const tg = require('./telegram');

const TIPOS = ['mvp', 'campeon', 'anotador', 'defensor'];

function semanaISO(d = new Date()) {
  const t = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  t.setUTCDate(t.getUTCDate() + 4 - (t.getUTCDay() || 7));
  return Math.ceil(((t - Date.UTC(t.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7);
}

const v = (j, k) => (j.stats && j.stats[k] ? Number(j.stats[k].valor) || 0 : 0);
// Jugadores con partidos suficientes (≥ 60 % de los partidos del que más jugó)
function habituales(js) {
  const max = Math.max(1, ...js.map((j) => j.pj || 0));
  return js.filter((j) => (j.pj || 0) >= 0.6 * max && (j.min || 0) >= 20);
}
const linea = (j, ks) => `${j.nombre} (${j.equipo}) · ${ks.map(([k, lab]) => `${v(j, k).toFixed(1)} ${lab}`).join(' ')}`;

async function encuestaDe(tipo) {
  if (tipo === 'campeon') {
    const st = await c.posiciones();
    const eqs = [];
    const visitar = (n) => {
      for (const e of (n && n.standings && n.standings.entries) || []) {
        const s = (k) => Number(((e.stats || []).find((x) => x.name === k) || {}).value);
        if (e.team) eqs.push({ nombre: e.team.displayName || e.team.abbreviation, g: s('wins'), p: s('losses'), pct: s('winPercent') });
      }
      (n && n.children || []).forEach(visitar);
    };
    visitar(st);
    const top = eqs.filter((e) => e.pct >= 0).sort((a, b) => b.pct - a.pct).slice(0, 10);
    return { pregunta: '🏆 ¿Qué equipo será campeón de la NBA esta temporada?', opciones: top.map((e) => `${e.nombre}${e.g >= 0 && e.p >= 0 ? ` (${e.g}-${e.p})` : ''}`) };
  }
  const datos = await c.datosNBA();
  const js = habituales((datos && datos.jugadores) || []);
  if (tipo === 'anotador') {
    const top = js.sort((a, b) => v(b, 'PTS') - v(a, 'PTS')).slice(0, 10);
    return { pregunta: '🎯 ¿Quién terminará como máximo anotador de la temporada?', opciones: top.map((j) => linea(j, [['PTS', 'PTS']])) };
  }
  if (tipo === 'defensor') {
    const nota = (j) => 2.5 * v(j, 'STL') + 2.5 * v(j, 'BLK') + 0.4 * v(j, 'REB');
    const top = js.sort((a, b) => nota(b) - nota(a)).slice(0, 10);
    return { pregunta: '🛡️ ¿Quién es el mejor defensor de la temporada?', opciones: top.map((j) => linea(j, [['STL', 'ROB'], ['BLK', 'BLQ'], ['REB', 'REB']])) };
  }
  const nota = (j) => v(j, 'PTS') + 1.2 * v(j, 'REB') + 1.5 * v(j, 'AST') + 2.5 * v(j, 'STL') + 2.5 * v(j, 'BLK');
  const top = js.sort((a, b) => nota(b) - nota(a)).slice(0, 10);
  return { pregunta: '👑 ¿Quién es tu MVP de la temporada hasta ahora?', opciones: top.map((j) => linea(j, [['PTS', 'PTS'], ['REB', 'REB'], ['AST', 'AST']])) };
}

async function main() {
  const pedido = String(process.env.TIPO || 'auto').toLowerCase();
  const tipo = TIPOS.includes(pedido) ? pedido : TIPOS[(semanaISO() + 2) % TIPOS.length];
  const { pregunta, opciones } = await encuestaDe(tipo);
  console.log(`Encuesta semanal (${tipo}): ${pregunta}\n${opciones.map((o) => '  · ' + o).join('\n')}`);
  if (opciones.length < 2) throw new Error('No hay datos suficientes para la encuesta');
  const anio = new Date().getUTCFullYear();
  await tg.seguro(`encuesta semanal (${tipo})`, () => tg.encuesta(pregunta, opciones), `semanal-${anio}-${semanaISO()}-${tipo}`);
}

if (require.main === module) main().catch((e) => { console.error(e.message || e); process.exit(1); });
module.exports = { encuestaDe, semanaISO };
