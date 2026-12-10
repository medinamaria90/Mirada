// Contador propio, lado de la app (app/js/stats.js, ui/su-stats*.js, sw.js): no cuenta en local ni en pruebas, nunca
// rompe sin red, normaliza las pantallas sin ids y el panel pinta sus cifras.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { canCount, screenOf, sessionId, makeSend, createPinger, loadBeacon, BEACON_URL, SESSION_KEY } from '../app/js/stats.js';
import { apiUrl } from '../app/js/api-base.js';
import { corsHeaders } from '../worker/lib/cors.js';
import { handle } from '../worker/index.js';
import { SCHEMA_SQL } from '../worker/lib/schema.js';
import { fakeD1 } from './lib/d1-sqlite.js';
import { fetchStats, STATS_PATH } from '../app/js/ui/su-stats.js';
import { statsHtml, chartSvg, countryName } from '../app/js/ui/su-stats-panel.js';

test('solo cuenta en el sitio publicado, con navegador de persona y sin «no rastrear»', () => {
  assert.equal(canCount({ hostname: 'sfumato.dibulios.com' }), true);
  for (const hostname of ['localhost', '127.0.0.1', '[::1]', 'mi-pc.local', '']) assert.equal(canCount({ hostname }), false, hostname);
  assert.equal(canCount({ hostname: 'sfumato.dibulios.com', webdriver: true }), false);
  assert.equal(canCount({ hostname: 'sfumato.dibulios.com', doNotTrack: '1' }), false);
  assert.equal(canCount({ hostname: 'sfumato.dibulios.com', globalPrivacyControl: true }), false);
  // La app Android se sirve desde localhost, pero sí cuenta (sin navegador automatizado ni «no rastrear»).
  assert.equal(canCount({ hostname: 'localhost', native: true }), true);
  assert.equal(canCount({ hostname: 'localhost', native: true, webdriver: true }), false);
  assert.equal(canCount({ hostname: 'localhost', native: true, doNotTrack: '1' }), false);
});

test('pantalla: el tipo de ruta, sin ids', () => {
  assert.equal(screenOf(''), 'home');
  assert.equal(screenOf('#etapa-velazquez'), 'stage');
  assert.equal(screenOf('#pintor-goya'), 'artist');
  assert.equal(screenOf('#perfil'), 'profile');
  assert.equal(screenOf('#no-existe-esto'), '');
});

test('sesión: al azar, en la pestaña, y sin almacenamiento sigue funcionando', () => {
  const mem = new Map();
  const storage = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) };
  const id = sessionId(storage);
  assert.match(id, /^[a-z0-9]{20}$/);
  assert.equal(mem.get(SESSION_KEY), id);
  assert.equal(sessionId(storage), id);
  const broken = { getItem: () => { throw new Error('bloqueado'); }, setItem: () => { throw new Error('bloqueado'); } };
  assert.match(sessionId(broken), /^[a-z0-9]{20}$/);
  assert.match(sessionId(null), /^[a-z0-9]{20}$/);
});

test('envío: misma web o API en otro origen; sin red, con corte por tiempo y sin lanzar', async () => {
  const calls = [];
  const ok = (url, init) => { calls.push([url, init]); return Promise.resolve({ status: 204 }); };
  assert.equal(makeSend(ok, '')({ s: 'x' }), true);
  assert.equal(makeSend(ok, 'https://sfumato.pages.dev/')({ s: 'x' }), true);
  assert.equal(calls[0][0], '/api/ping');
  assert.equal(calls[1][0], 'https://sfumato.pages.dev/api/ping');
  const init = calls[0][1];
  assert.equal(init.headers['Content-Type'], 'text/plain', 'petición simple: sin comprobación previa de CORS');
  assert.equal(init.credentials, 'omit');
  assert.equal(init.keepalive, true);
  assert.ok(init.signal instanceof AbortSignal, 'corte por tiempo');
  assert.equal(init.body, '{"s":"x"}');
  assert.equal(makeSend(() => Promise.reject(new TypeError('Failed to fetch')))({}), true);
  assert.equal(makeSend(() => { throw new Error('sin fetch'); })({}), false);
  assert.equal(makeSend(undefined)({}), false);
  await new Promise((r) => setTimeout(r, 10)); // ningún rechazo sin atrapar
  assert.equal(apiUrl('/api/stats', ''), '/api/stats');
  assert.equal(apiUrl('/api/stats', 'https://api.ejemplo.org//'), 'https://api.ejemplo.org/api/stats');
});

test('Worker: CORS solo para la app, comprobación previa, rutas y avisos de punta a punta', async () => {
  const APP = 'https://sfumato.dibulios.com';
  assert.equal(corsHeaders(APP)['Access-Control-Allow-Origin'], APP);
  assert.equal(corsHeaders('https://localhost')['Access-Control-Allow-Origin'], 'https://localhost', 'la app Android');
  assert.deepEqual(corsHeaders('https://malo.example'), {});
  assert.deepEqual(corsHeaders(null), {});
  const env = { STATS: fakeD1(SCHEMA_SQL) };
  const req = (method, path, { origin = APP, body } = {}) => new Request(`https://sfumato-api.dibulios.com${path}`,
    { method, body, headers: origin ? { Origin: origin, 'Content-Type': 'text/plain' } : {} });
  const pre = await handle(req('OPTIONS', '/api/stats'), env);
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('Access-Control-Allow-Origin'), APP);
  const ping = await handle(req('POST', '/api/ping', { body: '{"s":"abcdefghij0123456789","t":"v","p":"home"}' }), env);
  assert.equal(ping.status, 204);
  assert.equal(ping.headers.get('Access-Control-Allow-Origin'), APP);
  const first = await handle(req('POST', '/api/stats', { body: '{}' }), env);
  const data = await first.json();
  assert.equal(first.status, 200, 'sin clave');
  assert.equal(first.headers.get('Access-Control-Allow-Origin'), APP);
  assert.equal(data.online, 1);
  assert.deepEqual(Object.keys(data).sort(), ['countries', 'days', 'online', 'origins', 'screens'], 'solo agregados');
  assert.equal((await handle(req('POST', '/api/clave', { body: '{}' }), env)).status, 404, 'ya no hay cambio de clave');
  const foreign = await handle(req('POST', '/api/ping', { origin: 'https://malo.example', body: '{}' }), env);
  assert.equal(foreign.headers.get('Access-Control-Allow-Origin'), null);
  assert.equal((await handle(req('GET', '/api/stats'), env)).status, 405);
  assert.equal((await handle(req('POST', '/otra'), env)).status, 404);
});

test('pinger: una pantalla por cambio; latido solo con la pestaña a la vista; apagado no envía nada', () => {
  const sent = [];
  const doc = { visibilityState: 'visible', addEventListener: () => {} };
  const p = createPinger({ enabled: true, session: 's1', send: (b) => sent.push(b), doc, setTimer: () => 0 });
  p.screen('home'); p.screen('home'); p.screen('stage'); p.screen('');
  assert.deepEqual(sent, [{ s: 's1', t: 'v', p: 'home', o: 'web' }, { s: 's1', t: 'v', p: 'stage', o: 'web' }]);
  const fromApp = [];
  createPinger({ enabled: true, session: 's2', send: (b) => fromApp.push(b), doc, origin: 'app', setTimer: () => 0 }).screen('home');
  assert.deepEqual(fromApp, [{ s: 's2', t: 'v', p: 'home', o: 'app' }]);
  assert.equal(p.beat(), true);
  doc.visibilityState = 'hidden';
  assert.equal(p.beat(), false);
  const off = createPinger({ enabled: false, session: '', send: () => assert.fail('no debe enviar'), doc });
  off.start(); off.screen('home'); off.beat();
});

test('el service worker no toca la API (otro origen y POST): ni la guarda ni la hace esperar', () => {
  const listeners = {};
  const self = { location: { origin: 'https://sfumato.dibulios.com' }, addEventListener: (t, fn) => { listeners[t] = fn; }, skipWaiting() {}, clients: { claim() {} } };
  vm.runInNewContext(readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8'), { self, URL, fetch: () => assert.fail('no debe pedir'), caches: {}, setTimeout, clearTimeout });
  for (const method of ['GET', 'POST']) {
    listeners.fetch({ request: { method, url: apiUrl('/api/stats') }, respondWith: () => assert.fail(`responde a ${method} de la API`) });
  }
});

test('panel: lee las cifras sin pedir nada; error o sin red → aviso', async () => {
  const calls = [];
  const reply = (status, body) => async (url, init) => { calls.push([url, init]); return { status, json: async () => body }; };
  assert.deepEqual(await fetchStats(reply(200, { online: 1 })), { kind: 'ok', data: { online: 1 } });
  assert.equal(calls[0][0], apiUrl(STATS_PATH));
  assert.equal(calls[0][1].body, '{}', 'sin clave');
  assert.equal(calls[0][1].credentials, 'omit');
  assert.equal((await fetchStats(reply(500, {}))).kind, 'offline');
  assert.equal((await fetchStats(async () => { throw new TypeError('offline'); })).kind, 'offline');
});

test('panel: en línea ahora, 14 barras, pantallas y países en español', () => {
  const days = Array.from({ length: 14 }, (_, i) => ({ day: `2026-11-${String(15 + i).padStart(2, '0')}`, n: i % 3 }));
  const html = statsHtml({ online: 3, days, screens: [{ key: 'stage', n: 5 }], countries: [{ key: 'ES', n: 4 }, { key: 'XX', n: 1 }], origins: [{ key: 'app', n: 3 }, { key: 'web', n: 2 }] });
  assert.match(html, /App Android/);
  assert.match(html, /su-online-n">3</);
  assert.equal((chartSvg(days).match(/class="su-bar-track"/g) || []).length, 14);
  assert.match(html, /Etapa de pintor/);
  assert.match(html, /España/);
  assert.match(html, /Desconocido/);
  assert.equal(countryName('FR'), 'Francia');
  assert.doesNotMatch(html, /clave/i);
});

test('Web Analytics: guion oficial diferido, con su token, una sola vez', () => {
  const added = [];
  const doc = {
    createElement: () => ({ setAttribute(k, v) { this[k] = v; } }),
    querySelector: () => (added.length ? added[0] : null),
    head: { appendChild: (el) => added.push(el) },
  };
  assert.equal(loadBeacon(doc, 'abc'), true);
  assert.equal(loadBeacon(doc, 'abc'), false);
  assert.equal(added.length, 1);
  assert.equal(added[0].defer, true);
  assert.equal(added[0].src, BEACON_URL);
  assert.deepEqual(JSON.parse(added[0]['data-cf-beacon']), { token: 'abc' });
});
