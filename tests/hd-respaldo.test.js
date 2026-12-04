// pipeline/hd.py: si Commons no genera la miniatura del lado pedido (p. ej. un 422), prueba los anchos estándar menores
// que aún superan la imagen normal de la app, de mayor a menor, en vez de tumbar todo el paquete HD.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const sides = (side) => JSON.parse(execFileSync('python3', ['-c',
  `import sys, json; sys.path.insert(0, ${JSON.stringify(join(root, 'pipeline'))}); import hd; print(json.dumps(hd.fallback_sides(${side})))`,
], { encoding: 'utf8' }));

test('hd: respaldo con miniaturas menores, empezando por el lado pedido y sin bajar de la imagen normal', () => {
  assert.deepEqual(sides(3840), [3840, 2560, 1920, 1280]);
  assert.deepEqual(sides(2600), [2600, 2560, 1920, 1280]);
  assert.deepEqual(sides(1300), [1300, 1280]);
});
