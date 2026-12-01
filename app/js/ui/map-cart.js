// El carruaje del mapa vivo: recorre un trozo del sendero y, en cada parada que encuentra, frena a su lado, espera un
// momento y sigue por el otro lado sin pasar nunca por encima ni por debajo del nodo (map-cart-route.js).

import { at, play, spawn } from './map-actor.js';
import { cartLegs, cartTimeline } from './map-cart-route.js';

export const CART_SPEED = 10;      // unidades del SVG por segundo (el mapa mide 390 de ancho)
const CART_RUN = 150;              // sendero libre que recorre en cada paseo, en unidades del SVG
const CART_PATH = [0.12, 0.8];     // ni la entrada ni el final del tramo
const STOP_GAP_PX = 2;             // hueco entre el carruaje parado y la parada
// Lo que tapa una parada: el botón entero (cuadro o medallón y etiqueta) y el aro de niveles, que sobresale.
const NODE_PARTS = '.stages button, .stages a, .stages .level-ring';

// Carruaje visto desde arriba, mirando hacia +x (el caballo delante); simétrico, para ir en cualquier sentido.
export const CART_SVG = `<svg viewBox="0 0 30 12" aria-hidden="true" focusable="false">
  <ellipse class="cart-shade" cx="14" cy="6.8" rx="14" ry="5"/>
  <rect class="cart-wheel" x="1.5" y=".6" width="5" height="2" rx="1"/><rect class="cart-wheel" x="1.5" y="9.4" width="5" height="2" rx="1"/>
  <rect class="cart-wheel" x="9.5" y=".6" width="4" height="2" rx="1"/><rect class="cart-wheel" x="9.5" y="9.4" width="4" height="2" rx="1"/>
  <rect class="cart-body" x="0" y="2" width="14" height="8" rx="2"/><rect class="cart-roof" x="1.6" y="3.2" width="9" height="5.6" rx="1.4"/>
  <path class="cart-shaft" d="M14 4.4H19M14 7.6H19"/>
  <ellipse class="cart-horse" cx="23" cy="6" rx="4.6" ry="2.2"/><circle class="cart-horse" cx="28" cy="6" r="1.5"/>
</svg>`;

// Cajas (en píxeles del tramo) de todo lo que pinta una parada en el tramo.
function nodeBoxes(li, box) {
  return [...li.querySelectorAll(NODE_PARTS)].map((n) => n.getBoundingClientRect()).filter((r) => r.width && r.height)
    .map((r) => ({ x0: r.left - box.left, y0: r.top - box.top, x1: r.right - box.left, y1: r.bottom - box.top }));
}

export function cartRide(scene) {
  const { trail, li, sx, sy } = scene;
  if (trail.length < 2 || li.querySelector('.map-cart')) return null;
  const total = trail[trail.length - 1].l;
  let pts = trail.filter((s) => s.l >= total * CART_PATH[0] && s.l <= total * CART_PATH[1]).map((s) => ({ x: s.x * sx, y: s.y * sy }));
  if (Math.random() < 0.5) pts = pts.reverse();
  const el = spawn(scene, 'cart', CART_SVG);
  // Medio carruaje en diagonal: ni de frente ni de lado roza la parada.
  const clear = Math.hypot(el.offsetWidth, el.offsetHeight) / 2 + STOP_GAP_PX;
  const legs = cartLegs(pts, nodeBoxes(li, li.getBoundingClientRect()), { clear, run: CART_RUN * sx });
  if (!legs.length) {
    el.remove();
    return null;
  }
  const { frames, duration } = cartTimeline(legs, { speed: CART_SPEED * sx });
  const keyframes = frames.map((f) => ({
    offset: f.t / duration,
    transform: at(scene, f.x / sx, f.y / sy, { angle: f.angle }),
    opacity: f.opacity,
  }));
  return play(el, keyframes, duration);
}
