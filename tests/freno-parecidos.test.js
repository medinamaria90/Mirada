// Freno de las falsas difíciles (decisión de María, 29/11; engine/lookalike.js hardOptionsOn): si la última ronda terminada
// quedó por debajo del 60 % de aciertos a la primera, la siguiente va sin el conocido parecido; vuelve con una ronda al 60 %.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { realIndex } from './helpers-real.js';
import { emptyProgress, NO_ROUND_YET } from '../app/js/engine/progress.js';
import { finishRound } from '../app/js/engine/finish.js';
import { planStage, planSrsReview } from '../app/js/engine/planner.js';
import { hardOptionsOn, HARD_BRAKE_RATE, lookalikeGrade } from '../app/js/engine/lookalike.js';
import { migrate, defaultState } from '../app/js/state/schema.js';

const real = realIndex();
const TODAY = '2026-11-29';
const SEEDS = 12;
const RENACIMIENTO = ['botticelli', 'masaccio', 'piero', 'berruguete', 'leonardo', 'miguel-angel'];
const KNOWN = [...RENACIMIENTO, 'rafael', 'tiziano'];

const subject = (q) => (q.type === 'which' ? real.artwork(q.targetArtworkId).artistId : real.artwork(q.artworkId).artistId);
const wrongArtists = (q) => q.options.filter((o) => o.id !== q.answerId).map((o) => (q.type === 'which' ? real.artwork(o.artworkId).artistId : o.id));
const hasTwin = (q, known) => {
  const target = real.artist(subject(q));
  return wrongArtists(q).some((id) => known.includes(id) && lookalikeGrade(real, target, real.artist(id)) > 0);
};

// Termina un repaso con `hits` aciertos a la primera de `n`.
function playRound(progress, hits, n = 5) {
  const plan = planSrsReview(real, KNOWN.map((id) => `artist:${id}`), 1, n, { known: KNOWN.map((id) => real.artist(id)) });
  const answers = plan.questions.slice(0, n).map((q, i) => ({ q, correct: i < hits, retry: false, combo: 1, chosen: i < hits ? q.answerId : null }));
  return finishRound(progress, real, { kind: 'srs', answers, firstTry: answers.map((a) => a.correct) }, TODAY).progress;
}

test('el freno salta por debajo del 60 % y no en el 60 %', () => {
  assert.equal(HARD_BRAKE_RATE, 0.6);
  assert.equal(hardOptionsOn({ lastAccuracy: 0.59 }), false);
  assert.equal(hardOptionsOn({ lastAccuracy: 0 }), false);
  assert.equal(hardOptionsOn({ lastAccuracy: 0.6 }), true);
  assert.equal(hardOptionsOn({ lastAccuracy: 1 }), true);
});

test('una ronda floja frena la siguiente y una al 60 % basta para recuperar las difíciles', () => {
  let p = emptyProgress();
  p = playRound(p, 2);
  assert.equal(p.lastAccuracy, 0.4);
  assert.equal(hardOptionsOn(p), false, '2 de 5: frenado');
  p = playRound(p, 3);
  assert.equal(hardOptionsOn(p), true, '3 de 5 (60 %): vuelven las difíciles');
  p = playRound(p, 1);
  assert.equal(hardOptionsOn(p), false);
  p = finishRound(p, real, { kind: 'srs', answers: [], firstTry: [] }, TODAY).progress;
  assert.equal(hardOptionsOn(p), false, 'una ronda sin preguntas no cuenta');
});

test('partida nueva o estado de antes: sin rondas, las difíciles van como siempre', () => {
  assert.equal(emptyProgress().lastAccuracy, NO_ROUND_YET);
  assert.equal(hardOptionsOn(emptyProgress()), true);
  assert.equal(hardOptionsOn(undefined), true);
  const old = defaultState();
  delete old.progress.lastAccuracy;
  const loaded = migrate(old).progress;
  assert.equal(loaded.lastAccuracy, NO_ROUND_YET);
  assert.equal(hardOptionsOn(loaded), true);
});

test('frenado, el repaso deja de llevar en cada pregunta un conocido parecido', () => {
  let on = 0;
  let off = 0;
  let total = 0;
  for (let s = 0; s < SEEDS; s++) {
    const keys = KNOWN.map((id) => `artist:${id}`);
    const known = KNOWN.map((id) => real.artist(id));
    const pick = (plan) => plan.questions.filter((q) => q.type === 'who' || q.type === 'which');
    const hard = pick(planSrsReview(real, keys, s, 8, { known }));
    const soft = pick(planSrsReview(real, keys, s, 8, { known, hard: false }));
    on += hard.filter((q) => hasTwin(q, KNOWN)).length;
    off += soft.filter((q) => hasTwin(q, KNOWN)).length;
    total += hard.length;
  }
  assert.equal(on, total, 'sin freno, todas');
  assert.ok(off < total / 2, `frenado, solo las que caigan por azar (${off} de ${total})`);
});

test('frenado, el «¿Cuál es de X?» del pintor nuevo va sin conocidos', () => {
  const many = RENACIMIENTO.slice(0, 5);
  for (let s = 0; s < SEEDS; s++) {
    const plan = planStage(real, 'miguel-angel', s, { met: [...many, 'miguel-angel'], hard: false });
    const own = plan.questions.filter((q) => q.type === 'which' && subject(q) === 'miguel-angel');
    assert.equal(own.filter((q) => wrongArtists(q).some((id) => many.includes(id))).length, 0, `semilla ${s}`);
  }
});
