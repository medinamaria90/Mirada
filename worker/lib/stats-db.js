// Acceso a la base D1 del contador (binding STATS). Tablas (creadas una vez, ver docs/SPEC.md §Estadísticas):
//   counts(day, kind, key, n)  contadores agregados por día: visitas, pantallas y países (nada por persona)
//   sessions(id, seen)         sesiones de pestaña (id al azar, sin datos personales) para «en línea ahora»
//   config(k, v)               huella de la clave del panel y freno de intentos fallidos

import {
  KIND_VISIT, KIND_SCREEN, KIND_COUNTRY, ONLINE_WINDOW_MS, SESSION_KEEP_MS, KEEP_DAYS, CHART_DAYS, CLEANUP_ONE_IN,
  dayKey, lastDays, fillDays, topList,
} from './stats-core.js';

const PASS_KEY = 'clave';
const FAILS_KEY = 'fallos';
export const MAX_FAILS = 8; // intentos fallidos de clave por ventana
export const FAILS_WINDOW_MS = 60 * 60 * 1000;
const DAY_MS = 86400000;

const bump = (db, day, kind, key) => db.prepare(
  'INSERT INTO counts (day, kind, key, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (day, kind, key) DO UPDATE SET n = n + 1',
).bind(day, kind, key);

/** Un aviso: la sesión nueva cuenta una visita y su país; cada pantalla suma la suya; el latido solo dice «sigo aquí». */
export async function recordPing(db, { session, beat, screen }, country, now = Date.now(), random = Math.random) {
  const day = dayKey(now);
  const inserted = await db.prepare('INSERT OR IGNORE INTO sessions (id, seen) VALUES (?1, ?2)').bind(session, now).run();
  const isNew = Boolean(inserted.meta?.changes);
  const batch = [];
  if (isNew) batch.push(bump(db, day, KIND_VISIT, ''), bump(db, day, KIND_COUNTRY, country));
  else batch.push(db.prepare('UPDATE sessions SET seen = ?1 WHERE id = ?2').bind(now, session));
  if (!beat) batch.push(bump(db, day, KIND_SCREEN, screen));
  if (random() * CLEANUP_ONE_IN < 1) {
    batch.push(db.prepare('DELETE FROM sessions WHERE seen < ?1').bind(now - SESSION_KEEP_MS));
    batch.push(db.prepare('DELETE FROM counts WHERE day < ?1').bind(dayKey(now - KEEP_DAYS * DAY_MS)));
  }
  await db.batch(batch);
  return isNew;
}

/** Lo que enseña el panel: visitas de los últimos 14 días, pantallas y países de ese tramo, y en línea ahora. */
export async function readStats(db, now = Date.now()) {
  const since = lastDays(now, CHART_DAYS)[0];
  const top = (kind) => db.prepare('SELECT key, SUM(n) AS n FROM counts WHERE kind = ?1 AND day >= ?2 GROUP BY key').bind(kind, since);
  const [days, screens, countries, online] = await db.batch([
    db.prepare('SELECT day, n FROM counts WHERE kind = ?1 AND day >= ?2').bind(KIND_VISIT, since),
    top(KIND_SCREEN),
    top(KIND_COUNTRY),
    db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE seen >= ?1').bind(now - ONLINE_WINDOW_MS),
  ]);
  return {
    online: Number(online.results?.[0]?.n) || 0,
    days: fillDays(days.results, now),
    screens: topList(screens.results),
    countries: topList(countries.results),
  };
}

export async function getPassHash(db) {
  return (await db.prepare('SELECT v FROM config WHERE k = ?1').bind(PASS_KEY).first('v')) || '';
}

/** Guarda la huella. Con `onlyIfMissing`, solo si aún no hay ninguna (la primera vez gana quien llega antes). */
export async function setPassHash(db, hash, { onlyIfMissing = false } = {}) {
  const sql = onlyIfMissing
    ? 'INSERT OR IGNORE INTO config (k, v) VALUES (?1, ?2)'
    : 'INSERT INTO config (k, v) VALUES (?1, ?2) ON CONFLICT (k) DO UPDATE SET v = excluded.v';
  const r = await db.prepare(sql).bind(PASS_KEY, hash).run();
  return Boolean(r.meta?.changes);
}

/** Freno: ¿quedan intentos en esta ventana? Valor «<fallos>|<inicio de la ventana en ms>». */
export async function tooManyFails(db, now = Date.now()) {
  const v = (await db.prepare('SELECT v FROM config WHERE k = ?1').bind(FAILS_KEY).first('v')) || '';
  const [count, start] = v.split('|').map(Number);
  return now - (start || 0) < FAILS_WINDOW_MS && (count || 0) >= MAX_FAILS;
}

export async function noteFail(db, now = Date.now()) {
  const v = (await db.prepare('SELECT v FROM config WHERE k = ?1').bind(FAILS_KEY).first('v')) || '';
  const [count, start] = v.split('|').map(Number);
  const fresh = !start || now - start >= FAILS_WINDOW_MS;
  const next = fresh ? `1|${now}` : `${(count || 0) + 1}|${start}`;
  await db.prepare('INSERT INTO config (k, v) VALUES (?1, ?2) ON CONFLICT (k) DO UPDATE SET v = excluded.v').bind(FAILS_KEY, next).run();
}
