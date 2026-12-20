// Gráficos de la ficha de Google Play (docs/play/graficos/): la imagen destacada (1024 × 500) y las capturas, pantallas
// reales de la app servida en local con una partida sembrada creíble (camino hecho hasta Murillo, racha, colección).
// Teléfono 1080 × 1920 (360 × 640 a 3×), de día. El icono de 512 es app/icons/icon-512.png pasado a RGBA.
// Uso: node tools/play_graficos.mjs <url_base> [<carpeta_salida>]
//   (antes: bash tools/fetch_images.sh <tmp> + python3 -I tools/make_atlas.py app <tmp> + python3 tools/serve_local.py 8931 app <tmp>)
// Rutas de Playwright y Chrome como en tools/e2e.mjs: MIRADA_PLAYWRIGHT y MIRADA_CHROME.
import { createRequire } from 'node:module';
import { readFileSync, mkdirSync } from 'node:fs';
import { buildIndex } from '../app/js/engine/catalog.js';
import { essentialsOf, essentialKey } from '../app/js/engine/essentials.js';
import { LEVEL_ORDER } from '../app/js/state/level-order.js';
import { madridDayKey } from '../app/js/engine/dates.js';

const require = createRequire(import.meta.url);
const PLAYWRIGHT_PATH = process.env.MIRADA_PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright';
const CHROME_PATH = process.env.MIRADA_CHROME || '/usr/bin/google-chrome';
const { chromium } = require(PLAYWRIGHT_PATH);

const base = process.argv[2] || 'http://127.0.0.1:8931/';
const out = process.argv[3] || new URL('../docs/play/graficos/', import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const index = buildIndex(JSON.parse(readFileSync(new URL('../app/data/catalog.json', import.meta.url), 'utf8')));

const PHONE = { width: 360, height: 640, scale: 3 };     // 1080 × 1920
const NOON_MADRID = `${new Date().toISOString().slice(0, 10)}T11:30:00Z`; // el mapa arranca en la hora del móvil: de día
const DONE_STEPS = 29;                                    // paradas del camino ya hechas (hasta Murillo, en el Barroco)
const SETTLE_MS = 2500;
const MAP_SCROLL_PX = 320;
// Un pintor muy conocido y distinto en cada captura, para que la ficha no parezca de uno solo.
const STARS = { story: 'vermeer', match: 'velazquez', recall: 'caravaggio', page: 'tiziano' };
// Cuadros que se reconocen al instante, para la captura de la ronda (las preguntas salen al azar: se repite hasta que sale uno).
const ICONIC = new Set(['w12418', 'w128910', 'w151047', 'w549847', 'w208758', 'w185372', 'w219831', 'w167605', 'w2470123',
  'w969377', 'w1212937', 'w474338', 'w984058', 'w6402081', 'w1133420', 'w661378']);
const ROUND_TRIES = 24;
const daysBack = (n) => { const d = new Date(NOON_MADRID); d.setUTCDate(d.getUTCDate() - n); return madridDayKey(d); };
const TODAY = daysBack(0);

// Partida sembrada (esquema v9, como tools/e2e.mjs): paradas dominadas, su época y carteles vistos, medallas, colección con
// los cuadros de los pintores aprendidos, racha de una semana y algo de XP hoy.
function seededState() {
  const artists = {}; const salas = {}; const intros = {}; const signs = {}; const medals = {}; const deep = {}; const collection = {};
  index.steps.slice(0, DONE_STEPS).forEach((s, i) => {
    const last = daysBack(DONE_STEPS - i);
    const rec = { plays: 2, best: 0.9, mastered: true, last };
    if (s.type === 'sala') salas[s.id] = rec; else artists[s.id] = { ...rec, works: index.worksOf(s.id).filter((w) => w.level === 1).map((w) => w.id) };
    intros[s.movementId] = last;
    const section = s.type === 'artist' ? index.artist(s.id)?.section : '';
    if (section) signs[section] = last;
    if (s.type === 'artist') {
      medals[`artist-${s.id}`] = last;
      for (const w of index.worksOf(s.id).filter((x) => x.level === 1)) collection[w.id] = last;
    }
  });
  for (const m of index.visibleMovements) {
    const steps = index.stepsOf(m.id);
    if (!steps.length || !steps.every((s) => index.steps.indexOf(s) < DONE_STEPS)) continue;
    medals[`movement-${m.id}`] = TODAY;
    for (const e of essentialsOf(index, m.id)) deep[essentialKey(e)] = { plays: 1, best: 0.9, mastered: true, last: TODAY };
  }
  const days = Array.from({ length: 7 }, (_, i) => daysBack(6 - i));
  const xpByDay = Object.fromEntries(days.map((d, i) => [d, 40 + (i * 13) % 50]));
  return {
    version: 9, onboarded: true,
    progress: {
      levelOrder: LEVEL_ORDER, xp: 1240, artists, salas, deep, intros, signs, reviews: {}, srs: {}, collection, medals,
      streak: { current: 7, best: 7, last: TODAY, graceOn: null, days },
      stats: { answered: 214, correct: 181, newCorrect: 120, rounds: 26 }, daily: {}, weekly: {}, xpByDay,
    },
    settings: { music: false, sfx: false, volume: 0.6, reducedMotion: false, dailyGoal: 50 },
    session: {},
  };
}

const browser = await chromium.launch({ executablePath: CHROME_PATH, headless: true, args: ['--no-sandbox', '--mute-audio'] });
const storyKeys = index.artists.flatMap((a) => [`${a.id}:1`, ...index.deepLevels(a.id).map((l) => `${a.id}:${l.id}`)]);

async function newPage() {
  const ctx = await browser.newContext({
    viewport: { width: PHONE.width, height: PHONE.height }, deviceScaleFactor: PHONE.scale, isMobile: true, hasTouch: true,
    locale: 'es-ES', timezoneId: 'Europe/Madrid', colorScheme: 'light',
  });
  await ctx.addInitScript((keys) => {
    try { localStorage.setItem('sfumato.coach', '1'); localStorage.setItem('sfumato.stories', JSON.stringify(keys)); } catch { /* sin almacenamiento */ }
  }, storyKeys);
  const page = await ctx.newPage();
  await page.clock.install({ time: new Date(NOON_MADRID) });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.goto(base);
  await page.waitForSelector('#app .screen > *');
  await page.evaluate((st) => localStorage.setItem('mirada.state', JSON.stringify(st)), seededState());
  await page.reload();
  await page.waitForSelector('.path');
  // La migración del estado anuncia una vez los pintores añadidos después (ui/new-painters.js): se deja pasar y se recarga.
  await page.waitForTimeout(SETTLE_MS);
  await page.reload();
  await page.waitForSelector('.path');
  return page;
}

async function shot(page, name) {
  await page.waitForTimeout(SETTLE_MS);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: `${out}/${name}.png` });
  console.log('captura', name);
}

async function go(page, hash, selector) {
  await page.evaluate((h) => { location.hash = h; }, hash);
  await page.waitForSelector(selector);
}

const page = await newPage();
const next = index.steps[DONE_STEPS];
const known = index.steps.slice(0, DONE_STEPS).filter((s) => s.type === 'artist');
const painter = known[known.length - 1].id;

// El camino, algo más abajo que la parada actual: se ven también los últimos pintores aprendidos.
await page.evaluate((dy) => {
  const el = [document.scrollingElement, ...document.querySelectorAll('#app *')].find((e) => e && e.scrollHeight > e.clientHeight + 200 && getComputedStyle(e).overflowY !== 'hidden');
  el?.scrollBy(0, dy);
}, MAP_SCROLL_PX);
await shot(page, 'captura-1-camino');

// Repaso de una época: a veces abre antes su tarjeta («Cuándo y dónde»); luego, las preguntas con un cuadro. Se repite,
// pasando por las épocas ya hechas, hasta que la pregunta lleva un cuadro de ICONIC.
const eras = [...new Set(known.map((s) => s.movementId))];
for (let i = 0; i < ROUND_TRIES; i++) {
  const era = eras[i % eras.length];
  await go(page, 'inicio', '.path');
  await go(page, `repaso-${era}`, '.lesson');
  await page.waitForTimeout(SETTLE_MS);
  const toQuestions = page.locator('[data-deck]:visible', { hasText: 'Ir a las preguntas' });
  if (await toQuestions.count()) await toQuestions.first().click();
  await page.waitForSelector('.lesson-stage .option');
  await page.waitForSelector('.lesson-stage .art.is-loaded', { timeout: 15000 }).catch(() => {});
  const shown = await page.locator('.lesson-stage .art[data-art]').first().getAttribute('data-art').catch(() => null);
  if (ICONIC.has(shown)) break;
}
await shot(page, 'captura-2-ronda');

await go(page, `pintor-${STARS.page}`, '.ap-name');
await shot(page, 'captura-5-pintor');

await go(page, 'coleccion', '.cx-card, .aw-grid, .collection');
await shot(page, 'captura-6-coleccion');

await go(page, 'cuadro-del-dia', '.cdd-opt');
await shot(page, 'captura-7-cuadro-del-dia');

await go(page, `repasar-${STARS.recall}`, '.recall');
await shot(page, 'captura-4-como-reconocer');

await go(page, `historia-${STARS.story}-1`, '.story[open] .story-text');
await shot(page, 'captura-3-historia');

// La celebración al dominar a un maestro (ui/match-moment.js), sobre su ficha, como sale al acabar su ronda.
await go(page, `pintor-${STARS.match}`, '.ap-name');
await page.evaluate(async (id) => {
  const [{ buildIndex: build }, { showMatchMoment }] = await Promise.all([import('./js/engine/catalog.js'), import('./js/ui/match-moment.js')]);
  const idx = build(await (await fetch('data/catalog.json')).json());
  showMatchMoment({ index: idx }, id);
}, STARS.match);
await page.waitForSelector('dialog.match .match-art img');
await page.evaluate(() => document.querySelector('dialog.match .match-art img').decode().catch(() => {}));
await shot(page, 'captura-8-celebracion');

console.log('siguiente parada:', next?.id, '· pintor de la ficha:', painter);

// Imagen destacada: la marca a la izquierda y cuadros del catálogo en arcos (la forma del logo) a la derecha.
// Colores y letra de app/css/brand.css (se enlaza la hoja: nada escrito a mano).
const FEATURE = { width: 1024, height: 500 };
const FEATURE_WORKS = ['w185372', 'w208758', 'w12418', 'w311243'];   // Vermeer, Velázquez, Leonardo, Friedrich
const LOGO_PATH = 'M10 38V23a14 14 0 0 1 28 0v15a4 4 0 0 1-4 4H14a4 4 0 0 1-4-4ZM28.6 30.5a4.6 4.6 0 1 0-9.2 0a4.6 4.6 0 1 0 9.2 0Z';
const fctx = await browser.newContext({ viewport: FEATURE, deviceScaleFactor: 1, colorScheme: 'light' });
const fp = await fctx.newPage();
await fp.goto(`${base}privacidad.html`); // mismo origen que la app: la hoja, la letra y los cuadros cargan sin CORS
await fp.setContent(`<!doctype html><html lang="es"><head><meta charset="utf-8"><base href="${base}">
<link rel="stylesheet" href="css/brand.css"><style>
  html, body { margin: 0; width: ${FEATURE.width}px; height: ${FEATURE.height}px; overflow: hidden; background: var(--bg); font-family: var(--font); color: var(--ink); }
  .fg { position: relative; height: 100%; display: flex; align-items: center; }
  .brand { padding-left: 72px; width: 400px; }
  .mark { display: flex; align-items: center; gap: 14px; }
  .mark svg { width: 76px; height: 76px; color: var(--brand); }
  .mark b { font-weight: 600; font-size: 76px; letter-spacing: -0.02em; }
  .tag { margin: 22px 0 0 4px; font-size: 30px; line-height: 1.25; font-weight: 400; color: var(--ink-2); }
  .arches { position: absolute; right: 52px; bottom: 0; display: flex; align-items: flex-end; gap: 14px; }
  .arch { width: 104px; border-radius: 52px 52px 10px 10px; overflow: hidden; background: var(--surface); padding: 6px 6px 0; box-shadow: 0 10px 30px color-mix(in srgb, var(--ink) 18%, transparent); }
  .arch img { display: block; width: 100%; height: 100%; object-fit: cover; border-radius: 46px 46px 6px 6px; }
  .arch:nth-child(1) { height: 300px; } .arch:nth-child(2) { height: 380px; } .arch:nth-child(3) { height: 340px; } .arch:nth-child(4) { height: 270px; }
</style></head><body><div class="fg">
  <div class="brand">
    <div class="mark"><svg viewBox="8 8 32 36" aria-hidden="true"><path d="${LOGO_PATH}" fill="currentColor" fill-rule="evenodd"/></svg><b>Sfumato</b></div>
    <p class="tag">Aprende a mirar<br>pintura clásica jugando</p>
  </div>
  <div class="arches">${FEATURE_WORKS.map((id) => `<div class="arch"><img src="img/${id}.jpg" alt=""></div>`).join('')}</div>
</div></body></html>`);
await fp.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode().catch(() => {}))]));
await fp.screenshot({ path: `${out}/destacada-1024x500.png` });
console.log('destacada');
await browser.close();
