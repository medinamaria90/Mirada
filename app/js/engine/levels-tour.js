// Aviso de una sola vez de los niveles de un pintor: la primera vez que se aprueba el nivel 1 de un pintor con varios niveles
// (su nivel 2 pasa de cerrado a abierto), el resultado enseña una tarjetita discreta que dice que tiene más niveles en su
// ficha. El botón principal sigue siendo el del camino. Cuenta como visto en cuanto sale, se toque o no. Puro.

import { levelStates } from './level-ring.js';

const NUMBERS = ['', 'un', 'dos', 'tres', 'cuatro', 'cinco'];
// «Van Eyck tiene dos niveles más. Están en su ficha, para cuando quieras.»
export function levelsNoteText(name, extra) {
  const n = NUMBERS[extra] || String(extra);
  const one = extra === 1;
  return `${name} tiene ${n} ${one ? 'nivel' : 'niveles'} más. ${one ? 'Está' : 'Están'} en su ficha, para cuando quieras.`;
}

const secondOpen = (progress, index, artistId) => {
  const levels = levelStates(progress, index, artistId);
  return levels.length >= 2 && levels[1].state !== 'locked';
};

// ¿Sale el aviso tras esta ronda? before / after: el progreso antes y después; plan: la ronda jugada. Solo en el nivel 1 de
// una etapa del camino, con un pintor de varios niveles cuyo nivel 2 acaba de abrirse, y si no ha salido nunca.
export function levelsTourDue(before, after, index, plan) {
  if (after?.levelsTour?.done) return false;
  if (plan?.kind !== 'stage' || (plan.level || 1) !== 1 || !plan.artistId || !index.artist(plan.artistId) || !before) return false;
  return !secondOpen(before, index, plan.artistId) && secondOpen(after, index, plan.artistId);
}

// Ya ha salido: no vuelve.
export const markLevelsTourDone = (progress) => ({ ...progress, levelsTour: { offers: Number(progress.levelsTour?.offers) || 0, done: true } });
