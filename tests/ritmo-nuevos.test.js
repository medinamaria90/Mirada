// Nunca dos pintores nuevos seguidos (decisión de María, 29/11; engine/pacing.js): tras uno nuevo, el siguiente nivel de un
// pintor aprendido hace tiempo («Profundiza en…») o, si no hay, «Repasar» (si trae otros pintores además del último); si
// nada se puede, el nuevo (nunca sin guía).
// Siguen valiendo: no más de dos seguidas del mismo pintor, nada cerrado, y «Ahora no» deja pasar al nuevo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { realIndex } from './helpers-real.js';
import { emptyProgress } from '../app/js/engine/progress.js';
import { finishRound } from '../app/js/engine/finish.js';
import { planStage, planReviewSession } from '../app/js/engine/planner.js';
import { seenWorks, deepStatus } from '../app/js/engine/levels.js';
import { nextStep } from '../app/js/engine/next-step.js';
import { markClosureSeen } from '../app/js/engine/era-end.js';
import { noteOffer, skipOffer, settleOffer, deepenState } from '../app/js/engine/deepen.js';
import { isNewPainterStep, recentNewPainter, spacerLevel, needsSpacer, reviewSpaces, NEW_PAINTER_GAP, SPACER_OTHER_PAINTERS } from '../app/js/engine/pacing.js';
import { reviewSession } from '../app/js/engine/review.js';
import { streakArtist } from '../app/js/engine/alternate.js';

const real = realIndex();
const TODAY = '2026-11-29';
const OLD_DAY = '2026-11-20';
let seed = 0;

const answersFor = (plan) => {
  const answers = plan.questions.map((q) => ({ q, correct: true, retry: false, combo: 1 }));
  return { answers, firstTry: answers.map(() => true) };
};
function play(p, artistId, { level = 1, day = TODAY } = {}) {
  const plan = planStage(real, artistId, ++seed, { seen: [...seenWorks(p, artistId)], ...(level > 1 ? { level } : {}) });
  return finishRound(p, real, { kind: 'stage', artistId, ...(level > 1 ? { level } : {}), ...answersFor(plan) }, day);
}
const seenClosures = (p) => {
  let q = p;
  for (let s = nextStep(q, real, TODAY); s.kind === 'closure'; s = nextStep(q, real, TODAY)) q = markClosureSeen(q, real, s.closure, TODAY);
  return q;
};
function playAll(ids, day = OLD_DAY) {
  let p = emptyProgress();
  let out = null;
  for (const id of ids) { out = play(p, id, { day }); p = out.progress; }
  // Sin la propuesta «Profundiza» de cada DEEPEN_EVERY nuevos (regla 5 quater), para ver solo la de esta regla.
  return { p: { ...seenClosures(p), deepen: { at: ids.length } }, out };
}
const after = (id, out) => ({ plan: { kind: 'stage', artistId: id, level: 1 }, outcome: { accuracy: 1, events: out.events } });

test('reconoce un pintor nuevo y si la última ronda fue de uno', () => {
  assert.equal(NEW_PAINTER_GAP, 1);
  const p = emptyProgress();
  assert.equal(isNewPainterStep(p, real, { kind: 'stop', artistId: 'botticelli', to: 'etapa-botticelli' }), true);
  assert.equal(isNewPainterStep(p, real, { kind: 'deepen', artistId: 'botticelli', to: 'a-fondo-botticelli-2' }), false);
  assert.equal(isNewPainterStep(p, real, { kind: 'review', to: 'repaso' }), false);
  const { p: one } = playAll(['botticelli']);
  assert.equal(recentNewPainter(one), 'botticelli', 'su primera ronda');
  assert.equal(isNewPainterStep(one, real, { kind: 'stop', artistId: 'botticelli', to: 'etapa-botticelli' }), false, 'ya jugado');
  const twice = play(one, 'botticelli').progress;
  assert.equal(recentNewPainter(twice), '', 'la segunda ronda del mismo ya no es nueva');
  assert.equal(recentNewPainter({ ...one, recent: [...one.recent, ['artist:botticelli']] }), '', '«Repasar a X» no cuenta');
});

test('tras un pintor nuevo, el nivel de un pintor aprendido hace tiempo (nunca el recién jugado ni uno cerrado)', () => {
  const { p, out } = playAll(['botticelli', 'masaccio', 'piero', 'berruguete', 'leonardo']);
  const step = nextStep(p, real, TODAY, after('leonardo', out));
  assert.equal(step.kind, 'deepen', `${step.kind}: ${step.label}`);
  assert.notEqual(step.artistId, 'leonardo');
  const level = Number(/-(\d+)$/.exec(step.to)[1]);
  assert.ok(['available', 'started'].includes(deepStatus(p, real, step.artistId, level)), 'abierto');
  // El aprendido hace más tiempo: a igualdad de día, el primero del camino con un nivel abierto.
  const firstOpen = ['botticelli', 'masaccio', 'piero', 'berruguete'].find((id) => real.deepLevels(id).some((l) => ['available', 'started'].includes(deepStatus(p, real, id, l.id))));
  assert.equal(step.artistId, firstOpen);
  assert.ok(step.offer, 'cuenta como propuesta «Profundiza» (rotación y «Ahora no»)');
  // Jugado el nivel, toca el pintor nuevo.
  const p2 = play(noteOffer(p, real, step.offer), step.artistId, { level }).progress;
  const next = nextStep(p2, real, TODAY, { plan: { kind: 'stage', artistId: step.artistId, level }, outcome: { accuracy: 1, events: [] } });
  assert.equal(next.kind, 'stop');
  assert.equal(next.artistId, 'miguel-angel');
});

test('sin niveles que proponer, «Repasar» si trae otros pintores; si no, o tras un repaso, el nuevo (nunca sin guía)', () => {
  // Solo Botticelli: «Repasar» sería solo de él (repasar a X justo después de X), así que va el nuevo.
  const solo = playAll(['botticelli']);
  assert.equal(spacerLevel(solo.p, real), null, 'Botticelli es el recién jugado');
  assert.equal(nextStep(solo.p, real, TODAY, after('botticelli', solo.out)).artistId, 'masaccio');
  // Con tres y los niveles de los dos primeros hechos: «Repasar» trae a Botticelli y Masaccio, y vale de pausa.
  const { p: base, out } = playAll(['botticelli', 'masaccio', 'piero']);
  const deep = {};
  for (const id of ['botticelli', 'masaccio']) for (const l of real.deepLevels(id)) deep[`${id}:${l.id}`] = { plays: 1, best: 1, mastered: true, last: OLD_DAY };
  const p = { ...base, deep };
  assert.equal(spacerLevel(p, real), null);
  const others = new Set(reviewSession(p, real, TODAY).works.map((id) => real.artwork(id).artistId).filter((id) => id !== 'piero'));
  assert.ok(others.size >= SPACER_OTHER_PAINTERS, [...others].join());
  assert.equal(nextStep(p, real, TODAY, after('piero', out)).kind, 'review');
  // Tras un repaso no se propone otro: el nuevo.
  const noReview = nextStep(p, real, TODAY, { ...after('piero', out), prevKind: 'srs' });
  assert.equal(noReview.artistId, 'berruguete', `sin repaso posible, el nuevo: ${noReview.label}`);
});

test('«Ahora no» al nivel intercalado deja pasar al nuevo hasta la siguiente ronda', () => {
  const { p, out } = playAll(['botticelli', 'masaccio', 'piero', 'berruguete', 'leonardo']);
  const step = nextStep(p, real, TODAY, after('leonardo', out));
  const shown = noteOffer(p, real, step.offer);
  const skipped = skipOffer(shown, TODAY);
  assert.equal(deepenState(skipped).waived, true);
  assert.equal(needsSpacer(skipped, real, { kind: 'stop', artistId: 'miguel-angel', to: 'etapa-miguel-angel' }), false);
  assert.equal(nextStep(skipped, real, TODAY).artistId, 'miguel-angel');
  // Cualquier ronda acaba con el «Ahora no».
  assert.equal(deepenState(settleOffer(skipped, { kind: 'srs' }, TODAY)).waived, false);
  // Jugar otra cosa en vez del nivel lo salta, pero no deja pasar a otro nuevo seguido.
  assert.equal(deepenState(settleOffer(shown, { kind: 'stage', artistId: 'miguel-angel' }, TODAY)).waived, false);
});

test('30 rondas siguiendo la guía: nunca dos nuevos seguidos, ni tres del mismo pintor, ni nada cerrado', () => {
  let p = emptyProgress();
  let opts = {};
  let lastNew = false;
  let news = 0;
  for (let r = 0; r < 30; r++) {
    const step = nextStep(p, real, TODAY, opts);
    if (step.kind === 'closure') { p = markClosureSeen(p, real, step.closure, TODAY); opts = {}; r--; continue; }
    assert.ok(step.to && step.kind !== 'path', `ronda ${r}: sin guía (${step.kind})`);
    const isNew = isNewPainterStep(p, real, step);
    // Sin base (menos de SPACER_OTHER_PAINTERS pintores además del último) no hay pausa que valga: puede ir otro nuevo.
    const known = Object.values(p.artists || {}).filter((a) => (a?.plays || 0) > 0).length;
    assert.ok(!(isNew && lastNew && known > SPACER_OTHER_PAINTERS), `ronda ${r}: dos nuevos seguidos (${step.label})`);
    if (step.artistId) assert.notEqual(step.artistId, streakArtist(p), `ronda ${r}: tercera seguida de ${step.artistId}`);
    lastNew = isNew;
    news += isNew ? 1 : 0;
    if (step.kind === 'deepen') p = noteOffer(p, real, step.offer);
    const deep = /^a-fondo-(.+)-(\d+)$/.exec(step.to);
    const stage = /^etapa-(.+?)(--.*)?$/.exec(step.to);
    let out;
    if (deep || stage) {
      const id = deep ? deep[1] : stage[1];
      const level = deep ? Number(deep[2]) : 1;
      if (level > 1) assert.notEqual(deepStatus(p, real, id, level), 'locked', `ronda ${r}: nivel cerrado`);
      out = play(p, id, { level });
      opts = { plan: { kind: 'stage', artistId: id, level }, outcome: { accuracy: 1, events: out.events }, prevKind: 'stage', prevStep: step.kind };
    } else if (step.kind === 'review') {
      const plan = planReviewSession(real, reviewSession(p, real, TODAY), ++seed);
      out = finishRound(p, real, { kind: 'srs', ...answersFor(plan) }, TODAY);
      opts = { plan: { kind: 'srs' }, outcome: { accuracy: 1, events: out.events }, prevKind: 'srs', prevStep: step.kind };
    } else break;
    p = out.progress;
  }
  assert.ok(news >= 8, `el camino sigue avanzando: ${news} nuevos`);
});

test('partida nueva, se salta la época, Botticelli: lo siguiente no es repasar a Botticelli (bug del 30/11)', () => {
  assert.equal(SPACER_OTHER_PAINTERS, 2);
  const p0 = seenClosures(emptyProgress());
  const first = nextStep(p0, real, TODAY);
  assert.equal(first.artistId, 'botticelli', first.label);
  const out = play(p0, 'botticelli');
  const step = nextStep(out.progress, real, TODAY, { ...after('botticelli', out), prevKind: 'stage', prevStep: first.kind });
  assert.ok(step.kind !== 'review' && step.kind !== 'recall', `no es un repaso: ${step.label}`);
  assert.notEqual(step.artistId, 'botticelli', step.label);
  // «Repasar» solo vale de pausa si trae otros dos pintores además del recién jugado.
  assert.equal(reviewSpaces(['botticelli', 'botticelli', 'masaccio'], 'botticelli'), false);
  assert.equal(reviewSpaces(['botticelli', 'masaccio', 'piero'], 'botticelli'), true);
});
