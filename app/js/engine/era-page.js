// Ficha de una época (ui/screens/era-page.js) y sus cinco tarjetas «oficiales», las que enseña la presentación en el camino.
// Puro: qué tarjetas van en cada círculo, si la ficha está abierta (lo de delante, cerrado), su botón principal y sus pintores.

import { needsIntro, movementStatus } from './progress.js';
import { branchStatus } from './branches.js';
import { isLearned, recallLabel, recallRoute, movementLabel, MOVEMENT } from './recall.js';
import { eraShelves } from './collection-shelves.js';

// Tarjetas que enseña la presentación de una época en el camino (las marcadas «oficial» en contenido/epocas/).
export const OFFICIAL_CARDS = 5;

// { official, more }: las oficiales (si ninguna lo está, las primeras OFFICIAL_CARDS) y el resto, sin perder ninguna.
export function splitCards(cards) {
  const list = (Array.isArray(cards) ? cards : []).filter(Boolean);
  const marked = list.filter((c) => c.oficial === true);
  const official = marked.length ? marked : list.slice(0, OFFICIAL_CARDS);
  return { official, more: list.filter((c) => !official.includes(c)) };
}

const onPath = (index, movementId) => index.visibleMovements.some((m) => m.id === movementId);

// La rama propia de una época que no está en el camino común (el gótico, la estampa japonesa), o null.
export function eraBranch(index, movementId) {
  if (onPath(index, movementId)) return null;
  return (index.branches || []).find((b) => b.movementId === movementId) || null;
}

// ¿Se puede abrir su ficha? Una época del camino, cuando ya se ha llegado a ella (abierta en el camino, o su presentación
// terminada); una de rama, cuando la rama tiene algún pintor abierto. Lo que queda por delante, cerrado. Abrirla no da la
// época por terminada (eso es responder sus preguntas, engine/lore.js): «Más sobre…» en la presentación no la salta.
export function eraPageOpen(progress, index, movementId) {
  if (!index.movement(movementId)) return false;
  if (onPath(index, movementId)) return !needsIntro(progress, index, movementId) || movementStatus(progress, index, movementId) !== 'locked';
  const branch = eraBranch(index, movementId);
  return Boolean(branch) && branchStatus(progress, index, branch.id).some((r) => r.status !== 'locked');
}

// Su nombre corto con artículo («el Renacimiento»), para «Conocer…», «Ampliar…» y «Más sobre…».
export const eraShortName = (index, movementId, ficha) => (ficha?.corto || movementLabel(index.movement(movementId)));

// El botón principal: «Repasar el Renacimiento» si ya hay algo aprendido; si no, volver al camino (o a su rama). { label, to }
export function eraPageAction(progress, index, movementId) {
  if (isLearned(progress, index, MOVEMENT, movementId)) return { label: recallLabel(index, MOVEMENT, movementId), to: recallRoute(MOVEMENT, movementId) };
  const branch = eraBranch(index, movementId);
  return branch ? { label: 'Volver a la rama', to: `rama-${branch.id}` } : { label: 'Volver al camino', to: 'inicio' };
}

// Sus pintores, como en su fila de la Colección: primero los conocidos y después los que esperan (bloqueados, sin obra suya).
export function eraPainters(progress, index, movementId) {
  return eraShelves(progress, index).find((s) => s.movement.id === movementId)?.painters || [];
}
