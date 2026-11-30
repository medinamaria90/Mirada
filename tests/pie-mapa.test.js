// Pie del mapa (30/11, vuelve por tercera vez): bajo la puerta de la primera época no sigue el camino, y el suelo de
// abajo es el mismo prado que la salida (o que la rama), con su misma luz (no una franja de otro tono hasta la barra de abajo).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildIndex } from '../app/js/engine/catalog.js';
import { emptyProgress } from '../app/js/engine/progress.js';
import { renderPathMap, pathLayout } from '../app/js/ui/screens/path-map.js';
import { START_GATE_Y, branchLayout } from '../app/js/ui/screens/path-layout.js';

const read = (p) => readFileSync(new URL(`../app/${p}`, import.meta.url), 'utf8');
const real = buildIndex(JSON.parse(read('data/catalog.json')));
globalThis.document = { documentElement: {} };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '#000000' });

test('el camino empieza en la puerta de la primera época: nada de sendero por debajo', () => {
  const { start } = pathLayout(real);
  const ys = start.segs.flatMap((s) => [s.a.y, s.b.y]);
  assert.ok(Math.max(...ys) <= START_GATE_Y, `el sendero de la salida baja hasta y=${Math.max(...ys)}, por debajo de la puerta (${START_GATE_Y})`);
  const html = renderPathMap({ index: real, store: { get: () => ({ progress: emptyProgress() }) } });
  const foot = html.match(/<li class="path-foot"[^>]*>([\s\S]*?)<\/li>/);
  assert.ok(foot, 'sin suelo bajo la salida');
  assert.equal(foot[1].trim(), '', 'el suelo bajo la salida lleva sendero u otra cosa pintada');
});

test('en las ramas, igual: el camino empieza en su puerta y el suelo de abajo es solo prado', () => {
  assert.ok(real.branches.length > 0);
  for (const b of real.branches) {
    const layout = branchLayout(real, b);
    const low = Math.max(...layout.segs.flatMap((s) => [s.a.y, s.b.y]));
    assert.ok(low <= layout.gate.y, `rama ${b.id}: el sendero baja hasta y=${low}, por debajo de su puerta (${layout.gate.y})`);
  }
  const branch = read('js/ui/screens/branch.js');
  const foot = branch.match(/<li class="path-foot"[^>]*>([\s\S]*?)<\/li>/);
  assert.ok(foot, 'la rama no tiene suelo bajo la puerta');
  assert.equal(foot[1].trim(), '', 'el suelo bajo la puerta de la rama lleva sendero u otra cosa pintada');
});

test('el suelo bajo la salida es el mismo prado, con la misma luz que la salida', () => {
  const main = read('css/main.css');
  const vivo = read('css/mapa-vivo.css');
  // Ningún fondo propio: solo el tinte con luz que comparten la salida y las épocas.
  const own = [...main.matchAll(/([^{}]*\.path-foot[^{}]*)\{([^}]*)\}/g)].filter(([, sel, body]) => !/display: none/.test(body) && /background/.test(body) && !/path-start/.test(sel));
  const allowed = own.every(([, , body]) => /background: var\(--era-tint\)/.test(body));
  assert.ok(allowed, 'el pie del mapa tiene un fondo distinto del tinte de su época');
  assert.match(vivo, /\.path-era, \.path-start, \.path-museum, \.path-foot \{ --lit-tint:[^}]*background: var\(--lit-tint\)/, 'el pie no recibe la luz del día como la salida');
  // Y la luz se le renueva igual que a la salida (si no, se queda con la de cuando se pintó y desentona al pasar las horas).
  const life = read('js/ui/map-life.js');
  assert.match(life, /const LIGHT_PARTS = `\$\{LIVE_PARTS\}, \.path-foot`/);
  assert.match(life, /querySelectorAll\(`:is\(\$\{LIGHT_PARTS\}\):not\(\[data-life\]\)`\)[^\n]*io\.observe/, 'el pie no se vigila: su luz se congela');
});

test('las paradas del mapa no llevan base desplazada: sombra suave y centrada', () => {
  const main = read('css/main.css');
  const rules = [...main.matchAll(/([^{}]*\.stage-dot[^{}]*)\{([^}]*)\}/g)];
  for (const [, sel, body] of rules) {
    assert.ok(!/0 var\(--relief-node\)|0 \d+px 0 \d+px var\(--line-2\)/.test(body), `${sel.trim()}: relieve desplazado bajo la parada`);
  }
  assert.match(read('css/brand.css'), /--node-lift: 0 1px 2px var\(--map-shade\)/);
});
