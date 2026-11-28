// Hoja de respuesta plegable (feedback de María, 28/11): al responder sale desplegada; se recoge arrastrándola hacia abajo, tocando
// el cuadro o con su botón, y queda en una franja con el resultado y «Seguir»; se despliega arrastrando hacia arriba o tocándola.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dragOutcome, fbToggleHtml, fbGripHtml, FB_BODY_ID } from '../app/js/ui/fb-sheet.js';

test('hoja plegable: arrastrar hacia abajo la recoge, hacia arriba la despliega; un roce no hace nada', () => {
  assert.equal(dragOutcome(false, 80, 400), 'fold', 'bajar de sobra');
  assert.equal(dragOutcome(false, 30, 30), 'fold', 'un golpe rápido hacia abajo');
  assert.equal(dragOutcome(false, 30, 400), null, 'bajar poco y despacio vuelve a su sitio');
  assert.equal(dragOutcome(false, -80, 200), null, 'desplegada, subir no hace nada');
  assert.equal(dragOutcome(true, -40, 300), 'unfold', 'subir la franja');
  assert.equal(dragOutcome(true, -22, 20), 'unfold', 'un golpe rápido hacia arriba');
  assert.equal(dragOutcome(true, -10, 300), null, 'un roce');
  assert.equal(dragOutcome(true, 80, 200), null, 'plegada, bajar no hace nada');
});

test('hoja plegable: botón accesible con aria-expanded y asa decorativa', () => {
  const open = fbToggleHtml(false);
  assert.match(open, /aria-expanded="true"/);
  assert.match(open, new RegExp(`aria-controls="${FB_BODY_ID}"`));
  assert.match(open, /aria-label="Recoger la explicación"/);
  const shut = fbToggleHtml(true);
  assert.match(shut, /aria-expanded="false"/);
  assert.match(shut, /aria-label="Ver la explicación"/);
  assert.match(fbGripHtml(), /aria-hidden="true"/);
});

test('hoja plegable: la ronda la usa, con «Seguir» fuera del texto plegable y el resultado corto en la franja', () => {
  const src = readFileSync(new URL('../app/js/ui/screens/lesson.js', import.meta.url), 'utf8');
  assert.match(src, /createFbSheet\(feedback/);
  assert.match(src, /id="\$\{FB_BODY_ID\}"/);
  assert.match(src, /class="fb-short"/);
  const css = readFileSync(new URL('../app/css/main.css', import.meta.url), 'utf8');
  assert.match(css, /\.feedback\.is-folded \.fb-text > :not\(\.fb-head\)[^{]*\{ display: none; \}/, 'plegada solo queda el resultado');
  assert.doesNotMatch(css, /\.feedback\.is-folded [^{]*\[data-action="continue"\][^{]*\{[^}]*display: none/, '«Seguir» nunca se esconde');
  assert.match(css, /html\.reduce-motion \.feedback[^{]*\{ transition: none; \}/, 'respeta «reducir animaciones»');
});

test('pregunta en el móvil: el cuadro toma el alto que sobra (sin medida fija) y lo conserva al responder', () => {
  const css = readFileSync(new URL('../app/css/main.css', import.meta.url), 'utf8');
  assert.match(css, /> \.q-art \{\s*flex: 1 1 0; min-height: var\(--q-art-min\);[^}]*container-type: size;/, 'el cuadro crece con el sitio libre');
  assert.match(css, /> \.q-art \.art-hero \{ --h: calc\(100cqh - var\(--q-title-h\)\); \}/, 'su alto sale del contenedor');
  const src = readFileSync(new URL('../app/js/ui/screens/lesson.js', import.meta.url), 'utf8');
  assert.match(src, /fixArt\(true\);\n\s*\$\('\.q-dunno', stage\)/, 'al responder se fija el alto antes de abrir la hoja');
});
