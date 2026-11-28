// Contador propio (functions/): validación de avisos, agregados en D1 (sobre SQLite), «en línea ahora», limpieza y la
// clave del panel (huella PBKDF2, confianza en el primer uso, freno de intentos).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  parsePing, cleanCountry, dayKey, lastDays, fillDays, topList, ONLINE_WINDOW_MS, SESSION_KEEP_MS, CHART_DAYS,
} from '../functions/_lib/stats-core.js';
import { recordPing, readStats, getPassHash, MAX_FAILS } from '../functions/_lib/stats-db.js';
import { hashPass, verifyPass, validPass } from '../functions/_lib/pass.js';
import { checkPass } from '../functions/_lib/auth.js';
import { SCHEMA_SQL } from '../functions/_lib/schema.js';
import { SCREEN_LABELS } from '../app/js/stats-screens.js';
import { fakeD1 } from './lib/d1-sqlite.js';

const S1 = 'abcdefghij0123456789';
const S2 = 'zyxwvutsrq9876543210';
const NOON = Date.UTC(2026, 10, 28, 12); // 28/11/2026, 13:00 en Madrid
const never = () => 0.99; // sin limpieza
const always = () => 0;

test('aviso: solo sesiones al azar válidas y pantallas conocidas; nada de ids ni textos libres', () => {
  assert.deepEqual(parsePing({ s: S1, t: 'v', p: 'stage' }), { session: S1, beat: false, screen: 'stage' });
  assert.deepEqual(parsePing({ s: S1, t: 'b' }), { session: S1, beat: true, screen: '' });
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
  await recordPing(db, { session: S2, beat: false, screen: 'stage' }, 'FR', NOON + 3000, never);
  const s = await readStats(db, NOON + 4000);
  assert.equal(s.days.at(-1).n, 2);
  assert.deepEqual(s.screens, [{ key: 'stage', n: 2 }, { key: 'home', n: 1 }]);
  assert.deepEqual(s.countries, [{ key: 'ES', n: 1 }, { key: 'FR', n: 1 }]);
  assert.equal(s.online, 2);
  // Una fila por día y tipo, no una por aviso.
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM counts').get().n, 5);
});

test('D1: «en línea ahora» olvida a quien lleva más de 2 minutos sin latido; la limpieza borra sesiones viejas', async () => {
  const db = fakeD1(SCHEMA_SQL);
  await recordPing(db, { session: S1, beat: false, screen: 'home' }, 'ES', NOON, never);
  await recordPing(db, { session: S2, beat: false, screen: 'home' }, 'ES', NOON + ONLINE_WINDOW_MS, never);
  assert.equal((await readStats(db, NOON + ONLINE_WINDOW_MS + 1000)).online, 1);
  await recordPing(db, { session: S2, beat: true, screen: '' }, 'ES', NOON + SESSION_KEEP_MS + 10, always);
  assert.equal(db.raw.prepare('SELECT COUNT(*) AS n FROM sessions').get().n, 1);
});

test('clave: huella PBKDF2 con sal; casa la buena, no la mala ni una huella rota', async () => {
  const h = await hashPass('una clave larga', { iterations: 1000 });
  assert.match(h, /^pbkdf2-sha256\$1000\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$/);
  assert.ok(!h.includes('una clave larga'));
  assert.notEqual(h, await hashPass('una clave larga', { iterations: 1000 }), 'sal distinta cada vez');
  assert.equal(await verifyPass('una clave larga', h), true);
  assert.equal(await verifyPass('otra clave larga', h), false);
  for (const bad of ['', 'x$y', 'pbkdf2-sha256$0$aa$bb', 'pbkdf2-sha256$10$%%$bb']) assert.equal(await verifyPass('una clave larga', bad), false);
  assert.equal(validPass('corta'), false);
  assert.equal(validPass('suficientemente'), true);
});

test('clave: la primera válida se queda; después se exige; muchos fallos frenan', async () => {
  const db = fakeD1(SCHEMA_SQL);
  assert.deepEqual(await checkPass(db, '', NOON), { ok: false, status: 401, body: { setup: true } });
  assert.equal((await checkPass(db, 'corta', NOON)).body.setup, true);
  assert.deepEqual(await checkPass(db, 'la clave de maría', NOON), { ok: true, created: true });
  assert.match(await getPassHash(db), /^pbkdf2-sha256\$/);
  assert.deepEqual(await checkPass(db, 'la clave de maría', NOON), { ok: true, created: false });
  assert.deepEqual(await checkPass(db, '', NOON), { ok: false, status: 401, body: { setup: false } });
  for (let i = 0; i < MAX_FAILS; i++) assert.equal((await checkPass(db, `intruso número ${i}`, NOON)).status, 401);
  assert.equal((await checkPass(db, 'la clave de maría', NOON)).status, 429, 'frenado aunque acierte');
  assert.equal((await checkPass(db, 'la clave de maría', NOON + 61 * 60 * 1000)).ok, true, 'pasada la hora, vuelve');
});
