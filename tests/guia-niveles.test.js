// Aviso de los niveles de un pintor (engine/levels-tour.js, ui/screens/result-levels.js): la primera vez que se aprueba el
// nivel 1 de un pintor con varios niveles, el resultado enseña una tarjetita discreta; el principal sigue siendo el camino.
// Sale una sola vez, se toque o no.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { realIndex } from './helpers-real.js';
import { emptyProgress } from '../app/js/engine/progress.js';
import { migrate, defaultState } from '../app/js/state/schema.js';
import { levelsTourDue, markLevelsTourDone, levelsNoteText } from '../app/js/engine/levels-tour.js';
import { levelsNoteHtml, levelsNoteActions, levelsRoute } from '../app/js/ui/screens/result-levels.js';
import { parseRoute } from '../app/js/ui/router.js';

const index = realIndex();
const MANY = 'botticelli';
const ONE = index.steps.filter((s) => s.type === 'artist').map((s) => s.id).find((id) => !index.deepLevels(id).length);
const stage = (artistId, level = 1) => ({ kind: 'stage', artistId, level });
const passed = (p, id) => ({ ...p, artists: { ...p.artists, [id]: { plays: 1, best: 1, mastered: true } } });
const src = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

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

test('una sola vez: en cuanto sale cuenta como visto, se toque o no', () => {
  const before = emptyProgress();
  const shown = markLevelsTourDone(passed(before, MANY));
  assert.equal(levelsTourDue(before, shown, index, stage(MANY)), false);
  const result = src('../app/js/ui/screens/result.js');
  assert.match(result, /if \(levelsNote\) ctx\.store\.update\(\(s\) => \(\{ \.\.\.s, progress: markLevelsTourDone\(s\.progress\) \}\)\);/,
    'el resultado lo marca al pintarlo, no al tocarlo');
});

test('el principal sigue siendo el del camino: el aviso no lo sustituye', () => {
  const result = src('../app/js/ui/screens/result.js');
  assert.match(result, /\$\{mainButtonHtml\(ctx, next, opts\.primary\)\}/);
  assert.doesNotMatch(result, /Ver sus niveles|queueLevelsTour/);
  assert.equal(existsSync(new URL('../app/js/ui/levels-tour.js', import.meta.url)), false, 'sin guía sobre el mapa');
});

test('el estado lo guarda: una partida nueva y un estado anterior lo reciben sin ver', () => {
  assert.deepEqual(defaultState().progress.levelsTour, { offers: 0, done: false });
  const old = defaultState();
  delete old.progress.levelsTour;
  assert.deepEqual(migrate(old).progress.levelsTour, { offers: 0, done: false });
  const kept = defaultState();
  kept.progress.levelsTour = { offers: 1, done: true };
  assert.deepEqual(migrate(kept).progress.levelsTour, { offers: 1, done: true });
});

test('el texto: corto, con el nombre, el número en letra y sin «ayer» ni «mañana»', () => {
  assert.equal(levelsNoteText('Van Eyck', 2), 'Van Eyck tiene dos niveles más. Están en su ficha, para cuando quieras.');
  assert.equal(levelsNoteText('Giotto', 1), 'Giotto tiene un nivel más. Está en su ficha, para cuando quieras.');
  const text = levelsNoteText('Botticelli', index.deepLevels(MANY).length);
  assert.ok(text.length <= 90, text);
  assert.doesNotMatch(text, /\b(ayer|mañana)\b/i);
});

test('la tarjeta: «Ver niveles» abre su ficha en los niveles (sin volver a la ronda con «Atrás») y ✕ la quita sin salir del resultado', () => {
  const artist = index.artist(MANY);
  const html = levelsNoteHtml(index, artist);
  assert.match(html, /data-action="levels"[^>]*>Ver niveles</);
  assert.match(html, /data-action="levels-x" aria-label="Cerrar aviso"/);
  assert.deepEqual(parseRoute(levelsRoute(artist)), { name: 'artist', artistId: MANY, focus: 'stages' });
  const went = [];
  let removed = 0;
  const note = { remove: () => { removed += 1; } };
  const el = { querySelector: (sel) => (sel === '.res-note' ? note : null) };
  const actions = levelsNoteActions({ audio: { sfx() {} }, go: (to) => went.push(to) }, el, artist);
  actions['levels-x']();
  assert.equal(removed, 1);
  assert.deepEqual(went, []);
  const replaced = [];
  globalThis.history = { state: null, replaceState: (st, t, url) => replaced.push(url) };
  globalThis.location = { pathname: '/', search: '', hash: '#etapa-botticelli' };
  actions.levels();
  assert.deepEqual(went, [`pintor-${MANY}-etapas`]);
  assert.deepEqual(replaced, ['/#inicio'], 'la ronda pasa a ser el mapa en el historial: «Atrás» no la repite');
  delete globalThis.history;
  delete globalThis.location;
});
