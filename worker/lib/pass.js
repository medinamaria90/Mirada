// Clave del panel de estadísticas: se guarda solo su huella (PBKDF2 con SHA-256 y sal aleatoria), nunca la clave.
// Formato: «pbkdf2-sha256$<iteraciones>$<sal base64>$<huella base64>». Las iteraciones van en el propio texto, así que
// se pueden subir más adelante sin romper las huellas ya guardadas. WebCrypto: igual en Cloudflare que en Node.

const SCHEME = 'pbkdf2-sha256';
// Moderado a propósito: el plan gratis de Functions da poco tiempo de CPU por petición. La fuerza la pone la longitud
// mínima de la clave y el freno de intentos fallidos (stats-db.js).
export const ITERATIONS = 20000;
export const MIN_PASS_LENGTH = 10;
export const MAX_PASS_LENGTH = 200;
const SALT_BYTES = 16;
const HASH_BITS = 256;

const toB64 = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes)));
const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const validPass = (p) => typeof p === 'string' && p.length >= MIN_PASS_LENGTH && p.length <= MAX_PASS_LENGTH;

async function derive(pass, salt, iterations) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass), 'PBKDF2', false, ['deriveBits']);
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, HASH_BITS);
}

export async function hashPass(pass, { iterations = ITERATIONS, salt = crypto.getRandomValues(new Uint8Array(SALT_BYTES)) } = {}) {
  return `${SCHEME}$${iterations}$${toB64(salt)}$${toB64(await derive(pass, salt, iterations))}`;
}

/** ¿La clave casa con la huella guardada? Comparación en tiempo constante; una huella mal formada nunca casa. */
export async function verifyPass(pass, stored) {
  const parts = String(stored || '').split('$');
  if (parts.length !== 4 || parts[0] !== SCHEME || typeof pass !== 'string') return false;
  const iterations = Number(parts[1]);
  if (!Number.isInteger(iterations) || iterations < 1) return false;
  let salt;
  let want;
  try {
    salt = fromB64(parts[2]);
    want = fromB64(parts[3]);
  } catch {
    return false; // base64 roto: huella inválida
  }
  const got = new Uint8Array(await derive(pass, salt, iterations));
  if (got.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < got.length; i++) diff |= got[i] ^ want[i];
  return diff === 0;
}
