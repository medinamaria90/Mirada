// Hoja de respuesta plegable (ronda de preguntas), al estilo de Google Maps: sale desplegada con todo y se recoge en una
// franja con el resultado y «Seguir» (que nunca se esconde) para mirar el cuadro entero. Se pliega y despliega arrastrando
// el asa o la franja, tocando la franja o con el botón ⌄/⌃ (aria-expanded, también con teclado). Sin animación con
// «reducir animaciones». Tras plegar o desplegar con el dedo se arma la guarda de toques fantasma (ui/tap-guard.js).

import { icons } from './icons.js';
import { prefersReducedMotion } from './dom.js';
import { guardGhostTaps } from './tap-guard.js';

const DRAG_START_PX = 8;     // por debajo, es un toque y no un arrastre
const FOLD_DRAG_PX = 56;     // lo que hay que bajar la hoja desplegada para recogerla
const UNFOLD_DRAG_PX = 28;   // lo que hay que subir la franja para desplegarla
const FLICK_PX_PER_MS = 0.5; // un golpe rápido basta, aunque sea corto
const FLICK_MIN_PX = 20;
const SLIDE_MS = 340;        // la transición de la hoja (transform .32s en main.css) y un margen
export const FB_BODY_ID = 'fb-body';

// Pura, para las pruebas: qué hace un arrastre vertical de dy px (positivo, hacia abajo) que ha durado ms.
export function dragOutcome(folded, dy, ms) {
  const speed = ms > 0 ? dy / ms : 0;
  if (!folded && (dy >= FOLD_DRAG_PX || (dy >= FLICK_MIN_PX && speed >= FLICK_PX_PER_MS))) return 'fold';
  if (folded && (-dy >= UNFOLD_DRAG_PX || (-dy >= FLICK_MIN_PX && -speed >= FLICK_PX_PER_MS))) return 'unfold';
  return null;
}

// El asa (decorativa: el control accesible es el botón) y el botón que pliega y despliega, para la cabecera de la hoja.
export const fbGripHtml = () => '<span class="fb-grip" aria-hidden="true"></span>';
export function fbToggleHtml(folded = false) {
  return `<button type="button" class="fb-toggle" data-fb="toggle" aria-controls="${FB_BODY_ID}" aria-expanded="${folded ? 'false' : 'true'}" aria-label="${folded ? 'Ver la explicación' : 'Recoger la explicación'}">${icons.next(20)}</button>`;
}

// sheet: el contenedor .feedback. onChange(folded, foldedHeight) avisa a la ronda para que coloque el cuadro.
export function createFbSheet(sheet, { onChange = () => {} } = {}) {
  let folded = false;
  let drag = null; // { id, y, t, dy, moving }
  let swallowClick = false;
  let timer = 0;

  const isOpen = () => sheet.classList.contains('is-open');
  const setDrag = (px) => sheet.style.setProperty('--fb-drag', `${Math.round(px)}px`);
  const body = () => sheet.querySelector(`#${FB_BODY_ID}`);

  // El texto solo se desplaza con el dedo si no cabe; si cabe, toda la hoja se arrastra (touch-action en main.css).
  function refresh() {
    const b = body();
    if (b) b.classList.toggle('is-scrolly', !folded && b.scrollHeight > b.clientHeight + 1);
  }

  function syncToggle() {
    const t = sheet.querySelector('[data-fb="toggle"]');
    if (!t) return;
    t.setAttribute('aria-expanded', folded ? 'false' : 'true');
    t.setAttribute('aria-label', folded ? 'Ver la explicación' : 'Recoger la explicación');
  }

  function apply(next) {
    folded = next;
    sheet.classList.toggle('is-folded', folded);
    syncToggle();
    refresh();
    onChange(folded, sheet.offsetHeight);
  }

  // Sin transición mientras se coloca el punto de partida; luego, a su sitio con la transición de la hoja.
  function jump(px) {
    sheet.classList.add('is-dragging');
    setDrag(px);
    void sheet.offsetHeight;
    sheet.classList.remove('is-dragging');
  }

  function fold(next, { guard = false } = {}) {
    clearTimeout(timer);
    if (!isOpen() || next === folded) { setDrag(0); return; }
    if (guard) guardGhostTaps();
    if (prefersReducedMotion()) { apply(next); jump(0); return; }
    if (next) {
      // Baja hasta que solo asoma lo que mide la franja y entonces se cambia por ella.
      const tall = sheet.offsetHeight;
      sheet.classList.add('is-folded');
      const short = sheet.offsetHeight;
      sheet.classList.remove('is-folded');
      setDrag(Math.max(0, tall - short));
      timer = setTimeout(() => { apply(true); jump(0); }, SLIDE_MS);
    } else {
      // Se despliega fuera de la vista, con solo la franja asomando, y sube.
      const short = sheet.offsetHeight;
      apply(false);
      jump(Math.max(0, sheet.offsetHeight - short));
      setDrag(0);
    }
  }

  function onDown(ev) {
    if (!isOpen() || ev.button > 0 || drag) return;
    const b = body();
    // Con el texto desplazable, desde el texto se lee; se arrastra desde el asa y la cabecera.
    if (!folded && b?.classList.contains('is-scrolly') && b.contains(ev.target) && !ev.target.closest('.fb-head')) return;
    drag = { id: ev.pointerId, y: ev.clientY, t: performance.now(), dy: 0, moving: false };
  }

  function onMove(ev) {
    if (!drag || ev.pointerId !== drag.id) return;
    drag.dy = ev.clientY - drag.y;
    if (!drag.moving) {
      if (Math.abs(drag.dy) < DRAG_START_PX) return;
      drag.moving = true;
      clearTimeout(timer);
      sheet.classList.add('is-dragging');
      try { sheet.setPointerCapture(ev.pointerId); } catch { /* el puntero ya se ha ido: se sigue sin captura */ }
    }
    // Desplegada sigue al dedo hacia abajo; plegada no se despega del borde (la respuesta llega al soltar).
    if (!folded) setDrag(Math.max(0, drag.dy));
  }

  function onUp(ev) {
    if (!drag || ev.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (!d.moving) return;
    sheet.classList.remove('is-dragging');
    swallowClick = true;
    setTimeout(() => { swallowClick = false; }, 0);
    const out = ev.type === 'pointercancel' ? null : dragOutcome(folded, d.dy, performance.now() - d.t);
    if (out) fold(out === 'fold', { guard: true });
    else setDrag(0);
  }

  // En captura: el clic que cierra un arrastre no cuenta; plegada, tocar la franja (salvo «Seguir») la despliega.
  function onClick(ev) {
    if (swallowClick) {
      swallowClick = false;
      ev.preventDefault();
      ev.stopPropagation();
      return;
    }
    if (!isOpen()) return;
    const toggle = ev.target.closest('[data-fb="toggle"], .fb-grip');
    const strip = folded && !ev.target.closest('[data-action="continue"]');
    if (!toggle && !strip) return;
    ev.preventDefault();
    ev.stopPropagation();
    fold(!folded, { guard: ev.detail !== 0 });
  }

  sheet.addEventListener('pointerdown', onDown);
  sheet.addEventListener('pointermove', onMove);
  sheet.addEventListener('pointerup', onUp);
  sheet.addEventListener('pointercancel', onUp);
  sheet.addEventListener('click', onClick, true);
  window.addEventListener('resize', refresh);

  return {
    fold,
    refresh,
    isFolded: () => folded,
    // Pregunta nueva: hoja cerrada y desplegada para la próxima respuesta.
    reset() {
      clearTimeout(timer);
      drag = null;
      folded = false;
      sheet.classList.remove('is-folded', 'is-dragging');
      sheet.style.removeProperty('--fb-drag');
      onChange(false, 0);
    },
    dispose() {
      clearTimeout(timer);
      sheet.removeEventListener('pointerdown', onDown);
      sheet.removeEventListener('pointermove', onMove);
      sheet.removeEventListener('pointerup', onUp);
      sheet.removeEventListener('pointercancel', onUp);
      sheet.removeEventListener('click', onClick, true);
      window.removeEventListener('resize', refresh);
    },
  };
}
