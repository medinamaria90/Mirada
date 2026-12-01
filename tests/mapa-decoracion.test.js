// Decoración del mapa (tools/mapa_svg.py, ui/screens/path-art.js, ui/map-land.js): casas y edificios dentro del margen
// seguro (ni cortados por el borde ni bajo la barra lateral), torres de las puertas con su pico entero, sombras al pie
// como las de las casas, luces tapadas por lo que tienen delante, barcas solo en el agua, nada montado encima de otra
// cosa y las piezas que no se entendían (peñasco, ruina, farola, café) rehechas. Sin navegador.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { shapesOf, boxOf, piecesOf, union } from './lib/svg-cajas.js';
import { lampCovers } from '../app/js/ui/lamp-cover.js';
import { startArt, eraGate, eraPlace } from '../app/js/ui/screens/path-art.js';
import { MAP_W, START_GATE_X, START_GATE_Y } from '../app/js/ui/screens/path-layout.js';
import { buildIndex } from '../app/js/engine/catalog.js';
import { pathLayout } from '../app/js/ui/screens/path-map.js';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..', 'app');
const dir = join(app, 'img', 'mapa');
const landscapes = readdirSync(dir).filter((f) => f.endsWith('.svg')).map((f) => ({ f, svg: readFileSync(join(dir, f), 'utf8') }));
const SAFE = { left: 6, right: MAP_W - 40 };   // tools/mapa_margen.py (SEGURO): la barra lateral y algo de aire
const TOL = 0.6;
const overlap = (a, b) => {
  const ix = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
  const iy = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  const area = (q) => (q.x1 - q.x0) * (q.y1 - q.y0);
  return ix > 0 && iy > 0 ? (ix * iy) / Math.min(area(a), area(b)) : 0;
};

test('decoración: ninguna casa, edificio ni farola se sale del margen seguro (borde y barra lateral), en ningún tramo', () => {
  let n = 0;
  for (const { f, svg } of landscapes) {
    for (const p of piecesOf(svg, 'data-edificio')) {
      n++;
      assert.ok(p.box.x0 >= SAFE.left - TOL && p.box.x1 <= SAFE.right + TOL,
        `${f}: ${p.attrs['data-edificio']} en x ${p.box.x0.toFixed(1)}–${p.box.x1.toFixed(1)}, fuera de ${SAFE.left}–${SAFE.right}`);
    }
  }
  assert.ok(n > 300, `pocos edificios medidos (${n}): ¿se han perdido las marcas data-edificio?`);
  // La puerta de salida: casas, torrecilla y luces de detrás de la muralla, también dentro.
  const back = shapesOf(`<svg>${startArt().back}</svg>`).filter((s) => /land-tile|land-window/.test(s.attrs.class || '') || 'data-lamp' in s.attrs);
  for (const s of back) {
    const b = boxOf(s);
    assert.ok(b.x0 >= SAFE.left - TOL && b.x1 <= SAFE.right + TOL, `puerta de salida: casa o luz en x ${b.x0}–${b.x1}`);
  }
});

test('decoración: ningún edificio asoma por encima ni por debajo de su tramo (lo que se sale, se recorta)', () => {
  for (const { f, svg } of landscapes) {
    const h = Number(svg.match(/viewBox="0 0 \d+ (\d+)"/)[1]);
    for (const p of piecesOf(svg, 'data-edificio')) {
      assert.ok(p.box.y0 >= 0 && p.box.y1 <= h, `${f}: ${p.attrs['data-edificio']} cortado por el borde de su tramo (y ${p.box.y0.toFixed(1)}–${p.box.y1.toFixed(1)} de ${h})`);
    }
  }
});

test('decoración: Sagrada Familia, Pedrera, Secesión y noria se entienden y se encienden de noche; montañas de cordillera', () => {
  const svg = landscapes.find((l) => l.f === 'simbolismo-modernismo.svg').svg;
  const pieces = piecesOf(svg, 'data-edificio');
  const of = (k) => pieces.find((p) => p.attrs['data-edificio'] === k);
  const lamps = (p) => p.shapes.filter((s) => 'data-lamp' in s.attrs).length;
  const sagrada = of('sagrada');
  assert.ok(lamps(sagrada) >= 4, 'la Sagrada Familia sin portada ni rosetón encendidos');
  assert.ok(!sagrada.shapes.some((s) => s.tag === 'circle' && /k-gold/.test(s.attrs.class || '')), 'quedan puntitos sueltos en las agujas');
  const pedrera = of('pedrera');
  const front = pedrera.shapes.find((s) => s.tag === 'path' && /k-stone-front/.test(s.attrs.class || ''));
  assert.ok(!/[HL]/.test(front.attrs.d) && (front.attrs.d.match(/Q/g) || []).length >= 6, 'la fachada de la Pedrera tiene líneas rectas');
  assert.ok(lamps(pedrera) >= 8 && !pedrera.shapes.some((s) => s.tag === 'rect' && /k-stone-front/.test(s.attrs.class || '')), 'la Pedrera es un bloque liso o sin luces');
  assert.equal(pieces.filter((p) => p.attrs['data-edificio'] === 'secesion').length, 1, 'la cúpula de la Secesión sale repetida');
  assert.ok(lamps(of('secesion')) >= 2, 'la Secesión sin luz');
  assert.ok(lamps(of('noria')) >= 16, 'la noria sin lucecitas en cabinas y radios');
  for (const { f, svg: land } of landscapes.filter((l) => /romanticismo|realismo/.test(l.f))) {
    const caps = shapesOf(land).filter((s) => s.tag === 'path' && /k-stone-top/.test(s.attrs.class || '') && (s.attrs.d.match(/L/g) || []).length >= 10);
    if (/^romanticismo/.test(f)) assert.ok(caps.length >= 1, `${f}: montañas sin nieve dentada`);
  }
});

test('decoración: las torres de las puertas acaban en su pico entero (nada lo recorta)', () => {
  const real = buildIndex(JSON.parse(readFileSync(join(app, 'data', 'catalog.json'), 'utf8')));
  const { eras } = pathLayout(real);
  for (const era of eras.filter((e) => e.gate)) {
    const top = eraPlace(era.gate.x, era.gate.y).box.top;
    assert.ok(top >= 0, `${era.id}: el pico de la puerta (y ${top}) queda por encima de su tramo`);
  }
  // La de salida está tan abajo que su pico asoma por encima de su tramo: su dibujo no recorta lo que se sale.
  const top = eraPlace(START_GATE_X, START_GATE_Y).box.top;
  const peaks = shapesOf(`<svg>${eraGate(START_GATE_X, START_GATE_Y)}</svg>`).filter((s) => /land-tile/.test(s.attrs.class || ''));
  assert.ok(Math.min(...peaks.map((s) => boxOf(s).y0)) <= top + TOL, 'el pico de la torre no llega a lo alto de la puerta');
  const css = readFileSync(join(app, 'css', 'main.css'), 'utf8');
  if (top < 0) assert.match(css, /\.path-start-art\s*\{[^}]*overflow:\s*visible/, 'el pico de la puerta de salida se recorta');
});

test('decoración: la sombra de las puertas y de la muralla es la de las casas (suave, elíptica, al pie y simétrica)', () => {
  const gate = shapesOf(`<svg>${eraGate(200, 300)}</svg>`);
  assert.ok(!gate.some((s) => /gate-shadow/.test(s.attrs.class || '')), 'queda la sombra en paralelogramo');
  const shade = gate.filter((s) => s.tag === 'ellipse' && /land-shade/.test(s.attrs.class || ''));
  assert.ok(shade.length >= 1 && shade.length <= 2, 'la puerta lleva su sombra suave y la de contacto, elípticas');
  const walls = union(gate.filter((s) => !/shade|vault|moon/.test(s.attrs.class || '')).map(boxOf));
  const b = boxOf(shade[0]);
  assert.ok(gate.some((s) => s.tag === 'rect' && /land-side/.test(s.attrs.class || '') && Number(s.attrs.y) + Number(s.attrs.height) > 300), 'la puerta sin zócalo hundido en el suelo');
  const roofs = gate.filter((s) => /land-tile/.test(s.attrs.class || ''));
  assert.ok(roofs.some((s) => /land-tile-2/.test(s.attrs.class) && /L.*L/.test(s.attrs.d)), 'los tejados de las torres no tienen cara lateral de pirámide');
  assert.ok(Math.abs((b.x0 + b.x1) / 2 - (walls.x0 + walls.x1) / 2) < 4, 'la sombra no va centrada bajo la puerta');
  assert.ok(b.x0 >= walls.x0 - 2 && b.x1 <= walls.x1 + 6, 'la sombra sobresale de la puerta');
  assert.ok(b.y1 - b.y0 <= 14 && Math.abs(Number(shade[0].attrs.cy) - 300) <= 3, 'la sombra no está al pie');
  const back = shapesOf(`<svg>${startArt().back}</svg>`);
  const wallShades = back.filter((s) => s.tag === 'ellipse' && /land-shade/.test(s.attrs.class || '') && boxOf(s).x1 - boxOf(s).x0 > 100);
  assert.equal(wallShades.length, 2, 'cada lienzo de la muralla, con su sombra al pie');
  const css = readFileSync(join(app, 'css', 'main.css'), 'utf8') + readFileSync(join(app, 'css', 'mapa-vivo.css'), 'utf8');
  assert.ok(!/gate-shadow/.test(css), 'la sombra de la puerta sigue con su color de noche propio');
});

test('luces: cada una la tapa lo que se pinta después y la pisa (casa, árbol o torre), no las sombras ni otras luces', () => {
  const box = (x, y, w, h) => ({ x, y, w, h });
  const items = [
    { box: box(10, 10, 4, 5), lamp: true },          // 0: ventana de la casa de atrás
    { box: box(0, 12, 30, 20) },                      // 1: la casa de delante
    { box: box(40, 10, 4, 5), lamp: true },          // 2: ventana sin nada delante
    { box: box(36, 14, 20, 4), clear: true },        // 3: una sombra translúcida
    { box: box(41, 11, 2, 2), lamp: true },          // 4: otra luz
    { box: box(60, 10, 4, 5), lamp: true },          // 5: ventana tras un árbol
    { box: box(58, 4, 12, 12) },                     // 6: la copa del árbol
    { box: box(100, 100, 10, 10) },                  // 7: algo lejos
  ];
  const covers = lampCovers(items);
  assert.deepEqual(covers.get(0), [1]);
  assert.ok(!covers.has(2), 'una sombra u otra luz no tapan');
  assert.deepEqual(covers.get(5), [6]);
  assert.ok(!covers.has(4));
  // En los paisajes de verdad: hay luces tapadas por casas y por árboles de delante (las del Barroco que se veían).
  const barroco = landscapes.find((l) => l.f === 'barroco.svg').svg;
  const shapes = shapesOf(barroco);
  const real = lampCovers(shapes.map((s) => {
    const b = boxOf(s);
    return { box: { x: b.x0, y: b.y0, w: b.x1 - b.x0, h: b.y1 - b.y0 }, lamp: 'data-lamp' in s.attrs, clear: /k-shade|tint/.test(s.attrs.class || '') || 'opacity' in s.attrs || s.attrs.fill === 'none' };
  }));
  const by = (pred) => [...real.values()].some((over) => over.some((j) => pred(shapes[j])));
  assert.ok(by((s) => s.groups.some((g) => 'data-sway' in g)), 'ninguna luz del Barroco queda tapada por un árbol');
  assert.ok(by((s) => s.groups.some((g) => 'data-edificio' in g)), 'ninguna luz del Barroco queda tapada por una casa de delante');
  // La capa de luces aplica esas tapas como máscara y mantiene el encendido en tandas y el parpadeo.
  const land = readFileSync(join(app, 'js', 'ui', 'map-land.js'), 'utf8');
  assert.ok(/lampCovers\(/.test(land) && /setAttribute\('mask'/.test(land), 'la capa de luces no usa las tapas');
  assert.ok(/lamp-flicker/.test(land) && /LAMP_GROUPS/.test(land), 'se ha perdido el parpadeo o las tandas de luces');
});

test('luces: una ventana pisada por la puerta de su casa queda por encima (la puerta se pinta antes)', () => {
  for (const { f, svg } of landscapes) {
    for (const p of piecesOf(svg, 'data-edificio')) {
      const lamps = p.shapes.filter((s) => 'data-lamp' in s.attrs);
      if (!lamps.length) continue;
      const first = p.shapes.indexOf(lamps[0]);
      const doors = p.shapes.slice(first).filter((s) => s.tag === 'path' && /k-stone-side/.test(s.attrs.class || '') && /a4 4 0 0 1 8 0/.test(s.attrs.d || ''));
      assert.equal(doors.length, 0, `${f}: ${p.attrs['data-edificio']} pinta la puerta encima de sus ventanas`);
    }
  }
});

test('decoración: nada se monta encima de otra cosa (fuentes, farolas, obeliscos y columnas, con margen)', () => {
  const MONUMENTS = new Set(['fuente', 'farola', 'obelisco', 'columna']);
  const MAX = 0.2;
  for (const { f, svg } of landscapes) {
    const pieces = [...piecesOf(svg, 'data-edificio').map((p) => ({ kind: p.attrs['data-edificio'], box: p.box })),
      ...piecesOf(svg, 'data-sway').map((p) => ({ kind: 'árbol', box: p.box }))];
    pieces.forEach((a, i) => pieces.slice(i + 1).forEach((b) => {
      if (!MONUMENTS.has(a.kind) && !MONUMENTS.has(b.kind)) return;
      const o = overlap(a.box, b.box);
      assert.ok(o <= MAX, `${f}: ${a.kind} y ${b.kind} se montan (${Math.round(o * 100)} %) en y ${Math.round(a.box.y1)}`);
    }));
  }
});

test('decoración: farolas solo junto a un edificio o una plaza, con su poste y su base (nunca sueltas)', () => {
  for (const { f, svg } of landscapes) {
    const pieces = piecesOf(svg, 'data-edificio');
    for (const lamp of pieces.filter((p) => p.attrs['data-edificio'] === 'farola')) {
      const near = pieces.some((p) => p !== lamp && p.attrs['data-edificio'] !== 'farola'
        && Math.abs(p.box.y1 - lamp.box.y1) < 50 && p.box.x0 - 20 < lamp.box.x1 && lamp.box.x0 - 20 < p.box.x1);
      assert.ok(near, `${f}: farola suelta en (${Math.round(lamp.box.x0)}, ${Math.round(lamp.box.y1)})`);
      const post = lamp.shapes.filter((s) => s.tag === 'rect' && !('data-lamp' in s.attrs)).map(boxOf);
      assert.ok(post.some((b) => b.x1 - b.x0 >= 2 && b.y1 - b.y0 >= 10), `${f}: farola sin poste visible`);
    }
  }
});

test('decoración: castillo y faro sobre un peñasco de roca (no una pirámide lisa), con la sombra al pie', () => {
  const rocks = landscapes.flatMap(({ f, svg }) => piecesOf(svg.replace(/class="k-shade"/g, 'class="k-sombra"'), 'data-edificio')
    .filter((p) => ['castillo', 'faro'].includes(p.attrs['data-edificio'])).map((p) => ({ f, p })));
  assert.ok(rocks.length >= 2, 'no hay castillo ni faro');
  for (const { f, p } of rocks) {
    const shades = p.shapes.filter((s) => /k-sombra/.test(s.attrs.class || ''));
    assert.equal(shades.length, 1, `${f}: ${p.attrs['data-edificio']} con sombras sueltas encima de la roca`);
    const rest = union(p.shapes.filter((s) => !shades.includes(s)).map(boxOf));
    assert.ok(Number(shades[0].attrs.cy) >= rest.y1 - 3, `${f}: la sombra no va al pie del peñasco`);
    const rock = p.shapes.find((s) => s.tag === 'path' && /k-stone-front/.test(s.attrs.class || ''));
    assert.ok((rock.attrs.d.match(/L/g) || []).length >= 8, `${f}: la base del ${p.attrs['data-edificio']} no tiene silueta de roca`);
  }
});

test('decoración: la abadía en ruinas tiene el muro roto en escalones y sillares caídos; el café, el toldo en la fachada', () => {
  for (const { f, svg } of landscapes) {
    const pieces = piecesOf(svg, 'data-edificio');
    for (const ruin of pieces.filter((p) => p.attrs['data-edificio'] === 'ruina')) {
      const front = ruin.shapes.find((s) => s.tag === 'path' && /k-stone-front/.test(s.attrs.class || ''));
      assert.ok(!/[QC]/.test(front.attrs.d) && (front.attrs.d.match(/L/g) || []).length >= 10, `${f}: el muro de la ruina no está roto en escalones`);
      const stones = ruin.shapes.filter((s) => s.tag === 'rect' && boxOf(s).y1 - boxOf(s).y0 <= 3);
      assert.ok(stones.length >= 2, `${f}: la ruina sin sillares caídos al pie`);
    }
    for (const cafe of pieces.filter((p) => p.attrs['data-edificio'] === 'cafe')) {
      const awning = cafe.shapes.filter((s) => /k-awning/.test(s.attrs.class || '')).map(boxOf);
      const facade = cafe.shapes.find((s) => s.tag === 'rect' && /k-stone-front/.test(s.attrs.class || ''));
      const fb = boxOf(facade);
      assert.ok(awning.every((b) => b.y0 >= fb.y0 - 1 && b.y1 <= fb.y1), `${f}: el toldo del café flota fuera de su fachada`);
    }
  }
});

test('agua: las barcas pintadas flotan en un lago o un río pintado; las que navegan solas, también', async () => {
  const nums = (s) => s.split(' ').map(Number);
  const waters = landscapes.map(({ f, svg }) => {
    const rivers = [...svg.matchAll(/data-river="([^"]*)"/g)].map((m) => { const [x0, x1, y, h, wave] = nums(m[1]); return { x0, x1, y, h, wave }; });
    const lakes = [...svg.matchAll(/data-lake="([^"]*)"/g)].map((m) => { const [cx, y, rx, ry] = nums(m[1]); return { cx, y, rx, ry }; });
    const boats = [...svg.matchAll(/data-boat="([^"]*)"/g)].map((m) => nums(m[1]));
    return { f, rivers, lakes, boats };
  });
  const { riverCenter } = await import('../app/js/ui/map-scene.js');
  const inLake = (k, x, y) => ((x - k.cx) / k.rx) ** 2 + ((y - k.y) / k.ry) ** 2 <= 1;
  const inRiver = (r, x, y) => Math.abs(y - riverCenter(r, x)) <= r.h / 2;
  let painted = 0;
  for (const { f, rivers, lakes, boats } of waters) {
    for (const [x, y, w] of boats) {
      painted++;
      const ok = [x + 2, x + w - 2].every((px) => lakes.some((k) => inLake(k, px, y)) || rivers.some((r) => inRiver(r, px, y)));
      assert.ok(ok, `${f}: barca en (${x}, ${y}) sin agua debajo`);
    }
  }
  assert.ok(painted > 5, 'no se han encontrado las barcas pintadas (data-boat)');
  // Barcas y nadadores de paso (map-critters.js): cada punto visible de su recorrido cae en el agua.
  const route = [];
  const stub = () => ({ className: '', setAttribute() {}, set innerHTML(v) {}, remove() {}, animate(frames) { route.push(frames); return { finished: Promise.resolve() }; } });
  globalThis.document = { ...(globalThis.document || {}), createElement: stub };
  const critters = await import('../app/js/ui/map-critters.js');
  for (const { f, rivers, lakes } of waters) {
    const scene = { rivers, lakes, bridges: [], trees: [], free: [], trail: [], sx: 1, sy: 1, inView: () => true, px: (x, y) => [x, y], li: { querySelector: () => null }, svg: { after() {} } };
    for (let k = 0; k < 20; k++) {
      route.length = 0;
      for (const go of [critters.sailRiver, critters.rowAcross, critters.swim, critters.driftLake]) go(scene);
      for (const frames of route) {
        for (const fr of frames.filter((q) => q.opacity > 0)) {
          const [x, y] = fr.transform.match(/translate\((-?[\d.]+)px, (-?[\d.]+)px\)/).slice(1).map(Number);
          const ok = lakes.some((l) => inLake(l, x, y)) || rivers.some((r) => inRiver(r, Math.max(r.x0, Math.min(r.x1, x)), y));
          assert.ok(ok, `${f}: algo navega fuera del agua en (${x}, ${y})`);
        }
      }
    }
  }
});

test('Rococó: un tramo lleno (palacio con jardín a la francesa, templete, columpio, pabellón chinesco y fuentes)', () => {
  const svg = landscapes.find((l) => l.f === 'rococo-neoclasicismo.svg').svg;
  const kinds = piecesOf(svg, 'data-edificio').map((p) => p.attrs['data-edificio']);
  for (const k of ['templete', 'pabellon', 'fuente', 'casa_larga']) assert.ok(kinds.includes(k), `falta ${k} en el Rococó`);
  assert.ok(kinds.length >= 14, `el Rococó sigue con pocas piezas (${kinds.length})`);
  const shapes = shapesOf(svg);
  // El jardín es suelo: el paseo del eje en trapecio, sin un rectángulo de fondo que parezca un cartel.
  assert.ok(shapes.some((s) => /k-hay/.test(s.attrs.class || '') && s.tag === 'path'), 'sin jardín a la francesa');
  assert.ok(!shapes.some((s) => /k-hay/.test(s.attrs.class || '') && s.tag === 'rect' && boxOf(s).x1 - boxOf(s).x0 >= 40), 'el jardín sigue siendo un rectángulo de cartel');
  assert.ok(shapes.some((s) => /k-bloom/.test(s.attrs.class || '') && s.tag === 'path'), 'sin la dama del columpio');
});

test('Rococó: el globo de Montgolfier cruza de lado a lado por franjas sin paradas ni carteles, y solo ahí', async () => {
  const real = buildIndex(JSON.parse(readFileSync(join(app, 'data', 'catalog.json'), 'utf8')));
  const era = pathLayout(real).eras.find((e) => e.id === 'rococo-neoclasicismo');
  const svg = landscapes.find((l) => l.f === 'rococo-neoclasicismo.svg').svg;
  const sky = svg.match(/data-sky="([^"]*)"/)[1].split(' ').map(Number);
  assert.ok(sky.length > 5, 'sin cielo para el globo');
  const AIR = 24;
  for (const y of sky) {
    for (const p of era.points) assert.ok(Math.abs(p.y - y) > AIR + 20, `el globo pasaría por la parada de y ${p.y}`);
  }
  assert.ok(landscapes.filter((l) => /data-sky=/.test(l.svg)).every((l) => /rococo/.test(l.f)), 'el globo sale en otras épocas');
  const route = [];
  globalThis.document = { ...(globalThis.document || {}), createElement: () => ({ className: '', setAttribute() {}, set innerHTML(v) {}, remove() {}, animate(frames) { route.push(frames); return { finished: Promise.resolve() }; } }) };
  const { balloon } = await import('../app/js/ui/map-critters.js');
  const scene = { sky, w: MAP_W, sx: 1, sy: 1, inView: () => true, px: (x, y) => [x, y], li: { querySelector: () => null }, svg: { after() {} } };
  for (let k = 0; k < 30; k++) balloon(scene);
  assert.equal(route.length, 30);
  for (const frames of route) {
    const pts = frames.map((fr) => fr.transform.match(/translate\((-?[\d.]+)px, (-?[\d.]+)px\)/).slice(1).map(Number));
    const ys = pts.map((p) => p[1]);
    assert.ok(Math.max(...ys) - Math.min(...ys) <= 6 && sky.some((y) => Math.abs(y - Math.max(...ys)) < 0.5), 'el globo se sale de su franja');
    assert.ok(Math.min(...pts.map((p) => p[0])) < 0 && Math.max(...pts.map((p) => p[0])) > MAP_W, 'el globo no cruza de lado a lado');
  }
  const life = readFileSync(join(app, 'js', 'ui', 'map-life.js'), 'utf8');
  assert.match(life, /\[1, balloon, day && /, 'el globo no es raro o sale de noche');
});
