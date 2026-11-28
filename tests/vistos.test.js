// Cuadros vistos: un cuadro que ya ha salido (acierto o fallo, en cualquier modo) no vuelve a llevar «Cuadro nuevo» y cuenta
// como visto para su nivel; ids de obra que cambian se traducen al cargar; el catálogo no repite una obra con dos ids.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { realIndex, realCatalogJson } from './helpers-real.js';
import { emptyProgress } from '../app/js/engine/progress.js';
import { finishRound } from '../app/js/engine/finish.js';
import { makeWhoQuestion, makeWhichQuestion } from '../app/js/engine/questions.js';
import { createRng } from '../app/js/engine/rng.js';
import { answeredIds, markSeenBefore, isFirstSight } from '../app/js/engine/answered.js';
import { pendingWorks, knownWorks } from '../app/js/engine/levels.js';
import { migrate, SCHEMA_VERSION } from '../app/js/state/schema.js';
import { MOVED_WORKS } from '../app/js/state/moved-works.js';

const index = realIndex();
const TODAY = '2026-11-28';
const MANTEGNA_NEW = 'w959537'; // Tránsito de la Virgen: su única obra «nueva» del catálogo

function questionFor(id, type = 'who') {
  const w = index.artwork(id);
  const rng = createRng(`vistos:${id}`);
  const q = type === 'which' ? makeWhichQuestion(index, w, 0.3, rng) : makeWhoQuestion(index, w, 0.3, rng);
  assert.ok(q, `pregunta para ${id}`);
  return q;
}

// Progreso con Rafael jugado (nivel 1 sin dominar) y el Renacimiento empezado: Mantegna, invitado, ya es conocido.
function played() {
  const p = emptyProgress();
  p.artists.rafael = { plays: 1, best: 0.8, mastered: false, works: index.learnWorks('rafael').map((w) => w.id) };
  for (const a of index.path.slice(0, index.pathIndex('rafael'))) p.artists[a.id] = { plays: 1, best: 1, mastered: true, works: [] };
  return p;
}

const RESULTS = {
  stage: { kind: 'stage', artistId: 'leonardo' },
  sala: { kind: 'sala', movementId: 'renacimiento' },
  review: { kind: 'review', movementId: 'renacimiento' },
  srs: { kind: 'srs' },
  recall: { kind: 'recall', recallType: 'artist', artistId: 'rafael' },
  weekly: { kind: 'weekly', week: '2026-W48' },
};

test('«Cuadro nuevo» sale solo la primera vez: la obra de Mantegna, respondida (acierto o fallo), ya no lo lleva', () => {
  const q = questionFor(MANTEGNA_NEW);
  assert.equal(q.isNew, true, 'en el catálogo es una obra «nueva»');
  const p0 = played();
  const [first] = markSeenBefore([q], p0);
  assert.equal(isFirstSight(first), true, 'la primera vez es «Cuadro nuevo»');
  for (const correct of [true, false]) {
    const { progress } = finishRound(p0, index, { ...RESULTS.stage, answers: [{ q: first, correct, retry: false, combo: 0 }], firstTry: [correct] }, TODAY);
    const [again] = markSeenBefore([q], progress);
    assert.equal(isFirstSight(again), false, `tras ${correct ? 'acertarla' : 'fallarla'} ya no es nueva`);
    assert.equal(again.isNew, true, 'el papel del catálogo no cambia (las reglas de dominio lo usan)');
  }
});

test('responder un cuadro en cada modo lo marca visto', () => {
  const id = index.levelWorks('rafael', 1).find((w) => w.role === 'new').id;
  for (const [mode, base] of Object.entries(RESULTS)) {
    for (const type of ['who', 'which']) {
      const q = questionFor(id, type);
      const { progress } = finishRound(played(), index, { ...base, answers: [{ q, correct: false, retry: false, combo: 0 }], firstTry: [false] }, TODAY);
      assert.ok(answeredIds(progress).has(id), `${mode}/${type}: queda como respondido`);
      assert.equal(isFirstSight(markSeenBefore([q], progress)[0]), false, `${mode}/${type}: sin «Cuadro nuevo»`);
      assert.ok(knownWorks(progress, 'rafael').has(id), `${mode}/${type}: el planificador ya no lo da por nuevo`);
      assert.ok(!pendingWorks(progress, index, 'rafael', 1).some((w) => w.id === id), `${mode}/${type}: cuenta como visto en su nivel`);
    }
  }
});

test('el XP extra y la medalla de cuadro nuevo, solo la primera vez', () => {
  const q = markSeenBefore([questionFor(MANTEGNA_NEW)], played())[0];
  const once = finishRound(played(), index, { ...RESULTS.srs, answers: [{ q, correct: true, retry: false, combo: 0 }], firstTry: [true] }, TODAY);
  assert.equal(once.progress.stats.newCorrect, 1);
  const q2 = markSeenBefore([questionFor(MANTEGNA_NEW)], once.progress)[0];
  const twice = finishRound(once.progress, index, { ...RESULTS.srs, answers: [{ q: q2, correct: true, retry: false, combo: 0 }], firstTry: [true] }, TODAY);
  assert.equal(twice.progress.stats.newCorrect, 1, 'la segunda vez no cuenta como nuevo');
  assert.ok(twice.xp < once.xp, 'sin el XP extra de cuadro nuevo');
});

test('lo respondido fuera de su ronda entra en sus obras vistas al jugar la etapa (nivel 1 cubierto)', () => {
  const p = played();
  const pending = pendingWorks(p, index, 'rafael', 1);
  assert.ok(pending.length > 0);
  // Las obras que faltan salen en repasos; luego una ronda de Rafael con un solo acierto de lo suyo.
  let prog = p;
  for (const w of pending) {
    prog = finishRound(prog, index, { ...RESULTS.srs, answers: [{ q: questionFor(w.id), correct: true, retry: false, combo: 0 }], firstTry: [true] }, TODAY).progress;
  }
  assert.equal(pendingWorks(prog, index, 'rafael', 1).length, 0);
  const own = questionFor(index.learnWorks('rafael')[0].id);
  const { progress } = finishRound(prog, index, { kind: 'stage', artistId: 'rafael', answers: [{ q: own, correct: true, retry: false, combo: 0 }], firstTry: [true] }, TODAY);
  for (const w of pending) assert.ok(progress.artists.rafael.works.includes(w.id), `${w.id} guardada como vista`);
});

test('migración: un id de obra que cambia se traduce en colección, repaso, fallados y obras vistas, sin perder nada', () => {
  const [oldId, newId] = Object.entries(MOVED_WORKS)[0];
  assert.ok(!index.artwork(oldId), 'el id antiguo ya no está en el catálogo');
  assert.ok(index.artwork(newId), 'el que queda sí');
  const p = emptyProgress();
  p.collection = { [oldId]: '2026-11-20' };
  p.srs = { [`art:${oldId}`]: { box: 2, due: '2026-11-23' }, 'artist:rosales': { box: 1, due: '2026-11-21' } };
  p.fallados = [{ id: oldId, date: '2026-11-20', times: 1, hits: 0 }];
  p.artists = { rosales: { plays: 1, best: 0.8, mastered: false, works: [oldId, 'w27780646'] } };
  const out = migrate({ version: SCHEMA_VERSION, progress: p, session: { plan: { questions: [{ artworkId: oldId }] } } });
  assert.equal(out.version, SCHEMA_VERSION, 'sin subir la versión');
  assert.deepEqual(out.progress.collection, { [newId]: '2026-11-20' });
  assert.deepEqual(Object.keys(out.progress.srs).sort(), [`art:${newId}`, 'artist:rosales']);
  assert.equal(out.progress.fallados[0].id, newId);
  assert.deepEqual(out.progress.artists.rosales.works, [newId, 'w27780646']);
  assert.deepEqual(out.session, {}, 'la ronda a medias con el id antiguo se descarta');
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(out))).progress.collection, out.progress.collection, 'idempotente');
});

test('el catálogo no tiene la misma obra con dos ids (ni id, ni imagen, ni pintor+título+fecha repetidos)', () => {
  const works = realCatalogJson().artworks;
  const dup = (key) => {
    const seen = new Map();
    return works.filter((w) => { const k = key(w); const d = seen.has(k); seen.set(k, w.id); return d; }).map((w) => `${w.id} (${key(w)})`);
  };
  assert.deepEqual(dup((w) => w.id), []);
  assert.deepEqual(dup((w) => w.img), []);
  assert.deepEqual(dup((w) => `${w.artistId}|${w.title}|${w.year}`), []);
  for (const oldId of Object.keys(MOVED_WORKS)) assert.ok(!works.some((w) => w.id === oldId), `${oldId} fuera del catálogo`);
  for (const newId of Object.values(MOVED_WORKS)) assert.ok(works.some((w) => w.id === newId), `${newId} (la que queda) en el catálogo`);
});

test('todo cuadro que cuenta para completar un nivel acaba saliendo en sus rondas (ninguno imposible de ver)', async () => {
  const { planStage, subjectOf } = await import('../app/js/engine/planner.js');
  const { requiredWorks } = await import('../app/js/engine/levels.js');
  const met = index.path.map((a) => a.id);
  const stuck = [];
  for (const a of index.artists) {
    for (const level of [1, ...index.deepLevels(a.id).map((l) => l.id)]) {
      const req = requiredWorks(index, a.id, level).map((w) => w.id);
      const seen = new Set(level === 1 ? index.learnWorks(a.id).map((w) => w.id) : []);
      for (let r = 0; r < 12 && !req.every((id) => seen.has(id)); r++) {
        const plan = planStage(index, a.id, `r${r}`, { level, seen: [...seen], met });
        for (const q of plan?.questions || []) { const s = subjectOf(q); if (index.artwork(s)?.artistId === a.id) seen.add(s); }
      }
      stuck.push(...req.filter((id) => !seen.has(id)).map((id) => `${a.id}:${level}:${id}`));
    }
  }
  assert.deepEqual(stuck, []);
});
