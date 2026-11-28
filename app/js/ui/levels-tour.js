// Guía de una sola vez de los niveles de un pintor (engine/levels-tour.js), sobre el mapa: la vista va a su parada, se abre su
// tarjeta (ui/level-card.js) y, dentro, lo demás se atenúa, una flecha señala los círculos de niveles y un único globo dice qué
// son, con «Entendido». «Entendido», Esc o atrás la dan por vista y llevan al siguiente paso del itinerario (`to`); tocar un
// nivel también la da por vista. Salir a medias (otra pestaña, mover el mapa) no la marca: se ofrecerá como mucho otra vez.
// Reutiliza la tarjeta y la colocación de la guía de bienvenida (ui/coach.js, ui/coach-place.js). Estilos: css/coach.css.

import { esc, announce } from './dom.js';
import { loadCss } from './lazy-css.js';
import { coachPlacement } from './coach-place.js';
import { openLevelCard } from './level-card.js';
import { levelsTourText, markLevelsTourDone } from '../engine/levels-tour.js';

const SETTLE_FRAMES = 6;    // la parada no se ha movido en estos fotogramas seguidos: el mapa ya está quieto
const SETTLE_MAX_MS = 1600; // como mucho se espera esto (el mapa se recoloca mientras pinta, map-scroll.js)
const NODE_AT = 0.16;       // la parada, a esta fracción de la altura: debajo caben su tarjeta y el globo, sin tapar el retrato
const ARROW_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 22 3 11h5V2h8v9h5z"/></svg>';

// Espera a que la parada deje de moverse (el mapa se recoloca mientras se pintan épocas y paisajes).
function settled(node) {
  return new Promise((resolve) => {
    const start = performance.now();
    let last = null;
    let still = 0;
    const tick = () => {
      if (!node.isConnected) return resolve(false);
      const top = Math.round(node.getBoundingClientRect().top);
      still = top === last ? still + 1 : 0;
      last = top;
      if (still >= SETTLE_FRAMES || performance.now() - start > SETTLE_MAX_MS) return resolve(true);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
}

function guideHtml(name) {
  return `<div class="lt-arrow" aria-hidden="true">${ARROW_SVG}</div>
    <div class="coach-card lt-bubble" role="group" aria-labelledby="lt-text" tabindex="-1">
      <p class="coach-text" id="lt-text" aria-live="polite">${esc(levelsTourText(name))}</p>
      <div class="coach-actions"><button type="button" class="btn btn-primary coach-next" data-lt="ok">Entendido</button></div>
    </div>`;
}

// El globo fuera de la tarjeta (encima o debajo, sin tapar los círculos) y la flecha que baja o sube hasta ellos.
function placeGuide(dlg) {
  const row = dlg.querySelector('.hl-row');
  const card = dlg.querySelector('.lc-card');
  const bubble = dlg.querySelector('.lt-bubble');
  const arrow = dlg.querySelector('.lt-arrow');
  if (!row || !card || !bubble || !arrow) return;
  const r = row.getBoundingClientRect();
  const a = arrow.offsetHeight;
  const b = bubble.getBoundingClientRect();
  const spot = coachPlacement(card.getBoundingClientRect(), { width: b.width, height: b.height }, { width: window.innerWidth, height: window.innerHeight });
  Object.assign(bubble.style, { top: `${spot.top}px`, left: `${spot.left}px` });
  bubble.dataset.side = spot.side;
  arrow.dataset.side = spot.side;
  const lit = row.querySelector('.hl.is-next') || row.querySelector('.hl:not(.is-done)') || row;
  const lr = lit.getBoundingClientRect();
  arrow.style.left = `${lr.left + lr.width / 2}px`;
  arrow.style.top = `${spot.side === 'below' ? r.bottom + 2 : r.top - a - 2}px`;
}

// ctx: el de la app; el: la portada; tour: { artistId, to } (ui/levels-tour-queue.js).
export async function runLevelsTour(ctx, el, tour) {
  const artist = ctx.index.artist(tour.artistId);
  const node = el.querySelector(`.stage[data-card][data-id="${CSS.escape(tour.artistId)}"]`);
  const finish = () => {
    ctx.store.update((s) => ({ ...s, progress: markLevelsTourDone(s.progress) }));
    if (tour.to && tour.to !== 'inicio') ctx.go(tour.to, { replace: true });
  };
  // Sin su parada en el mapa (no debería pasar), se sigue con el itinerario sin guía.
  if (!artist || !node) return finish();
  await loadCss('css/coach.css');
  if (!(await settled(node))) return undefined;
  const r = node.getBoundingClientRect();
  window.scrollBy({ top: r.top - window.innerHeight * NODE_AT, behavior: 'instant' });
  const handle = await openLevelCard(ctx, node);
  const dlg = handle?.dlg;
  if (!dlg) return finish();
  const home = location.hash;
  let done = false;
  let dismissed = false;
  dlg.classList.add('is-tour');
  dlg.querySelectorAll('.lc-head, .lc-line, .lc-play').forEach((x) => { x.inert = true; });
  dlg.insertAdjacentHTML('beforeend', guideHtml(artist.short || artist.name));
  const bubble = dlg.querySelector('.lt-bubble');
  const ok = () => { done = true; ctx.audio.sfx('tap'); handle.close({ silent: true }); finish(); };
  bubble.querySelector('[data-lt="ok"]').addEventListener('click', ok);
  // Esc, atrás o tocar fuera cierran la tarjeta (ui/modal-slot.js): equivalen a «Entendido». Tocar un nivel la da por vista.
  dlg.addEventListener('cancel', () => { dismissed = true; }, { capture: true });
  dlg.addEventListener('click', (ev) => {
    if (ev.target === dlg || ev.target.closest('.lc-lit')) dismissed = true;
    else if (ev.target.closest('.hl-row')) { done = true; ctx.store.update((s) => ({ ...s, progress: markLevelsTourDone(s.progress) })); }
  }, { capture: true });
  const onResize = () => placeGuide(dlg);
  window.addEventListener('resize', onResize, { passive: true });
  dlg.addEventListener('close', () => {
    window.removeEventListener('resize', onResize);
    if (done) return;
    if (dismissed && location.hash === home) { done = true; finish(); }
  });
  placeGuide(dlg);
  bubble.focus({ preventScroll: true });
  announce(levelsTourText(artist.short || artist.name));
  return undefined;
}
