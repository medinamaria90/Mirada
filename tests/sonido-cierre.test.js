// El cierre de una lección suena una sola vez: el logro más importante, sin fanfarrias superpuestas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resultSound } from '../app/js/ui/result-sound.js';

test('sin logros suena el final de lección', () => {
  assert.deepEqual(resultSound([], false), { name: 'complete', at: 0 });
});

test('al dominar a un pintor con todo a la vez suena solo la medalla', () => {
  const events = [{ type: 'medal', id: 'artist-masaccio' }, { type: 'rank' }, { type: 'goal' }, { type: 'unlock' }];
  assert.deepEqual(resultSound(events, true), { name: 'medal', at: 700 });
});

test('sin medalla manda el rango, luego la meta y luego el desbloqueo', () => {
  assert.equal(resultSound([{ type: 'goal' }, { type: 'rank' }]).name, 'levelup');
  assert.equal(resultSound([{ type: 'unlock' }, { type: 'goal' }]).name, 'streak');
  assert.equal(resultSound([{ type: 'review-unlock' }]).name, 'unlock');
});
