// Caché de construcción (tools/build_cache.py): con MIRADA_BUILD_CACHE, make_atlas.py reutiliza las hojas y los tamaños
// sueltos ya pintados y el resultado es idéntico byte a byte al de pintarlo todo; si cambia una imagen, se repinta lo
// suyo. Sin la caché, todo se pinta como siempre.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = join(root, 'tools', 'make_atlas.py');
const hasPillow = spawnSync('python3', ['-c', 'import PIL']).status === 0;
const SIDE = 100;
const TOTAL = 6;
const OUT_DIRS = ['s', 't', 'g', 'm'];

function sandbox() {
  const app = mkdtempSync(join(tmpdir(), 'mirada-cache-'));
  mkdirSync(join(app, 'data'));
  mkdirSync(join(app, 'img'));
  const artworks = Array.from({ length: TOTAL }, (_, i) => ({
    id: `w${i + 1}`, w: SIDE, h: SIDE, thumb: [0, 4 + i * 110, 4, SIDE, SIDE],
  }));
  const cat = { atlas: { cell: 110, sheets: ['img/s/0.jpg'], size: [[TOTAL * 110 + 8, 110]] }, artworks };
  writeFileSync(join(app, 'data', 'catalog.json'), JSON.stringify(cat));
  artworks.forEach((w, i) => paint(app, [w.id], [90 + i * 20, 60, 30])); // distintas: cada una con su clave
  return app;
}

function paint(app, ids, rgb) {
  const code = `from PIL import Image\nimport sys\nfor p in sys.argv[1:]: Image.new("RGB", (${SIDE}, ${SIDE}), (${rgb})).save(p, "JPEG")`;
  execFileSync('python3', ['-c', code, ...ids.map((id) => join(app, 'img', `${id}.jpg`))]);
}

const run = (app, cache) => spawnSync('python3', ['-I', SCRIPT, app], {
  encoding: 'utf8', env: { ...process.env, MIRADA_BUILD_CACHE: cache ?? '' },
});

function outputs(app) {
  const files = {};
  for (const d of OUT_DIRS) {
    for (const f of readdirSync(join(app, 'img', d))) files[`${d}/${f}`] = readFileSync(join(app, 'img', d, f));
  }
  return files;
}

test('con la caché al día, todo se reutiliza y sale idéntico a pintarlo de cero', { skip: !hasPillow && 'sin Pillow' }, () => {
  const app = sandbox();
  const cache = mkdtempSync(join(tmpdir(), 'mirada-cache-dir-'));
  try {
    const plain = run(app, '');
    assert.equal(plain.status, 0, plain.stderr);
    assert.match(plain.stdout, /caché desactivada/);
    const reference = outputs(app);

    const cold = run(app, cache);
    assert.equal(cold.status, 0, cold.stderr);
    assert.match(cold.stdout, /0 reutilizadas/);
    const warm = run(app, cache);
    assert.equal(warm.status, 0, warm.stderr);
    assert.match(warm.stdout, new RegExp(`${TOTAL + 1} reutilizadas, 0 nuevas`));
    assert.deepEqual(outputs(app), reference);
  } finally {
    rmSync(app, { recursive: true, force: true });
    rmSync(cache, { recursive: true, force: true });
  }
});

test('si cambia una imagen, se repinta lo suyo y la hoja', { skip: !hasPillow && 'sin Pillow' }, () => {
  const app = sandbox();
  const cache = mkdtempSync(join(tmpdir(), 'mirada-cache-dir-'));
  try {
    assert.equal(run(app, cache).status, 0);
    const before = outputs(app);
    paint(app, ['w3'], [20, 120, 200]);
    const r = run(app, cache);
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, new RegExp(`${TOTAL - 1} reutilizadas, 2 nuevas`));
    const after = outputs(app);
    assert.notDeepEqual(after['t/w3.jpg'], before['t/w3.jpg']);
    assert.notDeepEqual(after['s/0.jpg'], before['s/0.jpg']);
    assert.deepEqual(after['t/w1.jpg'], before['t/w1.jpg']);
    // Lo que ya no se usa se borra de la caché: una hoja y TOTAL tríos de tamaños.
    assert.equal(readdirSync(join(cache, 'atlas')).length, TOTAL + 1);
  } finally {
    rmSync(app, { recursive: true, force: true });
    rmSync(cache, { recursive: true, force: true });
  }
});
