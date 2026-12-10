// Buscadores: robots.txt, el mapa del sitio (tools/sitemap.py) y el texto de la portada sin JS.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..', 'app');
const SITE = 'https://sfumato.dibulios.com';
const read = (p) => readFileSync(join(app, p), 'utf8');

test('buscadores: robots.txt deja rastrear y apunta al mapa del sitio', () => {
  const robots = read('robots.txt');
  assert.match(robots, /^User-agent: \*$/m);
  assert.doesNotMatch(robots, /^Disallow: \/$/m, 'no bloquea todo el sitio');
  assert.match(robots, new RegExp(`^Sitemap: ${SITE}/sitemap.xml$`, 'm'));
});

test('buscadores: el mapa tiene la portada y las historias y épocas, pero no el Cuadro del día', () => {
  const locs = [...read('sitemap.xml').matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.ok(locs.includes(`${SITE}/`), 'portada');
  const pages = readdirSync(join(app, 'h')).filter((f) => f.endsWith('.html'));
  for (const f of pages) {
    const listed = locs.includes(`${SITE}/h/${f}`);
    assert.equal(listed, !f.startsWith('cuadro-'), `h/${f}`);
  }
});

test('buscadores: el Cuadro del día no se indexa (destriparía el juego)', () => {
  const page = readdirSync(join(app, 'h')).find((f) => f.startsWith('cuadro-'));
  assert.match(read(`h/${page}`), /<meta name="robots" content="noindex">/);
});

test('buscadores: la portada tiene título descriptivo, dirección canónica y texto antes de que arranque el JS', () => {
  const index = read('index.html');
  assert.match(index, /<title>Sfumato · [^<]+<\/title>/);
  assert.ok(index.includes(`<link rel="canonical" href="${SITE}/">`));
  assert.match(index, /<h1 class="boot-mark">Sfumato<\/h1>\s*<p class="boot-intro">[^<]{40,}<\/p>/);
});
