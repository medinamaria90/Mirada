// Aviso discreto de los niveles de un pintor en el resultado (engine/levels-tour.js): una tarjetita sobre los botones con
// «Ver niveles» (abre su ficha en la fila de niveles) y ✕. No sustituye al botón principal ni saca del camino.
// Estilos: css/resultado.css (.res-note).

import { esc } from '../dom.js';
import { icons } from '../icons.js';
import { levelsNoteText } from '../../engine/levels-tour.js';
import { setMapFocus } from './path-map.js';

// La ficha, ya desplazada a sus niveles (screens/artist-page.js, focus 'stages').
export const levelsRoute = (artist) => `pintor-${artist.id}-etapas`;
const HOME_ROUTE = 'inicio';

export function levelsNoteHtml(index, artist) {
  const text = levelsNoteText(artist.short || artist.name, index.deepLevels(artist.id).length);
  return `<aside class="res-note" aria-label="Más niveles">
    <p class="res-note-text">${esc(text)}</p>
    <button type="button" class="btn btn-ghost res-note-go" data-action="levels">Ver niveles</button>
    <button type="button" class="res-note-x" data-action="levels-x" aria-label="Cerrar aviso">${icons.close(18)}</button>
  </aside>`;
}

// Acciones de la tarjeta para el onAction del resultado. Antes de abrir la ficha, la ronda pasa a ser el mapa en el historial
// (sin pintarlo): su «Atrás» lleva al mapa, en la parada del pintor, y no a empezar otra vez la ronda.
export function levelsNoteActions(ctx, el, artist) {
  return {
    levels: () => {
      ctx.audio.sfx('tap');
      setMapFocus('', `artist:${artist.id}`);
      history.replaceState(history.state, '', `${location.pathname}${location.search}#${HOME_ROUTE}`);
      ctx.go(levelsRoute(artist));
    },
    'levels-x': () => {
      ctx.audio.sfx('tap');
      el.querySelector('.res-note')?.remove();
      el.querySelector('[data-primary]')?.focus({ preventScroll: true });
    },
  };
}
