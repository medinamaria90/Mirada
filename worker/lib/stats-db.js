// Acceso a la base D1 del contador (binding STATS). Tablas (creadas una vez, ver docs/SPEC.md §Estadísticas):
//   counts(day, kind, key, n)  contadores agregados por día: visitas, pantallas, países y origen web/app (nada por persona)
//   sessions(id, seen)         sesiones de pestaña (id al azar, sin datos personales) para «en línea ahora»

import {
  KIND_VISIT, KIND_SCREEN, KIND_COUNTRY, KIND_ORIGIN, ORIGIN_WEB, ONLINE_WINDOW_MS, SESSION_KEEP_MS, KEEP_DAYS, CHART_DAYS, CLEANUP_ONE_IN,
  dayKey, lastDays, fillDays, topList,
} from './stats-core.js';

const DAY_MS = 86400000;

const bump = (db, day, kind, key) => db.prepare(
  'INSERT INTO counts (day, kind, key, n) VALUES (?1, ?2, ?3, 1) ON CONFLICT (day, kind, key) DO UPDATE SET n = n + 1',
).bind(day, kind, key);

/** Un aviso: la sesión nueva cuenta una visita, su país y su origen (web o app); cada pantalla suma la suya; el latido
 *  solo dice «sigo aquí». */
export async function recordPing(db, { session, beat, screen, origin = ORIGIN_WEB }, country, now = Date.now(), random = Math.random) {
  const day = dayKey(now);
  const inserted = await db.prepare('INSERT OR IGNORE INTO sessions (id, seen) VALUES (?1, ?2)').bind(session, now).run();
  const isNew = Boolean(inserted.meta?.changes);
  const batch = [];
  if (isNew) batch.push(bump(db, day, KIND_VISIT, ''), bump(db, day, KIND_COUNTRY, country), bump(db, day, KIND_ORIGIN, origin));
  else batch.push(db.prepare('UPDATE sessions SET seen = ?1 WHERE id = ?2').bind(now, session));
  if (!beat) batch.push(bump(db, day, KIND_SCREEN, screen));
  if (random() * CLEANUP_ONE_IN < 1) {
    batch.push(db.prepare('DELETE FROM sessions WHERE seen < ?1').bind(now - SESSION_KEEP_MS));
    batch.push(db.prepare('DELETE FROM counts WHERE day < ?1').bind(dayKey(now - KEEP_DAYS * DAY_MS)));
  }
  await db.batch(batch);
  return isNew;
}

/** Lo que enseña el panel: visitas de los últimos 14 días, pantallas, países y origen (web/app) de ese tramo, y en
 *  línea ahora. */
export async function readStats(db, now = Date.now()) {
  const since = lastDays(now, CHART_DAYS)[0];
  const top = (kind) => db.prepare('SELECT key, SUM(n) AS n FROM counts WHERE kind = ?1 AND day >= ?2 GROUP BY key').bind(kind, since);
  const [days, screens, countries, origins, online] = await db.batch([
    db.prepare('SELECT day, n FROM counts WHERE kind = ?1 AND day >= ?2').bind(KIND_VISIT, since),
    top(KIND_SCREEN),
    top(KIND_COUNTRY),
    top(KIND_ORIGIN),
    db.prepare('SELECT COUNT(*) AS n FROM sessions WHERE seen >= ?1').bind(now - ONLINE_WINDOW_MS),
  ]);
  return {
    online: Number(online.results?.[0]?.n) || 0,
    days: fillDays(days.results, now),
    screens: topList(screens.results),
    countries: topList(countries.results),
    origins: topList(origins.results),
  };
}
