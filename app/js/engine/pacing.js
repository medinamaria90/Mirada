// Ritmo de pintores nuevos (decisión de María, 29/11): la guía nunca propone dos pintores nuevos seguidos. Entre uno y el
// siguiente va una ronda de otra cosa, por este orden:
//   1. lo que la guía ya proponía antes que el nuevo (un repaso, «Repasar a X» con fallos…): eso ya gana en next-step.js;
//   2. si no, el siguiente nivel abierto de un pintor aprendido hace tiempo (el que lleva más sin jugarse), nunca el recién
//      jugado ni uno de las últimas rondas (así tampoco hay tres seguidas del mismo pintor, engine/alternate.js);
//   3. si no queda ninguno, «Repasar» (next-step.js, con sus reglas: nunca tras otro repaso), pero solo si trae al menos
//      SPACER_OTHER_PAINTERS pintores distintos del recién jugado: si no, sería «Repasar a X» justo después de X
//      (bug del 30/11: partida nueva, Botticelli → «Repasar» solo con Botticelli).
// Si nada de eso se puede, se queda el nuevo: nunca sin guía. «Ahora no» sobre el nivel propuesto lo deja pasar (deepen.js
// `waived`). Puro.

import { cleanRecent, ARTIST, MOVEMENT } from './recall.js';
import { deepenCandidates, deepenState } from './deepen.js';

// Rondas de otra cosa entre dos pintores nuevos (progress.recent guarda las RECENT_ROUNDS últimas: como mucho, esas).
export const NEW_PAINTER_GAP = 1;
// Pintores distintos del recién jugado que debe traer «Repasar» para valer de pausa entre dos nuevos.
export const SPACER_OTHER_PAINTERS = 2;
// Pasos que nunca son un pintor nuevo: niveles «a fondo», lo que pide el rango y los repasos de un pintor.
const NOT_NEW_KINDS = new Set(['deep', 'deepen', 'rank', 'recall', 'retry', 'closure', 'origin']);

const ARTIST_PREFIX = `${ARTIST}:`;
const MOVEMENT_PREFIX = `${MOVEMENT}:`;
const playedDeep = (progress, id) => Object.entries(progress.deep || {}).some(([k, d]) => k.startsWith(`${id}:`) && (d?.plays || 0) > 0);

// ¿El paso propone un pintor que aún no ha jugado nunca (su nivel 1 por primera vez)?
export function isNewPainterStep(progress, index, step) {
  if (!step?.artistId || NOT_NEW_KINDS.has(step.kind) || !index.artist(step.artistId)) return false;
  return !((progress.artists?.[step.artistId]?.plays || 0) > 0);
}

// ¿Fue de un pintor nuevo alguna de las NEW_PAINTER_GAP últimas rondas? Una ronda de etapa guarda su pintor y su época
// (engine/recall.js roundKeys); fue la primera si el pintor lleva una sola jugada y ningún nivel «a fondo» (que solo se
// abren después). Un «Repasar a X» guarda solo el pintor: no cuenta.
export function recentNewPainter(progress) {
  for (const keys of cleanRecent(progress.recent).slice(-NEW_PAINTER_GAP)) {
    if (!keys.some((k) => k.startsWith(MOVEMENT_PREFIX))) continue;
    const id = keys.find((k) => k.startsWith(ARTIST_PREFIX))?.slice(ARTIST_PREFIX.length);
    if (id && progress.artists?.[id]?.plays === 1 && !playedDeep(progress, id)) return id;
  }
  return '';
}

// Última vez que el pintor fue protagonista (su etapa o un nivel suyo), 'AAAA-MM-DD' o ''.
function lastPlayed(progress, id) {
  let last = progress.artists?.[id]?.last || '';
  for (const [k, d] of Object.entries(progress.deep || {})) if (k.startsWith(`${id}:`) && (d?.last || '') > last) last = d.last;
  return last;
}

// El nivel que va entre dos pintores nuevos: { artistId, level, key } o null. Fuera los pintores de las últimas rondas;
// mejor uno que no esté en la rotación de «Profundiza» (deepen.js); el que lleva más sin jugarse, a igualdad el primero
// del camino, y de él su primer nivel abierto.
export function spacerLevel(progress, index) {
  const recent = new Set(cleanRecent(progress.recent).flat().filter((k) => k.startsWith(ARTIST_PREFIX)).map((k) => k.slice(ARTIST_PREFIX.length)));
  const all = deepenCandidates(progress, index).filter((c) => !recent.has(c.artistId));
  if (!all.length) return null;
  const rotation = new Set(deepenState(progress).recent);
  const fresh = all.filter((c) => !rotation.has(c.key));
  const pool = fresh.length ? fresh : all;
  const order = (id) => { const i = index.pathIndex(id); return i < 0 ? Infinity : i; };
  return pool.slice().sort((a, b) => {
    const la = lastPlayed(progress, a.artistId);
    const lb = lastPlayed(progress, b.artistId);
    return (la < lb ? -1 : la > lb ? 1 : 0) || order(a.artistId) - order(b.artistId) || a.level - b.level;
  })[0];
}

// ¿Hay que meter otra cosa antes de este paso? Solo si propone un pintor nuevo, la última ronda ya fue de uno nuevo y no
// se ha dicho «Ahora no» al nivel intercalado.
export function needsSpacer(progress, index, step) {
  return isNewPainterStep(progress, index, step) && Boolean(recentNewPainter(progress)) && !deepenState(progress).waived;
}


// ¿Vale de pausa un «Repasar» con estos pintores (uno por cuadro)? Solo si hay SPACER_OTHER_PAINTERS distintos de `lastId`.
export function reviewSpaces(artistIds, lastId) {
  return new Set(artistIds.filter((id) => id && id !== lastId)).size >= SPACER_OTHER_PAINTERS;
}
