// Capturas rotuladas para la ficha de Google Play: cada captura de docs/play/graficos/ (1080 × 1920, de
// tools/play_graficos.mjs) dentro de un marco con una frase arriba que dice qué se ve. Colores y letra, los de la app
// (app/css/brand.css). Salen en docs/play/graficos/rotuladas/.
// Uso: node tools/play_rotulos.mjs   (Playwright y Chrome como en tools/play_graficos.mjs)
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';

const require = createRequire(import.meta.url);
const PLAYWRIGHT_PATH = process.env.MIRADA_PLAYWRIGHT || '/opt/node22/lib/node_modules/playwright';
const { chromium } = require(PLAYWRIGHT_PATH);

const root = new URL('../', import.meta.url);
const src = process.env.MIRADA_PLAY_SRC ? new URL(`file://${process.env.MIRADA_PLAY_SRC}/`) : new URL('docs/play/graficos/', root);
const out = new URL('docs/play/graficos/rotuladas/', root);
mkdirSync(out, { recursive: true });

// Orden de la ficha y frase de cada captura.
export const ROTULOS = [
  ['captura-3-historia', 'Detrás de cada cuadro, una historia'],
  ['captura-8-celebracion', 'Celebra cada gran pintor que dominas'],
  ['captura-1-camino', 'Recorre la historia de la pintura, pintor a pintor'],
  ['captura-2-ronda', 'Adivina quién pintó cada cuadro'],
  ['captura-7-cuadro-del-dia', 'Cada día, un detalle para adivinar'],
  ['captura-4-como-reconocer', 'Aprende en qué fijarte para reconocerlos'],
  ['captura-6-coleccion', 'Cada cuadro que reconoces, a tu colección'],
  ['captura-5-pintor', 'Más de 170 pintores, con su vida y su obra'],
];

const page = (img, text) => `<!doctype html><html><head><meta charset="utf-8">
<link rel="stylesheet" href="${new URL('app/css/brand.css', root).href}">
<style>
  @font-face { font-family: Outfit; src: url('${new URL('app/fonts/outfit-latin-wght-normal.woff2', root).href}') format('woff2'); font-weight: 100 900; }
  html, body { margin: 0; width: 1080px; height: 1920px; overflow: hidden; }
  body { background: var(--bg); color: var(--ink); font-family: var(--font); display: grid; grid-template-rows: 420px 1fr; justify-items: center; }
  h1 { align-self: center; margin: 0 90px; font-size: 76px; line-height: 1.12; font-weight: 600; text-align: center; letter-spacing: -.01em; }
  .phone { width: 810px; height: 1440px; border-radius: 56px; overflow: hidden; box-shadow: var(--shadow-card), 0 0 0 10px var(--surface); }
  .phone img { width: 100%; height: 100%; display: block; }
</style></head><body><h1>${text}</h1><div class="phone"><img src="${img}"></div></body></html>`;

const tmp = new URL('.rotulo.html', out);
const browser = await chromium.launch({ executablePath: process.env.MIRADA_CHROME || '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const tab = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
for (const [i, [name, text]] of ROTULOS.entries()) {
  writeFileSync(tmp, page(new URL(`${name}.png`, src).href, text)); // desde file:// para poder cargar archivos locales
  await tab.goto(tmp.href, { waitUntil: 'load' });
  await tab.evaluate(() => document.fonts.ready);
  await tab.screenshot({ path: new URL(`${i + 1}-${name.replace(/^captura-\d-/, '')}.png`, out).pathname });
}
await browser.close();
rmSync(tmp);
console.log(`${ROTULOS.length} capturas en ${out.pathname}`);
