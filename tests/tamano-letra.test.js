// Tamaño de letra (feedback del 29/11, «la letra un poco pequeña»): Ajustes ofrece Normal y Grande, se guarda en
// settings.textSize (viaja con el progreso a la nube) y pone data-text-size en <html>; brand.css escala la raíz sobre el
// tamaño del móvil o del navegador. La app bloquea el zoom de página, así que esta es la forma de agrandar la letra.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { applyTextSize, chooseTextSize, textSizePicker, markTextSizePicker } from '../app/js/ui/text-size.js';
import { createStore, STORAGE_KEY } from '../app/js/state/store.js';
import { TEXT_SIZES, DEFAULT_TEXT_SIZE, normalizeTextSize, migrate, defaultState, SCHEMA_VERSION } from '../app/js/state/schema.js';
import { memoryStorage } from './helpers.js';

const here = dirname(fileURLToPath(import.meta.url));
const css = join(here, '..', 'app', 'css');
const read = (f) => readFileSync(join(css, f), 'utf8');

function fakeDocument() {
  const map = new Map();
  return { documentElement: { getAttribute: (k) => map.get(k) ?? null, setAttribute: (k, v) => map.set(k, String(v)), removeAttribute: (k) => map.delete(k), hasAttribute: (k) => map.has(k) } };
}

test('tamaño de letra: dos valores, normal por defecto y lo desconocido vuelve a normal', () => {
  assert.deepEqual(TEXT_SIZES, ['normal', 'grande']);
  assert.equal(DEFAULT_TEXT_SIZE, 'normal');
  for (const v of TEXT_SIZES) assert.equal(normalizeTextSize(v), v);
  for (const v of [undefined, null, 'muy-grande', 'GRANDE', 1.2]) assert.equal(normalizeTextSize(v), 'normal');
  assert.equal(defaultState().settings.textSize, 'normal');
});

test('tamaño de letra: un estado anterior lo recibe sin perder nada y sin cambiar de versión', () => {
  const old = defaultState();
  delete old.settings.textSize;
  old.settings.theme = 'dark';
  old.progress.xp = 420;
  const out = migrate(JSON.parse(JSON.stringify(old)));
  assert.equal(out.version, SCHEMA_VERSION);
  assert.equal(out.settings.textSize, 'normal');
  assert.equal(out.settings.theme, 'dark');
  assert.equal(out.progress.xp, 420);
  const bad = migrate({ ...defaultState(), settings: { ...defaultState().settings, textSize: 'enorme' } });
  assert.equal(bad.settings.textSize, 'normal', 'un valor raro (importado o editado a mano) se limpia');
  const big = migrate({ ...defaultState(), settings: { ...defaultState().settings, textSize: 'grande' } });
  assert.equal(big.settings.textSize, 'grande');
});

test('tamaño de letra: applyTextSize pone data-text-size solo con «Grande»', () => {
  const doc = fakeDocument();
  assert.equal(applyTextSize('grande', doc), 'grande');
  assert.equal(doc.documentElement.getAttribute('data-text-size'), 'grande');
  assert.equal(applyTextSize('normal', doc), 'normal');
  assert.equal(doc.documentElement.hasAttribute('data-text-size'), false);
  assert.equal(applyTextSize('rara', doc), 'normal');
});

test('tamaño de letra: elegirlo se guarda y sobrevive a recargar', () => {
  const storage = memoryStorage();
  const doc = fakeDocument();
  const store = createStore({ storage });
  assert.equal(chooseTextSize(store, 'grande', doc), 'grande');
  assert.equal(store.get().settings.textSize, 'grande');
  assert.equal(JSON.parse(storage.getItem(STORAGE_KEY)).settings.textSize, 'grande');
  assert.equal(createStore({ storage }).get().settings.textSize, 'grande');
});

test('tamaño de letra: el selector es un grupo de dos botones con el elegido marcado y sin texto de ayuda', () => {
  const html = textSizePicker('grande');
  assert.match(html, /Tamaño de letra/);
  assert.equal((html.match(/data-action="text-size"/g) || []).length, 2);
  assert.match(html, /data-value="grande" aria-pressed="true"/);
  assert.match(html, /data-value="normal" aria-pressed="false"/);
  assert.match(html, /role="group"/);
  const buttons = ['normal', 'grande'].map((value) => {
    const classes = new Set();
    const attrs = {};
    return { dataset: { value }, classList: { toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)) }, setAttribute: (k, v) => { attrs[k] = v; }, classes, attrs };
  });
  markTextSizePicker({ querySelectorAll: () => buttons }, 'normal');
  assert.equal(buttons[0].attrs['aria-pressed'], 'true');
  assert.equal(buttons[1].classes.has('is-on'), false);
});

test('tamaño de letra: la raíz sale del tamaño del navegador (en %) por la escala, y «Grande» es el 120 %', () => {
  const brand = read('brand.css');
  const main = read('main.css');
  assert.match(main, /html \{ font-size: calc\(100% \* var\(--text-scale\)\); \}/);
  assert.match(brand, /--text-scale-grande: 1\.2;/);
  assert.match(brand, /:root\[data-text-size="grande"\] \{ --text-scale: var\(--text-scale-grande\);/);
  assert.doesNotMatch(main.split('\n').find((l) => l.startsWith('html {')) || '', /text-size-adjust/, 'Android: no se anula su tamaño de fuente');
});

test('tamaño de letra: ningún texto en px ni por debajo de la letra mínima (salvo las insignias)', () => {
  for (const f of readdirSync(css).filter((x) => x.endsWith('.css'))) {
    // El número de la parada siguiente del mapa va dentro de un círculo de 23 px: su letra, en px como el círculo.
    const css = read(f).split('\n').filter((l) => !l.startsWith('.stage-badge')).join('\n');
    for (const m of css.matchAll(/font-size:\s*([^;}]+)|font:\s*\d{3}\s+([^\s/;]+)/g)) {
      const v = (m[1] || m[2]).trim();
      assert.doesNotMatch(v, /^\d+(\.\d+)?px$/, `${f}: ${v}`);
      const rem = v.match(/^(\d*\.?\d+)rem$/);
      if (rem) assert.ok(Number(rem[1]) >= 0.875, `${f}: ${v} por debajo de 14 px; usa var(--fs-min)`);
    }
  }
});
