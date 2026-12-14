// Aviso de versión nueva en la app Android: sale solo si Play la ofrece y no se ha cerrado en esta sesión.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { shouldOffer, updateBannerHtml, UPDATE_TEXT } from '../app/js/native/app-update-offer.js';

test('se ofrece solo con versión nueva en Play y sin haber pulsado «Ahora no»', () => {
  assert.equal(shouldOffer({ available: true }, false), true);
  assert.equal(shouldOffer({ available: true }, true), false);
  assert.equal(shouldOffer({ available: false }, false), false);
  assert.equal(shouldOffer({ available: false, reason: 'no instalada desde Play' }, false), false);
  assert.equal(shouldOffer(null, false), false);
});

test('la franja: texto corto, «Actualizar» y «Ahora no», sin «ayer» ni «mañana»', () => {
  const html = updateBannerHtml();
  assert.match(html, /Actualizar/);
  assert.match(html, /Ahora no/);
  assert.equal((html.match(/<button type="button"/g) || []).length, 2);
  assert.doesNotMatch(UPDATE_TEXT, /ayer|mañana/i);
});

test('la app registra el plugin AppUpdate y lleva la librería de Play', () => {
  const main = readFileSync(new URL('../movil/android/app/src/main/java/com/dibulios/sfumato/MainActivity.java', import.meta.url), 'utf8');
  assert.match(main, /registerPlugin\(AppUpdatePlugin\.class\);\s*super\.onCreate/);
  const gradle = readFileSync(new URL('../movil/android/app/build.gradle', import.meta.url), 'utf8');
  assert.match(gradle, /com\.google\.android\.play:app-update:/);
  const boot = readFileSync(new URL('../app/js/native/boot.js', import.meta.url), 'utf8');
  assert.match(boot, /startUpdateCheck\(\)/);
});

test('«atrás» en la portada: el primero avisa y el segundo, seguido, sale', async () => {
  const { exitStep, EXIT_WINDOW_MS, EXIT_HINT } = await import('../app/js/native/back-button.js');
  assert.equal(exitStep(null, 10_000), 'warn');
  assert.equal(exitStep(10_000, 10_000 + EXIT_WINDOW_MS - 1), 'exit');
  assert.equal(exitStep(10_000, 10_000 + EXIT_WINDOW_MS), 'warn');
  assert.doesNotMatch(EXIT_HINT, /ayer|mañana/i);
});

test('«Valorar Sfumato» solo en la app y lleva a su ficha de Play', async () => {
  const { rateHtml, PLAY_URL } = await import('../app/js/ui/rate-section.js');
  assert.equal(rateHtml(false), '');
  assert.match(rateHtml(true), new RegExp(PLAY_URL.replace(/[.?]/g, '\\$&')));
  assert.match(PLAY_URL, /id=com\.dibulios\.sfumato$/);
});
