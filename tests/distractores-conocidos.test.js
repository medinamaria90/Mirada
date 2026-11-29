// Opciones más difíciles en los repasos (decisión de María, 29/11; engine/lookalike.js): en las preguntas de repaso, al menos
// una falsa es un pintor que ya conoce y que se parece al bueno (confundible, misma época o misma familia). En la ronda de un
// pintor nuevo, sus «¿Cuál es de X?» siguen con relleno de pintores sin aprender salvo una, si ya conoce a varios de su época.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { realIndex } from './helpers-real.js';
import { emptyProgress } from '../app/js/engine/progress.js';
import { planStage, planSrsReview, planMovementReview } from '../app/js/engine/planner.js';
import { planRecall, recallParts } from '../app/js/engine/recall-session.js';
import { knownLookalike, lookalikeGrade, ownLookalikeOn, KNOWN_PEERS_FOR_OWN, LOOKALIKE_SIMILAR, LOOKALIKE_SAME_ERA } from '../app/js/engine/lookalike.js';
import { createRng } from '../app/js/engine/rng.js';

const real = realIndex();
const SEEDS = 12;
const RENACIMIENTO = ['botticelli', 'masaccio', 'piero', 'berruguete', 'leonardo', 'miguel-angel'];

const wrongArtists = (q) => q.options.filter((o) => o.id !== q.answerId).map((o) => (q.type === 'which' ? real.artwork(o.artworkId).artistId : o.id));
const subject = (q) => (q.type === 'which' ? real.artwork(q.targetArtworkId).artistId : real.artwork(q.artworkId).artistId);
// ¿Hay entre las falsas un conocido parecido (si lo había)?
function hasKnownTwin(q, known) {
  const target = real.artist(subject(q));
  const work = real.artwork(q.type === 'which' ? q.targetArtworkId : q.artworkId);
  const possible = known.some((id) => lookalikeGrade(real, target, real.artist(id), work) > 0);
  return !possible || wrongArtists(q).some((id) => known.includes(id) && lookalikeGrade(real, target, real.artist(id), work) > 0);
}

test('el conocido más parecido: confundible antes que de su época; ninguno si no conoce a nadie que valga', () => {
  const rng = createRng('t');
  const rafael = real.artist('rafael');
  assert.equal(lookalikeGrade(real, rafael, real.artist('leonardo')), LOOKALIKE_SIMILAR);
  assert.equal(lookalikeGrade(real, rafael, real.artist('botticelli')), LOOKALIKE_SAME_ERA);
  assert.equal(knownLookalike(real, rafael, ['botticelli', 'leonardo'], rng), 'leonardo');
  assert.equal(knownLookalike(real, rafael, ['botticelli'], rng), 'botticelli');
  assert.equal(knownLookalike(real, rafael, [], rng), null);
  assert.equal(knownLookalike(real, rafael, ['rafael'], rng), null, 'nunca el bueno');
  assert.equal(knownLookalike(real, rafael, ['leonardo'], rng, { exclude: ['leonardo'] }), null);
});

test('«Repasar»: cada pregunta lleva entre las falsas un conocido parecido', () => {
  const known = [...RENACIMIENTO, 'rafael', 'tiziano'];
  const keys = known.map((id) => `artist:${id}`);
  for (let s = 0; s < SEEDS; s++) {
    const plan = planSrsReview(real, keys, s, 8, { known: known.map((id) => real.artist(id)) });
    for (const q of plan.questions.filter((x) => x.type === 'who' || x.type === 'which')) {
      assert.ok(hasKnownTwin(q, known), `semilla ${s}: ${q.type} de ${subject(q)} sin conocido parecido (${wrongArtists(q)})`);
    }
  }
});

test('ronda de un pintor: las preguntas de repaso de otros llevan un conocido parecido', () => {
  const met = [...RENACIMIENTO, 'rafael'];
  for (let s = 0; s < SEEDS; s++) {
    const plan = planStage(real, 'tiziano', s, { met: [...met, 'tiziano'] });
    const review = plan.questions.filter((q) => (q.type === 'who' || q.type === 'which') && subject(q) !== 'tiziano');
    assert.ok(review.length, 'hay repaso');
    for (const q of review) assert.ok(hasKnownTwin(q, met), `semilla ${s}: ${q.type} de ${subject(q)}: ${wrongArtists(q)}`);
  }
});

test('pintor nuevo: con pocos conocidos de su época, su «¿Cuál?» va sin conocidos; con varios, solo una lleva uno', () => {
  assert.equal(KNOWN_PEERS_FOR_OWN, 3);
  const own = (plan) => plan.questions.filter((q) => q.type === 'which' && subject(q) === plan.artistId);
  const withKnown = (plan, met) => own(plan).filter((q) => wrongArtists(q).some((id) => met.includes(id)));
  const few = ['botticelli', 'masaccio'];
  assert.equal(ownLookalikeOn(real, real.artist('piero'), few), false);
  const many = RENACIMIENTO.slice(0, 5);
  assert.equal(ownLookalikeOn(real, real.artist('miguel-angel'), many), true);
  let seenOne = 0;
  for (let s = 0; s < SEEDS; s++) {
    assert.equal(withKnown(planStage(real, 'piero', s, { met: [...few, 'piero'] }), few).length, 0, `semilla ${s}: pocos conocidos`);
    const plan = planStage(real, 'miguel-angel', s, { met: [...many, 'miguel-angel'] });
    const hard = withKnown(plan, many);
    assert.ok(hard.length <= 1, `semilla ${s}: como mucho una`);
    if (hard.length) {
      seenOne += 1;
      assert.notEqual(plan.questions[0], hard[0], 'nunca el calentamiento');
    }
  }
  assert.ok(seenOne > 0, 'alguna ronda lleva la difícil');
});

test('primer pintor (no conoce a nadie): solo «¿Cuál es de X?», como antes', () => {
  for (let s = 0; s < SEEDS; s++) {
    const plan = planStage(real, 'botticelli', s, { met: ['botticelli'] });
    for (const q of plan.questions) assert.equal(q.type, 'which');
  }
});

test('Prueba de época y «Repasar a X»: también con un conocido parecido', () => {
  const met = [...RENACIMIENTO, 'rafael'];
  for (let s = 0; s < SEEDS; s++) {
    const plan = planMovementReview(real, 'renacimiento', s, { met });
    for (const q of plan.questions.filter((x) => x.type === 'who' || x.type === 'which')) assert.ok(hasKnownTwin(q, met), `semilla ${s}`);
  }
  let p = emptyProgress();
  for (const id of met) p.artists[id] = { plays: 1, best: 1, mastered: true, last: '2026-11-20' };
  const parts = recallParts(p, real, { type: 'artist', id: 'rafael' }, '2026-11-29');
  for (let s = 0; s < SEEDS; s++) {
    const plan = planRecall(p, real, parts, s);
    for (const q of plan.questions.filter((x) => x.type === 'who' || x.type === 'which')) assert.ok(hasKnownTwin(q, met), `semilla ${s}: ${wrongArtists(q)}`);
  }
});
