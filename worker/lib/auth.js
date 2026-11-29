// Clave del panel, «confianza en el primer uso»: si aún no hay huella guardada, la primera clave válida que llega se
// queda como la buena (la elige María al abrir sus estadísticas). Después, cada lectura la exige.

import { hashPass, verifyPass, validPass } from './pass.js';
import { getPassHash, setPassHash, tooManyFails, noteFail } from './stats-db.js';

/** → { ok: true, created } o { ok: false, status, body } listo para responder. */
export async function checkPass(db, pass, now = Date.now()) {
  if (await tooManyFails(db, now)) return { ok: false, status: 429, body: { error: 'espera' } };
  const stored = await getPassHash(db);
  if (!stored) {
    if (!validPass(pass)) return { ok: false, status: 401, body: { setup: true } };
    if (await setPassHash(db, await hashPass(pass), { onlyIfMissing: true })) return { ok: true, created: true };
    return checkPass(db, pass, now); // otra petición la guardó a la vez: se comprueba contra esa
  }
  if (typeof pass === 'string' && pass && await verifyPass(pass, stored)) return { ok: true, created: false };
  if (pass) await noteFail(db, now);
  return { ok: false, status: 401, body: { setup: false } };
}

/** Cuerpo JSON de la petición, o {} si no lo es (se aceptan text/plain de sendBeacon y application/json). */
export async function readBody(request, maxBytes = 1024) {
  try {
    const text = await request.text();
    return text.length <= maxBytes ? JSON.parse(text) || {} : {};
  } catch {
    return {}; // cuerpo vacío o no JSON: se trata como sin datos
  }
}
