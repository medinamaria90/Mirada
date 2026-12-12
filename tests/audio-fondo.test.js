// La música se calla en segundo plano (pestaña oculta, página escondida o ventana sin foco) y vuelve
// al regresar, sin olvidar que estaba pedida; mientras la app no esté delante, nada la enciende. Documento, ventana y
// eventos nativos falsos: sin navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { audio, bindBackgroundPause, isPausedInBackground, startWithoutGesture } from '../app/js/ui/audio-bridge.js';
import { forgetContext, getContext, contextState } from '../app/js/audio/context.js';

const GRACE = 20; // ms de gracia al perder el foco (en la app, 800)

function fakeTarget() {
  const listeners = {};
  return {
    hidden: false,
    focused: true,
    hasFocus() { return this.focused; },
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    fire(type) { for (const fn of listeners[type] || []) fn(); },
  };
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test('la música se para al ocultar la pestaña y vuelve al mostrarla', () => {
  const doc = fakeTarget();
  const win = fakeTarget();
  bindBackgroundPause(doc, win, GRACE);
  audio.unlock();
  audio.startMusic();
  assert.equal(isPausedInBackground(), false);

  doc.hidden = true;
  doc.fire('visibilitychange');
  assert.equal(isPausedInBackground(), true, 'oculta: la música debe pararse');

  doc.hidden = false;
  doc.fire('visibilitychange');
  assert.equal(isPausedInBackground(), false, 'visible: la música vuelve');
});

test('pagehide y freeze también paran; pageshow y focus reanudan', () => {
  const doc = fakeTarget();
  const win = fakeTarget();
  bindBackgroundPause(doc, win, GRACE);
  audio.startMusic();

  win.fire('pagehide');
  assert.equal(isPausedInBackground(), true);
  win.fire('pageshow');
  assert.equal(isPausedInBackground(), false);

  doc.fire('freeze');
  assert.equal(isPausedInBackground(), true);
  win.fire('focus');
  assert.equal(isPausedInBackground(), false);
});

test('perder el foco un instante no para; perderlo de verdad sí', async () => {
  const doc = fakeTarget();
  const win = fakeTarget();
  bindBackgroundPause(doc, win, GRACE);
  audio.startMusic();

  doc.focused = false;
  win.fire('blur');
  doc.focused = true; // el foco vuelve antes de la gracia (teclado, barra de direcciones)
  await wait(GRACE * 2);
  assert.equal(isPausedInBackground(), false, 'un parpadeo de foco no para la música');

  doc.focused = false;
  win.fire('blur');
  await wait(GRACE * 2);
  assert.equal(isPausedInBackground(), true, 'sin foco de verdad: se para');
  win.fire('focus');
  assert.equal(isPausedInBackground(), false);
});

test('sin música pedida no hay nada que parar ni reanudar', () => {
  const doc = fakeTarget();
  const win = fakeTarget();
  bindBackgroundPause(doc, win, GRACE);
  audio.stopMusic();
  doc.hidden = true;
  doc.fire('visibilitychange');
  assert.equal(isPausedInBackground(), false);
});

// Eventos nativos falsos (App «pause» y «resume» de Capacitor en la app Android).
function fakeNative() {
  const handlers = {};
  return {
    listen(plugin, eventName, fn) { handlers[`${plugin}.${eventName}`] = fn; },
    fire(eventName) { handlers[`App.${eventName}`]?.(); },
  };
}

test('con la app oculta, un focus o pageshow sueltos no vuelven a encender la música', () => {
  const doc = fakeTarget();
  const win = fakeTarget();
  bindBackgroundPause(doc, win, GRACE, () => {});
  audio.unlock();
  audio.startMusic();

  doc.hidden = true;
  doc.fire('visibilitychange');
  win.fire('focus');
  win.fire('pageshow');
  assert.equal(isPausedInBackground(), true, 'sigue oculta: la música no debe volver');

  doc.hidden = false;
  doc.fire('visibilitychange');
  assert.equal(isPausedInBackground(), false, 'al volver, sí');
});

test('en la app Android, «pause» para la música y nada la enciende hasta «resume»', () => {
  const doc = fakeTarget();
  const win = fakeTarget();
  const native = fakeNative();
  bindBackgroundPause(doc, win, GRACE, native.listen);
  audio.unlock();
  audio.startMusic();

  native.fire('pause');
  assert.equal(isPausedInBackground(), true, 'detrás: la música se para');
  win.fire('focus');
  doc.fire('visibilitychange'); // la WebView puede seguir diciendo que está visible
  audio.startMusic(); // p. ej. una pantalla que pide su música o el motor que llega tarde
  assert.equal(isPausedInBackground(), true, 'sin «resume» la música no vuelve');

  native.fire('resume');
  assert.equal(isPausedInBackground(), false, 'al volver a la app, suena');
});

test('pedir música estando detrás la deja pendiente para la vuelta', () => {
  const doc = fakeTarget();
  const win = fakeTarget();
  const native = fakeNative();
  bindBackgroundPause(doc, win, GRACE, native.listen);
  audio.stopMusic();
  native.fire('pause');
  assert.equal(isPausedInBackground(), false, 'sin música pedida no hay nada que parar');

  audio.startMusic();
  assert.equal(isPausedInBackground(), true, 'pedida estando detrás: queda pendiente');
  native.fire('resume');
  assert.equal(isPausedInBackground(), false);
});

test('el arranque sin gesto no hace sonar nada si ya se ha salido de la app', async () => {
  let resumed = false;
  globalThis.AudioContext = class { constructor() { this.state = 'suspended'; } resume() { resumed = true; this.state = 'running'; return Promise.resolve(); } };
  forgetContext();
  try {
    const doc = fakeTarget();
    const native = fakeNative();
    bindBackgroundPause(doc, fakeTarget(), GRACE, native.listen);
    native.fire('pause');
    const calls = [];
    const started = await startWithoutGesture(() => true, { unlock: () => calls.push('unlock'), startMusic: () => calls.push('music') });
    assert.equal(started, false);
    assert.equal(resumed, false, 'el contexto no se reanuda en segundo plano');
    assert.deepEqual(calls, []);
    native.fire('resume');
  } finally {
    delete globalThis.AudioContext;
    forgetContext();
  }
});

test('en la app Android, «pause» duerme el contexto de audio y «resume» lo despierta', async () => {
  globalThis.AudioContext = class {
    constructor() { this.state = 'running'; }
    suspend() { this.state = 'suspended'; return Promise.resolve(); }
    resume() { this.state = 'running'; return Promise.resolve(); }
  };
  forgetContext();
  try {
    const native = fakeNative();
    bindBackgroundPause(fakeTarget(), fakeTarget(), GRACE, native.listen);
    getContext();
    native.fire('pause');
    assert.equal(contextState(), 'suspended', 'detrás: el contexto no puede sonar');
    native.fire('resume');
    assert.equal(contextState(), 'running');
  } finally {
    delete globalThis.AudioContext;
    forgetContext();
  }
});
