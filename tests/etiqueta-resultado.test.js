import { test } from 'node:test';
import assert from 'node:assert/strict';

const { levelLabel } = await import('../app/js/engine/result-labels.js');
const { roundChips } = await import('../app/js/ui/screens/result-chips.js');

const botticelli = { id: 'botticelli', name: 'Sandro Botticelli', short: 'Botticelli' };

test('la etiqueta del resultado dice pintor y número de nivel, no el nombre interno de la etapa', () => {
  assert.equal(levelLabel(botticelli, 2), 'Botticelli · Nivel 2');
  assert.equal(levelLabel(botticelli, 2, true), 'Botticelli · Nivel 2 superado');
  assert.equal(levelLabel({ name: 'Goya' }, 3), 'Goya · Nivel 3');
});

test('el nivel superado no repite ficha bajo la cabecera (ya dice «Botticelli · Nivel 2 superado» y abre su ficha)', () => {
  const index = { artist: () => botticelli, movement: () => null, deepLevels: () => [{ id: 2, short: 'Savonarola' }] };
  assert.deepEqual(roundChips(index, { events: [{ type: 'deep-mastered', artistId: 'botticelli', level: 2 }] }), []);
});

test('el medallón y el nombre abren la ficha del pintor, con su etiqueta accesible', async () => {
  const { fichaRoute, fichaLabel } = await import('../app/js/engine/result-labels.js');
  const berruguete = { id: 'berruguete', name: 'Pedro Berruguete', short: 'Berruguete' };
  assert.equal(fichaRoute(berruguete), 'pintor-berruguete');
  assert.equal(fichaLabel(berruguete), 'Ver la ficha de Berruguete');
});
