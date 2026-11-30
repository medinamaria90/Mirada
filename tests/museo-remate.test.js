// Remate del mapa (30/11): arriba del todo, «Tu museo» no tenía tinte propio y su fondo quedaba vacío (de noche, un
// rectángulo negro de bordes rectos, con la colina cortada en horizontal y el camino acabando en el aire). Ahora sigue el
// prado de la última época con su luz, se funde con el fondo por arriba y el camino muere en la escalinata de la puerta.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildIndex } from '../app/js/engine/catalog.js';
import { emptyProgress } from '../app/js/engine/progress.js';
import { renderPathMap, pathLayout, MAP_W } from '../app/js/ui/screens/path-map.js';
import { MUSEUM_DOOR } from '../app/js/ui/screens/path-layout.js';
import { museumArt } from '../app/js/ui/screens/path-art.js';

const read = (p) => readFileSync(new URL(`../app/${p}`, import.meta.url), 'utf8');
const real = buildIndex(JSON.parse(read('data/catalog.json')));
globalThis.document = { documentElement: {} };
globalThis.getComputedStyle = () => ({ getPropertyValue: () => '#000000' });

test('el museo lleva el prado de la última época, con su luz, y se funde por arriba sin borde recto', () => {
  const html = renderPathMap({ index: real, store: { get: () => ({ progress: emptyProgress() }) } });
  const li = html.match(/<li class="path-museum[^"]*" style="([^"]*)"/);
  assert.ok(li, 'sin museo');
  const last = pathLayout(real).eras.at(-1).id;
  assert.match(li[1], new RegExp(`--era-tint:var\\(--map-tint-${last}\\)`), 'el museo no lleva el tinte de la última época: su fondo queda sin pintar');
  const vivo = read('css/mapa-vivo.css');
  assert.match(vivo, /\.path-museum \{ background: linear-gradient\(to bottom, transparent, var\(--lit-tint\) var\(--map-museum-fade\)\); \}/, 'lo alto del museo corta en recto con el fondo');
  assert.match(read('css/brand.css'), /--map-museum-fade: \d+%;/);
});

// Ancho de móvil: el SVG se estira al ancho (preserveAspectRatio none), así que basta con que el suelo cubra de borde a
// borde del viewBox y llegue hasta debajo del edificio; lo demás es el fondo de la propia caja, ya con su tinte.
test('la loma del museo cubre todo el ancho y el camino acaba bajo la escalinata de la puerta', () => {
  const { back, front } = museumArt();
  const hill = back.match(/<path class="tint" d="M(-?\d+) (\d+)V\d+C[^"]*?(\d+) \d+V(\d+)Z"\/>/);
  assert.ok(hill, 'sin loma del mismo prado: la colina gris queda cortada en horizontal');
  assert.ok(Number(hill[1]) <= 0 && Number(hill[3]) >= MAP_W, 'la loma no llega de borde a borde');
  const steps = [...front.matchAll(/<rect class="land-front" x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"\/>/g)].map((m) => m.slice(1).map(Number));
  assert.ok(steps.length >= 2, 'sin escalinata delante del sendero');
  const [x, y, w, h] = steps.at(-1);
  assert.ok(MUSEUM_DOOR.x > x && MUSEUM_DOOR.x < x + w && MUSEUM_DOOR.y > y && MUSEUM_DOOR.y <= y + h + 1, 'el camino no acaba bajo la escalinata');
  const html = renderPathMap({ index: real, store: { get: () => ({ progress: emptyProgress() }) } });
  const museum = html.slice(html.lastIndexOf('<li class="path-museum'));
  assert.ok(museum.indexOf('path-museum-art is-front') > museum.indexOf('class="path-trail'), 'la escalinata no va delante del sendero');
  assert.match(read('css/main.css'), /\.path-museum-art\.is-front[^{]*\{ z-index: 2; \}/);
});
