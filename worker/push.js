// Envío de avisos web push desde el Worker (sin librerías): cifrado RFC 8291 (aes128gcm) y firma VAPID RFC 8292.
// La llave privada VAPID vive solo como secreto de Cloudflare (VAPID_PRIVADA, JWK en JSON). Nunca en el repositorio.
export const VAPID_PUBLICA = 'BM0Yy0HbzaP8ooDvphew1-pG2eCXVu8cdaUd6aZ43XsK8DRblx_enbJLmo6VNmpcQZa-0zD-asDT2I-DG5HmtE8';
const SUJETO = 'https://manzanabasket.com';
const enc = new TextEncoder();
export const b64uA = (b64u) => { const p = '='.repeat((4 - b64u.length % 4) % 4); return Uint8Array.from(atob((b64u + p).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)); };
export const aB64u = (u8) => { let s = ''; for (const b of u8) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unir = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };

async function hkdf(sal, ikm, info, largo) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: sal, info }, k, largo * 8));
}

// Cuerpo cifrado para un navegador. «fijos» solo se usa en pruebas (llave efímera y sal conocidas).
export async function cifrar(texto, p256dh, auth, fijos) {
  const ua = b64uA(p256dh), authS = b64uA(auth);
  const par = fijos ? null : await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  let priv, asPub;
  if (fijos) { priv = fijos.priv; asPub = fijos.pub; } else { priv = par.privateKey; asPub = new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)); }
  const uaKey = await crypto.subtle.importKey('raw', ua, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const compartido = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, priv, 256));
  const ikm = await hkdf(authS, compartido, unir(enc.encode('WebPush: info\0'), ua, asPub), 32);
  const sal = fijos ? fijos.sal : crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(sal, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(sal, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const clave = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const cifrado = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, clave, unir(enc.encode(texto), new Uint8Array([2]))));
  return unir(sal, new Uint8Array([0, 0, 16, 0, asPub.length]), asPub, cifrado);   // tamaño de bloque 4096
}

let firmaMem = null;
async function claveVapid(env) {
  if (firmaMem && firmaMem.src === env.VAPID_PRIVADA) return firmaMem.k;
  const k = await crypto.subtle.importKey('jwk', JSON.parse(env.VAPID_PRIVADA), { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  firmaMem = { src: env.VAPID_PRIVADA, k }; return k;
}
export async function cabeceraVapid(env, endpoint) {
  const aud = new URL(endpoint).origin;
  const cab = aB64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const cuerpo = aB64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUJETO })));
  const firma = new Uint8Array(await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, await claveVapid(env), enc.encode(cab + '.' + cuerpo)));
  return `vapid t=${cab}.${cuerpo}.${aB64u(firma)}, k=${VAPID_PUBLICA}`;
}

// Envía un aviso a una suscripción. Devuelve 'ok' | 'muerta' (404/410: hay que borrarla) | 'fallo'
export async function enviarUno(env, sub, payload, fetchFn = fetch) {
  try {
    const cuerpo = await cifrar(JSON.stringify(payload), sub.keys.p256dh, sub.keys.auth);
    const r = await fetchFn(sub.endpoint, {
      method: 'POST',
      headers: { 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '3600', Urgency: 'high', Authorization: await cabeceraVapid(env, sub.endpoint) },
      body: cuerpo, signal: AbortSignal.timeout(8000),
    });
    if (r.status === 404 || r.status === 410) return 'muerta';
    return r.ok ? 'ok' : 'fallo';
  } catch (e) { return 'fallo'; }
}
