// Guía de los niveles de un pintor (engine/levels-tour.js, ui/levels-tour.js): sale la primera vez que se aprueba el nivel 1 de
// un pintor con varios niveles, una vez más como mucho si se deja a medias, y «Entendido» lleva al siguiente paso del itinerario.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { realIndex } from './helpers-real.js';
import { emptyProgress } from '../app/js/engine/progress.js';
import { migrate, defaultState } from '../app/js/state/schema.js';
import { levelsTourDue, noteLevelsTourOffer, markLevelsTourDone, levelsTourText, LEVELS_TOUR_MAX_OFFERS } from '../app/js/engine/levels-tour.js';
import { queueLevelsTour, takeLevelsTour } from '../app/js/ui/levels-tour-queue.js';

const index = realIndex();
const MANY = 'botticelli';
const ONE = index.steps.filter((s) => s.type === 'artist').map((s) => s.id).find((id) => !index.deepLevels(id).length);
const stage = (artistId, level = 1) => ({ kind: 'stage', artistId, level });
const passed = (p, id) => ({ ...p, artists: { ...p.artists, [id]: { plays: 1, best: 1, mastered: true } } });

test('sale la primera vez que se aprueba el nivel 1 de un pintor con varios niveles', () => {
  assert.ok(index.deepLevels(MANY).length >= 1, 'Botticelli tiene más de un nivel');
  const before = emptyProgress();
  assert.equal(levelsTourDue(before, passed(before, MANY), index, stage(MANY)), true);
});

test('no sale con un pintor de un solo nivel, sin aprobar, en otro nivel o en otra ronda', () => {
  assert.ok(ONE, 'hay un pintor del camino con un solo nivel');
  const before = emptyProgress();
  assert.equal(levelsTourDue(before, passed(before, ONE), index, stage(ONE)), false, 'un solo nivel');
  assert.equal(levelsTourDue(before, before, index, stage(MANY)), false, 'sin aprobar');
  assert.equal(levelsTourDue(before, passed(before, MANY), index, stage(MANY, 2)), false, 'un nivel «a fondo»');
  assert.equal(levelsTourDue(before, passed(before, MANY), index, { kind: 'sala', movementId: 'x' }), false, 'una sala');
  const again = passed(before, MANY);
  assert.equal(levelsTourDue(again, again, index, stage(MANY)), false, 'ya estaba aprobado: repetirlo no cuenta');
});

test('no se repite: vista, no vuelve; a medias, como mucho una vez más', () => {
  const before = emptyProgress();
  const seen = markLevelsTourDone(noteLevelsTourOffer(passed(before, MANY)));
  assert.equal(levelsTourDue(before, seen, index, stage(MANY)), false, 'vista entera');
  const once = noteLevelsTourOffer(passed(before, MANY));
  assert.equal(levelsTourDue(before, once, index, stage(MANY)), true, 'dejada a medias: otra vez');
  let max = passed(before, MANY);
  for (let i = 0; i < LEVELS_TOUR_MAX_OFFERS; i += 1) max = noteLevelsTourOffer(max);
  assert.equal(levelsTourDue(before, max, index, stage(MANY)), false, 'ofrecida ya el máximo de veces');
});

test('el estado la guarda: una partida nueva y un estado anterior la reciben sin ver', () => {
  assert.deepEqual(defaultState().progress.levelsTour, { offers: 0, done: false });
  const old = defaultState();
  delete old.progress.levelsTour;
  assert.deepEqual(migrate(old).progress.levelsTour, { offers: 0, done: false });
  const kept = defaultState();
  kept.progress.levelsTour = { offers: 1, done: true };
  assert.deepEqual(migrate(kept).progress.levelsTour, { offers: 1, done: true });
});

test('el globo: corto, con el nombre y sin «ayer» ni «mañana»', () => {
  const text = levelsTourText('Botticelli');
  assert.match(text, /^Botticelli /);
  assert.ok(text.length <= 120, text);
  assert.doesNotMatch(text, /\b(ayer|mañana)\b/i);
});

test('«Ver sus niveles» deja en cola el siguiente paso del itinerario y la portada la recoge una sola vez', () => {
  queueLevelsTour({ artistId: MANY, to: 'pintor-x' });
  assert.deepEqual(takeLevelsTour(), { artistId: MANY, to: 'pintor-x' });
  assert.equal(takeLevelsTour(), null);
  const result = readFileSync(new URL('../app/js/ui/screens/result.js', import.meta.url), 'utf8');
  assert.match(result, /queueLevelsTour\(\{ artistId: plan\.artistId, to: toPath \? 'inicio' : next\.to \}\)/, 'el destino es el de nextStep');
});

test('«Entendido» (y la salida sin parada en el mapa) lleva al paso de nextStep y la da por vista', async () => {
  globalThis.CSS ??= { escape: (s) => s };
  const { runLevelsTour } = await import('../app/js/ui/levels-tour.js');
  let state = { progress: noteLevelsTourOffer(emptyProgress()) };
  const went = [];
  const ctx = { index, store: { get: () => state, update: (fn) => { state = fn(state); } }, go: (to) => went.push(to), audio: { sfx() {} } };
  await runLevelsTour(ctx, { querySelector: () => null }, { artistId: MANY, to: 'etapa-masaccio' });
  assert.deepEqual(went, ['etapa-masaccio']);
  assert.equal(state.progress.levelsTour.done, true);
  const src = readFileSync(new URL('../app/js/ui/levels-tour.js', import.meta.url), 'utf8');
  assert.match(src, /const ok = \(\) => \{.*finish\(\); \};/, '«Entendido» acaba en finish(), que va a tour.to');
});
