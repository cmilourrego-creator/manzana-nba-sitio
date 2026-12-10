// Publicación en el canal de Telegram de Manzana NBA (t.me/manzana_nba_reportinjury) con la Bot API.
//
// Variables:
//   TELEGRAM_BOT_TOKEN   token del bot (@BotFather). El bot debe ser administrador del canal con permiso «Publicar mensajes».
//   TELEGRAM_CANAL       canal destino (por defecto @manzana_nba_reportinjury).
//   TELEGRAM_PRUEBA      chat de pruebas (tu chat privado con el bot, o un canal de prueba): si está, se publica ahí
//                        en vez del canal, y además funciona en modo «borrador».
//   TELEGRAM_GRUPO       grupo de la comunidad (por defecto @manzana_nba_comunidad): pronósticos antes de los partidos
//                        y conversación después. El bot debe ser administrador del grupo. Si falla, no tumba el job.
//   TELEGRAM_API         solo para pruebas locales (servidor falso); por defecto https://api.telegram.org
//
// Sin token no se publica nada en Telegram y los bots de X siguen igual.

const fs = require('fs');
const path = require('path');
const c = require('./comun');

const TOKEN = process.env.TELEGRAM_BOT_TOKEN || '';
const PRUEBA = process.env.TELEGRAM_PRUEBA || '';
const CANAL = PRUEBA || process.env.TELEGRAM_CANAL || '@manzana_nba_reportinjury';
const GRUPO = PRUEBA || process.env.TELEGRAM_GRUPO || '@manzana_nba_comunidad';
const API = (process.env.TELEGRAM_API || 'https://api.telegram.org').replace(/\/$/, '');
const ENLACE = 't.me/manzana_nba_reportinjury';

const escH = (s) => String(s ?? '').replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
// Recorta respetando caracteres (no parte emojis) y añade «…»
const corta = (s, n) => { const a = Array.from(String(s)); return a.length <= n ? a.join('') : a.slice(0, n - 1).join('') + '…'; };

// ¿Toca publicar en Telegram? (no con --solo-imagen; en modo borrador solo si hay chat de prueba)
function activo() {
  if (c.SOLO_IMAGEN || c.CHEQUEAR) return false;
  if (!TOKEN) { console.log('Telegram: sin TELEGRAM_BOT_TOKEN, no se publica en el canal.'); return false; }
  if (c.MODO === 'borrador' && !PRUEBA) { console.log('Telegram: modo borrador sin TELEGRAM_PRUEBA, no se publica en el canal.'); return false; }
  return true;
}

// Llamada a la Bot API con reintentos (429 respeta retry_after; 5xx y fallas de red reintentan)
async function api(metodo, campos, archivos = [], intentos = 5) {
  for (let i = 1; ; i++) {
    let r, j;
    try {
      let body, headers;
      if (archivos.length) {
        body = new FormData();
        for (const [k, v] of Object.entries(campos)) if (v !== undefined) body.append(k, typeof v === 'object' ? JSON.stringify(v) : String(v));
        for (const { campo, archivo } of archivos) body.append(campo, new Blob([fs.readFileSync(archivo)], { type: 'image/png' }), path.basename(archivo));
      } else {
        body = JSON.stringify(campos);
        headers = { 'Content-Type': 'application/json' };
      }
      r = await fetch(`${API}/bot${TOKEN}/${metodo}`, { method: 'POST', body, headers });
      j = await r.json().catch(() => ({}));
    } catch (e) {
      if (i >= intentos) throw new Error(`Telegram ${metodo} sin respuesta: ${e.message}`);
      console.warn(`Telegram sin respuesta (intento ${i}): ${e.message}`); await espera(4000 * i); continue;
    }
    if (j.ok) return j.result;
    const ra = j.parameters && j.parameters.retry_after;
    if ((r.status === 429 || r.status >= 500) && i < intentos) {
      const ms = ra ? (Math.min(ra, 120) + 1) * 1000 : 5000 * i;
      console.warn(`Telegram ${metodo} → ${r.status}, reintento en ${Math.round(ms / 1000)} s`); await espera(ms); continue;
    }
    throw new Error(`Telegram ${metodo} → ${r.status}: ${j.description || 'error'}`);
  }
}
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

// Imágenes con texto: 1 → foto; 2 a 10 → álbum (el texto va en la primera). Más de 10 se parten en álbumes.
async function fotos(imagenes, texto, { silencio = false } = {}) {
  const cap = corta(texto || '', 1024);
  if (!imagenes.length) return texto ? mensaje(texto, { silencio }) : null;
  if (imagenes.length === 1) {
    return api('sendPhoto', { chat_id: CANAL, caption: cap, parse_mode: 'HTML', disable_notification: silencio }, [{ campo: 'photo', archivo: imagenes[0] }]);
  }
  for (let i = 0; i < imagenes.length; i += 10) {
    const grupo = imagenes.slice(i, i + 10);
    if (grupo.length === 1) { await api('sendPhoto', { chat_id: CANAL, disable_notification: true }, [{ campo: 'photo', archivo: grupo[0] }]); continue; }
    const media = grupo.map((_, k) => ({ type: 'photo', media: `attach://f${k}`, ...(i === 0 && k === 0 && cap ? { caption: cap, parse_mode: 'HTML' } : {}) }));
    await api('sendMediaGroup', { chat_id: CANAL, media, disable_notification: silencio || i > 0 }, grupo.map((a, k) => ({ campo: `f${k}`, archivo: a })));
  }
  return null;
}

function mensaje(texto, { silencio = false, chat = CANAL } = {}) {
  return api('sendMessage', { chat_id: chat, text: corta(texto, 4096), parse_mode: 'HTML', disable_notification: silencio, link_preview_options: { is_disabled: true } });
}

// Encuesta (en canales siempre es anónima). Telegram admite de 2 a 10 opciones de hasta 100 caracteres.
// En un grupo puede ser pública (anonima: false): se ve quién votó qué y eso genera conversación.
async function encuesta(pregunta, opciones, { silencio = false, multiple = false, chat = CANAL, anonima = true } = {}) {
  const ops = [...new Set(opciones.map((o) => corta(o, 100)))].slice(0, 10);
  if (ops.length < 2) { console.log(`Telegram: encuesta «${pregunta}» sin opciones suficientes, se omite.`); return null; }
  return api('sendPoll', {
    chat_id: chat, question: corta(pregunta, 300), options: ops.map((text) => ({ text })),
    is_anonymous: anonima, allows_multiple_answers: multiple, disable_notification: silencio,
  });
}

// Registro de lo ya publicado (carpeta estado/telegram, que el workflow guarda en la caché de Actions):
// así, si X falla y el workflow reintenta, Telegram no se repite.
const ESTADO = path.join(process.cwd(), 'estado', 'telegram');
const archivoClave = (clave) => path.join(ESTADO, `${CANAL}-${clave}`.replace(/[^\w-]+/g, '_'));
const yaPublicado = (clave) => !!clave && fs.existsSync(archivoClave(clave));
function marcarPublicado(clave) {
  if (!clave) return;
  fs.mkdirSync(ESTADO, { recursive: true });
  fs.writeFileSync(archivoClave(clave), new Date().toISOString());
}

// Ejecuta la publicación en Telegram sin tumbar lo ya publicado en X: si falla, el job queda en rojo al final
async function seguro(nombre, fn, clave) {
  if (!activo()) return;
  if (process.env.TELEGRAM_REPETIR !== '1' && yaPublicado(clave)) { console.log(`Telegram: ${nombre} ya estaba publicado (${clave}).`); return; }
  try {
    await fn();
    marcarPublicado(clave);
    console.log(`Telegram: ${nombre} publicado en ${CANAL}.`);
  } catch (e) {
    console.error(`Telegram: no pude publicar ${nombre}: ${e.message}`);
    process.exitCode = 1;
  }
}

// Publicación en el grupo de la comunidad: opcional, si falla (p. ej. el bot no es admin) solo avisa en el registro
async function enGrupo(nombre, fn, clave) {
  if (!activo()) return;
  const k = `grupo-${clave}`;
  if (process.env.TELEGRAM_REPETIR !== '1' && yaPublicado(k)) { console.log(`Telegram: ${nombre} ya estaba en el grupo (${k}).`); return; }
  try {
    await fn(GRUPO);
    marcarPublicado(k);
    console.log(`Telegram: ${nombre} publicado en el grupo ${GRUPO}.`);
  } catch (e) {
    console.warn(`Telegram: no pude publicar ${nombre} en el grupo ${GRUPO} (¿el bot es administrador?): ${e.message}`);
  }
}

// Usuario del bot (getMe): los posts invitan a usar sus comandos (/totales, /destacados, comparar jugadores)
let _usuario;
async function usuarioBot() {
  if (_usuario === undefined) _usuario = await api('getMe', {}).then((r) => r.username || '').catch(() => '');
  return _usuario;
}
async function invitacionBot() {
  const u = await usuarioBot();
  return u ? `\n🤖 Pregúntale al bot: /jugador, /totales, /destacados y /lesiones → @${u}` : '';
}

// ¿Está configurado el bot? (para mencionar las encuestas en X solo si existen)
const configurado = () => !!TOKEN;

module.exports = { activo, configurado, usuarioBot, invitacionBot, api, fotos, mensaje, encuesta, seguro, enGrupo, yaPublicado, escH, corta, CANAL, GRUPO, ENLACE };
