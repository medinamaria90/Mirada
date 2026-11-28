// Píldora del itinerario en el mapa: con la parada fuera de la vista dice «Continuar» y al tocarla el mapa viaja hasta dejarla
// centrada y la parada late; NO abre el paso (se abre con su burbuja o la parada). Sin parada en el mapa, lanza el paso como antes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const VIEW_H = 800;
let frames = [];
let reduce = false;
const created = [];
globalThis.MutationObserver = class { observe() {} disconnect() {} };

function fakeEnv() {
  frames = [];
  const win = {
    scrollY: 0, innerHeight: VIEW_H, innerWidth: 360,
    scrollTo({ top }) { win.scrollY = top; },
    matchMedia: () => ({ matches: reduce }),
    addEventListener() {}, removeEventListener() {},
  };
  globalThis.window = win;
  globalThis.document = {
    documentElement: { scrollHeight: 20000, classList: { contains: () => false } },
    createElement: () => { const n = fakeNode(); created.push(n); return n; },
    elementsFromPoint: () => [],
  };
  globalThis.getComputedStyle = () => ({ getPropertyValue: (n) => ({ '--map-travel-min': '600ms', '--map-travel-max': '.9s' }[n] || '') });
  globalThis.requestAnimationFrame = (fn) => { frames.push(fn); return frames.length; };
  globalThis.cancelAnimationFrame = () => {};
  return win;
}

function fakeNode(pageTop = 0) {
  const listeners = {};
  const classes = new Set();
  const node = {
    hidden: false, textContent: '', style: {}, offsetWidth: 120, attrs: {}, focused: 0, clicks: 0,
    classList: { add: (c) => classes.add(c), remove: (c) => classes.delete(c), toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)), contains: (c) => classes.has(c) },
    set innerHTML(_) { node.kids = { '.map-pill-text': fakeNode(), '.map-pill-arrow': fakeNode() }; },
    querySelector: (sel) => node.kids?.[sel] || null,
    append() {}, remove() {}, contains: () => false, closest: () => null,
    setAttribute: (k, v) => { node.attrs[k] = v; }, removeAttribute: (k) => { delete node.attrs[k]; }, getAttribute: (k) => node.attrs[k],
    addEventListener: (type, fn) => { listeners[type] = fn; }, removeEventListener() {},
    fire: (type) => listeners[type]?.({}),
    focus() { node.focused += 1; }, click() { node.clicks += 1; },
    getBoundingClientRect: () => ({ top: pageTop - window.scrollY, height: 60, left: 0, right: 360, width: 120 }),
  };
  return node;
}

const run = (n = 200) => { for (let i = 0; i < n && frames.length; i += 1) frames.shift()(i * 16); };

test('la duración del viaje crece con la distancia y tiene tope', async () => {
  const { travelMs } = await import('../app/js/ui/screens/map-travel.js');
  assert.equal(travelMs(0, VIEW_H, 600, 900), 600);
  assert.equal(travelMs(-50000, VIEW_H, 600, 900), 900);
  assert.ok(travelMs(VIEW_H, VIEW_H, 600, 900) < travelMs(2 * VIEW_H, VIEW_H, 600, 900));
});

test('«Continuar»: centra la parada, la hace latir y no abre el paso', async () => {
  const win = fakeEnv();
  reduce = false;
  const { watchReturn } = await import('../app/js/ui/screens/map-return.js');
  let launched = 0;
  const dot = fakeNode(5000);
  const ret = watchReturn(fakeNode(), () => { launched += 1; });
  const pill = created.at(-1);
  ret.set({ kind: 'recall', label: 'Repasar a Piero della Francesca', to: 'repasar-piero', artistId: 'piero' }, dot);
  assert.equal(pill.querySelector('.map-pill-text').textContent, 'Continuar');
  assert.match(pill.attrs['aria-label'], /Continuar: Repasar a Piero/);
  pill.fire('click');
  assert.equal(dot.classList.contains('is-guided'), false, 'late antes de llegar');
  const tops = [];
  for (let i = 0; i < 200 && frames.length; i += 1) { frames.shift()(i * 16); tops.push(win.scrollY); }
  const end = 5000 + 30 - VIEW_H / 2;
  assert.equal(win.scrollY, end, 'la parada no queda centrada');
  assert.ok(tops.length > 30 && tops.length < 70, `el viaje no dura lo del token (${tops.length} cuadros)`);
  assert.ok(tops.every((t, i) => i === 0 || t >= tops[i - 1]), 'el viaje no es continuo');
  assert.equal(dot.classList.contains('is-guided'), true, 'no late al llegar');
  assert.equal(dot.clicks, 0, 'abrió la parada sola');
  assert.equal(launched, 0, 'lanzó el paso');
  ret.stop();
  assert.equal(dot.classList.contains('is-guided'), false, 'el latido sigue al salir');
});

test('si quien juega mueve el mapa a mitad de viaje, el viaje se rinde', async () => {
  const win = fakeEnv();
  reduce = false;
  const { travelTo } = await import('../app/js/ui/screens/map-travel.js');
  const dot = fakeNode(8000);
  travelTo(dot);
  run(10);
  win.scrollY += 300;   // el dedo
  const at = win.scrollY;
  run(200);
  assert.equal(win.scrollY, at, 'siguió desplazando contra el dedo');
  assert.equal(frames.length, 0, 'dejó cuadros pendientes');
  assert.equal(dot.classList.contains('is-guided'), false);
});

test('con movimiento reducido, salto directo y latido', async () => {
  const win = fakeEnv();
  reduce = true;
  const { travelTo } = await import('../app/js/ui/screens/map-travel.js');
  const dot = fakeNode(3000);
  const cancel = travelTo(dot);
  assert.equal(win.scrollY, 3000 + 30 - VIEW_H / 2);
  assert.equal(frames.length, 0);
  assert.equal(dot.classList.contains('is-guided'), true);
  cancel();
  assert.equal(dot.classList.contains('is-guided'), false);
  reduce = false;
});

test('sin parada en el mapa, la píldora dice el paso y lo lanza al momento', async () => {
  fakeEnv();
  const { watchReturn } = await import('../app/js/ui/screens/map-return.js');
  const got = [];
  const ret = watchReturn(fakeNode(), (s) => got.push(s.to));
  const pill = created.at(-1);
  ret.set({ kind: 'review', label: 'Repasar', to: 'repaso' }, null);
  assert.equal(pill.querySelector('.map-pill-text').textContent, 'Repasar');
  pill.fire('click');
  assert.deepEqual(got, ['repaso']);
  assert.equal(frames.length, 0);
  ret.stop();
});

test('la píldora no se mueve: solo aparece o se va (con fundido) y la flecha apunta a la parada', async () => {
  const win = fakeEnv();
  let scrollFn = null;
  win.addEventListener = (type, fn) => { if (type === 'scroll') scrollFn = fn; };
  const { watchReturn } = await import('../app/js/ui/screens/map-return.js');
  const dot = fakeNode(5000);
  const ret = watchReturn(fakeNode(), () => {});
  const pill = created.at(-1);
  ret.set({ kind: 'recall', label: 'Repasar a Piero', to: 'repasar-piero' }, dot);
  assert.equal(pill.classList.contains('is-shown'), true, 'no aparece con la parada fuera de la vista');
  assert.equal(pill.classList.contains('is-up'), false, 'la parada está abajo y la flecha no apunta abajo');
  for (const y of [0, 2000, 6000, 12000]) {
    win.scrollY = y;
    scrollFn();
    run(1);
    assert.deepEqual(pill.style, {}, `la píldora cambió de sitio al desplazar a ${y}`);
  }
  assert.equal(pill.classList.contains('is-up'), true, 'la parada quedó arriba y la flecha no apunta arriba');
  ret.set({ kind: 'recall', label: 'Repasar a Piero', to: 'repasar-piero' }, null);
  assert.equal(pill.querySelector('.map-pill-arrow').hidden, true, 'flecha sin parada a la que apuntar');
  ret.set(null, null);
  assert.equal(pill.classList.contains('is-shown'), false, 'sin paso sigue a la vista');
  ret.stop();
  const css = readFileSync(new URL('../app/css/mapa-carteles.css', import.meta.url), 'utf8');
  const main = readFileSync(new URL('../app/css/main.css', import.meta.url), 'utf8');
  assert.match(css, /\.map-pill \{[^}]*position: fixed; left: 50%; translate: -50% 0;/, 'la píldora no está fija abajo y centrada');
  assert.match(css, /\.map-pill \{[^}]*transition: opacity var\(--map-pill-fade\)/, 'la píldora no aparece con un fundido');
  assert.ok(!/\.map-pill-arrow \{[^}]*transition/.test(css), 'la flecha gira con animación');
  assert.match(main, /\.path-foot \{ height: calc\(var\(--map-pill-clear\)/, 'el final del mapa no deja aire bajo la píldora');
});

test('los tiempos y el halo del viaje van en variables', () => {
  const brand = readFileSync(new URL('../app/css/brand.css', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../app/css/mapa-carteles.css', import.meta.url), 'utf8');
  for (const v of ['--map-travel-min', '--map-travel-max', '--map-guide-dur', '--map-guide-ring']) assert.ok(brand.includes(`${v}:`), v);
  assert.match(css, /\.is-guided \{ animation: guide-halo var\(--map-guide-dur\)/);
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.is-guided/);
});
