// Viaje de la píldora del itinerario a su parada (map-return.js): el mapa se desliza hasta dejar la parada en el centro y, al
// llegar, su punto late un momento (.is-guided). No abre nada: la parada ya lleva su burbuja con el verbo y se toca ahí.
// La duración crece con la distancia entre --map-travel-min y --map-travel-max; con movimiento reducido, salto directo.
// Si quien juega mueve el mapa a mitad de camino, el viaje se rinde (no se pelea con el dedo). Devuelve cancel().

import { prefersReducedMotion } from '../dom.js';

const SCREENS_FOR_MAX = 3;   // a partir de tres pantallas de distancia, el viaje dura lo máximo
const DRIFT_PX = 2;          // si la página no está donde la dejamos, alguien la ha movido
const GUIDED = 'is-guided';
const PULSES = 2;            // latidos al llegar (como la animación guide-halo)

// Lee una duración de las variables CSS («700ms» o «.7s») en milisegundos.
export function cssMs(name, fallback) {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const n = parseFloat(raw);
  if (!Number.isFinite(n)) return fallback;
  return raw.endsWith('ms') ? n : n * 1000;
}

// Cuánto dura el viaje según la distancia (px) y el alto de la ventana.
export const travelMs = (distance, viewH, min, max) => Math.round(min + (max - min) * Math.min(1, Math.abs(distance) / (viewH * SCREENS_FOR_MAX)));

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

// Hasta dónde hay que desplazar la página para centrar el nodo (dentro de lo que se puede desplazar).
function targetY(node) {
  const r = node.getBoundingClientRect();
  const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  return Math.min(maxY, Math.max(0, Math.round(window.scrollY + r.top + r.height / 2 - window.innerHeight / 2)));
}

// Con movimiento reducido no hay animación que acabe: el aro quieto se quita pasado el tiempo de los dos latidos.
function pulse(dot, reduce) {
  dot.classList.remove(GUIDED);
  void dot.offsetWidth;   // reinicia el latido si se toca otra vez
  dot.classList.add(GUIDED);
  let timer = 0;
  const off = () => { clearTimeout(timer); dot.removeEventListener('animationend', onEnd); dot.classList.remove(GUIDED); };
  const onEnd = (e) => { if (e.target === dot) off(); };   // no la de la burbuja u otro hijo
  if (reduce) timer = setTimeout(off, PULSES * cssMs('--map-guide-dur', 900));
  else dot.addEventListener('animationend', onEnd);
  return off;
}

export function travelTo(dot) {
  let frame = 0;
  let unpulse = () => {};
  const reduce = prefersReducedMotion();
  const arrive = () => { frame = 0; (dot.closest('button') || dot).focus({ preventScroll: true }); unpulse = pulse(dot, reduce); };
  const from = window.scrollY;
  const to = targetY(dot);
  if (reduce || to === from) {
    window.scrollTo({ top: to, behavior: 'instant' });
    arrive();
  } else {
    const dur = travelMs(to - from, window.innerHeight, cssMs('--map-travel-min', 600), cssMs('--map-travel-max', 900));
    let t0 = 0;
    let at = from;
    const tick = (now) => {
      if (Math.abs(window.scrollY - at) > DRIFT_PX) { frame = 0; return; }   // lo ha movido quien juega: se rinde
      t0 ||= now;
      const t = Math.min(1, (now - t0) / dur);
      at = Math.round(from + (to - from) * ease(t));
      window.scrollTo({ top: at, behavior: 'instant' });
      if (t < 1) frame = requestAnimationFrame(tick);
      else arrive();
    };
    frame = requestAnimationFrame(tick);
  }
  return () => { cancelAnimationFrame(frame); frame = 0; unpulse(); };
}
