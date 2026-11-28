// Contador propio, lado de la app (app/js/stats.js, ui/su-stats*.js, sw.js): no cuenta en local ni en pruebas, nunca
// rompe sin red, normaliza las pantallas sin ids y el panel pinta sus cifras.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { canCount, screenOf, sessionId, makeSend, createPinger, SESSION_KEY } from '../app/js/stats.js';
import { apiUrl } from '../app/js/api-base.js';
import { corsHeaders } from '../functions/_lib/cors.js';
import { onRequest as apiMiddleware } from '../functions/api/_middleware.js';
import { fetchStats, changePass } from '../app/js/ui/su-stats.js';
import { statsHtml, chartSvg, countryName, formHtml } from '../app/js/ui/su-stats-panel.js';

test('solo cuenta en el sitio publicado, con navegador de persona y sin «no rastrear»', () => {
  assert.equal(canCount({ hostname: 'sfumato.dibulios.com' }), true);
  for (const hostname of ['localhost', '127.0.0.1', '[::1]', 'mi-pc.local', '']) assert.equal(canCount({ hostname }), false, hostname);
  assert.equal(canCount({ hostname: 'sfumato.dibulios.com', webdriver: true }), false);
  assert.equal(canCount({ hostname: 'sfumato.dibulios.com', doNotTrack: '1' }), false);
  assert.equal(canCount({ hostname: 'sfumato.dibulios.com', globalPrivacyControl: true }), false);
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

test('CORS: solo los orígenes de la lista, comprobación previa respondida y cabeceras en cada respuesta', async () => {
  assert.equal(corsHeaders('https://sfumato.dibulios.com')['Access-Control-Allow-Origin'], 'https://sfumato.dibulios.com');
  assert.deepEqual(corsHeaders('https://malo.example'), {});
  assert.deepEqual(corsHeaders(null), {});
  const req = (method, origin) => new Request('https://sfumato.pages.dev/api/stats', { method, headers: origin ? { Origin: origin } : {} });
  const pre = await apiMiddleware({ request: req('OPTIONS', 'https://sfumato.dibulios.com'), next: () => assert.fail('no sigue') });
  assert.equal(pre.status, 204);
  assert.equal(pre.headers.get('Access-Control-Allow-Origin'), 'https://sfumato.dibulios.com');
  const res = await apiMiddleware({ request: req('POST', 'https://sfumato.dibulios.com'), next: async () => new Response('{}', { status: 401 }) });
  assert.equal(res.status, 401);
  assert.equal(res.headers.get('Access-Control-Allow-Origin'), 'https://sfumato.dibulios.com');
  const foreign = await apiMiddleware({ request: req('POST', 'https://malo.example'), next: async () => new Response('{}') });
  assert.equal(foreign.headers.get('Access-Control-Allow-Origin'), null);
});

test('pinger: una pantalla por cambio; latido solo con la pestaña a la vista; apagado no envía nada', () => {
  const sent = [];
  const doc = { visibilityState: 'visible', addEventListener: () => {} };
  const p = createPinger({ enabled: true, session: 's1', send: (b) => sent.push(b), doc, setTimer: () => 0 });
  p.screen('home'); p.screen('home'); p.screen('stage'); p.screen('');
  assert.deepEqual(sent, [{ s: 's1', t: 'v', p: 'home' }, { s: 's1', t: 'v', p: 'stage' }]);
  assert.equal(p.beat(), true);
  doc.visibilityState = 'hidden';
  assert.equal(p.beat(), false);
  const off = createPinger({ enabled: false, session: '', send: () => assert.fail('no debe enviar'), doc });
  off.start(); off.screen('home'); off.beat();
});

test('el service worker no toca /api/ (ni lo guarda ni lo sirve sin red)', () => {
  const listeners = {};
  const self = { location: { origin: 'https://sfumato.test' }, addEventListener: (t, fn) => { listeners[t] = fn; }, skipWaiting() {}, clients: { claim() {} } };
  vm.runInNewContext(readFileSync(new URL('../app/sw.js', import.meta.url), 'utf8'), { self, URL, fetch: () => assert.fail('no debe pedir'), caches: {} });
  for (const method of ['GET', 'POST']) {
    listeners.fetch({ request: { method, url: 'https://sfumato.test/api/stats' }, respondWith: () => assert.fail(`responde a ${method} /api/`) });
  }
});

test('panel: lee las cifras y distingue primera vez, clave mala, freno y sin red', async () => {
  const reply = (status, body) => async () => ({ status, json: async () => body });
  assert.deepEqual(await fetchStats('x', reply(200, { online: 1 })), { kind: 'ok', data: { online: 1 } });
  assert.equal((await fetchStats('', reply(401, { setup: true }))).kind, 'setup');
  assert.equal((await fetchStats('x', reply(401, { setup: false }))).kind, 'wrong');
  assert.equal((await fetchStats('x', reply(429, {}))).kind, 'wait');
  assert.equal((await fetchStats('x', async () => { throw new TypeError('offline'); })).kind, 'offline');
  assert.equal(await changePass('a', 'b', reply(200, { ok: true })), 'ok');
  assert.equal(await changePass('a', 'b', async () => { throw new TypeError('offline'); }), 'error');
});

test('panel: en línea ahora, 14 barras, pantallas y países en español', () => {
  const days = Array.from({ length: 14 }, (_, i) => ({ day: `2026-11-${String(15 + i).padStart(2, '0')}`, n: i % 3 }));
  const html = statsHtml({ online: 3, days, screens: [{ key: 'stage', n: 5 }], countries: [{ key: 'ES', n: 4 }, { key: 'XX', n: 1 }] });
  assert.match(html, /su-online-n">3</);
  assert.equal((chartSvg(days).match(/class="su-bar-track"/g) || []).length, 14);
  assert.match(html, /Etapa de pintor/);
  assert.match(html, /España/);
  assert.match(html, /Desconocido/);
  assert.equal(countryName('FR'), 'Francia');
  assert.match(formHtml({ setup: true }), /Elige una clave/);
  assert.match(formHtml({ setup: false, wrong: true }), /Esa clave no es/);
});
