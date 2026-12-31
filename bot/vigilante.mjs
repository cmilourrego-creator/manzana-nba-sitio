// Vigilante externo de manzanabasket.com (corre en GitHub, fuera de Cloudflare, cada 15 min).
// Revisa: la página abre, el respaldo de ESPN responde y el reloj del servidor (cron de 5 min) sigue andando.
// Avisa a Camilo por Telegram (bot de Sugerencias) solo cuando CAMBIA: «se cayó» y «volvió».
// Si Cloudflare entero está caído, /api/aviso-admin no funciona: entonces usa SUG_BOT_TOKEN + SUG_CHAT_ID
// (secretos opcionales de GitHub). Además, la corrida queda en rojo en GitHub.
// Uso: node bot/vigilante.mjs [--antes=success|failure]   (VIGILANTE_SECO=1 solo imprime, no manda)
const BASE = process.env.VIGILANTE_BASE || 'https://manzanabasket.com';
const antes = (process.argv.find((a) => a.startsWith('--antes=')) || '').slice(8) || 'success';
const UA = { 'User-Agent': 'manzana-nba-vigilante' };
const hora = () => new Date().toLocaleString('es-CL', { timeZone: 'America/Santiago', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

async function pedir(url, op = {}, ms = 20000) {
  const c = new AbortController(); const t = setTimeout(() => c.abort(), ms);
  try { return await fetch(url, { ...op, headers: { ...UA, ...(op.headers || {}) }, signal: c.signal }); } finally { clearTimeout(t); }
}

async function revisar() {
  const fallas = [];
  // 1) La página abre y trae su versión
  try {
    const r = await pedir(`${BASE}/?vigilante=${Date.now()}`);
    const h = await r.text();
    if (!r.ok) fallas.push(`la página responde ${r.status}`);
    else if (!/id="app-ver">v\d+/.test(h)) fallas.push('la página abre incompleta (sin versión)');
  } catch (e) { fallas.push('la página no abre (' + (e.name === 'AbortError' ? 'no responde en 20 s' : 'no se puede conectar') + ')'); }
  // 2) El respaldo de ESPN (servidor) entrega el marcador del día
  try {
    const r = await pedir(`${BASE}/api/espn/s/apis/site/v2/sports/basketball/nba/scoreboard`, { headers: { Origin: BASE } });
    if (!r.ok) fallas.push(`el respaldo de ESPN responde ${r.status}`);
    else { const d = await r.json(); if (!Array.isArray(d.events)) fallas.push('el respaldo de ESPN manda datos raros'); }
  } catch (e) { fallas.push('el respaldo de ESPN no responde'); }
  // 3) El reloj del servidor (cron de 5 min: avisos, guardia y copias guardadas) sigue andando
  if (process.env.ENVIO_TOKEN) {
    try {
      const r = await pedir(`${BASE}/api/push/ultimo`, { method: 'POST', headers: { Authorization: `Bearer ${process.env.ENVIO_TOKEN}` } });
      if (r.ok) {
        const u = (await r.json()).ultimo;
        const min = u && u.t ? (Date.now() - Date.parse(u.t)) / 60000 : Infinity;
        if (min > 50) fallas.push(`el reloj del servidor no corre hace ${Number.isFinite(min) ? Math.round(min) + ' min' : 'mucho'} (avisos, guardia y copias detenidos)`);
      } else if (r.status >= 500) fallas.push(`el servidor responde ${r.status}`);
    } catch (e) { /* si el servidor no responde, ya lo dijeron los puntos 1 y 2 */ }
  }
  return fallas;
}

async function avisar(texto) {
  if (process.env.VIGILANTE_SECO) { console.log('[no se manda]\n' + texto); return 'seco'; }
  try {
    const r = await pedir(`${BASE}/api/aviso-admin`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${process.env.ENVIO_TOKEN}` }, body: JSON.stringify({ texto }) }, 15000);
    if (r.ok) return 'servidor';
  } catch (e) { /* Cloudflare caído: se prueba directo */ }
  const { SUG_BOT_TOKEN: tk, SUG_CHAT_ID: chat } = process.env;
  if (tk && chat) {
    try {
      const r = await pedir(`https://api.telegram.org/bot${tk}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: texto }) }, 15000);
      if (r.ok) return 'directo';
    } catch (e) { /* nada */ }
  }
  return 'sin aviso';
}

// Prueba del aviso directo (sin pasar por Cloudflare): node bot/vigilante.mjs --prueba-directo
if (process.argv.includes('--prueba-directo')) {
  const { SUG_BOT_TOKEN: tk, SUG_CHAT_ID: chat } = process.env;
  if (!tk || !chat) { console.log('⚠️ faltan secretos:', !tk ? 'SUG_BOT_TOKEN' : '', !chat ? 'SUG_CHAT_ID' : ''); process.exit(1); }
  const r = await pedir(`https://api.telegram.org/bot${tk}/sendMessage`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ chat_id: chat, text: `🧪 Prueba del aviso directo (${hora()})\n\nEste mensaje llegó desde GitHub directo por Telegram, sin pasar por Cloudflare. Si Cloudflare entero se cae, el vigilante igual te avisa por aquí.` }) });
  const d = await r.json().catch(() => ({}));
  console.log(r.ok ? '✅ aviso directo enviado' : `⚠️ Telegram respondió ${r.status}: ${d.description || ''}`);
  process.exit(r.ok ? 0 : 1);
}
let fallas = await revisar();
if (fallas.length) {   // se confirma 60 s después, para no avisar por un tropiezo
  await new Promise((ok) => setTimeout(ok, Number(process.env.VIGILANTE_ESPERA ?? 60000)));
  fallas = await revisar();
}
const cayo = fallas.length > 0;
console.log(cayo ? '⚠️ ' + fallas.join(' · ') : '✅ página, respaldo de ESPN y reloj del servidor bien', `(antes: ${antes})`);
if (cayo && antes !== 'failure') console.log('aviso:', await avisar(`🚨 Manzana NBA · vigilante externo (${hora()})\n\n• ${fallas.join('\n• ')}\n\nLo revisa desde GitHub, fuera de Cloudflare. Vuelvo a mirar cada 15 min y te aviso cuando se arregle.`));
if (!cayo && antes === 'failure') console.log('aviso:', await avisar(`✅ Manzana NBA · vigilante externo (${hora()})\n\nLa página volvió a funcionar bien.`));
process.exit(cayo ? 1 : 0);
