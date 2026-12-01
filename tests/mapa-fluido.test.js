// Desplazamiento fluido por el mapa (1/12): nada caro en pleno desplazamiento. Los paisajes se meten de antemano con el
// mapa quieto; el viento y las escenas esperan a que se deje de desplazar; el sendero se muestrea sin preguntar al navegador
// punto a punto; la píldora no mide la parada a cada fotograma; y ningún :has() sobre html o la página del mapa (el navegador lo
// reevaluaba con cada cambio del DOM y recalculaba los estilos de todo). Sin navegador: DOM mínimo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { samplePath } from '../app/js/ui/map-scene.js';

const app = join(import.meta.dirname, '..', 'app');
const read = (...p) => readFileSync(join(app, ...p), 'utf8');

test('sendero: las muestras se calculan con la curva, cada 3 unidades, de punta a punta', () => {
  const line = samplePath('M0 0C0 10 0 20 0 30');
  assert.deepEqual(line.map((s) => s.l), [0, 3, 6, 9, 12, 15, 18, 21, 24, 27, 30]);
  assert.ok(line.every((s, i) => Math.abs(s.y - i * 3) < 1e-6 && s.x === 0));
  // Curva: los puntos caen sobre ella y a 3 unidades de recorrido entre sí.
  const curve = samplePath('M195 900C195 800 100 700 120 600C140 500 300 400 280 300');
  assert.ok(curve.length > 150);
  for (let i = 1; i < curve.length; i++) {
    const gap = Math.hypot(curve[i].x - curve[i - 1].x, curve[i].y - curve[i - 1].y);
    assert.ok(gap > 2.9 && gap <= 3 + 1e-6, `salto de ${gap} entre muestras`);
  }
  assert.ok(Math.hypot(curve.at(-1).x - 280, curve.at(-1).y - 300) < 3, 'las muestras no llegan al final del sendero');
  assert.equal(samplePath('M0 0L10 10'), null, 'un trazado que no es de curvas se deja al navegador');
});

function fakeWindow() {
  const listeners = new Map();
  return {
    innerHeight: 800,
    listeners,
    matchMedia: () => ({ matches: false }),
    addEventListener: (t, fn) => listeners.set(t, fn),
    removeEventListener: (t) => listeners.delete(t),
  };
}

test('paisajes: con el mapa quieto se meten todos de antemano, el más cercano primero; desplazando, se espera', async (t) => {
  const keys = ['IntersectionObserver', 'fetch', 'DOMParser', 'document', 'setTimeout', 'requestAnimationFrame', 'requestIdleCallback', 'window'];
  const saved = Object.fromEntries(keys.map((k) => [k, globalThis[k]]));
  t.after(() => Object.assign(globalThis, saved));
  const idle = [];
  const timers = [];
  const order = [];
  const svgFor = (name) => ({
    dataset: {}, nextElementSibling: null, isConnected: true, parentNode: { querySelector: () => null },
    setAttribute() {}, getAttribute: () => '0 0 390 900', querySelectorAll: () => [], name,
  });
  const img = (name, top) => ({
    name, dataset: { src: `img/mapa/${name}.svg` }, isConnected: true,
    getBoundingClientRect: () => ({ top }),
    replaceWith() { order.push(name); },
  });
  globalThis.window = fakeWindow();
  globalThis.IntersectionObserver = class { observe() {} unobserve() {} };
  globalThis.fetch = async (url) => ({ ok: true, text: async () => url });
  let parsed = '';
  globalThis.DOMParser = class { parseFromString(text) { parsed = text; return { documentElement: { nodeName: 'svg', querySelectorAll: () => [] } }; } };
  globalThis.document = { importNode: () => svgFor(parsed) };
  globalThis.setTimeout = (fn, ms = 0) => { timers.push({ fn, ms }); return timers.length; };
  globalThis.requestAnimationFrame = (fn) => { timers.push({ fn, ms: 0 }); return timers.length; };
  globalThis.requestIdleCallback = (fn) => { idle.push(fn); return idle.length; };
  const { watchLandscapes } = await import('../app/js/ui/map-land.js');
  const far = img('lejos', 3000);
  const near = img('cerca', 500);
  watchLandscapes({ querySelectorAll: () => [far, near] });
  const settle = () => new Promise((done) => { setImmediate(done); });
  // Primero, desplazando: lo pendiente espera a que el mapa se quede quieto.
  const run = async (n, { soonOnly = false } = {}) => {
    for (let i = 0; i < n && (idle.length || timers.length); i++) {
      const pick = timers.findIndex((x) => x.ms === 0);
      if (pick >= 0) timers.splice(pick, 1)[0].fn();
      else if (idle.length) idle.shift()();
      else if (!soonOnly) timers.shift().fn();
      await settle();
    }
  };
  // Los dos fotogramas tras los que se empieza a vigilar; justo entonces, el dedo mueve el mapa.
  for (let i = 0; i < 2; i++) timers.shift().fn();
  window.listeners.get('scroll')();
  await run(30, { soonOnly: true });
  assert.deepEqual(order, [], 'se mete un paisaje en pleno desplazamiento');
  assert.ok(timers.some((x) => x.ms > 0), 'no se espera a que el mapa esté quieto');
  // Quieto (vence la espera): entran los dos, el más cercano primero.
  await new Promise((done) => { saved.setTimeout(done, 1600); });
  await run(80);
  assert.deepEqual(order, ['cerca', 'lejos']);
  assert.ok(!window.listeners.has('scroll'), 'al acabar queda escuchando el desplazamiento');
});

test('mapa vivo: mientras se desplaza el mapa no empieza una racha de viento', async (t) => {
  const keys = ['document', 'window', 'setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'IntersectionObserver'];
  const saved = Object.fromEntries(keys.map((k) => [k, globalThis[k]]));
  t.after(() => Object.assign(globalThis, saved));
  const timers = new Map();
  let id = 0;
  globalThis.document = { hidden: false, documentElement: { classList: { contains: () => false }, getAttribute: () => null }, addEventListener() {}, removeEventListener() {} };
  globalThis.window = fakeWindow();
  globalThis.setTimeout = (fn, ms) => { timers.set(++id, { fn, ms }); return id; };
  globalThis.clearTimeout = (k) => timers.delete(k);
  globalThis.setInterval = () => 0;
  globalThis.clearInterval = () => {};
  globalThis.IntersectionObserver = undefined;
  const classes = new Set();
  const map = {
    dataset: {}, style: { getPropertyValue: () => '', setProperty() {} },
    classList: { add: (c) => classes.add(c), remove: (...c) => c.forEach((x) => classes.delete(x)), contains: (c) => classes.has(c), toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) },
    querySelectorAll: () => [],
  };
  const { startMapLife } = await import('../app/js/ui/map-life.js');
  const life = startMapLife(map, { clock: () => 6 });
  const gustTimer = () => [...timers].find(([, x]) => x.ms >= 16000 && x.ms <= 40000);
  window.listeners.get('scroll')();
  const [k, gust] = gustTimer();
  timers.delete(k);
  gust.fn();
  assert.ok(!classes.has('is-gust'), 'el viento empieza en pleno desplazamiento');
  assert.ok([...timers.values()].some((x) => x.ms === 1500), 'la racha no se deja para cuando el mapa esté quieto');
  life.stop();
});

test('píldora y página del mapa: sin medir a cada fotograma ni :has() sobre html o la página', async (t) => {
  const ret = read('js', 'ui', 'screens', 'map-return.js');
  assert.equal((ret.match(/getBoundingClientRect/g) || []).length, 1, 'la píldora mide la parada en cada desplazamiento');
  assert.match(ret, /if \(dot && dotY === null\) dotY = dot\.getBoundingClientRect\(\)/);
  // Los de la pantalla del mapa (html:has(dialog[open]) solo cuenta con un diálogo abierto, sin desplazar el mapa).
  for (const file of ['main.css', 'mapa-rapido.css', 'mapa-vivo.css', 'mapa-vida.css', 'mapa-carteles.css']) {
    assert.ok(!/html:has\(\.path|\.page-home:has\(/.test(read('css', file)), `${file}: :has() sobre html o la página del mapa`);
  }
  const saved = globalThis.document;
  t.after(() => { globalThis.document = saved; });
  const html = new Set();
  const page = new Set();
  globalThis.document = { documentElement: { classList: { add: (c) => html.add(c), remove: (c) => html.delete(c) } } };
  const { markMapPage } = await import('../app/js/ui/screens/map-page.js');
  const map = { closest: () => ({ classList: { add: (c) => page.add(c) } }) };
  const other = { closest: () => null };
  const offA = markMapPage(map);
  const offB = markMapPage(other);
  assert.ok(html.has('is-map') && page.has('page-map'));
  offA();
  assert.ok(html.has('is-map'), 'al irse una pantalla con mapa se quita la marca aunque quede otra');
  offB();
  assert.ok(!html.has('is-map'));
});
