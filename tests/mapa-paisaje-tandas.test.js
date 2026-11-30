// Tirón al subir por el mapa (30/11): meter el paisaje de una época era una sola tarea larga (leer el SVG, meterlo,
// maquetarlo a la fuerza con getBBox y añadir luces, piezas móviles y estrellas), que en un móvil lento paraba el
// desplazamiento y cortaba la música. Ahora va en tandas: meterlo en una tarea y, tras pintarlo, cada capa en la suya.
import { test } from 'node:test';
import assert from 'node:assert/strict';

test('el paisaje de una época entra en tandas: ninguna tarea mete el SVG y además lo mide o le añade capas', async (t) => {
  const log = [];
  const tasks = [];
  const frames = [];
  let task = 0;
  const svg = {
    dataset: {},
    nextElementSibling: null,
    parentNode: { querySelector: () => null },
    isConnected: true,
    setAttribute() {},
    getAttribute: () => '0 0 390 900',
    querySelectorAll(sel) {
      if (sel.includes('data-flow')) log.push(['movers', task]);
      else if (sel.includes('data-lamp')) log.push(['lamps', task]);
      return [];
    },
  };
  Object.defineProperty(svg.dataset, 'free', { get() { log.push(['stars', task]); return ''; } });
  const saved = Object.fromEntries(['IntersectionObserver', 'fetch', 'DOMParser', 'document', 'setTimeout', 'requestAnimationFrame'].map((k) => [k, globalThis[k]]));
  t.after(() => Object.assign(globalThis, saved));
  const img = { dataset: { src: 'img/mapa/x.svg' }, isConnected: true, replaceWith() { log.push(['insert', task]); } };
  globalThis.IntersectionObserver = undefined;
  globalThis.fetch = async () => ({ ok: true, text: async () => '<svg/>' });
  globalThis.DOMParser = class { parseFromString() { return { documentElement: { nodeName: 'svg', querySelectorAll: () => [] } }; } };
  globalThis.document = { importNode: () => svg };
  globalThis.setTimeout = (fn) => { tasks.push(fn); return tasks.length; };
  globalThis.requestAnimationFrame = (fn) => { frames.push(fn); return frames.length; };
  const { watchLandscapes } = await import('../app/js/ui/map-land.js');
  watchLandscapes({ querySelectorAll: () => [img] });
  const settle = () => new Promise((done) => { setImmediate(done); });
  await settle();
  for (let guard = 0; guard < 20 && (tasks.length || frames.length); guard++) {
    task++;
    (tasks.length ? tasks : frames).shift()();
    await settle();
  }
  const when = Object.fromEntries(log);
  assert.deepEqual(Object.keys(when).sort(), ['insert', 'lamps', 'movers', 'stars'], `faltan pasos: ${JSON.stringify(log)}`);
  const all = Object.values(when);
  assert.equal(new Set(all).size, all.length, `dos pasos caros en la misma tarea: ${JSON.stringify(log)}`);
  assert.ok(when.movers > when.insert + 1, 'las piezas móviles se miden (getBBox) sin esperar a que el paisaje se pinte');
});
