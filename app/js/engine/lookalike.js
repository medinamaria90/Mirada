// Opciones más difíciles en los repasos (decisión de María, 29/11): en una pregunta de repaso, al menos una opción falsa es
// un pintor que el usuario YA CONOCE y que se parece al bueno. Sin uno así, la pregunta queda como estaba. Puro.
//
// En la ronda de un pintor nuevo, sus «¿Cuál es de X?» llevan relleno de pintores aún no aprendidos (a propósito: así se
// aprende a reconocerlo a él). Solo cuando ya conoce KNOWN_PEERS_FOR_OWN pintores de su misma época, UNA de esas preguntas
// (nunca el calentamiento) lleva a un conocido parecido: acaba de ver sus cuadros en «Conoce a» y el conocido lo puede
// descartar porque lo reconoce; lo que obliga es a comparar dos estilos cercanos, no a adivinar.

import { similarity } from './questions.js';
import { RELAX_MAX } from './catalog.js';

// Grados de parecido, de más a menos: confundibles (similarTo), misma época, misma familia (escuela) del catálogo.
export const LOOKALIKE_SIMILAR = 3;
export const LOOKALIKE_SAME_ERA = 2;
export const LOOKALIKE_SAME_FAMILY = 1;
// Pintores conocidos de la misma época a partir de los cuales una pregunta propia del nuevo lleva a un conocido parecido.
export const KNOWN_PEERS_FOR_OWN = 3;
// Freno (decisión de María, 29/11): si la última ronda terminada quedó por debajo de HARD_BRAKE_RATE de aciertos a la
// primera, la siguiente va con falsas normales, sin el conocido parecido. Vuelve en cuanto una ronda llega a HARD_BRAKE_RATE.
export const HARD_BRAKE_RATE = 0.6;

// ¿Van las falsas difíciles en la próxima ronda? progress.lastAccuracy (engine/finish.js): negativo si aún no hay rondas.
export function hardOptionsOn(progress) {
  const rate = progress?.lastAccuracy;
  return !(typeof rate === 'number' && rate >= 0 && rate < HARD_BRAKE_RATE);
}

// Parecido de `other` con `target` para hacer de falsa (0: no vale). work: la obra preguntada (da la familia y el año).
export function lookalikeGrade(index, target, other, work = null) {
  if (!target || !other || other.id === target.id || other.name === target.name || !index.worksOf(other.id).length) return 0;
  const ref = work ? index.refOfWork(work) : index.refOfArtist(target);
  const rel = index.relation(ref, other, RELAX_MAX);
  if (!rel) return 0;
  const sim = similarity(index, target, other);
  if (sim >= LOOKALIKE_SAME_ERA) return sim;
  return rel === 'strict' ? LOOKALIKE_SAME_FAMILY : 0;
}

// El conocido más parecido a `target` (id), al azar entre los del mejor grado; null si ninguno vale.
// known: ids o pintores. exclude: ids que no pueden salir.
export function knownLookalike(index, target, known, rng, { exclude = [], work = null } = {}) {
  if (!target) return null;
  const banned = new Set(exclude);
  let best = 0;
  let pool = [];
  for (const k of known || []) {
    const a = typeof k === 'string' ? index.artist(k) : k;
    if (!a || banned.has(a.id)) continue;
    const g = lookalikeGrade(index, target, a, work);
    if (g > best) { best = g; pool = [a]; } else if (g && g === best && !pool.some((p) => p.id === a.id)) pool.push(a);
  }
  return pool.length ? rng.pick(pool).id : null;
}

// ¿Lleva la ronda del pintor nuevo un conocido parecido en una de sus preguntas? Con KNOWN_PEERS_FOR_OWN conocidos de su época.
export function ownLookalikeOn(index, artist, known) {
  const ids = (known || []).map((k) => (typeof k === 'string' ? k : k?.id));
  return ids.filter((id) => id !== artist.id && index.artist(id)?.movementId === artist.movementId).length >= KNOWN_PEERS_FOR_OWN;
}
