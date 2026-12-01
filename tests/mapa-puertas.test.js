// Puertas de época y murallas del mapa (ui/screens/path-gate.js, path-wall.js, path-volume.js): tejados con volumen y
// la misma perspectiva que las torres, base asentada (zócalo, contacto y sombra al pie), murallas de borde a borde sin
// nada del paisaje encima, luces de noche en las torres y cada guiño de época bien construido. Sin navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shapesOf, boxOf } from './lib/svg-cajas.js';
import { eraGate, eraPlace, CITY, WALL_BACK } from '../app/js/ui/screens/path-gate.js';
import { GATE_STYLES, gateStyle } from '../app/js/ui/screens/path-gate-styles.js';
import { WALL_TOP } from '../app/js/ui/screens/path-wall.js';
import { depth } from '../app/js/ui/screens/path-volume.js';
import { MAP_W } from '../app/js/ui/screens/path-layout.js';
import { buildIndex } from '../app/js/engine/catalog.js';
import { pathLayout } from '../app/js/ui/screens/path-map.js';
import { branchLayout, branchLand } from '../app/js/ui/screens/path-layout.js';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..', 'app');
const real = buildIndex(JSON.parse(readFileSync(join(app, 'data', 'catalog.json'), 'utf8')));
const STYLES = ['', ...GATE_STYLES];
const X = 200;
const Y = 300;
const cls = (s) => s.attrs.class || '';
const pointsOf = (d) => [...d.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
const near = (a, b, tol = 0.15) => Math.abs(a - b) <= tol;

test('puertas: cada estilo se pinta entero (sin NaN ni clases sin color), abierto y cerrado', () => {
  const css = readFileSync(join(app, 'css', 'mapa-vivo.css'), 'utf8') + readFileSync(join(app, 'css', 'main.css'), 'utf8');
  for (const style of STYLES) {
    for (const locked of [false, true]) {
      const svg = eraGate(X, Y, { style, locked });
      assert.ok(!/NaN|undefined|Infinity/.test(svg), `${style || 'por defecto'}: trazo roto`);
      for (const c of new Set(shapesOf(svg).flatMap((s) => cls(s).split(/\s+/)).filter(Boolean))) {
        assert.ok(new RegExp(`\\.${c}\\b[^{]*\\{[^}]*fill`).test(css), `${style}: la clase ${c} no tiene color`);
      }
    }
    assert.ok(eraGate(X, Y, { style, locked: true }).includes('gate-wood'), `${style}: la puerta cerrada no lleva portón`);
  }
  for (const f of ['path-gate.js', 'path-gate-styles.js', 'path-wall.js', 'path-volume.js']) {
    assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(/.test(readFileSync(join(app, 'js', 'ui', 'screens', f), 'utf8')), `${f}: color escrito a mano`);
  }
});

test('puertas: los tejados de las torres son pirámides (cara con luz y cara en sombra) con el fondo de la cara lateral', () => {
  const [dx, dy] = depth(CITY.towerD);
  for (const style of STYLES) {
    const roof = gateStyle(style).roof === 'slate' ? 'land-slate' : 'land-tile';
    const shapes = shapesOf(eraGate(X, Y, { style }));
    const lit = shapes.filter((s) => cls(s) === roof).map((s) => pointsOf(s.attrs.d)).filter((p) => p.length === 3);
    const dark = shapes.filter((s) => cls(s) === `${roof}-2`).map((s) => pointsOf(s.attrs.d)).filter((p) => p.length === 3);
    for (const x of [X - CITY.half - CITY.tower, X + CITY.half]) {
      const apexX = x + CITY.tower / 2 + dx / 2;
      const front = lit.find((p) => near(p[2][0], apexX));
      const side = dark.find((p) => near(p[2][0], apexX));
      assert.ok(front && side, `${style || 'por defecto'}: la torre de x=${x} no tiene tejado de dos caras`);
      // Cara en sombra: de la esquina de delante a la de atrás con el mismo desplazamiento que la cara lateral.
      const [fr, br] = side;
      assert.ok(near(br[0] - fr[0], dx) && near(fr[1] - br[1], dy), `${style}: el tejado no sigue la perspectiva de la torre`);
      assert.ok(near(front[1][0], fr[0]) && near(front[1][1], fr[1]), `${style}: las dos caras del tejado no comparten arista`);
      assert.ok(front[2][1] < Y - CITY.towerH - dy, `${style}: tejado plano`);
    }
  }
});

test('puertas: asentadas en el suelo (zócalo que entra en la tierra, más alto en la puerta, contacto y sombra al pie)', () => {
  const [bx, by] = depth(WALL_BACK);
  const yw = Y - by;
  for (const style of STYLES) {
    const shapes = shapesOf(eraGate(X, Y, { style }));
    const plinths = shapes.filter((s) => cls(s) === 'gate-plinth').map(boxOf);
    assert.ok(plinths.some((b) => b.x0 < 0) && plinths.some((b) => b.x1 > MAP_W), `${style}: el zócalo de la muralla no corre de borde a borde`);
    const gate = plinths.filter((b) => near(b.y1, Y + 1, 0.6) && b.x0 >= X - CITY.half - CITY.tower - 2);
    assert.ok(gate.length >= 2, `${style}: la puerta no lleva su zócalo propio`);
    assert.ok(gate.every((b) => b.x1 <= X - CITY.arch + 1.5 || b.x0 >= X + CITY.arch - 1.5 || b.x1 - b.x0 < 6), `${style}: el zócalo tapa el paso del arco`);
    const tall = (b) => b.y1 - b.y0;
    assert.ok(Math.max(...gate.map(tall)) > Math.max(...plinths.filter((b) => b.x0 < 0).map(tall)) + 2, `${style}: el zócalo de la puerta no es más alto que el de la muralla`);
    assert.ok(plinths.every((b) => b.y1 > b.y0 + 4), `${style}: el zócalo es una raya`);
    const contact = shapes.filter((s) => cls(s) === 'gate-contact').map(boxOf);
    assert.ok(contact.some((b) => b.x0 < 0 && b.x1 > MAP_W && b.y0 <= yw && b.y1 >= yw), `${style}: la muralla sin sombra de contacto al pie`);
    assert.ok(contact.some((b) => b.y0 <= Y && b.y1 >= Y && b.x1 - b.x0 < MAP_W), `${style}: la puerta sin sombra de contacto al pie`);
    const shade = shapes.filter((s) => cls(s) === 'land-shade').map(boxOf);
    assert.ok(shade.length && shade.every((b) => b.y0 >= yw - 1.5 && b.y1 <= Y + 8), `${style}: la sombra no está al pie`);
    assert.ok(shade.every((b) => b.x0 >= -14 + 2), `${style}: la sombra no va corrida a la derecha como la de las casas`);
    assert.ok(bx > 0, 'la muralla no va retranqueada');
  }
});

test('murallas: de borde a borde, con paseo de ronda, retranqueadas tras la puerta y por debajo de su franja', () => {
  const [bx, by] = depth(WALL_BACK);
  for (const style of STYLES) {
    const shapes = shapesOf(eraGate(X, Y, { style }));
    const xl = X - CITY.half - CITY.tower;
    const xr = X + CITY.half + CITY.tower;
    const fronts = shapes.filter((s) => /^(land-front|gate-rubble|gate-lime)$/.test(cls(s))).map(boxOf);
    const leftWall = fronts.find((b) => b.x0 < 0 && near(b.y1, Y - by, 0.6));
    const rightWall = fronts.find((b) => b.x1 > MAP_W && near(b.y1, Y - by, 0.6));
    assert.ok(leftWall && rightWall, `${style || 'por defecto'}: la muralla acaba de golpe dentro del mapa`);
    assert.ok(near(leftWall.x1, xl + bx, 0.6) && near(rightWall.x0, xr + bx, 0.6), `${style}: la muralla no empalma con las torres`);
    // Paseo de ronda: un techo (land-top) de verdad, que se va hacia atrás, a la derecha.
    const [, dyw] = depth(18);
    const tops = shapes.filter((s) => cls(s) === 'land-top').map(boxOf);
    assert.ok(tops.some((b) => b.x0 < 0 && b.y0 < leftWall.y0 - 2 && b.y1 - b.y0 >= dyw - 0.5), `${style}: la muralla es una banda plana`);
    const wallShapes = shapes.map(boxOf).filter((b) => b.x1 < xl - 1 || b.x0 > xr + depth(CITY.towerD)[0] + 1);
    assert.ok(wallShapes.every((b) => b.y0 >= Y - WALL_TOP - 0.5), `${style}: la muralla sube por encima de su franja`);
  }
});

test('murallas: ninguna casa, árbol ni detalle del paisaje encima de la franja de la muralla (épocas y ramas)', () => {
  const { eras } = pathLayout(real);
  const gates = [
    ...eras.filter((e) => e.gate).map((e) => ({ file: e.id, gate: e.gate })),
    ...(real.branches || []).map((b) => ({ file: `rama-${b.id}`, gate: branchLayout(real, b).gate })),
  ];
  const free = (s) => !/\b(tint|k-shade|land-shade)\b/.test(cls(s)) && !s.groups.some((g) => 'data-river' in g || 'data-lake' in g || 'data-bridge' in g);
  for (const { file, gate } of gates) {
    const svg = readFileSync(join(app, 'img', 'mapa', `${file}.svg`), 'utf8');
    const band = { y0: gate.y - WALL_TOP, y1: gate.y + 2 };
    const over = shapesOf(svg).filter(free).map(boxOf).filter((b) => b.x1 - b.x0 < 150 && b.y1 > band.y0 && b.y0 < band.y1);
    assert.equal(over.length, 0, `${file}: ${over.length} piezas del paisaje en la franja de la muralla (y ${band.y0}–${band.y1}), p. ej. ${JSON.stringify(over[0])}`);
  }
});

test('puertas: las ventanas de las torres y los faroles se encienden de noche; la caja de la puerta sigue a la vista', () => {
  for (const style of STYLES) {
    const svg = eraGate(X, Y, { style });
    assert.ok((svg.match(/data-lamp/g) || []).length >= 6, `${style}: faltan luces de noche en la puerta`);
  }
  const box = eraPlace(X, Y).box;
  const peaks = shapesOf(eraGate(X, Y)).filter((s) => /land-tile/.test(cls(s))).map(boxOf);
  assert.ok(near(Math.min(...peaks.map((b) => b.y0)), box.top, 0.6), 'el pico de las torres no es lo alto de la puerta');
  assert.ok(box.x1 - box.x0 <= MAP_W / 2 && box.atticAt > 0 && box.atticAt + box.atticH < 1, 'la caja de la puerta o su ático no caben');
  // Cada rama con paisaje propio lleva el guiño de su paisaje (o el de por defecto).
  for (const b of real.branches || []) assert.ok(gateStyle(branchLand(b)).wall, `${b.id}: sin estilo de puerta`);
});
