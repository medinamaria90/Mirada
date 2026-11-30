// Desbloqueo del audio: el AudioContext se crea y se reanuda dentro del primer toque, aunque el motor aún no haya
// llegado, y cada toque lo vuelve a intentar mientras no suene; con la música encendida, entra la de la pantalla. En
// la app Android, si el contexto arranca sin gesto, la música suena ya. AudioContext y ventana falsos; el motor no se
// carga (unlock y startMusic de prueba), para no tocar el de las demás pruebas, que corren en el mismo proceso.
import { describe, test, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { bindGestureUnlock, startWithoutGesture } from '../app/js/ui/audio-bridge.js';
import { contextState, forgetContext, getContext, wakeContext } from '../app/js/audio/context.js';

let created = 0;
let allowWithoutGesture = false;
let inGesture = false;
let calls = [];

// Como en la WebView de Android: nace suspendido y solo arranca si se reanuda dentro de un gesto (o si se permite sin él).
class FakeAudioContext {
  constructor() { created += 1; this.state = 'suspended'; this.destination = {}; }
  resume() {
    if (inGesture || allowWithoutGesture) this.state = 'running';
    return Promise.resolve();
  }
  createBufferSource() { return { connect() {}, start() {} }; }
  createBuffer() { return {}; }
}

function fakeWindow() {
  const listeners = {};
  return {
    addEventListener(type, fn) { (listeners[type] ||= []).push(fn); },
    tap(type = 'pointerup') { inGesture = true; try { for (const fn of listeners[type] || []) fn(); } finally { inGesture = false; } },
  };
}

// Lo que hace el puente al desbloquear: despertar el contexto (y avisar al motor, aquí solo se anota).
const deps = (win) => ({
  win,
  unlock: () => { calls.push('unlock'); wakeContext(); },
  startMusic: () => calls.push('music'),
});

describe('desbloqueo del audio', () => {
  beforeEach(() => {
    globalThis.AudioContext = FakeAudioContext;
    forgetContext();
    created = 0;
    calls = [];
    allowWithoutGesture = false;
  });
  after(() => { delete globalThis.AudioContext; forgetContext(); });

  test('el primer toque crea y reanuda el contexto en el mismo gesto y arranca la música de la pantalla', () => {
    const win = fakeWindow();
    bindGestureUnlock(() => true, deps(win));
    assert.equal(contextState(), 'none', 'antes del toque no hay contexto');
    win.tap();
    assert.equal(created, 1);
    assert.equal(contextState(), 'running', 'tras el primer toque el audio suena, sin cambiar de pantalla');
    assert.deepEqual(calls, ['unlock', 'music']);
  });

  test('con la música apagada en Ajustes, el toque desbloquea pero no la arranca', () => {
    const win = fakeWindow();
    bindGestureUnlock(() => false, deps(win));
    win.tap();
    assert.deepEqual(calls, ['unlock']);
  });

  test('si el contexto vuelve a suspenderse, el siguiente toque lo reanuda; si suena, no hace nada', () => {
    const win = fakeWindow();
    bindGestureUnlock(() => true, deps(win));
    win.tap('touchend');
    const c = getContext();
    assert.equal(c.state, 'running');
    calls = [];
    win.tap();
    assert.deepEqual(calls, [], 'sonando, el toque no toca el audio');
    c.state = 'suspended'; // p. ej. otra app ha cogido el audio
    win.tap('keydown');
    assert.equal(c.state, 'running');
    assert.deepEqual(calls, ['unlock', 'music']);
    assert.equal(created, 1, 'un solo contexto para toda la app');
  });

  test('sin gesto no arranca en la web; en la app (audio sin gesto permitido) suena ya', async () => {
    assert.equal(await startWithoutGesture(() => true, deps()), false, 'la web espera al primer toque');
    assert.equal(contextState(), 'suspended');
    assert.deepEqual(calls, []);
    allowWithoutGesture = true;
    assert.equal(await startWithoutGesture(() => true, deps()), true);
    assert.equal(contextState(), 'running');
    assert.deepEqual(calls, ['unlock', 'music']);
  });
});

test('la app Android permite el audio sin gesto y arranca la música al abrir', () => {
  const activity = readFileSync(new URL('../movil/android/app/src/main/java/com/dibulios/sfumato/MainActivity.java', import.meta.url), 'utf8');
  assert.match(activity, /setMediaPlaybackRequiresUserGesture\(false\)/);
  const main = readFileSync(new URL('../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /bindGestureUnlock\(wantsMusic\)/);
  assert.match(main, /isNative\(\) \? \(\) => startWithoutGesture\(wantsMusic\)/);
});
