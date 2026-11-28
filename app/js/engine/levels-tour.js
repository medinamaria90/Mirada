// Guía de una sola vez de los niveles de un pintor: la primera vez que se aprueba el nivel 1 de un pintor con varios niveles
// (su nivel 2 pasa de cerrado a abierto), el resultado ofrece «Ver sus niveles» y el mapa enseña sus círculos. Si se deja a
// medias, se ofrece como mucho una vez más. Puro.

import { levelStates } from './level-ring.js';

export const LEVELS_TOUR_MAX_OFFERS = 2;
export const LEVELS_TOUR_BUTTON = 'Ver sus niveles';
// El globo de la guía: qué son los círculos y que «Entendido» sigue con lo que toca.
export const levelsTourText = (name) => `${name} tiene más niveles para conocerlo a fondo. Vuelve a ellos cuando quieras; ahora seguimos.`;

const secondOpen = (progress, index, artistId) => {
  const levels = levelStates(progress, index, artistId);
  return levels.length >= 2 && levels[1].state !== 'locked';
};

// ¿Toca la guía tras esta ronda? before / after: el progreso antes y después; plan: la ronda jugada. Solo en el nivel 1 de
// una etapa del camino, con un pintor de varios niveles cuyo nivel 2 acaba de abrirse.
export function levelsTourDue(before, after, index, plan) {
  const tour = after?.levelsTour || {};
  if (tour.done || (Number(tour.offers) || 0) >= LEVELS_TOUR_MAX_OFFERS) return false;
  if (plan?.kind !== 'stage' || (plan.level || 1) !== 1 || !plan.artistId || !index.artist(plan.artistId) || !before) return false;
  return !secondOpen(before, index, plan.artistId) && secondOpen(after, index, plan.artistId);
}

// Se ha ofrecido una vez más (el resultado enseña «Ver sus niveles»).
export const noteLevelsTourOffer = (progress) => ({
  ...progress,
  levelsTour: { done: false, ...progress.levelsTour, offers: (Number(progress.levelsTour?.offers) || 0) + 1 },
});

// Vista entera («Entendido», Esc o atrás): no vuelve a salir.
export const markLevelsTourDone = (progress) => ({ ...progress, levelsTour: { offers: Number(progress.levelsTour?.offers) || 0, done: true } });
