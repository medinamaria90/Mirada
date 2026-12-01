// Píldora flotante del itinerario. Si lo recomendado tiene parada en el mapa y no está a la vista, dice «Continuar» (con una
// flecha hacia donde queda) y al tocarla el mapa viaja hasta la parada, que late un momento (map-travel.js): se abre tocando su
// burbuja con el verbo (map-cue.js) o la parada. Con la parada a la vista, la píldora se esconde. Si el paso no tiene parada
// («Repasar» general, el reto, el cierre…), dice el paso («Repasar a Piero») y lo LANZA, como el botón del resultado.
// Siempre en el mismo sitio (abajo, centrada, sobre la barra): no se mueve para esquivar nada; el mapa deja aire al final
// (--map-pill-clear) para que nada quede tapado para siempre, y si algo queda debajo, basta mover el mapa un poco.
// Aparece y se va con un fundido, sin desplazarse (escondida, visibility: hidden la saca del tabulador y del lector).
// Devuelve { set(step, dot), stop }: set da el paso y el nodo con su burbuja (null si no tiene).

import { $ } from '../dom.js';
import { icons } from '../icons.js';
import { travelTo } from './map-travel.js';

const TRAVEL_LABEL = 'Continuar';
const VIEW_MARGIN = '-96px 0px -96px 0px';   // la cabecera y la barra de abajo tapan esa franja
const SHOWN = 'is-shown';

// Lo recomendado queda por encima del centro de la pantalla: la flecha apunta arriba. Se calcula con cada desplazamiento
// (no solo cuando entra o sale de la vista: un salto largo nunca la cruza).
export const pointsUp = (dotTop, viewH) => dotTop < viewH / 2;

export function watchReturn(el, launch) {
  const pill = document.createElement('button');
  pill.type = 'button';
  pill.className = 'map-pill';
  pill.innerHTML = `<span class="map-pill-arrow" aria-hidden="true">${icons.next(18)}</span><span class="map-pill-text"></span>`;
  el.append(pill);
  const text = $('.map-pill-text', pill);
  const arrow = $('.map-pill-arrow', pill);
  let step = null;
  let dot = null;
  let away = false;
  let dotY = null;       // altura de la parada en la página (la da el vigilante al entrar o salir de la vista)
  let frame = 0;
  let stopTravel = () => {};
  // Mientras está la tarjeta de pintores nuevos (abajo, en el mismo sitio), la píldora se esconde.
  const update = () => {
    frame = 0;
    const shown = Boolean(step) && !(dot && !away) && !el.querySelector('.news-card:not(.is-leaving)');
    pill.classList.toggle(SHOWN, shown);
    arrow.hidden = !dot;
    // Sin medir la parada a cada desplazamiento (obligaba a recalcular la maqueta en cada fotograma): su altura en la
    // página no cambia al desplazarse, así que basta con restarle lo desplazado.
    if (dot && dotY === null) dotY = dot.getBoundingClientRect().top + window.scrollY;
    if (dot) pill.classList.toggle('is-up', pointsUp(dotY - window.scrollY, window.innerHeight));
  };
  const onScroll = () => { if (!frame) frame = requestAnimationFrame(update); };
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver(([entry]) => {
    away = !entry.isIntersecting;
    dotY = entry.boundingClientRect.top + window.scrollY;
    update();
  }, { rootMargin: VIEW_MARGIN }) : null;
  const set = (nextStep, nextDot) => {
    step = nextStep;
    if (nextDot !== dot) {
      if (dot) io?.unobserve(dot);
      dot = nextDot;
      dotY = null;
      away = !io;
      if (dot) io?.observe(dot);
    }
    text.textContent = dot ? TRAVEL_LABEL : nextStep?.label || '';
    if (dot) pill.setAttribute('aria-label', `${TRAVEL_LABEL}: ${nextStep?.label || ''}`);
    else pill.removeAttribute('aria-label');
    update();
  };
  pill.addEventListener('click', () => {
    if (!step || !pill.classList.contains(SHOWN)) return;
    if (!dot) { launch(step); return; }
    stopTravel();
    stopTravel = travelTo(dot);
  });
  // Si cambia la maqueta (letra, giro de pantalla), la altura de la parada se vuelve a medir.
  const onResize = () => { dotY = null; onScroll(); };
  const news = new MutationObserver(onScroll);
  news.observe(el, { childList: true, subtree: false });
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  return { set, stop: () => { stopTravel(); io?.disconnect(); news.disconnect(); window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onResize); cancelAnimationFrame(frame); pill.remove(); } };
}
