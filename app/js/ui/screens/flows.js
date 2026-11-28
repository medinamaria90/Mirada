// Flujos de juego: etapa de pintor, sala de movimiento, intro de movimiento, repasos,
// reto semanal, reto de un amigo y ronda retomada (el Cuadro del día va en ui/screens/cuadro-dia.js).

import { esc, onAction, accentStyle, defaultAccent, focusHeading, announce, $, $$ } from '../dom.js';
import { icons } from '../icons.js';
import { artFrame } from '../art.js';
import { runLesson } from './lesson.js';
import { renderResult, copyText } from './result.js';
import { loadCss } from '../lazy-css.js';
import { playEra } from '../audio-bridge.js';
import { randomSeed } from '../../engine/rng.js';
import { planStage, planMovementReview, planReviewSession, planSala, salaLearnWorks } from '../../engine/planner.js';
import { knownArtists } from '../../engine/chrono.js';
import { planFree, planWeekly, planChallenge, dailyGrid, shareText } from '../../engine/daily.js';
import { encodeChallenge } from '../../engine/challenge.js';
import { salaStatus, isReviewUnlocked, needsIntro, isPathMastered, unseenArtists, isKnownArtist, nextStep, movementStatus } from '../../engine/progress.js';
import { finishRound } from '../../engine/finish.js';
import { knownWorks, deepStatus, approvedPending } from '../../engine/levels.js';
import { pendingLore } from '../../engine/lore.js';
import { stageTitle, avatarWork, seenOf, metArtistIds } from '../../engine/painters.js';
import { avatarHtml } from '../avatar.js';
import { DECK_LABEL } from '../deck-nav.js';
import { playStatusFrom } from '../../engine/branches.js';
import { falladoQuestion } from '../../engine/fallados.js';
import { contrabandWork, reviewSession, REVIEW_MIN, REVIEW_TITLE } from '../../engine/review.js';
import { isoWeek } from '../../engine/dates.js';
import { mainTrait } from '../../engine/feedback.js';
import { eyeLabel } from './medals.js';
import { stageReturnTo, isGoalScreen, stageRoute, tramoSlug, eraPageRoute } from '../router.js';
import { eraPageOpen } from '../../engine/era-page.js';
import { takePlayContext } from '../play-context.js';
import { makeSession, withSession, clearSession } from '../../state/session.js';

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

// Enlace que no lleva a ningún sitio (o a algo aún cerrado): aviso breve y al inicio.
function leave(ctx, message = 'Ese enlace no vale') {
  ctx.toast(message, { carry: true });
  ctx.go('inicio', { replace: true });
}

function currentRoute() {
  return String(location.hash || '').replace(/^#/, '') || 'inicio';
}

function complete(ctx, result) {
  const today = ctx.today();
  let outcome = null;
  ctx.store.update((s) => {
    outcome = finishRound(s.progress, ctx.index, result, today, { goal: s.settings.dailyGoal });
    return clearSession({ ...s, progress: outcome.progress });
  });
  return outcome;
}

function planMeta(plan) {
  return { kind: plan.kind, seed: plan.seed, artistId: plan.artistId, movementId: plan.movementId, date: plan.date, week: plan.week, level: plan.level, started: plan.started };
}

// Rondas que no llevan al final un cuadro fallado antes: los retos con un amigo y el semanal (iguales
// para todos) y el repaso (ya lleva los fallados entre sus preguntas).
const NO_EXTRA = new Set(['challenge', 'weekly', 'srs']);

// «No lo sé» solo en el modo aprender: camino y ramas (stage), salas, Prueba de época (review), repasos (srs) y «Repasar a…».
// Nunca en los retos (semanal, con un amigo, ronda libre): allí sería una ventaja.
export const DUNNO_KINDS = new Set(['stage', 'sala', 'review', 'srs', 'recall']);

// Tipo de la sesión anterior terminada (en memoria, sin tocar el estado): el siguiente paso nunca propone dos repasos
// seguidos (engine/next-step.js).
let lastKind = null;

function falladoExtras(ctx, kind, plan) {
  if (NO_EXTRA.has(kind)) return [];
  const p = ctx.store.get().progress;
  const q = falladoQuestion(p, ctx.index, plan.questions, plan.seed || plan.date || 1, (w) => isKnownArtist(p, ctx.index, w.artistId));
  return q ? [q] : [];
}

// Ejecuta una ronda y la guarda tras cada respuesta para poder retomarla (state/session.js).
export function play(ctx, el, opts) {
  const { plan, accent, title, kind, extra = {}, friendScore = null, shareTopic = '', resume = null, returnTo = null, contextArtist = '' } = opts;
  const home = returnTo || 'inicio';
  const meta = { route: opts.route || currentRoute(), title, accent, kind, extra, friendScore, shareTopic, plan: planMeta(plan) };
  const questions = resume ? resume.round.queue.map((it) => it.q) : plan.questions;
  // La hoja del resultado se pide al empezar: cuando acaba la ronda ya está (sin destello sin estilos).
  const resultCss = loadCss('css/resultado.css');
  return runLesson(ctx, el, {
    questions,
    extras: resume ? [] : falladoExtras(ctx, kind, plan),
    accent,
    seed: plan.seed || plan.date || 1,
    label: title,
    interlude: plan.kind === 'sala',
    dunno: DUNNO_KINDS.has(kind),
    resume,
    onSave: (snapshot) => ctx.store.update((s) => withSession(s, makeSession(meta, snapshot, Date.now()))),
    onQuit: () => {
      ctx.store.update(clearSession);
      ctx.go(home, { replace: true });
    },
    onBackAfterDone: () => ctx.go(home, { replace: true }),
    onDone: (summary) => {
      const before = ctx.store.get().progress;
      const outcome = complete(ctx, { kind, ...extra, answers: summary.answers, firstTry: summary.firstTry, challenge: friendScore != null });
      const prevKind = lastKind;
      lastKind = kind;
      const goalJustMet = outcome.events.some((e) => e.type === 'goal');
      resultCss.then(() => renderResult(ctx, el, {
        plan, outcome, title, accent, firstTry: summary.firstTry, friendScore, shareTopic, branchId: extra.branchId, before, prevKind, goalJustMet,
        origin: isGoalScreen(returnTo) ? returnTo : '', contextArtist,
      }));
    },
  });
}

// El contexto manda: si se entró desde un pintor (su ficha o galería, o su tarjeta del mapa), el resultado ofrece algo
// sobre él (engine/next-step.js artistStep).
function contextOf(returnTo, artistId) {
  const fromPainter = /^(pintor|obras)-/.test(returnTo || '');
  return takePlayContext(artistId) || fromPainter ? artistId : '';
}

// Si la ronda se lanzó desde la ficha de un pintor (o su galería) o desde la pantalla de una rama, atrás y «Salir»
// vuelven a ella y no al camino.
function cameFrom(ctx, branchId = '') {
  return stageReturnTo(branchId, ctx.prevRoute());
}

// «Repasar a» un pintor o una época (ui/screens/recall.js, aparte: carga sus piezas al entrar).
export function renderRecall(ctx, el, type, id) {
  const target = { type: type === 'movement' ? 'movement' : 'artist', id };
  withLore(ctx, el, target, () => import('./recall.js').then((m) => { if (el.isConnected) m.renderRecall(ctx, el, type, id, { play, leave }); })
    .catch((err) => { console.error(err); leave(ctx); }));
}

// Preguntas de un tramo abiertas desde su cartel en el mapa (#preguntas-tramo-<slug>[--<pintor>]): al terminar, a la etapa
// del pintor si el cartel era el paso siguiente; si no, de vuelta a donde se estaba.
export function renderConcepts(ctx, el, slug, next = '') {
  import('../concept-quiz.js').then(({ runConceptQuiz }) => {
    const first = ctx.index.path.find((a) => a.section && tramoSlug(a.section) === slug);
    const key = first?.section || '';
    if (!key || !first || !el.isConnected) return leave(ctx);
    const movement = ctx.index.movement(first.movementId);
    playEra(movement.era);
    return runConceptQuiz(ctx, el, {
      scope: 'tramo', id: key, movement,
      // Sin pintor detrás, de vuelta a donde se estaba (sin dejar dos mapas seguidos en el historial).
      onEnd: () => (next ? ctx.go(stageRoute(next), { replace: true }) : ctx.prevRoute() ? history.back() : ctx.go('inicio', { replace: true })),
    });
  }).catch((err) => { console.error(err); leave(ctx); });
}

// --- Ronda retomada -----------------------------------------------------------

export function resumeSession(ctx, el, session) {
  const { index } = ctx;
  const plan = session.plan;
  const era = plan.artistId && index.movementOf(plan.artistId) ? index.movementOf(plan.artistId).era
    : plan.movementId && index.movement(plan.movementId) ? index.movement(plan.movementId).era : 'menu';
  playEra(era);
  ctx.setCleanup(play(ctx, el, {
    route: session.route,
    plan,
    accent: session.accent || defaultAccent(),
    title: session.title,
    kind: session.kind,
    extra: session.extra,
    friendScore: session.friendScore,
    shareTopic: session.shareTopic,
    returnTo: stageReturnTo(session.extra?.branchId, ''),
    resume: { round: session.round, answers: session.answers, xpLive: session.xpLive, freshIntroShown: session.freshIntroShown },
  }));
  announce('Seguimos donde lo dejaste');
}

// --- Intro de movimiento --------------------------------------------------------

export function introWorks(index, movementId) {
  if (index.isSala(movementId)) return salaLearnWorks(index, movementId).slice(0, 3);
  const picks = [];
  for (const a of index.stageArtists(movementId)) {
    const w = index.learnWorks(a.id).slice().sort((x, y) => (y.fame || 0) - (x.fame || 0))[0];
    if (w) picks.push(w);
    if (picks.length === 3) break;
  }
  if (picks.length < 3) {
    const rest = index.worksOfMovement(movementId)
      .filter((w) => !picks.includes(w) && !picks.some((p) => p.artistId === w.artistId))
      .sort((x, y) => (y.fame || 0) - (x.fame || 0));
    picks.push(...rest.slice(0, 3 - picks.length));
  }
  return picks;
}

// Botón de la última tarjeta de la presentación según cómo se llega a ella: desde el camino sigue la secuencia («Seguir»).
const INTRO_ENTER = { first: DECK_LABEL.next, again: DECK_LABEL.toPath, shared: DECK_LABEL.toPath, guest: DECK_LABEL.start };

// Lo que la presentación espera a sus tarjetas antes de pintarse; con una red peor, sale sin ellas y llegan con fundido.
const ERA_CARDS_WAIT_MS = 1200;
const waitMs = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });

// mode 'first': se ve al entrar por primera vez, como un paso del camino, y «Seguir» continúa a lo que se iba a jugar
// (onEnter); 'again': desde el mapa; 'shared': desde un enlace compartido (#epoca-<id>), sin tocar la partida; a quien aún
// no juega, el botón le invita a empezar.
export async function renderIntro(ctx, el, movementId, { mode: asked = 'again', onEnter: then = null } = {}) {
  const { index } = ctx;
  const movement = index.movement(movementId);
  if (!movement || !index.visibleMovements.includes(movement)) return leave(ctx);
  const { mode, onEnter } = fromMedallion(ctx, movementId, asked, then);
  const n = index.visibleMovements.indexOf(movement);
  const works = introWorks(index, movementId);
  const order = works.length === 3 ? [works[1], works[0], works[2]] : works;
  const wall = order.map((w, i) => `<span class="wall-item wall-${i}">${artFrame(w, { alt: '', eager: true, label: '', thumb: true, zoom: { group: 'intro' } })}</span>`).join('');
  const guest = mode === 'shared' && !ctx.store.get().onboarded;
  playEra(movement.era);
  // Tarjetas y su hoja antes de pintar: así la pantalla sale una sola vez, ya con el carrusel.
  const eraCards = import('./era-cards.js').then((m) => m.prepareEraCards(movementId).then((cards) => ({ m, cards })));
  const early = await Promise.race([eraCards.catch(() => null), waitMs(ERA_CARDS_WAIT_MS)]);
  if (!el.isConnected) return;
  el.innerHTML = `<div class="welcome intro" style="${accentStyle(movement.accent)}">
    <main class="welcome-body" id="main">
      <div class="wall">${wall}</div>
      <p class="kicker intro-kicker"><span class="intro-num">${ROMAN[n] || n + 1}</span>${esc(movement.period)}</p>
      <h1 class="welcome-title welcome-title-sm">${esc(movement.name)}</h1>
      <p class="welcome-line">${esc(movement.blurb)}</p>
      <button class="btn btn-primary btn-wide" data-action="enter" data-primary>${INTRO_ENTER[guest ? 'guest' : mode]}</button>
    </main>
  </div>`;
  const intro = $('.intro', el);
  // Como paso del camino, «Saltar» va directo a lo siguiente. Al acabar las tarjetas, «Ir a las preguntas» (no en una
  // época compartida: no toca la partida).
  const skip = mode === 'first';
  // En la última tarjeta, «Más sobre el Renacimiento ›» lleva a la ficha de la época (también la primera vez, que cuenta como
  // vista; a quien aún no juega, no).
  const canMore = !guest && (mode === 'first' || eraPageOpen(ctx.store.get().progress, index, movementId));
  const more = (m) => (canMore ? { label: m.eraMoreLabel(ctx, movementId), go: () => { off(); markSeen(); ctx.go(eraPageRoute(movementId)); } } : null);
  const ask = (cards) => (mode === 'shared' ? null : eraQuestions(ctx, el, movement, cards, () => { off(); markSeen(); }, proceed));
  if (early) early.m.mountEraCards(ctx, intro, movementId, early.cards, { skip, questions: ask(early.cards), more: more(early.m) });
  else eraCards.then(({ m, cards }) => m.mountEraCards(ctx, intro, movementId, cards, { late: true, skip, questions: ask(cards), more: more(m) })).catch((err) => console.error(err));
  focusHeading(el);
  const markSeen = () => {
    if (mode !== 'first') return;
    const today = ctx.today();
    ctx.store.update((s) => ({ ...s, progress: { ...s.progress, intros: { ...(s.progress.intros || {}), [movementId]: today } } }));
  };
  function proceed() {
    if (onEnter) return onEnter();
    return ctx.go('inicio');
  }
  const off = onAction(el, {
    enter: () => {
      ctx.audio.sfx('tap');
      off();
      markSeen();
      if (guest) {
        ctx.audio.unlock();
        ctx.store.update((s) => ({ ...s, onboarded: true }));
      }
      return proceed();
    },
  });
}

// «Ir a las preguntas» en la última tarjeta de la época (ui/deck-nav.js `questions`), si la época tiene preguntas: salen
// en esta pantalla y, al terminar o saltarlas, se sigue como con «Seguir» (then). before(): lo que hace «Seguir» antes.
function eraQuestions(ctx, el, movement, cards, before, then) {
  const questions = { ready: false, refresh: () => {} };
  questions.go = () => import('../concept-quiz.js').then((cq) => {
    before();
    cq.runConceptQuiz(ctx, el, { scope: 'epoca', id: movement.id, movement, cardWorks: cq.cardWorksOf(cards), onEnd: then });
  }).catch((err) => { console.error(err); then(); });
  import('../concept-quiz.js').then((cq) => cq.hasConcepts('epoca', movement.id)).then((yes) => {
    questions.ready = yes;
    questions.refresh();
  }).catch((err) => console.error(err));
  return questions;
}

// Desde el medallón del mapa, la primera vez: es la parada de la época en el camino, así que cuenta como vista y «Seguir»
// continúa a lo siguiente de la época (el cartel del tramo y el pintor), como cuando la trae la guía.
function fromMedallion(ctx, movementId, mode, onEnter) {
  const p = ctx.store.get().progress;
  if (mode !== 'again' || !needsIntro(p, ctx.index, movementId) || movementStatus(p, ctx.index, movementId) === 'locked') return { mode, onEnter };
  const step = nextStep(p, ctx.index);
  const go = step && step.movementId === movementId ? (step.type === 'sala' ? `sala-${step.id}` : stageRoute(step.id)) : 'inicio';
  return { mode: 'first', onEnter: () => ctx.go(go) };
}

// --- Pantalla «Conoce…» compartida (pintor y sala) -------------------------------

// Nombre del pintor como título: grande y sin aspecto de enlace; tocarlo (o su retrato, si lo hay) abre su ficha.
function painterTitle(ctx, artist) {
  const face = avatarWork(seenOf(ctx.store.get().progress, ctx.index, artist.id));
  return `<button type="button" class="learn-who" data-artist="${esc(artist.id)}" aria-label="${esc(artist.name)}: ver ficha del pintor">${face ? avatarHtml(artist, face, 'learn-face') : ''}<span>${esc(artist.name)}</span></button>`;
}

function learnScreen(ctx, el, { cls = '', titleHtml = '', accent, barTitle, kicker = '', title, meta, badge = '', works, caption, aside, carouselLabel, onPractice }) {
  const slides = works.map((w, i) => `<figure class="slide" role="group" aria-roledescription="diapositiva" aria-label="${i + 1} de ${works.length}">
      ${artFrame(w, { alt: caption(w).alt, eager: i === 0, cls: 'art-slide', label: w.title, zoom: { group: 'learn' } })}
      <figcaption><span class="slide-title">${esc(w.title)}</span><span class="slide-year">${esc(caption(w).sub)}</span>${w.look ? `<span class="slide-look">${esc(w.look)}</span>` : ''}</figcaption>
    </figure>`).join('');

  // La pista va antes del carrusel y las flechas viven en la barra de abajo: nada de lo que se
  // enseña queda bajo la barra fija de «Practicar».
  el.innerHTML = `<div class="learn ${cls}" style="${accentStyle(accent)}">
    <div class="lesson-bar">
      <button class="icon-btn" data-action="leave" aria-label="Volver al camino">${icons.close(22)}</button>
      <p class="lesson-bar-title">${esc(barTitle)}</p>
    </div>
    <main class="learn-body" id="main">
      ${kicker ? `<p class="kicker">${esc(kicker)}</p>` : ''}
      <h1 class="learn-title">${titleHtml || esc(title)}</h1>
      <p class="learn-meta">${esc(meta)}</p>
      ${badge}
      ${aside}
      <section class="carousel" id="learn-carousel" aria-roledescription="carrusel" aria-label="${esc(carouselLabel)}">
        <div class="carousel-track" tabindex="0" aria-label="Desliza o usa las flechas">${slides}</div>
      </section>
    </main>
    <div class="learn-cta">
      <div class="carousel-controls" role="group" aria-label="Obras" aria-controls="learn-carousel">
        <button class="icon-btn" data-action="prev" aria-label="Obra anterior">${icons.prev(22)}</button>
        <span class="carousel-count" aria-live="polite">1 / ${works.length}</span>
        <button class="icon-btn" data-action="next" aria-label="Obra siguiente">${icons.next(22)}</button>
      </div>
      <button class="btn btn-primary" data-action="practice" data-primary>Practicar</button>
    </div>
  </div>`;

  const track = $('.carousel-track', el);
  const count = $('.carousel-count', el);
  const slidesEls = $$('.slide', el);
  const current = () => Math.round(track.scrollLeft / Math.max(1, slidesEls[0].offsetWidth + gap(track)));
  const goTo = (i) => {
    const k = Math.max(0, Math.min(slidesEls.length - 1, i));
    track.scrollTo({ left: slidesEls[k].offsetLeft - slidesEls[0].offsetLeft, behavior: document.documentElement.classList.contains('reduce-motion') ? 'auto' : 'smooth' });
  };
  const sync = () => {
    const i = Math.min(slidesEls.length - 1, current());
    count.textContent = `${i + 1} / ${slidesEls.length}`;
    $('[data-action="prev"]', el).disabled = i === 0;
    $('[data-action="next"]', el).disabled = i === slidesEls.length - 1;
  };
  track.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
  track.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowRight') { goTo(current() + 1); ev.preventDefault(); }
    if (ev.key === 'ArrowLeft') { goTo(current() - 1); ev.preventDefault(); }
  });
  sync();
  focusHeading(el);
  // Hueco inferior = altura real de la barra (cambia con el zoom de texto o al partirse en dos filas).
  const cta = $('.learn-cta', el);
  const body = $('.learn-body', el);
  const fit = () => body.style.setProperty('--cta-h', `${Math.ceil(cta.getBoundingClientRect().height)}px`);
  fit();
  let ro = null;
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(fit);
    ro.observe(cta);
  }

  const offLearn = onAction(el, {
    prev: () => { ctx.audio.sfx('tap'); goTo(current() - 1); },
    next: () => { ctx.audio.sfx('tap'); goTo(current() + 1); },
    leave: () => { ctx.audio.sfx('tap'); ctx.go('inicio'); },
    practice: () => {
      ctx.audio.sfx('tap');
      offLearn();
      if (ro) ro.disconnect();
      onPractice();
    },
  });
}

function gap(track) {
  return parseFloat(getComputedStyle(track).columnGap) || 0;
}

// Antes de un pintor, una sala o una época, las paradas didácticas sin ver hasta ahí (engine/lore.js): la presentación de
// la época («Seguir») o el cartel del tramo en tarjetas («Saltar», «Seguir» en la última), una tras otra, y después el
// destino; venga de la guía, de «Siguiente» o del mapa. Cada una cuenta como vista al abrirla, así que nunca se repite.
// La X del cartel vuelve al camino; salir de la pantalla (atrás) no continúa. Si el cartel no llega a abrirse, se sigue
// al destino (y vuelve a salir la próxima vez). Al final de las tarjetas del cartel, «Ir a las preguntas» las abre en esta
// pantalla y después se sigue.
// target: { type: 'artist' | 'sala' | 'movement', id }.
function withLore(ctx, el, target, show) {
  const lore = pendingLore(ctx.store.get().progress, ctx.index, target);
  if (!lore) return show();
  const again = () => { if (el.isConnected) withLore(ctx, el, target, show); };
  if (lore.type === 'era') return renderIntro(ctx, el, lore.id, { mode: 'first', onEnter: again });
  const movement = ctx.index.movement(ctx.index.artist(lore.artistId).movementId);
  const onQuestions = (cards) => import('../concept-quiz.js')
    .then((cq) => cq.runConceptQuiz(ctx, el, { scope: 'tramo', id: lore.key, movement, cardWorks: cq.cardWorksOf(cards), onEnd: again }))
    .catch((err) => { console.error(err); if (el.isConnected) show(); });
  return import('../sign-cards.js')
    .then((m) => m.openSignCards(ctx, 'tramo', lore.key, null, { title: lore.key, onDone: again, onExit: () => { if (el.isConnected) ctx.go('inicio', { replace: true }); }, onQuestions }))
    .then((handle) => { if (!handle && el.isConnected) show(); })
    .catch((err) => { console.error(err); if (el.isConnected) show(); });
}

// La historia sale siempre al entrar en un pintor (decisión de María, 26/11) y el embudo es historia → preguntas:
// «Jugar» (o pasar de la última tarjeta) llama a show(shown, true) con los cuadros que ha enseñado (la ronda no abre con
// ellos); sin historia, show([], false) y quien llama decide qué enseñar antes. La X, Esc o deslizar abajo vuelven al
// camino; «Más sobre <pintor> ›» deja en la ficha y atrás, donde lleve el navegador.
// Historia antes de las preguntas de un nivel: en cada tarjeta «Seguir» (destacado) e «Ir a las preguntas» (ui/story-card.js).
export const LEVEL_STORY_STEPS = { questions: DECK_LABEL.questions, end: 'questions' };

function withStory(ctx, el, artistId, level, show, { look = '', returnTo = null } = {}) {
  import('../story-viewer.js')
    .then((m) => m.playStory(ctx, artistId, level, { history: false, force: true, look, steps: LEVEL_STORY_STEPS, onPlay: () => {} })
      .then(({ shown, ended }) => {
        if (!el.isConnected) return;
        if (ended === m.STORY_END.CLOSE) ctx.go(returnTo || 'inicio', { replace: true });
        else if (ended === m.STORY_END.PLAY || ended === m.STORY_END.QUESTIONS) show(shown, true);
        else if (ended === m.STORY_END.NONE) show([], false);
      }))
    .catch((err) => { console.error(err); if (el.isConnected) show([], false); });
}

// --- Etapa de pintor -------------------------------------------------------

// branchId: rama desde la que se entra (#etapa-<pintor>--<rama>); el resultado sigue en ella.
export function renderStage(ctx, el, artistId, branchId = '') {
  const { index } = ctx;
  const artist = index.artist(artistId);
  const status = artist ? playStatusFrom(ctx.store.get().progress, index, artistId, branchId) : null;
  if (!status) return leave(ctx);
  if (status === 'locked') return leave(ctx, 'Aún no está abierta');
  const movement = index.movement(artist.movementId);
  const returnTo = cameFrom(ctx, branchId);
  const contextArtist = contextOf(returnTo, artistId);
  withLore(ctx, el, { type: 'artist', id: artistId }, () => withStory(ctx, el, artistId, 1, (shown, fromStory) => {
    // Una de las preguntas de repaso, de un pintor dominado hace días (sin anunciarlo).
    const review = contrabandWork(ctx.store.get().progress, index, artistId, ctx.today());
    const seen = [...knownWorks(ctx.store.get().progress, artistId)];
    // Tras la historia no hay «Conoce a»: lo recién visto son solo los cuadros de la historia.
    const met = metArtistIds(ctx.store.get().progress, index);
    const plan = planStage(index, artistId, randomSeed(), { review: review ? [review] : [], seen, shown, learnShown: !fromStory, branchId, met });
    playEra(movement.era);
    const start = () => ctx.setCleanup(play(ctx, el, { plan, accent: movement.accent, title: artist.name, kind: 'stage', extra: branchId ? { artistId, branchId } : { artistId }, shareTopic: artist.name, returnTo, contextArtist }));
    if (fromStory) return start();
    const years = artist.born && artist.died ? `${artist.born}–${artist.died}` : '';
    learnScreen(ctx, el, {
      accent: movement.accent,
      barTitle: movement.name,
      cls: 'learn-painter',
      title: artist.name,
      titleHtml: painterTitle(ctx, artist),
      meta: [artist.country, years].filter(Boolean).join(' · '),
      badge: (() => { const e = eyeLabel(ctx, artistId); return e ? `<p class="eye-line">${icons.eye(16)}<span>${esc(e.text)}</span></p>` : ''; })(),
      works: plan.learn,
      caption: (w) => ({ alt: `${w.title}, de ${artist.name}`, sub: w.year || '' }),
      aside: artist.hint ? `<p class="learn-look">${esc(artist.hint)}</p>` : '',
      carouselLabel: `Obras de ${artist.short || artist.name}`,
      onPractice: start,
    });
  }, { look: artist.hint, returnTo }));
}

// --- Nivel «a fondo» de un pintor: la historia de su etapa y la ronda (no toca la parada del camino) ---

export function renderDeep(ctx, el, artistId, level) {
  const { index } = ctx;
  const artist = index.artist(artistId);
  const stage = index.deepLevels(artistId).find((l) => l.id === level);
  if (!artist || !stage) return leave(ctx);
  if (deepStatus(ctx.store.get().progress, index, artistId, level) === 'locked') return leave(ctx, 'Aún no está abierto');
  const movement = index.movement(artist.movementId);
  const returnTo = cameFrom(ctx);
  const contextArtist = contextOf(returnTo, artistId);
  withLore(ctx, el, { type: 'artist', id: artistId }, () => withStory(ctx, el, artistId, level, (shown) => {
    const progress = ctx.store.get().progress;
    const met = metArtistIds(progress, index);
    const pending = approvedPending(progress, index, artistId, level).map((w) => w.id);
    const plan = planStage(index, artistId, randomSeed(), { level, seen: [...knownWorks(progress, artistId)], pending, shown, met });
    playEra(movement.era);
    ctx.setCleanup(play(ctx, el, { plan, accent: movement.accent, title: stageTitle(artist, stage), kind: 'stage', extra: { artistId, level }, shareTopic: `${artist.name}, ${stageTitle(artist, stage)}`, returnTo, contextArtist }));
  }, { returnTo })); // sin la pista del nivel 1: cada «a fondo» trae su «Fíjate en…»
}

// --- Sala de movimiento (sin pintores con etapa) ---------------------------------

export function renderSala(ctx, el, movementId) {
  const { index } = ctx;
  const movement = index.movement(movementId);
  if (!movement || !index.isSala(movementId)) return leave(ctx);
  if (salaStatus(ctx.store.get().progress, index, movementId) === 'locked') return leave(ctx, 'Aún no está abierta');
  withLore(ctx, el, { type: 'sala', id: movementId }, () => {
    const plan = planSala(index, movementId, randomSeed());
    if (!plan || plan.questions.length < 4) return ctx.go('inicio');
    playEra(movement.era);
    const traits = (movement.traits || []).map((t) => `<li>${esc(t)}</li>`).join('');
    learnScreen(ctx, el, {
      cls: 'learn-sala',
      accent: movement.accent,
      barTitle: 'Sala',
      kicker: 'Conoce el movimiento',
      title: movement.name,
      meta: movement.period,
      works: plan.learn,
      caption: (w) => {
        const a = index.artist(w.artistId);
        return { alt: `${w.title}, de ${a.name}`, sub: [a.name, w.year].filter(Boolean).join(' · ') };
      },
      aside: `<aside class="hint hint-sala"><span class="hint-icon">${icons.eye(20)}</span><div><p>${esc(movement.blurb)}</p>${traits ? `<ul class="traits">${traits}</ul>` : ''}</div></aside>`,
      carouselLabel: `Obras de ${movement.name}`,
      onPractice: () => ctx.setCleanup(play(ctx, el, { plan, accent: movement.accent, title: movement.name, kind: 'sala', extra: { movementId }, shareTopic: movement.name })),
    });
  });
}

// --- Repaso de movimiento ----------------------------------------------------

export function renderMovementReview(ctx, el, movementId) {
  const { index } = ctx;
  const movement = index.movement(movementId);
  if (!movement) return leave(ctx);
  if (!isReviewUnlocked(ctx.store.get().progress, index, movementId)) return leave(ctx, 'Aún no está abierto');
  withLore(ctx, el, { type: 'movement', id: movementId }, () => {
    const plan = planMovementReview(index, movementId, randomSeed(), { met: metArtistIds(ctx.store.get().progress, index) });
    if (!plan.questions.length) return ctx.go('inicio');
    playEra(movement.era);
    ctx.setCleanup(play(ctx, el, { plan, accent: movement.accent, title: `Prueba de época · ${movement.name}`, kind: 'review', extra: { movementId }, shareTopic: movement.name }));
  });
}

// --- Repasar: la sesión automática (fallados, pintor a medias, vencidos, apagado y relleno) -------------

// Pintores para «¿Quién fue antes?» en los repasos: conocidos de verdad (los ya jugados), como en las
// preguntas por autor.
function reviewKnown(ctx) {
  const progress = ctx.store.get().progress;
  return knownArtists(progress, ctx.index, '', metArtistIds(progress, ctx.index));
}

export function renderReview(ctx, el) {
  const session = reviewSession(ctx.store.get().progress, ctx.index, ctx.today());
  const plan = planReviewSession(ctx.index, session, randomSeed(), { known: reviewKnown(ctx) });
  if (session.works.length < REVIEW_MIN || plan.questions.length < REVIEW_MIN) return leave(ctx, 'Aún no hay cuadros que repasar');
  playEra('menu');
  // Antes, en una frase, qué se va a repasar (screens/review-intro.js).
  import('./review-intro.js')
    .then((m) => { if (el.isConnected) m.showReviewIntro(ctx, el, session, () => ctx.setCleanup(play(ctx, el, { plan, accent: defaultAccent(), title: REVIEW_TITLE, kind: 'srs' }))); })
    .catch((err) => { console.error(err); ctx.setCleanup(play(ctx, el, { plan, accent: defaultAccent(), title: REVIEW_TITLE, kind: 'srs' })); });
}

// --- Reto semanal (camino dominado): 15 preguntas de todo el camino, iguales para todos ---------

export function weekKey(ctx) {
  return isoWeek(ctx.dailyDay()).key;
}

export function renderWeekly(ctx, el) {
  const { index } = ctx;
  if (!isPathMastered(ctx.store.get().progress, index)) return leave(ctx, 'Se abre al terminar el camino');
  const week = weekKey(ctx);
  const plan = planWeekly(index, week);
  const done = ctx.store.get().progress.weekly?.[week];
  playEra('menu');
  if (done) return renderWeeklyDone(ctx, el, plan, done);
  if (plan.questions.length < 4) return ctx.go('inicio');
  ctx.setCleanup(play(ctx, el, { plan, accent: defaultAccent(), title: 'Reto semanal', kind: 'weekly', extra: { week } }));
}

export function gridTitle(plan) {
  return `Sfumato · Reto semanal ${plan.week.slice(6)}`;
}

function renderWeeklyDone(ctx, el, plan, done) {
  const firstTry = done.firstTry || [];
  el.innerHTML = `<div class="result">
    <main class="result-body" id="main">
      <p class="result-kicker">Reto semanal</p>
      <h1 class="result-title">Hecho esta semana</h1>
      <dl class="tally"><div><dt>Aciertos</dt><dd>${done.score}/${done.total}</dd></div></dl>
      <div class="grid-row" role="img" aria-label="${done.score} aciertos de ${done.total}">${firstTry.map((ok) => `<span class="sq ${ok ? 'is-ok' : ''}"></span>`).join('')}</div>
      <p class="result-note">Hay uno nuevo cada lunes.</p>
      <div class="result-actions">
        <button class="btn btn-primary btn-wide" data-action="share">${icons.copy(20)}<span>Copiar resultado</span></button>
        <button class="btn btn-secondary btn-wide" data-action="home">Volver al camino</button>
        <p class="copy-status" role="status"></p>
        <textarea class="copy-fallback" readonly hidden aria-label="Texto para compartir" rows="4"></textarea>
      </div>
    </main>
  </div>`;
  focusHeading(el);
  onAction(el, {
    home: () => { ctx.audio.sfx('tap'); ctx.go('inicio'); },
    share: () => {
      ctx.audio.sfx('tap');
      const token = `w${plan.week.replace('-W', '')}`;
      const url = `${location.href.split('#')[0]}#${encodeChallenge(token, done.score)}`;
      copyText(el, shareText({ title: gridTitle(plan), score: done.score, total: done.total, grid: dailyGrid(firstTry), url }));
    },
  });
}

// --- Reto de un amigo -------------------------------------------------------

export function renderChallenge(ctx, el, challenge) {
  const { index } = ctx;
  const plan = planChallenge(index, challenge);
  if (!plan || plan.questions.length < 4) {
    ctx.store.update((s) => (s.onboarded ? s : { ...s, onboarded: true }));
    return leave(ctx);
  }
  const total = plan.questions.length;
  const topic = plan.kind === 'stage' ? index.artist(plan.artistId).name
    : plan.kind === 'review' || plan.kind === 'sala' ? index.movement(plan.movementId).name
      : plan.kind === 'weekly' ? 'Reto semanal' : 'Ronda variada';
  const accent = plan.kind === 'stage' ? index.movementOf(plan.artistId).accent
    : plan.kind === 'review' || plan.kind === 'sala' ? index.movement(plan.movementId).accent : defaultAccent();
  const friendScore = Math.min(challenge.score, total);
  // Reto de todo el camino con pintores que aún no ha visto: se avisa (sin bloquear) y esas preguntas
  // no cuentan para su precisión.
  const unseen = ['weekly', 'general'].includes(plan.kind)
    && unseenArtists(ctx.store.get().progress, index, plan.questions).length > 0;
  el.innerHTML = `<div class="welcome welcome-duel" style="${accentStyle(accent)}">
    <main class="welcome-body" id="main">
      <span class="duel-badge">${icons.duel(30)}</span>
      <p class="kicker">Te han retado</p>
      <h1 class="welcome-title welcome-title-sm">${friendScore} de ${total}</h1>
      <p class="welcome-line">Tu amigo acertó ${friendScore} en «${esc(topic)}». ¿Lo superas?</p>
      ${unseen ? `<p class="welcome-note">${icons.eye(18)}<span>Salen pintores que aún no has visto</span></p>` : ''}
      <button class="btn btn-primary btn-wide" data-action="accept" data-primary>Aceptar el reto</button>
      <button class="btn btn-ghost btn-wide" data-action="home">Ahora no</button>
    </main>
  </div>`;
  focusHeading(el);
  announce(`Te han retado: ${friendScore} de ${total}`);
  const offLanding = onAction(el, {
    home: () => {
      ctx.audio.unlock();
      ctx.store.update((s) => (s.onboarded ? s : { ...s, onboarded: true }));
      ctx.go('inicio');
    },
    accept: () => {
      offLanding();
      ctx.audio.unlock();
      ctx.audio.sfx('tap');
      ctx.store.update((s) => (s.onboarded ? s : { ...s, onboarded: true }));
      const era = plan.kind === 'stage' ? index.movementOf(plan.artistId).era : plan.kind === 'review' || plan.kind === 'sala' ? index.movement(plan.movementId).era : 'menu';
      playEra(era);
      const prog = ctx.store.get().progress;
      // El semanal de esta semana cuenta como propio si el camino está dominado y aún no se ha jugado.
      const isThisWeekly = plan.kind === 'weekly' && plan.week === weekKey(ctx) && !prog.weekly?.[plan.week] && isPathMastered(prog, index);
      const kind = isThisWeekly ? 'weekly' : 'challenge';
      const extra = { ...(isThisWeekly ? { week: plan.week } : {}), ...(unseen ? { unseen: true } : {}) };
      const start = () => ctx.setCleanup(play(ctx, el, {
        plan, accent, title: `Reto · ${topic}`, kind, extra, friendScore, shareTopic: topic,
      }));
      if (needsLook(ctx, plan)) return lookFirst(ctx, el, plan, accent, start);
      return start();
    },
  });
}

// Reto de una etapa o sala que aún no se ha jugado: antes, en qué fijarse.
function needsLook(ctx, plan) {
  const p = ctx.store.get().progress;
  if (plan.kind === 'stage') return !(p.artists[plan.artistId]?.plays > 0);
  if (plan.kind === 'sala') return !(p.salas?.[plan.movementId]?.plays > 0);
  return false;
}

function lookFirst(ctx, el, plan, accent, start) {
  const { index } = ctx;
  let name;
  let works;
  let line;
  if (plan.kind === 'stage') {
    const a = index.artist(plan.artistId);
    name = a.name;
    works = (plan.learn || index.learnWorks(a.id)).slice(0, 4);
    line = mainTrait(a);
  } else {
    const m = index.movement(plan.movementId);
    name = m.name;
    works = (plan.learn || salaLearnWorks(index, m.id)).slice(0, 3);
    line = m.blurb || '';
  }
  const order = works.length === 3 ? [works[1], works[0], works[2]] : works;
  const wall = order.map((w, i) => `<span class="wall-item wall-${i}">${artFrame(w, { alt: '', eager: true, label: '', thumb: true, zoom: { group: 'look' } })}</span>`).join('');
  el.innerHTML = `<div class="welcome look-first" style="${accentStyle(accent)}">
    <main class="welcome-body" id="main">
      <div class="wall wall-sm">${wall}</div>
      <p class="kicker">Antes de empezar</p>
      <h1 class="welcome-title welcome-title-sm">${esc(name)}</h1>
      ${line ? `<aside class="hint hint-center"><span class="hint-icon">${icons.eye(20)}</span><p>${esc(line)}</p></aside>` : ''}
      <button class="btn btn-primary btn-wide" data-action="go" data-primary>Empezar</button>
    </main>
  </div>`;
  focusHeading(el);
  const off = onAction(el, {
    go: () => {
      off();
      ctx.audio.sfx('tap');
      start();
    },
  });
}

// --- Ronda libre (camino dominado): 10 preguntas mezcladas de todo el camino ------------

export function renderFree(ctx, el) {
  const { index } = ctx;
  const plan = planFree(index, randomSeed());
  if (!isPathMastered(ctx.store.get().progress, index) || plan.questions.length < 4) return leave(ctx, 'Se abre al terminar el camino');
  playEra('menu');
  ctx.setCleanup(play(ctx, el, { plan, accent: defaultAccent(), title: 'Ronda libre', kind: 'general', shareTopic: 'ronda libre' }));
}

