// La guía alterna pintores (decisión de María, 28/11; engine/alternate.js): nunca más de dos lecciones seguidas del mismo
// pintor (repasos, niveles e historias cuentan); al cambiar, primero el que quedó a medias (lo pendiente más antiguo) y, si no,
// el orden del camino. Nunca algo cerrado ni sin guía; si solo queda el mismo pintor, vale.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { realIndex } from './helpers-real.js';
import { emptyProgress, artistStatus } from '../app/js/engine/progress.js';
import { finishRound } from '../app/js/engine/finish.js';
import { planStage } from '../app/js/engine/planner.js';
import { seenWorks, deepStatus } from '../app/js/engine/levels.js';
import { nextStep } from '../app/js/engine/next-step.js';
import { streakArtist, halfDone, otherPainterStep, alternate } from '../app/js/engine/alternate.js';
import { ARTIST, SAME_ARTIST_MAX } from '../app/js/engine/recall.js';
import { markClosureSeen } from '../app/js/engine/era-end.js';
import { createRng } from '../app/js/engine/rng.js';
import { levelStepLabel, STEP_LABEL_MAX } from '../app/js/engine/essentials.js';

const real = realIndex();
const TODAY = '2026-11-28';
const OLD_DAY = '2026-11-26';
const UNTIL_RAFAEL = ['botticelli', 'masaccio', 'piero', 'berruguete', 'leonardo', 'miguel-angel', 'rafael'];

let seed = 0;
const answersFor = (plan, accuracy) => {
  const k = Math.round(plan.questions.length * accuracy);
  const answers = plan.questions.map((q, i) => ({ q, correct: i < k, retry: false, combo: 1 }));
  return { answers, firstTry: answers.map((a) => a.correct) };
};
function play(p, artistId, { level = 1, accuracy = 1, day = TODAY } = {}) {
  const plan = planStage(real, artistId, ++seed, { seen: [...seenWorks(p, artistId)], ...(level > 1 ? { level } : {}) });
  return finishRound(p, real, { kind: 'stage', artistId, ...(level > 1 ? { level } : {}), ...answersFor(plan, accuracy) }, day);
}
function recallRound(p, artistId) {
  const plan = planStage(real, artistId, ++seed, { seen: [...seenWorks(p, artistId)] });
  return finishRound(p, real, { kind: 'recall', recallType: ARTIST, artistId, ...answersFor(plan, 1) }, TODAY).progress;
}
// Los pintores del camino hasta Rafael, con el nivel 1 superado (y sin cierres pendientes).
function untilRafael(day = OLD_DAY) {
  let p = emptyProgress();
  for (const id of UNTIL_RAFAEL) p = play(p, id, { day }).progress;
  return seenClosures(p);
}
const seenClosures = (p) => {
  let q = p;
  for (let step = nextStep(q, real, TODAY); step.kind === 'closure'; step = nextStep(q, real, TODAY)) q = markClosureSeen(q, real, step.closure, TODAY);
  return q;
};
const stageResult = (artistId, level, out) => ({ plan: { kind: 'stage', artistId, level }, outcome: { accuracy: 1, events: out.events } });

test('el registro cuenta de quién fueron las dos últimas rondas', () => {
  assert.equal(SAME_ARTIST_MAX, 2);
  assert.equal(streakArtist(emptyProgress()), '');
  const one = { recent: [['artist:rafael', 'movement:renacimiento']] };
  assert.equal(streakArtist(one), '', 'una sola ronda');
  assert.equal(streakArtist({ recent: [['artist:rafael'], ['artist:rafael']] }), 'rafael');
  assert.equal(streakArtist({ recent: [['artist:leonardo'], ['artist:rafael']] }), '');
  assert.equal(streakArtist({ recent: [['artist:rafael'], []] }), '', 'un repaso general corta la racha');
});

test('caso de María: tras «Repasar a Rafael» y su nivel 2, la guía no propone la etapa «Umbría» de Rafael', () => {
  let p = untilRafael();
  p = recallRound(p, 'rafael');
  const out = play(p, 'rafael', { level: 2 });
  p = out.progress;
  assert.equal(deepStatus(p, real, 'rafael', 3), 'available', 'aprobar abre el siguiente nivel');
  const { plan, outcome } = stageResult('rafael', 2, out);
  const step = nextStep(p, real, TODAY, { plan, outcome });
  assert.notEqual(step.artistId, 'rafael', `tercera seguida de Rafael: ${step.label}`);
  assert.ok(step.to && step.kind !== 'path', `sin guía: ${step.kind}`);
  // Sin la racha, lo que tocaba era su nivel 3: la regla de «aprobar abre el siguiente» sigue igual.
  const fresh = { ...p, recent: p.recent.slice(-1) };
  assert.equal(nextStep(fresh, real, TODAY, { plan, outcome }).to, 'a-fondo-rafael-3');
});

test('caso de María: con Tiziano a medias, tras dos de Rafael la guía vuelve a Tiziano', () => {
  let p = untilRafael();
  p = play(p, 'tiziano', { accuracy: 0.6, day: OLD_DAY }).progress;
  assert.equal(artistStatus(p, real, 'tiziano'), 'started', 'Tiziano a medias');
  p = play(p, 'leonardo', { level: 2 }).progress;
  p = play(p, 'rafael', { level: 2 }).progress;
  const out = play(p, 'rafael', { level: 3 });
  p = out.progress;
  const { plan, outcome } = stageResult('rafael', 3, out);
  const step = nextStep(p, real, TODAY, { plan, outcome });
  assert.equal(step.artistId, 'tiziano', `debería volver a Tiziano: ${step.label}`);
  assert.equal(step.to, 'etapa-tiziano');
  assert.equal(halfDone(p, real, 'rafael')[0].artistId, 'tiziano');
});

test('a medias, primero lo pendiente más antiguo', () => {
  let p = untilRafael();
  p = play(p, 'leonardo', { level: 2, accuracy: 0.4, day: '2026-11-27' }).progress;
  p = play(p, 'botticelli', { level: 2, accuracy: 0.4, day: OLD_DAY }).progress;
  assert.deepEqual(halfDone(p, real, 'rafael').map((h) => `${h.artistId}:${h.level}`), ['botticelli:2', 'leonardo:2']);
  const step = otherPainterStep(p, real, 'rafael');
  assert.equal(step.to, 'a-fondo-botticelli-2');
});

test('si solo queda el mismo pintor, se queda con él; «Repetir» no cambia', () => {
  const index = { ...real, steps: [{ type: 'artist', id: 'rafael' }], deepLevels: real.deepLevels, artist: real.artist, movement: real.movement };
  const p = { ...emptyProgress(), artists: { rafael: { plays: 1, best: 1, mastered: true } }, recent: [['artist:rafael'], ['artist:rafael']] };
  const step = { kind: 'deep', to: 'a-fondo-rafael-2', label: 'Siguiente: Florencia', artistId: 'rafael' };
  assert.equal(otherPainterStep(p, index, 'rafael'), null);
  assert.equal(alternate(p, index, step), step);
  const retry = { kind: 'retry', to: 'a-fondo-rafael-2', label: 'Repetir', artistId: 'rafael' };
  assert.equal(alternate(p, real, retry), retry);
});

// Lo que propone no está cerrado: su pintor (nivel 1) o su nivel «a fondo» se pueden jugar.
function playable(p, step) {
  const deep = /^a-fondo-(.+)-(\d+)$/.exec(step.to);
  if (deep) return deepStatus(p, real, deep[1], Number(deep[2])) !== 'locked';
  const stage = /^etapa-(.+?)(?:--.*)?$/.exec(step.to);
  if (stage && real.artist(stage[1])) return real.pathIndex(stage[1]) < 0 || artistStatus(p, real, stage[1]) !== 'locked';
  return true;
}

test('sesión larga siguiendo la guía: nunca tres seguidas del mismo pintor, nada cerrado, siempre con guía', () => {
  const rng = createRng(7).next;
  let p = untilRafael();
  let plan = { kind: 'map' };
  let outcome = null;
  const who = [];
  for (let i = 0; i < 160; i += 1) {
    const step = nextStep(p, real, TODAY, { plan, outcome });
    assert.ok(step.to, `paso ${i} sin destino`);
    assert.ok(playable(p, step), `paso ${i} cerrado: ${step.to}`);
    if (step.artistId && step.kind !== 'retry') assert.ok(step.label.includes(real.artist(step.artistId).short || real.artist(step.artistId).name), `paso ${i} sin el pintor: «${step.label}»`);
    assert.ok(step.label.length <= STEP_LABEL_MAX || step.kind === 'closure', `paso ${i} demasiado largo: «${step.label}»`);
    outcome = null;
    if (step.kind === 'closure') { p = markClosureSeen(p, real, step.closure, TODAY); plan = { kind: 'closure' }; continue; }
    const deep = /^a-fondo-(.+)-(\d+)$/.exec(step.to);
    const stage = /^etapa-(.+?)(--.*)?$/.exec(step.to);
    if (step.kind === 'recall' && step.artistId) {
      p = recallRound(p, step.artistId);
      plan = { kind: 'recall' };
      who.push({ id: step.artistId, kind: step.kind });
    } else if (deep || stage) {
      const id = deep ? deep[1] : stage[1];
      const level = deep ? Number(deep[2]) : 1;
      const acc = rng() < 0.15 ? 0.3 : 1;
      const out = play(p, id, { level, accuracy: acc });
      p = out.progress;
      plan = { kind: 'stage', artistId: id, level };
      outcome = { accuracy: acc, events: out.events };
      who.push({ id, kind: step.kind });
    } else {
      // Repaso general, sala, Prueba de época, reto…: corta la racha como en la app (ronda sin pintor).
      p = { ...p, recent: [...(p.recent || []), []].slice(-SAME_ARTIST_MAX) };
      plan = { kind: 'srs' };
      who.push({ id: '', kind: step.kind });
    }
    const last = who.slice(-3);
    if (last.length === 3 && last[0].id && last.every((w) => w.id === last[0].id) && last[2].kind !== 'retry') {
      assert.fail(`tres seguidas de ${last[0].id} (${last.map((w) => w.kind).join(', ')}) en el paso ${i}`);
    }
  }
  assert.ok(new Set(who.map((w) => w.id).filter(Boolean)).size > 5, 'la sesión recorre varios pintores');
});

test('el botón de un nivel siempre dice el pintor, nunca la etapa a secas («Siguiente: Carlos V»), y cabe', () => {
  for (const a of real.path) {
    const name = a.short || a.name;
    for (const l of real.deepLevels(a.id)) {
      const label = levelStepLabel(name, l.id);
      assert.ok(label.startsWith(`Sigue: ${name}`) && label.length <= STEP_LABEL_MAX, label);
    }
  }
  let p = untilRafael();
  p = play(p, 'tiziano').progress;
  p = play(p, 'leonardo', { level: 2 }).progress;
  const out = play(p, 'tiziano', { level: 2 });
  const step = nextStep(out.progress, real, TODAY, stageResult('tiziano', 2, out));
  assert.equal(step.to, 'a-fondo-tiziano-3');
  assert.equal(step.label, 'Sigue: Tiziano · nivel 3');
});
