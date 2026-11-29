// La luz del mapa (amanecer, día, atardecer y noche) no puede dejar ilegible la placa con el nombre de la época
// (mapa-carteles.css, .arch-name). Sin navegador: lee las variables de brand.css, rehace en JS las mezclas oklab de la
// regla para cada noche del mapa (0 a 1, en los pasos de map-life.js) y exige ≥ 4,5:1 en letras normales y doradas,
// arriba y abajo del degradado, con el tema claro, con el móvil en oscuro (el mapa usa los valores claros) y con el
// oscuro forzado en Ajustes.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const css = (name) => readFileSync(join(here, '..', 'app', 'css', name), 'utf8');
const brand = css('brand.css');
const MIN_CONTRAST = 4.5;
const LIGHT_STEP = 0.05;           // map-life.js pone la luz en pasos de 0,05

function block(selector) {
  const at = brand.indexOf(`${selector} {`);
  assert.ok(at >= 0, `falta el bloque ${selector} en brand.css`);
  return brand.slice(at, brand.indexOf('\n}', at));
}
const tokens = (src) => Object.fromEntries([...src.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, k, v]) => [k, v.trim()]));

// ---- color: sRGB ↔ oklab, mezcla como color-mix(in oklab) y contraste WCAG ----
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const unlin = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
function toOklab(rgb) {
  const [r, g, b] = rgb.map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
}
function fromOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s]
    .map((v) => Math.min(1, Math.max(0, unlin(v))));
}
const mix = (x, y, p) => { const a = toOklab(x); const b = toOklab(y); return fromOklab(a.map((v, i) => v * (1 - p) + b[i] * p)); };
const lum = (rgb) => { const [r, g, b] = rgb.map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (x, y) => { const [hi, lo] = [lum(x), lum(y)].sort((p, q) => q - p); return (hi + 0.05) / (lo + 0.05); };

// La regla .arch-name tal como está escrita (si cambia, esta prueba debe cambiar con ella).
const rule = (() => { const s = css('mapa-carteles.css'); const at = s.indexOf('\n.arch-name {'); return s.slice(at, s.indexOf('\n}', at)); })();

test('placa de la época: la cara de noche entra de golpe (sin gris sobre gris a media luz)', () => {
  assert.match(rule, /--plate-night: clamp\(0, calc\(\(var\(--day-night, 0\) - var\(--inscr-night-at\)\) \* 1000\), 1\)/);
  assert.match(rule, /--inscr-night-ink\) calc\(var\(--plate-night\) \* 100%\)/, 'el color de las letras no sigue a la cara de noche');
  assert.match(rule, /linear-gradient\(var\(--stone-lit\), color-mix\(in oklab, var\(--stone-lit\), var\(--stone-lit-2\) 45%\)\)/);
  assert.ok(!/--day-night, 0\) \* (?!1000)/.test(rule.replace(/--plate-night: [^;]+;/, '')), 'queda algún fundido con --day-night en la placa');
});

const root = tokens(block(':root'));
const themes = {
  claro: root,
  'móvil en oscuro (el mapa, en claro)': { ...root, ...tokens(block('  :root:not([data-theme]) .path-map')) },
  'oscuro forzado': { ...root, ...tokens(block(':root[data-theme="dark"]')) },
};

for (const [name, t] of Object.entries(themes)) {
  test(`placa de la época: ≥ ${MIN_CONTRAST}:1 en cada fase del día (${name})`, () => {
    const at = Number(t['--inscr-night-at']);
    const recess = parseFloat(t['--inscr-night-recess']) / 100;
    const c = (k) => hex(t[k]);
    const fails = [];
    for (let i = 0; i * LIGHT_STEP <= 1 + 1e-9; i++) {
      const night = Number((i * LIGHT_STEP).toFixed(2));
      const plate = Math.min(1, Math.max(0, (night - at) * 1000));
      const top = mix(c('--map-stone-top'), c('--map-night'), plate * recess);
      const bottom = mix(top, mix(c('--map-stone-front'), c('--map-night'), plate * recess), 0.45);
      const inks = { letras: mix(c('--map-sign-ink'), c('--inscr-night-ink'), plate), oro: mix(c('--gold-text'), c('--inscr-night-gold'), plate) };
      for (const [what, ink] of Object.entries(inks)) {
        const worst = Math.min(contrast(ink, top), contrast(ink, bottom));
        if (worst < MIN_CONTRAST) fails.push(`noche ${night}, ${what}: ${worst.toFixed(2)}:1`);
      }
    }
    assert.deepEqual(fails, []);
  });
}
