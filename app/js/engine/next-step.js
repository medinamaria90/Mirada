// Siguiente paso recomendado al cerrar una sesión: un solo botón principal, sin arrancar nada solo ni cuentas atrás.
// Gana la primera regla que se cumple:
//   1. etapa o sala por debajo del 50 % → «Repetir»;
//   1 ter. una época (o una rama) recién terminada y su cierre sin ver → «Cerrar el Renacimiento» (engine/era-end.js): la
//      pantalla de capítulo terminado, una sola vez; desde ella, «Cruzar a <época>» sigue el camino;
//   1 bis. se entró a jugar desde una pantalla con un objetivo (el rango del Perfil, los logros) → «Volver al perfil»;
// (El contexto de un pintor manda ANTES de jugar: la última tarjeta de su historia ofrece artistStep. Al TERMINAR su ronda la
// intención está cumplida y vale la guía global; repetirlo va como secundario, «Repetir <pintor>», en result-actions.js.)
//   2. la meta del día cumplida en esta sesión NO quita el siguiente paso: el resultado lo celebra en su ficha (Meta · Cumplida) y el
//      botón principal sigue siendo lo que toca; solo si no hay nada, «Volver al camino» (kind 'done'). Nunca arranca solo;
//   2 bis. un pintor o una época que se le está olvidando (engine/recall.js: fallos recientes) → «Repasar a Vermeer» /
//      «Repasar el Barroco» (nunca tras otra sesión así ni el mismo dos veces seguidas, ni lo jugado en las últimas
//      RECALL_WAIT_ROUNDS rondas: tras avanzar en Botticelli no se propone «Repasar a Botticelli» enseguida);
//   3. repaso que traía un pintor a medias (y sigue a medias) → su ronda, «Sigue: <pintor>» (avanza, no «vuelve»);
//   4. 3 o más pintores a medias, o 5 o más fallados, sin repaso ni ahora ni en la sesión anterior → «Repasar»;
//   5. nivel «a fondo» superado con el siguiente abierto, o rama con siguiente → «Sigue: Tiziano · nivel 3» / «Siguiente en la rama»;
//   5 bis. pendiente atrás: si la parada abierta ya es de una época posterior y en una anterior queda su Prueba de época
//      abierta y sin superar, o un pintor a medias que es lo único que la tiene cerrada, se recomienda eso («Prueba de
//      época: Renacimiento», «Sigue: Miguel Ángel»). No siempre: nunca dos veces seguidas (`prevStep`), para no frenar;
//   5 ter. puerta de época cerrada solo por sus imprescindibles (engine/essentials.js) y nada abierto → «Sigue: Goya · nivel 2»
//      (al nivel o, si su pintor está a medias, a su ronda);
//   5 quater. cada DEEPEN_EVERY pintores nuevos, un nivel «a fondo» pendiente de cualquier época ya recorrida, ponderado y en
//      rotación (engine/deepen.js): «Profundiza en Rafael: nivel 3». Siempre saltable;
//   6. una parada abierta y sin jugar → «Sigue: <pintor>» (con su miniatura); nunca dos pintores nuevos seguidos (engine/pacing.js):
//      tras uno nuevo va antes el siguiente nivel de un pintor aprendido hace tiempo («Profundiza en…») o, si no hay, «Repasar»;
//   7. camino dominado y reto semanal pendiente → «Reto semanal»; si no, el nivel que recomienda el rango del Perfil
//      (rank-goals.js rankFocus: «Siguiente: <pintor> · nivel N») y, con el camino dominado, «Repasar» (nunca dos seguidos).
// Encima de todo, nunca más de dos lecciones seguidas del mismo pintor (engine/alternate.js): la tercera se cambia por otro,
// primero uno a medias. Si no, «Volver al camino». El botón principal siempre avanza en el juego (empieza la ronda, sin pasar por el mapa). Con 50-74 % no se recomienda repetir: eso va como acción secundaria (result-actions.js).
// Devuelve { kind, to, label, artistId?, lore? }. Puro (las rutas son texto: ui/router.js no toca el DOM al importarse).

import { UNLOCK_MIN, MASTERY, gateSteps, gateBefore, stepPassed, stepStatus, isPathMastered, artistStatus, hasMovementReview, isReviewUnlocked } from './progress.js';
import { gateEssentials, essentialStepLabel, essentialOpen, levelStepLabel, STEP_LABEL_MAX } from './essentials.js';
import { currentOffer } from './deepen.js';
import { deepStatus } from './levels.js';
import { pendingClosure, closureRoute, closureLabel } from './era-end.js';
import { branchAfterRound } from './branches.js';
import { reviewSession, startedArtists, reviewFallados, REVIEW_MIN } from './review.js';
import { isoWeek } from './dates.js';
import { rankFor } from './ranks.js';
import { rankConditions, rankFocus } from './rank-goals.js';
import { deepRoute, stageRoute } from '../ui/router.js';
import { forgottenSubject, recallRoute, recallLabel, ARTIST, MOVEMENT } from './recall.js';
import { pendingLore, stepTarget, loreKey } from './lore.js';
import { alternate } from './alternate.js';
import { needsSpacer, spacerLevel, recentNewPainter, reviewSpaces } from './pacing.js';

export const REVIEW_ROUTE = 'repaso';
export const HOME_ROUTE = 'inicio';
export const BACK_LABEL = 'Volver al camino';
// Umbrales de la regla 4.
export const STARTED_FOR_REVIEW = 3;
export const FALLADOS_FOR_REVIEW = 5;

export const isReviewKind = (kind) => kind === 'srs';

const shortName = (artist) => artist.short || artist.name;
const fit = (full, short) => (full.length <= STEP_LABEL_MAX ? full : short);
// «Profundiza en Rafael: nivel 3»; si no cabe en una línea, sin el nivel.
export const deepenLabel = (name, level) => fit(`Profundiza en ${name}: nivel ${level}`, `Profundiza en ${name}`);
// «Siguiente: Rafael · nivel 3»; si no cabe, sin el nivel.
export const rankLabel = (name, level) => fit(`Siguiente: ${name} · nivel ${level}`, `Siguiente: ${name}`);

function stepRoute(index, step) {
  return step.type === 'sala' ? `sala-${step.id}` : stageRoute(step.id);
}

// ¿Se puede proponer «Repasar»? Nunca tras un repaso, ni ahora ni en la sesión anterior. `count`: cuántos cuadros traería la
// sesión (se calcula una sola vez por llamada a nextStep).
function canReview(count, plan, prevKind) {
  if (isReviewKind(plan?.kind) || isReviewKind(prevKind)) return false;
  return count() >= REVIEW_MIN;
}

const review = () => ({ kind: 'review', to: REVIEW_ROUTE, label: 'Repasar' });

// «Profundiza en Rafael: nivel 3» (regla 5 quater y el nivel entre dos pintores nuevos). offer: { artistId, level, key }.
const deepenStep = (index, offer) => ({ kind: 'deepen', to: deepRoute(offer.artistId, offer.level), label: deepenLabel(shortName(index.artist(offer.artistId)), offer.level), artistId: offer.artistId, offer: offer.key });

// Nunca dos pintores nuevos seguidos (engine/pacing.js): antes, un nivel de un pintor aprendido hace tiempo o «Repasar» (si
// trae otros pintores además del recién jugado); si no hay ninguno, el nuevo (nunca sin guía).
function paced(progress, index, today, step, { plan = {}, prevKind = null } = {}) {
  if (!needsSpacer(progress, index, step)) return step;
  const level = spacerLevel(progress, index);
  if (level && index.artist(level.artistId)) return deepenStep(index, level);
  const works = reviewSession(progress, index, today).works;
  const spaces = reviewSpaces(works.map((id) => index.artwork(id)?.artistId), recentNewPainter(progress));
  return spaces && canReview(() => works.length, plan, prevKind) ? review() : step;
}

// La sesión «Repasar a Vermeer» / «Repasar el Barroco» (ui/screens/recall.js).
const recallOf = (index, type, id) => ({ kind: 'recall', to: recallRoute(type, id), label: recallLabel(index, type, id), ...(type === MOVEMENT ? { movementId: id } : { artistId: id }) });

// Regla 2 bis: lo que se le está olvidando, o null.
export function recallStep(progress, index, today) {
  const s = forgottenSubject(progress, index, today);
  return s ? recallOf(index, s.type, s.id) : null;
}

// Vuelta a la pantalla con un objetivo desde la que se entró a jugar (ui/router.js GOAL_SCREENS).
export const ORIGIN_LABEL = { perfil: 'Volver al perfil', logros: 'Volver a logros' };

// Lo que queda atrás (regla 5 bis): la época más antigua, anterior a la de `open`, con su Prueba de época abierta y sin
// superar o cerrada solo por pintores ya jugados (a medias). null si no hay nada.
export function backDebt(progress, index, open) {
  const era = open ? index.movementOf?.(open.id)?.id || (open.type === 'sala' ? open.id : null) : null;
  const order = index.visibleMovements.map((m) => m.id);
  const at = order.indexOf(era);
  if (at <= 0) return null;
  for (const id of order.slice(0, at)) {
    const m = index.movement(id);
    if (!m || !hasMovementReview(index, id)) continue;
    if (isReviewUnlocked(progress, index, id)) {
      if ((Number(progress.reviews?.[id]?.best) || 0) < MASTERY) return { kind: 'debt', to: `repaso-${id}`, label: `Prueba del ${String(m.name).split(' y ')[0]}`, movementId: id };
      continue;
    }
    const pending = gateSteps(progress, index.stepsOf(id)).filter((s) => s.type === 'artist' && artistStatus(progress, index, s.id) !== 'mastered');
    if (pending.length && pending.every((s) => artistStatus(progress, index, s.id) === 'started')) {
      const a = index.artist(pending[0].id);
      return { kind: 'debt', to: stageRoute(a.id), label: `Sigue: ${shortName(a)}`, artistId: a.id };
    }
  }
  return null;
}

// A dónde lleva un imprescindible: a su nivel o, si su pintor aún no tiene el nivel 1 dominado, a su ronda.
export function essentialRoute(progress, index, e) {
  return essentialOpen(progress, index, e) ? deepRoute(e.artistId, e.level) : stageRoute(e.artistId);
}

// Puerta de época cerrada solo por imprescindibles: el primero que falta (de más peso). null si no es el caso.
export function gateEssential(progress, index) {
  const step = gateSteps(progress, index.steps).find((s) => stepStatus(progress, index, s) === 'locked');
  const gate = step && gateBefore(progress, index, step);
  if (!gate || !stepPassed(progress, gate)) return null;
  return gateEssentials(progress, index, step, gate)[0] || null;
}

// Lo que toca con un pintor concreto, una sola acción que dice de quién: si se le está olvidando (con `today`), «Repasar a
// Vermeer»; si no, su siguiente nivel «a fondo» abierto («Nivel 2 de Vermeer») o, ya dominado, «Repasar a Vermeer» (la misma
// sesión: cómo reconocerlo y sus preguntas). Sin dominar, su nivel 1.
export function artistStep(progress, index, artistId, today = '') {
  const a = index.artist(artistId);
  if (!a) return null;
  const recall = today ? recallStep(progress, index, today) : null;
  if (recall && recall.artistId === artistId) return recall;
  if (progress.artists?.[artistId]?.mastered) {
    const next = index.deepLevels(artistId).find((l) => !['mastered', 'locked'].includes(deepStatus(progress, index, artistId, l.id)));
    if (next) return { kind: 'deep', to: deepRoute(artistId, next.id), label: `Nivel ${next.id} de ${shortName(a)}`, artistId };
  }
  if (progress.artists?.[artistId]?.mastered) return recallOf(index, ARTIST, artistId);
  return { kind: 'practice', to: stageRoute(artistId), label: `Nivel 1 de ${shortName(a)}`, artistId };
}

function pathStep(progress, index, today, { plan = {}, outcome = null, goalJustMet = false, prevKind = null, prevStep = null, branchId = '', week = '', origin = '', advance = false } = {}) {
  const kind = plan.kind;
  let reviewCount = null;
  const count = () => (reviewCount ??= reviewSession(progress, index, today).works.length);
  const isDeep = kind === 'stage' && plan.level >= 2;
  // 1. Ronda floja de una etapa o sala.
  if ((kind === 'stage' || kind === 'sala') && outcome && outcome.accuracy < UNLOCK_MIN) {
    const to = kind === 'sala' ? `sala-${plan.movementId}` : isDeep ? deepRoute(plan.artistId, plan.level) : stageRoute(plan.artistId, branchId);
    return { kind: 'retry', to, label: 'Repetir' };
  }
  // 1 ter. Capítulo terminado (época o rama) con su cierre sin ver.
  const closure = pendingClosure(progress, index);
  if (closure) return { kind: 'closure', to: closureRoute(closure.key), label: closureLabel(index, closure), closure: closure.key };
  // 1 bis. Vuelta al objetivo.
  if (ORIGIN_LABEL[origin]) return { kind: 'origin', to: origin, label: ORIGIN_LABEL[origin] };
  // 2. Meta del día cumplida: se celebra en el resultado, pero se puede seguir (ver el final).
  // 2 bis. Algo que se le está olvidando.
  const recall = kind === 'recall' ? null : recallStep(progress, index, today);
  if (recall) return recall;
  // 3. Repaso con un pintor a medias.
  if (isReviewKind(kind) && plan.started && index.artist(plan.started) && artistStatus(progress, index, plan.started) === 'started') {
    return { kind: 'stop', to: stageRoute(plan.started), label: `Sigue: ${shortName(index.artist(plan.started))}`, artistId: plan.started };
  }
  // 4. Mucho pendiente.
  const many = startedArtists(progress, index).length >= STARTED_FOR_REVIEW || reviewFallados(progress, index).length >= FALLADOS_FOR_REVIEW;
  if (many && canReview(count, plan, prevKind)) return review();
  // 5. Lo que sigue en el nivel o en la rama.
  const deepDone = advance ? null : outcome?.events?.find((e) => e.type === 'deep-mastered');
  if (deepDone) {
    const next = index.deepLevels(deepDone.artistId).find((l) => l.id > deepDone.level);
    if (next && deepStatus(progress, index, deepDone.artistId, next.id) !== 'locked') {
      return { kind: 'deep', to: deepRoute(deepDone.artistId, next.id), label: levelStepLabel(shortName(index.artist(deepDone.artistId)), next.id), artistId: deepDone.artistId };
    }
  }
  if (kind === 'stage' && !isDeep && plan.artistId) {
    const inBranch = branchAfterRound(progress, index, plan.artistId, branchId);
    if (inBranch?.next && index.artist(inBranch.next)) {
      return { kind: 'branch', to: stageRoute(inBranch.next, inBranch.branch.id), label: 'Siguiente en la rama', artistId: inBranch.next };
    }
  }
  const open = gateSteps(progress, index.steps).find((s) => stepStatus(progress, index, s) === 'available');
  // 5 ter. Puerta cerrada por sus imprescindibles.
  const must = open ? null : gateEssential(progress, index);
  if (must) return { kind: 'essential', to: essentialRoute(progress, index, must), label: essentialStepLabel(index, must, progress), artistId: must.artistId };
  // 5 bis. Pendiente atrás, de vez en cuando (nunca dos veces seguidas).
  const debt = prevStep === 'debt' ? null : backDebt(progress, index, open);
  if (debt) return debt;
  // 5 quater. Profundizar, intercalado.
  const offer = advance ? null : currentOffer(progress, index, today);
  if (offer && index.artist(offer.artistId)) return deepenStep(index, offer);
  // 6. Parada abierta y sin jugar.
  if (open) {
    const name = open.type === 'sala' ? index.movement(open.id)?.name : index.artist(open.id) && shortName(index.artist(open.id));
    if (name) return { kind: 'stop', to: stepRoute(index, open), label: `Sigue: ${name}`, ...(open.type === 'artist' ? { artistId: open.id } : { movementId: open.id }) };
  }
  // 7. Camino dominado: el reto semanal si está pendiente; si no (o sin camino dominado y nada abierto), lo que pide el
  // rango (6 bis, lo mismo que recomienda su tarjeta del Perfil) y, al final, «Repasar».
  const mastered = isPathMastered(progress, index);
  if (mastered && kind !== 'weekly' && !progress.weekly?.[week || isoWeek(today).key]) return { kind: 'weekly', to: 'reto-semanal', label: 'Reto semanal' };
  const rank = rankFor(progress, index);
  const focus = rank.next ? rankFocus(progress, index, rank.next, rankConditions(rank.next, rank.stats)) : null;
  const same = focus?.choice && plan.artistId === focus.choice.artistId && plan.level === focus.choice.level;
  if (focus?.choice && !same && index.artist(focus.choice.artistId)) {
    const a = index.artist(focus.choice.artistId);
    return { kind: 'rank', to: deepRoute(a.id, focus.choice.level), label: rankLabel(shortName(a), focus.choice.level), artistId: a.id };
  }
  if (mastered && canReview(count, plan, prevKind)) return review();
  return { kind: goalJustMet ? 'done' : 'path', to: HOME_ROUTE, label: BACK_LABEL };
}

// Pasos que no llevan a jugar: el cierre de una época y la vuelta a la pantalla de origen.
const NO_LORE = new Set(['closure', 'origin']);

// El paso recomendado. Si lleva a un pintor o a una época con una parada didáctica sin ver antes (la presentación de una
// época o el cartel de un tramo, engine/lore.js), lo dice en `lore` («tramo:Los tres genios»): la interfaz la enseña antes
// del destino (ui/screens/flows.js withLore), así que el itinerario nunca se salta un cartel ni una época.
// Con `advance`, el paso para avanzar sin profundizar: sin el siguiente nivel recién abierto (regla 5), sin «Profundiza en…»
// (5 quater) ni el respiro entre dos pintores nuevos (engine/pacing.js).
export function nextStep(progress, index, today, opts = {}) {
  const base = alternate(progress, index, pathStep(progress, index, today, opts));
  const step = opts.advance ? base : paced(progress, index, today, base, opts);
  const target = NO_LORE.has(step.kind) ? null : stepTarget(step);
  const lore = target && pendingLore(progress, index, target);
  return lore ? { ...step, lore: loreKey(lore) } : step;
}

// La otra opción solo es avanzar por el camino (una parada, lo pendiente atrás, la rama) u otro imprescindible: nunca
// «Repasar» ni el reto semanal (decisión de María, 12/12).
const ALT_KINDS = new Set(['stop', 'debt', 'branch', 'essential']);
const PROFUNDIZAR = new Set(['deepen', 'deep', 'essential']);

// La otra opción junto al paso recomendado (decisión de María, 12/12): siempre que haya más de una, se ofrecen las dos.
// Tras «Profundiza en…» o el siguiente nivel de un pintor, la de avanzar por el camino («Sigue: <pintor>»); con la puerta de
// época cerrada por varios imprescindibles, otro de ellos (de otro pintor). null si no hay otra (p. ej. un solo
// imprescindible pendiente para cruzar de época).
export function alternativeStep(progress, index, today, main, opts = {}) {
  if (!PROFUNDIZAR.has(main?.kind)) return null;
  let alt = nextStep(progress, index, today, { ...opts, advance: true });
  if (alt.kind === 'essential' && alt.artistId === main.artistId) {
    const other = otherEssential(progress, index, main.artistId);
    alt = other ? { kind: 'essential', to: essentialRoute(progress, index, other), label: essentialStepLabel(index, other, progress), artistId: other.artistId } : null;
  }
  if (!alt || !ALT_KINDS.has(alt.kind) || alt.to === main.to || alt.label === main.label) return null;
  return alt;
}

// Otro imprescindible de la puerta cerrada, de un pintor distinto de `artistId`, o null.
function otherEssential(progress, index, artistId) {
  const step = gateSteps(progress, index.steps).find((s) => stepStatus(progress, index, s) === 'locked');
  const gate = step && gateBefore(progress, index, step);
  if (!gate || !stepPassed(progress, gate)) return null;
  return gateEssentials(progress, index, step, gate).find((e) => e.artistId !== artistId && index.artist(e.artistId)) || null;
}

// Lo que recomienda el mapa (el mismo criterio que el resultado, sin una ronda recién jugada): la parada abierta, «Repasar»
// con mucho pendiente, lo que pide el rango… La interfaz lo señala con una burbuja sobre su parada (ui/screens/map-cue.js).
// null si no hay nada que recomendar.
export function mapRecommendation(progress, index, today, { prevKind = null, prevStep = null, week = '' } = {}) {
  const step = nextStep(progress, index, today, { plan: { kind: 'map' }, prevKind, prevStep, week });
  return step.kind === 'path' ? null : step;
}
