// El carruaje del mapa nunca pisa una parada: frena a su lado, espera y reaparece al otro lado (ui/map-cart-route.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CART_STOP_MS, boxDistance, cartLegs, cartTimeline } from '../app/js/ui/map-cart-route.js';

const CLEAR = 18;          // medio carruaje en diagonal más el hueco (px)
const SPEED = 11;          // px/s
const TIME_STEP_MS = 20;

// Sendero en zigzag de abajo arriba (como el del mapa), con paradas encima: un cuadro redondo y su etiqueta al lado.
const trail = Array.from({ length: 300 }, (_, i) => ({ x: 200 + 90 * Math.sin(i / 25), y: 900 - i * 3 }));
const nodes = [40, 110, 180, 250].flatMap((i) => {
  const { x, y } = trail[i];
  return [{ x0: x - 29, y0: y - 29, x1: x + 29, y1: y + 29 }, { x0: x + 29, y0: y - 14, x1: x + 150, y1: y + 14 }];
});

// Posición del carruaje en el instante t, interpolando entre fotogramas como la Web Animations API (lineal).
function positionAt(frames, t) {
  const k = frames.findIndex((f) => f.t >= t);
  if (k <= 0) return frames[Math.max(k, 0)];
  const [a, b] = [frames[k - 1], frames[k]];
  const u = b.t === a.t ? 1 : (t - a.t) / (b.t - a.t);
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
}

function seeded(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

test('carruaje: en ningún momento del recorrido está dentro del área de una parada', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const pts = seed % 2 ? trail : [...trail].reverse();
    const legs = cartLegs(pts, nodes, { clear: CLEAR, run: 400, rand: seeded(seed) });
    assert.ok(legs.length, `semilla ${seed}: sin paseo`);
    const { frames, duration } = cartTimeline(legs, { speed: SPEED });
    for (let t = 0; t <= duration; t += TIME_STEP_MS) {
      const p = positionAt(frames, t);
      for (const b of nodes) assert.ok(boxDistance(p, b) > CLEAR - 1e-9, `semilla ${seed}: el carruaje pisa una parada a los ${t} ms`);
    }
  }
});

test('carruaje: frena junto a la parada, espera un momento y sigue por el otro lado', () => {
  const legs = cartLegs(trail, nodes, { clear: CLEAR, run: 400, rand: () => 0 });
  assert.ok(legs.length >= 2 && legs[0].stop, 'no llega a ninguna parada');
  const { frames } = cartTimeline(legs, { speed: SPEED });
  const end = legs[0].pts[legs[0].pts.length - 1];
  const still = frames.filter((f) => f.x === end.x && f.y === end.y);
  assert.ok(still[still.length - 1].t - still[0].t >= CART_STOP_MS, 'no se para el rato de la parada');
  assert.ok(still.some((f) => f.opacity === 1) && still[still.length - 1].opacity === 0, 'no se queda a la vista parado y luego se va');
  const after = legs[1].pts[0];
  assert.ok(after.y < end.y - 2 * CLEAR, 'no reaparece al otro lado de la parada');
  // Frena al llegar: el último tramo antes de parar va más lento que la marcha.
  const moving = frames.slice(0, legs[0].pts.length);
  const gap = (i) => Math.hypot(moving[i].x - moving[i - 1].x, moving[i].y - moving[i - 1].y) / (moving[i].t - moving[i - 1].t);
  assert.ok(gap(moving.length - 1) < gap(Math.floor(moving.length / 2)) / 2, 'no frena antes de la parada');
});

test('carruaje: duraciones con nombre y sin color a mano', () => {
  const js = readFileSync(new URL('../app/js/ui/map-cart-route.js', import.meta.url), 'utf8');
  assert.ok(CART_STOP_MS >= 1000 && CART_STOP_MS <= 1500);
  assert.ok(!/#[0-9a-f]{3,8}\b|rgba?\(/i.test(js));
});
