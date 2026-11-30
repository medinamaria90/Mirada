// Arranque en frío (carga nueva, app reabierta, F5): al camino salvo las pantallas enlazables; la recarga automática
// tras un fallo de carga vuelve a donde estaba. Decisión de María, 30/11.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { parseRoute, coldStartToMap, COLD_START_KEEP } from '../app/js/ui/router.js';
import { isRecoveryReload, shouldAutoReload, RELOAD_KEY } from '../app/js/ui/load-recovery.js';

const here = dirname(fileURLToPath(import.meta.url));
const toMap = (hash) => coldStartToMap(parseRoute(hash));

function memory(init = {}) {
  const data = { ...init };
  return { getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}

test('arranque en frío: rondas, historias, preguntas y repasos a medias llevan al camino', () => {
  for (const hash of ['#etapa-giotto', '#etapa-giotto--gotico', '#a-fondo-goya-3', '#sala-barroco', '#repaso', '#repaso-barroco',
    '#reto-semanal', '#ronda-libre', '#repasar-goya', '#repasar-epoca-barroco', '#preguntas-tramo-gotico--giotto',
    '#movimiento-barroco', '#cierre-barroco', '#bienvenida', '#coleccion', '#rama-flamencos', '#galeria-barroco']) {
    assert.equal(toMap(hash), true, hash);
  }
});

test('arranque en frío: las pantallas enlazables se abren directamente', () => {
  for (const hash of ['', '#', '#inicio', '#pintor-goya', '#pintor-goya-etapas', '#ficha-epoca-barroco', '#epoca-barroco',
    '#historia-goya-1', '#cuadro-del-dia', '#perfil', '#fuentes', '#acerca', '#Roto!']) {
    assert.equal(toMap(hash), false, hash);
  }
  assert.ok(COLD_START_KEEP.size <= 10, 'la lista de pantallas que se conservan es corta');
});

test('arranque en frío: la recarga automática por un fallo de carga no cuenta como arranque', () => {
  const storage = memory();
  const now = 1_000_000;
  assert.equal(isRecoveryReload(storage, '#etapa-giotto', now), false);
  assert.equal(shouldAutoReload(storage, '#etapa-giotto', now), true);
  assert.equal(isRecoveryReload(storage, '#etapa-giotto', now + 2000), true);
  assert.equal(isRecoveryReload(storage, '#sala-barroco', now + 2000), false, 'otra ruta');
  assert.equal(isRecoveryReload(storage, '#etapa-giotto', now + 120_000), false, 'pasado el margen');
  assert.equal(isRecoveryReload(memory({ [RELOAD_KEY]: '{roto' }), '#etapa-giotto', now), false);
  assert.equal(isRecoveryReload(null, '#etapa-giotto', now), false);
});

test('arranque en frío: main.js cambia la ruta antes de pintar y ya no salta a la ronda guardada', () => {
  const main = readFileSync(join(here, '..', 'app', 'js', 'main.js'), 'utf8');
  assert.ok(/if \(coldStartToMap\(parseRoute\(location\.hash\)\)/.test(main));
  assert.ok(main.indexOf('coldStartToMap(parseRoute') < main.indexOf('const atHome'), 'antes de decidir qué precargar');
  assert.ok(!/go\(session\.route/.test(main), 'abrir en el inicio no lleva a la ronda a medias');
});
