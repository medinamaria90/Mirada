// Contador propio (worker/): validación de avisos, agregados en D1 (sobre SQLite), «en línea ahora» y limpieza.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  parsePing, cleanCountry, dayKey, lastDays, fillDays, topList, ONLINE_WINDOW_MS, SESSION_KEEP_MS, CHART_DAYS,
} from '../worker/lib/stats-core.js';
import { recordPing, readStats } from '../worker/lib/stats-db.js';
import { SCHEMA_SQL } from '../worker/lib/schema.js';
import { SCREEN_LABELS } from '../app/js/stats-screens.js';
import { fakeD1 } from './lib/d1-sqlite.js';

const S1 = 'abcdefghij0123456789';
const S2 = 'zyxwvutsrq9876543210';
const NOON = Date.UTC(2026, 10, 28, 12); // 28/11/2026, 13:00 en Madrid
const never = () => 0.99; // sin limpieza
const always = () => 0;

test('aviso: solo sesiones al azar válidas y pantallas conocidas; nada de ids ni textos libres', () => {
  assert.deepEqual(parsePing({ s: S1, t: 'v', p: 'stage' }), { session: S1, beat: false, screen: 'stage', origin: 'web' });
  assert.deepEqual(parsePing({ s: S1, t: 'b' }), { session: S1, beat: true, screen: '', origin: 'web' });
  assert.equal(parsePing({ s: S1, t: 'v', p: 'home', o: 'app' }).origin, 'app');
  assert.equal(parsePing({ s: S1, t: 'b', o: '<script>' }).origin, 'web', 'origen raro → web');
  for (const bad of [null, 'x', {}, { s: 'corta', t: 'b' }, { s: S1, t: 'v', p: 'etapa-velazquez' }, { s: S1, t: 'v', p: 'toString' },
    { s: S1, t: 'x' }, { s: `${S1}<script>`, t: 'b' }, { s: S1.toUpperCase(), t: 'b' }]) assert.equal(parsePing(bad), null, JSON.stringify(bad));
});

test('país: dos letras de Cloudflare; Tor o desconocido → XX', () => {
  assert.equal(cleanCountry('ES'), 'ES');
  for (const c of [undefined, '', 'T1', 'es', 'ESP', '1A']) assert.equal(cleanCountry(c), 'XX');
});

test('día en hora de España y 14 días seguidos con ceros', () => {
  assert.equal(dayKey(Date.UTC(2026, 10, 27, 23, 30)), '2026-11-28'); // 00:30 en Madrid
  assert.equal(dayKey(Date.UTC(2026, 6, 31, 22, 30)), '2026-08-01'); // verano: UTC+2
  const days = lastDays(NOON);
  assert.equal(days.length, CHART_DAYS);
  assert.equal(days.at(-1), '2026-11-28');
  assert.equal(days[0], '2026-11-15');
  const filled = fillDays([{ day: '2026-11-28', n: 3 }, { day: '2026-11-20', n: 1 }, { day: '2026-10-01', n: 9 }], NOON);
  assert.equal(filled.length, CHART_DAYS);
  assert.deepEqual(filled.at(-1), { day: '2026-11-28', n: 3 });
  assert.equal(filled.reduce((a, d) => a + d.n, 0), 4);
});

test('listas: de mayor a menor, sin ceros y con tope', () => {
  const rows = [{ key: 'b', n: 2 }, { key: 'a', n: 2 }, { key: 'c', n: 5 }, { key: 'z', n: 0 }];
  assert.deepEqual(topList(rows).map((r) => r.key), ['c', 'a', 'b']);
  assert.equal(topList(rows, 1).length, 1);
});

test('toda pantalla del enrutador tiene nombre en el panel (y el servidor la acepta)', () => {
  const names = new Set([...readFileSync(new URL('../app/js/ui/router.js', import.meta.url), 'utf8').matchAll(/name: '([a-zA-Z]+)'/g)].map((m) => m[1]));
  names.delete('invalid');
  for (const n of names) assert.ok(SCREEN_LABELS[n], `falta «${n}» en stats-screens.js`);
});

test('D1: una sesión nueva suma una visita y su país; cada pantalla suma la suya; el latido no suma nada', async () => {
  const db = fakeD1(SCHEMA_SQL);
  assert.equal(await recordPing(db, { session: S1, beat: false, screen: 'home' }, 'ES', NOON, never), true);
  assert.equal(await recordPing(db, { session: S1, beat: false, screen: 'stage' }, 'ES', NOON + 1000, never), false);
  assert.equal(await recordPing(db, { session: S1, beat: true, screen: '' }, 'ES', NOON + 2000, never), false);
  await recordPing(db, { session: S2, beat: false, screen: 'stage', origin: 'app' }, 'FR', NOON + 3000, never);
  const s = await readStats(db, NOON + 4000);
  assert.deepEqual(s.origins, [{ key: 'app', n: 1 }, { key: 'web', n: 1 }], 'web y app por separado');
  assert.equal(s.days.at(-1).n, 2);
  assert.deepEqual(s.screens, [{ key: 'stage', n: 2 }, { key: 'home', n: 1 }]);
  assert.deepEqual(s.countries, [{ key: 'ES', n: 1 }, { key: 'FR', n: 1 }]);
  assert.equal(s.online, 2);
  // Una fila por día y tipo, no una por aviso.
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM counts').get().n, 7);
});

test('D1: «en línea ahora» olvida a quien lleva más de 2 minutos sin latido; la limpieza borra sesiones viejas', async () => {
  const db = fakeD1(SCHEMA_SQL);
  await recordPing(db, { session: S1, beat: false, screen: 'home' }, 'ES', NOON, never);
  await recordPing(db, { session: S2, beat: false, screen: 'home' }, 'ES', NOON + ONLINE_WINDOW_MS, never);
  assert.equal((await readStats(db, NOON + ONLINE_WINDOW_MS + 1000)).online, 1);
  await recordPing(db, { session: S2, beat: true, screen: '' }, 'ES', NOON + SESSION_KEEP_MS + 10, always);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 1);
});
