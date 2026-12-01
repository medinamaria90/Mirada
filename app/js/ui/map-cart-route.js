// Recorrido del carruaje por el sendero sin pisar nunca una parada (ni su medallón, ni su cuadro, ni su etiqueta): el
// sendero pasa por debajo de cada nodo, así que el carruaje frena antes de llegar, se queda un momento a su lado, como
// en una parada de verdad, se funde y reaparece al otro lado para seguir. Todo en píxeles del tramo y sin DOM (se
// prueba en tests/carro-paradas.test.js); map-cart.js mide las paradas y lo pone en marcha.

export const CART_STOP_MS = 1200;  // lo que se queda junto a la parada
export const CART_HOP_MS = 220;    // fundido al irse de la parada y al reaparecer al otro lado
const EDGE_MS = 700;               // aparece y se va fundido al principio y al final del paseo
const BRAKE_PX = 28;               // distancia en la que frena antes de la parada (y arranca después)
const APPROACH = [0.3, 0.6];       // parte del paseo que hace antes de llegar a la primera parada
const MIN_LEG = 1.5;               // un trozo libre más corto que esto (en largos de carruaje) no merece la pena

// Distancia de un punto a una caja {x0, y0, x1, y1} (0 si está dentro).
export function boxDistance(p, b) {
  const dx = Math.max(b.x0 - p.x, 0, p.x - b.x1);
  const dy = Math.max(b.y0 - p.y, 0, p.y - b.y1);
  return Math.hypot(dx, dy);
}

const isFree = (p, boxes, clear) => boxes.every((b) => boxDistance(p, b) > clear);
const length = (pts) => pts.reduce((sum, p, i) => sum + (i ? Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) : 0), 0);

// Trozos del sendero (puntos en orden de marcha) que quedan lejos de toda parada: a más de «clear» de cada caja.
export function freeRuns(pts, boxes, clear, minLength = 0) {
  const runs = [];
  let run = null;
  pts.forEach((p) => {
    if (isFree(p, boxes, clear)) {
      if (!run) { run = []; runs.push(run); }
      run.push(p);
    } else run = null;
  });
  return runs.filter((r) => r.length > 1 && length(r) >= minLength);
}

// Tramos del paseo: casi siempre empieza poco antes de una parada (rand de 0 a 1 elige cuál y a qué distancia), para que
// la parada sea lo que se ve, y recorre «run» píxeles de sendero libre saltándose las paradas. Cada tramo dice si acaba
// en una parada (frena y espera) o porque se acabó el paseo.
export function cartLegs(pts, boxes, { clear, run, rand = Math.random }) {
  const runs = freeRuns(pts, boxes, clear, MIN_LEG * 2 * clear);
  if (!runs.length) return [];
  const first = Math.floor(rand() * Math.max(1, runs.length - 1));
  const approach = run * (APPROACH[0] + rand() * (APPROACH[1] - APPROACH[0]));
  const legs = [];
  let left = run;
  for (let i = first; i < runs.length && left > 0; i++) {
    let leg = runs[i];
    if (i === first) {
      const start = leg.findIndex((p, k) => length(leg.slice(k)) <= approach);
      leg = leg.slice(Math.min(Math.max(start, 0), leg.length - 2));
    }
    const cut = [leg[0]];
    for (let k = 1; k < leg.length && left > 0; k++) {
      left -= Math.hypot(leg[k].x - leg[k - 1].x, leg[k].y - leg[k - 1].y);
      cut.push(leg[k]);
    }
    legs.push({ pts: cut, stop: cut.length === leg.length && i < runs.length - 1 });
  }
  return legs;
}

// Tiempo (ms) en cada punto de un tramo a velocidad «speed» (px/s), arrancando y frenando con aceleración constante
// en BRAKE_PX donde toca (s = a·t²/2, de ahí las raíces).
function legTimes(pts, speed, { easeIn, easeOut }) {
  const dist = [0];
  for (let i = 1; i < pts.length; i++) dist.push(dist[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const total = dist[dist.length - 1];
  const dIn = easeIn ? Math.min(BRAKE_PX, total / 2) : 0;
  const dOut = easeOut ? Math.min(BRAKE_PX, total / 2) : 0;
  const v = speed / 1000;
  const tIn = (2 * dIn) / v;
  const tCruise = (total - dIn - dOut) / v;
  const end = tIn + tCruise + (2 * dOut) / v;
  return dist.map((s) => {
    if (s < dIn) return (2 * Math.sqrt(s * dIn)) / v;
    if (s > total - dOut) return end - (2 * Math.sqrt((total - s) * dOut)) / v;
    return tIn + (s - dIn) / v;
  });
}

const headingOf = (a, b) => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;

// Fotogramas del paseo: [{t (ms), x, y, angle (grados), opacity}] y su duración. En cada parada: frena, espera
// CART_STOP_MS, se funde quieto y reaparece quieto al otro lado antes de arrancar (sin pasar nunca por encima).
export function cartTimeline(legs, { speed }) {
  const frames = [];
  let t = 0;
  let angle = 0;
  legs.forEach((leg, i) => {
    const times = legTimes(leg.pts, speed, { easeIn: i > 0, easeOut: leg.stop });
    leg.pts.forEach((p, k) => {
      const q = leg.pts[Math.min(k + 1, leg.pts.length - 1)];
      const o = leg.pts[Math.max(k - 1, 0)];
      angle = headingOf(o, q);
      frames.push({ t: t + times[k], x: p.x, y: p.y, angle, opacity: 1 });
    });
    t += times[times.length - 1];
    const end = leg.pts[leg.pts.length - 1];
    const next = legs[i + 1];
    if (leg.stop) {
      t += CART_STOP_MS;
      frames.push({ t, x: end.x, y: end.y, angle, opacity: 1 });
      t += next ? CART_HOP_MS : EDGE_MS;
      frames.push({ t, x: end.x, y: end.y, angle, opacity: 0 });
    }
    if (next) {
      const [a, b] = next.pts;
      frames.push({ t, x: a.x, y: a.y, angle: headingOf(a, b), opacity: 0 });
      t += CART_HOP_MS;
    }
  });
  const duration = frames.length ? frames[frames.length - 1].t : 0;
  // Fundido de entrada y de salida del paseo entero (si acaba en una parada, ya se ha fundido quieto).
  const lastStop = legs.length && legs[legs.length - 1].stop;
  frames.forEach((f) => {
    const out = lastStop ? 1 : (duration - f.t) / EDGE_MS;
    f.opacity = Math.max(0, Math.min(f.opacity, f.t / EDGE_MS, out));
  });
  return { frames, duration };
}
