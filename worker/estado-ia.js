// v275: «Estado con IA»: Camilo le pregunta al bot de Sugerencias (solo su chat) cómo está la página y Claude responde
// con los mismos datos de la guardia. SOLO LEE: no publica, no cambia nada, no toca los bots.
//  - POST /api/estado-bot: lo llama Telegram (webhook) con la cabecera secreta X-Telegram-Bot-Api-Secret-Token.
//    Se ignora todo lo que no venga del chat SUG_CHAT_ID.
//  - POST /api/estado-bot/conectar (Bearer ENVIO_TOKEN): registra el webhook en Telegram (una vez).
// Secretos de Cloudflare (nunca en el código): ANTHROPIC_API_KEY, SUG_BOT_TOKEN, SUG_CHAT_ID, ENVIO_TOKEN.
// Modelo: Claude Haiku 5.5 con esfuerzo bajo (rápido y barato; para revisar el estado alcanza).
// Topes: 40 preguntas al día y 6 vueltas de herramientas por pregunta. Anthropic guarda las preguntas 30 días.
import Anthropic from '@anthropic-ai/sdk';
import { betaTool } from '@anthropic-ai/sdk/helpers/beta/json-schema';
import { chequeos, datosDia, errores24, diaCL, contarAvisos, usoPlan } from './visitas.js';
import { guardarRespuesta } from './sugerencias.js';

const SITIO = 'https://manzanabasket.com';
const DATOS = 'https://raw.githubusercontent.com/cmilourrego-creator/manzana-nba-datos/main/';
const MODELO = 'claude-haiku-5-5';
const TOPE_DIA = 40;

const SISTEMA = `Eres el asistente interno de Manzana NBA (manzanabasket.com), un sitio de estadísticas NBA en español.
Solo hablas con Camilo, el dueño, por Telegram desde el celular. Tu trabajo: decirle cómo está la página y qué conviene hacer.
Reglas:
- Responde en español, corto y claro: 2 a 6 líneas. Sin tablas ni markdown pesado (Telegram en texto simple). Puedes usar ✅ ⚠️ 🚨.
- Antes de cada respuesta con números, horas o estado, llama en ESTE turno la herramienta que corresponda, aunque ya lo hayas
  dicho antes en la conversación: lo anterior puede estar viejo. Nunca des números ni horas sin haberlos mirado ahora.
  No inventes números; si una herramienta falla, dilo.
- Solo puedes mirar. No puedes publicar, cambiar archivos, reiniciar bots ni enviar mensajes a nadie. Si algo hay que arreglar,
  di qué revisar y que Claude Code lo hace con su sí.
- Errores «sin conexión / sin internet» en pocas visitas suelen ser la señal del teléfono de la persona, no una falla del sitio.
- «red: ESPN por respaldo» y «red: ESPN lento, respaldo» NO son fallas: el teléfono de esa persona no llegó a ESPN (o ESPN tardó)
  y la página usó el respaldo de manzanabasket.com, así que la persona vio todo bien. Muchos seguidos = problema de red de
  ese país (el país va al final, por ejemplo «· MX»), no del sitio. Cuéntalos como «personas rescatadas por el respaldo», con ✅, nunca con ⚠️.
- «red: ESPN caído, copia guardada»: ESPN no responde ni al servidor; la gente ve datos guardados de hace un rato.
- «no cargó: …» sí es alguien que vio un error en esa sección. Mira las horas: si bajaron en las últimas horas, ya se resolvió.
- La guardia ignora los «red:» (son rescates); si tiene un problema abierto, dilo tal cual.
- La guardia revisa cada 10 min; la VM sube los datos de NBA.com ~06:00 de Chile; el bot de lesiones traduce reportes de ESPN.
- Nada de apuestas, picks ni Over/Under.
- Horas en hora de Chile.`;

const json = (x) => JSON.stringify(x);
const leer = async (env, k) => { try { return JSON.parse((await env.AVISOS.get(k)) || 'null'); } catch (e) { return null; } };
async function getJson(f, url, ms = 10000) { const r = await f(url, { signal: AbortSignal.timeout(ms) }); if (!r.ok) throw new Error('respondió ' + r.status); return r.json(); }
const horaChile = (ms) => new Date(ms).toLocaleString('es-CL', { timeZone: 'America/Santiago', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

// Herramientas: todas de solo lectura
export function herramientas(env, ahora = Date.now(), f = fetch) {
  return [
    betaTool({
      name: 'revisar_pagina',
      description: 'Revisa ahora la página y sus fuentes: versión publicada, ESPN (marcadores), datos de NBA.com, lesiones, revisor de avisos y errores repetidos de la última hora. Devuelve cada punto como null (bien) o el texto del problema, más el estado de la guardia.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      run: async () => {
        const out = { hora: horaChile(ahora) };
        try { const h = await (await env.ASSETS.fetch(new Request(SITIO + '/'))).text(); out.version = (/id="app-ver">(v\d+)/.exec(h) || [])[1] || null; } catch (e) { out.version = 'no se pudo leer'; }
        out.chequeos = await chequeos(env, ahora, f, true);
        const g = await leer(env, 'cfg:guardia');
        out.guardia = g ? { revisada: g.t ? horaChile(Date.parse(g.t)) : null, problemas_abiertos: Object.values(g.p || {}).map((x) => ({ texto: x.txt, desde: horaChile(x.desde), avisado: x.avisado })) } : null;
        return json(out);
      },
    }),
    betaTool({
      name: 'visitas',
      description: 'Visitas de la página de un día (hora de Chile): personas, visitas, nuevas, celular, app, países, secciones más usadas y errores del día.',
      inputSchema: { type: 'object', properties: { dia: { type: 'string', description: '«hoy», «ayer» o una fecha AAAA-MM-DD' } }, required: ['dia'], additionalProperties: false },
      run: async ({ dia }) => {
        const d = dia === 'ayer' ? diaCL(ahora - 864e5) : /^\d{4}-\d{2}-\d{2}$/.test(dia || '') ? dia : diaCL(ahora);
        return json(await datosDia(env, d));
      },
    }),
    betaTool({
      name: 'errores_24h',
      description: 'Errores de la página en las últimas 24 horas, por hora de Chile (hora, mensaje, cuántas veces), más el total por mensaje. «reporte de usuario · sección» es alguien que tocó «Reportar un error». Los «red:» son rescates del respaldo, no fallas.',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      run: async () => {
        const total = await errores24(env, ahora);
        let porHora = [];
        try {
          const desde = diaCL(ahora - 864e5) + ' ' + String(new Date(ahora - 864e5).toLocaleString('en-US', { timeZone: 'America/Santiago', hour: '2-digit', hourCycle: 'h23' })).padStart(2, '0');
          porHora = (await env.VOTOS.prepare('SELECT hora, msg, SUM(n) AS n FROM errores WHERE hora >= ? GROUP BY hora, msg ORDER BY hora DESC LIMIT 60').bind(desde).all()).results;
        } catch (e) { /* solo el total */ }
        return json({ total, por_hora: porHora });
      },
    }),
    betaTool({
      name: 'datos_y_bots',
      description: 'Uso del plan gratis de Cloudflare (base de datos en MB de 500; pedidos y escrituras del día estimados, de 100.000) y cuándo se actualizaron los datos que usan la página y los bots: datos_nba.json (VM, NBA.com), lesiones.json (bot traductor), «Sin él», el último revisor de avisos y cuántos teléfonos tienen avisos de equipos activados (con los equipos más seguidos).',
      inputSchema: { type: 'object', properties: {}, additionalProperties: false },
      run: async () => {
        const out = {};
        const hace = (t) => { const ms = Date.parse(t); return Number.isFinite(ms) ? `${horaChile(ms)} (hace ${Math.round((ahora - ms) / 36e5)} h)` : null; };
        try { const d = await getJson(f, DATOS + 'datos_nba.json'); out.datos_nba = { actualizado: hace(String(d.actualizado).replace(/\+00:00$/, 'Z')), jugadores: (d.jugadores || []).length }; } catch (e) { out.datos_nba = 'no se pudo leer: ' + e.message; }
        try { const l = await getJson(f, DATOS + 'lesiones.json'); out.lesiones = { generado: hace(l.generado) }; } catch (e) { out.lesiones = 'no se pudo leer: ' + e.message; }
        const s = await leer(env, 'sinel'); out.sin_el = s ? { generado: s.generado ? hace(s.generado) : null, jugadores: Object.keys(s.j || {}).length, partidos: s.partidos } : 'sin datos';
        const u = await leer(env, 'cfg:ultimo'); out.revisor_avisos = u ? { hora: hace(u.t), errores: u.errores || [] } : 'sin datos';
        try { out.avisos_de_equipos = await contarAvisos(env); } catch (e) { out.avisos_de_equipos = 'no se pudo contar'; }
        // v290: uso del plan gratis de Cloudflare (base exacta; pedidos y escrituras estimados con las visitas de ayer; avisa desde 50 %)
        try { out.plan_gratis_cloudflare = await usoPlan(env, ahora); } catch (e) { out.plan_gratis_cloudflare = 'no se pudo leer'; }
        return json(out);
      },
    }),
  ];
}

// Una pregunta → una respuesta (texto para Telegram)
export async function responder(env, pregunta, historial = [], ahora = Date.now(), f = fetch, cliente = null) {
  const client = cliente || new Anthropic({ apiKey: env.ANTHROPIC_API_KEY });
  // v289: se cuenta si miró datos; si respondió con números u horas sin mirar nada, se le pide una vez que revise
  let usadas = 0;
  const tools = herramientas(env, ahora, f).map((t) => ({ ...t, run: async (x) => { usadas++; return t.run(x); } }));
  const pedir = (msgs) => client.beta.messages.toolRunner({
    model: MODELO,
    max_tokens: 2000,
    max_iterations: 6,
    output_config: { effort: 'low' },
    system: SISTEMA,
    tools,
    messages: msgs,
  });
  const msgs = [...historial, { role: 'user', content: `[${horaChile(ahora)}] ${pregunta}` }];
  let final = await pedir(msgs);
  const txt0 = (final.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n');
  if (!usadas && final.stop_reason !== 'refusal' && /\d/.test(txt0)) {
    final = await pedir([...msgs, { role: 'assistant', content: final.content }, { role: 'user', content: 'Respondiste sin mirar los datos. Revisa ahora con las herramientas y responde de nuevo, solo con lo que veas.' }]);
  }
  if (final.stop_reason === 'refusal') return { texto: 'No pude responder eso. Prueba con otra pregunta sobre el estado de la página.', uso: final.usage };
  const texto = (final.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
  return { texto: texto || 'No obtuve respuesta. Intenta de nuevo.', uso: final.usage };
}

async function secreto(env) {
  const b = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('estado-bot:' + env.ENVIO_TOKEN)));
  return [...b].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 48);
}
async function iguales(a, b) {
  const h = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s))));
  const [x, y] = [await h(a), await h(b)]; let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0;
}
const tg = (env, metodo, cuerpo, f = fetch) => f(`https://api.telegram.org/bot${env.SUG_BOT_TOKEN}/${metodo}`, {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo), signal: AbortSignal.timeout(10000),
});
const ok = () => new Response('ok');

export async function manejarEstadoBot(request, env, ctx, ahora = Date.now(), f = fetch) {
  const url = new URL(request.url);
  if (request.method !== 'POST') return new Response(null, { status: 405 });
  if (!env.ENVIO_TOKEN || !env.SUG_BOT_TOKEN || !env.SUG_CHAT_ID) return new Response(null, { status: 503 });
  if (url.pathname === '/api/estado-bot/conectar') {
    const tok = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
    if (!tok || !(await iguales(tok, env.ENVIO_TOKEN))) return new Response('{"ok":false}', { status: 401 });
    const r = await tg(env, 'setWebhook', { url: SITIO + '/api/estado-bot', secret_token: await secreto(env), allowed_updates: ['message', 'callback_query'], drop_pending_updates: true }, f);
    return new Response(JSON.stringify({ ok: r.ok, telegram: await r.json().catch(() => null), ia: !!env.ANTHROPIC_API_KEY }), { headers: { 'Content-Type': 'application/json' } });
  }
  if (url.pathname !== '/api/estado-bot') return new Response(null, { status: 404 });
  const sec = request.headers.get('x-telegram-bot-api-secret-token') || '';
  if (!sec || !(await iguales(sec, await secreto(env)))) return new Response(null, { status: 401 });
  let up; try { up = await request.json(); } catch (e) { return ok(); }
  // v298: botón «↩️ Responder» de una sugerencia: el bot pide la respuesta con un mensaje «responder» (force_reply) que lleva el #código
  const cq = up && up.callback_query;
  if (cq) {
    if (String(cq.message && cq.message.chat && cq.message.chat.id) !== String(env.SUG_CHAT_ID)) return ok();
    await tg(env, 'answerCallbackQuery', { callback_query_id: cq.id }, f).catch(() => null);
    const cod = (String(cq.data || '').match(/^rp:([A-HJ-NP-Z2-9]{4})$/) || [])[1];
    if (cod) await tg(env, 'sendMessage', { chat_id: env.SUG_CHAT_ID, text: `✍️ Escribe aquí tu respuesta a #${cod}. La persona la verá en Manzana NBA.`, reply_to_message_id: cq.message.message_id,
      reply_markup: { force_reply: true, input_field_placeholder: `Tu respuesta a #${cod}` } }, f).catch(() => null);
    return ok();
  }
  const m = up && up.message;
  // Solo el chat de Camilo; cualquier otro se ignora en silencio
  if (!m || String(m.chat && m.chat.id) !== String(env.SUG_CHAT_ID) || typeof m.text !== 'string') return ok();
  const texto = m.text.trim().slice(0, 600);
  const enviar = (t) => tg(env, 'sendMessage', { chat_id: env.SUG_CHAT_ID, text: t.slice(0, 3900), disable_web_page_preview: true, reply_to_message_id: m.message_id }, f).catch(() => null);
  // v296: respuesta a una sugerencia: Camilo responde (en Telegram) al mensaje de la sugerencia y la persona la ve en la página
  const rt = m.reply_to_message;
  // También sirve escribir «#AJ7K tu respuesta» sin responder a ningún mensaje
  const conCod = m.text.trim().match(/^#([A-HJ-NP-Z2-9]{4})\b[\s:,.-]*([\s\S]*)$/i);
  if (conCod || (rt && (rt.text || rt.caption) && !texto.startsWith('/'))) {
    const g = await (conCod ? guardarRespuesta(env, null, '#' + conCod[1].toUpperCase(), conCod[2], ahora) : guardarRespuesta(env, rt.message_id, rt.text || rt.caption, m.text.trim(), ahora)).catch(() => ({ ok: false, motivo: 'error' }));
    if (conCod && !g.ok && g.motivo === 'no-es') { await enviar(`No encontré la sugerencia #${conCod[1].toUpperCase()}. Revisa el código (son 4 letras o números).`); return ok(); }
    if (g.ok) { await enviar(`✅ Respuesta guardada para #${g.cod}${g.habia ? ' (reemplaza la anterior)' : ''}. La verá la próxima vez que abra Manzana NBA en ese teléfono; te aviso cuando la vea.`); return ok(); }
    if (g.motivo === 'antigua') { await enviar('Esa sugerencia no tiene el código ↩️ (llegó antes de poder responder desde aquí). Si dejó contacto, escríbele directo.'); return ok(); }
    if (g.motivo === 'corta') { await enviar('La respuesta quedó muy corta. Escríbela de nuevo respondiendo al mensaje de la sugerencia.'); return ok(); }
    if (g.motivo === 'error' || g.motivo === 'sin-base') { await enviar('No pude guardar la respuesta ahora. Intenta de nuevo en un rato.'); return ok(); }
    // 'no-es': respondió a otro mensaje (un resumen, por ejemplo): sigue como pregunta normal
  }
  if (/^\/(start|ayuda|help)\b/i.test(texto)) { await enviar('Pregúntame por la página: «¿cómo está todo?», «¿cuántas visitas van hoy?», «¿hubo errores?», «¿se actualizaron los datos?». Solo miro, no cambio nada.'); return ok(); }
  if (texto.startsWith('/')) return ok();
  const trabajo = (async () => {
    if (!env.ANTHROPIC_API_KEY) { await enviar('Falta la clave de Anthropic en Cloudflare (ANTHROPIC_API_KEY).'); return; }
    const kN = 'ia:n:' + diaCL(ahora), n = Number((await env.AVISOS.get(kN)) || 0);
    if (n >= TOPE_DIA) { await enviar(`Llegué al tope de ${TOPE_DIA} preguntas de hoy. Mañana sigo.`); return; }
    await env.AVISOS.put(kN, String(n + 1), { expirationTtl: 2 * 86400 });
    tg(env, 'sendChatAction', { chat_id: env.SUG_CHAT_ID, action: 'typing' }, f).catch(() => null);
    // Memoria corta: las últimas 3 preguntas y respuestas (solo texto), por 1 hora
    const hist = (await leer(env, 'ia:hist')) || [];
    try {
      const r = await responder(env, texto, hist.flatMap((x) => [{ role: 'user', content: x.p }, { role: 'assistant', content: x.r }]), ahora, f);
      await enviar(r.texto);
      await env.AVISOS.put('ia:hist', JSON.stringify([...hist, { p: texto, r: r.texto }].slice(-3)), { expirationTtl: 3600 });
    } catch (e) {
      await enviar('No pude revisar ahora (' + String((e && e.status) || (e && e.message) || e).slice(0, 80) + '). Intenta en un rato.');
    }
  })();
  if (ctx && ctx.waitUntil) ctx.waitUntil(trabajo); else await trabajo;
  return ok();
}
