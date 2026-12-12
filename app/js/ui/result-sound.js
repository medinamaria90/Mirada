// Sonido del cierre de una lección: uno solo, el del logro más importante.
// Antes sonaban todos en cola (fin, medalla, rango, meta, desbloqueo) y, al dominar a un pintor,
// las fanfarrias se pisaban unas a otras.

const MEDAL_AT_MS = 700; // la medalla suena cuando se estampa

// De más a menos importante: el primero que haya es el que suena.
const PRIORITY = [
  ['medal', (events, heroMedal) => heroMedal || events.some((e) => e.type === 'medal')],
  ['levelup', (events) => events.some((e) => e.type === 'rank')],
  ['streak', (events) => events.some((e) => e.type === 'goal')],
  ['unlock', (events) => events.some((e) => e.type === 'unlock' || e.type === 'review-unlock')],
];

/** Elige el único sonido del cierre: { name, at } (at en ms). */
export function resultSound(events = [], heroMedal = false) {
  const hit = PRIORITY.find(([, test]) => test(events, heroMedal));
  if (!hit) return { name: 'complete', at: 0 };
  return { name: hit[0], at: hit[0] === 'medal' ? MEDAL_AT_MS : 0 };
}
