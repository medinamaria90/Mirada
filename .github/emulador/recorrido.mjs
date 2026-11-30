// Recorrido de la app Android en el emulador, por la depuración remota de la WebView (CDP en 127.0.0.1:9222, que
// prueba.sh ya ha redirigido con adb). Sin dependencias: WebSocket de Node 22.
// Uso: node recorrido.mjs <carpeta de salida> [reinicio|renderizador]
//   sin «reinicio»: bienvenida → mapa → una ronda entera → un cuadro a pantalla completa (imagen grande bajada de la web)
//   con «reinicio»: la app vuelve a abrirse en el mapa (sin bienvenida), con el progreso guardado
//   con «renderizador»: tumba el proceso que pinta la WebView (como hace el sistema cuando le falta memoria); la app
//   no debe cerrarse (prueba.sh comprueba después que sigue viva y vuelve a pintar el mapa)
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = process.argv[2];
const MODE = process.argv[3] || 'recorrido';
const CDP = 'http://127.0.0.1:9222';
const STEP_MS = 30000;
const POLL_MS = 250;
const MAX_ROUND_STEPS = 150;
const BIG_IMAGE = /\/img\/(hd\/|m\/|g\/)?w\d+\.jpg/;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const problems = [];
const check = (ok, msg) => { if (!ok) { problems.push(msg); console.log(`FALLO: ${msg}`); } else console.log(`ok: ${msg}`); };

async function connect() {
  for (let i = 0; i < 40; i++) {
    try {
      const pages = await (await fetch(`${CDP}/json`)).json();
      const page = pages.find((p) => p.type === 'page' && p.url.startsWith('https://localhost'));
      if (page) return page.webSocketDebuggerUrl;
    } catch { await sleep(500); continue; }
    await sleep(500);
  }
  throw new Error('No aparece la WebView de la app en la depuración remota');
}

const ws = new WebSocket(await connect());
await new Promise((ok, ko) => { ws.onopen = ok; ws.onerror = ko; });
let seq = 0;
const waiting = new Map();
ws.onmessage = (ev) => {
  const msg = JSON.parse(ev.data);
  if (msg.id && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); }
};
const send = (method, params = {}) => new Promise((ok) => { const id = ++seq; waiting.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });

async function evaluate(expression) {
  const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(`JS: ${r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text}`);
  return r.result?.result?.value;
}
const exists = (sel) => evaluate(`Boolean(document.querySelector(${JSON.stringify(sel)}))`);
const click = (sel) => evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (e) { e.scrollIntoView({ block: 'center' }); e.click(); } return Boolean(e); })()`);
async function waitFor(sel, ms = STEP_MS) {
  const end = Date.now() + ms;
  while (Date.now() < end) { if (await exists(sel)) return true; await sleep(POLL_MS); }
  return false;
}
async function key(k) {
  await send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: k === 'Escape' ? 27 : 39 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: k === 'Escape' ? 27 : 39 });
}
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  if (r.result?.data) writeFileSync(join(OUT, `${name}.png`), Buffer.from(r.result.data, 'base64'));
}

// Una ronda entera con la primera opción de cada pregunta (no importa acertar: importa que nada se rompa).
async function playRound() {
  let viewerChecked = false;
  for (let step = 0; step < MAX_ROUND_STEPS; step++) {
    await sleep(POLL_MS);
    if (await exists('.res')) return true;
    if (await click('[data-coach="skip"]')) continue; // guía del primer día
    if (await click('dialog[open] .lc-play')) continue; // tarjeta del pintor: «Empezar»
    if (await exists('.story[open]')) {
      if (!(await click('.story[open] [data-deck="play"]'))) await click('.story[open] .deck-primary');
      continue;
    }
    if (await exists('.intro')) {
      if (!(await click('.intro [data-action="enter"]'))) await click('.intro .deck-primary');
      continue;
    }
    if (await click('.guest-card [data-action="guest-continue"]')) continue;
    if (await click('.look-first [data-action="go"]')) continue;
    if (await click('.interlude [data-action="continue"]')) continue;
    if (await exists('.feedback.is-open')) { await click('.feedback [data-action="continue"]'); continue; }
    if (await exists('.viewer[open]')) {
      if (!viewerChecked) { viewerChecked = true; await checkBigImage('ronda'); await shot('03-visor-ronda'); }
      await waitFor('.viewer [data-v="pick"][aria-disabled="false"]', 5000);
      await click('.viewer [data-v="pick"]');
      continue;
    }
    if (!(await click('.lesson-stage .option'))) await click('.stage-spot.is-current .stage');
  }
  return false;
}

// El cuadro grande del visor llega de la web (RemoteImageClient) y se pinta.
async function checkBigImage(where) {
  const end = Date.now() + STEP_MS;
  let info = null;
  while (Date.now() < end) {
    info = await evaluate(`(() => { const imgs = [...document.querySelectorAll('.viewer[open] img')];
      return imgs.map((i) => ({ src: i.currentSrc || i.src, w: i.naturalWidth, done: i.complete })); })()`);
    if (info.some((i) => BIG_IMAGE.test(i.src) && i.done && i.w > 0)) break;
    await sleep(POLL_MS);
  }
  check(info?.some((i) => BIG_IMAGE.test(i.src) && i.w > 0), `${where}: el visor pinta el cuadro grande bajado de la web (${JSON.stringify(info?.slice(0, 2))})`);
}

// La música del mapa: la app la arranca sin esperar a un toque (MainActivity); como mucho, con el primer toque el
// AudioContext queda «running» y suena la lista de la pantalla, sin cambiar de pantalla.
const audioState = () => evaluate(`Promise.all([import('/js/audio/context.js'), import('/js/ui/audio-bridge.js')])
  .then(([c, b]) => ({ ctx: c.contextState(), playing: Boolean(b.audio.getState().playing), list: b.audio.list() }))`);
async function waitMusic(ms) {
  const end = Date.now() + ms;
  let st = await audioState();
  while (Date.now() < end && !(st.ctx === 'running' && st.playing)) { await sleep(POLL_MS); st = await audioState(); }
  return st;
}
async function checkMusic() {
  const before = await waitMusic(8000);
  console.log(`audio sin tocar nada: ${JSON.stringify(before)}`);
  // Un toque neutro en la esquina de arriba (cabecera), como el primer toque de María en el mapa.
  for (const type of ['touchStart', 'touchEnd']) {
    await send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 4, y: 4 }] });
  }
  const after = await waitMusic(10000);
  check(after.ctx === 'running' && after.playing && after.list === 'menu', `tras el primer toque suena la música del mapa (${JSON.stringify(after)})`);
}

await send('Runtime.enable');
await send('Page.enable');

if (MODE === 'renderizador') {
  send('Page.crash');
  await sleep(1000);
} else if (MODE === 'recorrido') {
  check(await waitFor('.welcome, .path'), 'la app pinta su primera pantalla');
  await shot('01-bienvenida');
  if (await exists('.welcome')) await click('[data-action="start"]');
  check(await waitFor('.path'), 'el mapa se abre');
  await sleep(1500);
  await shot('02-mapa');
  // La ronda: la parada actual del mapa → historia → preguntas → resultado.
  await click('.stage-spot.is-current .stage');
  check(await playRound(), 'una ronda entera llega a su resultado');
  await shot('04-resultado');
  if (await waitFor('.match[open]', 2000)) await key('Escape');
  // Un cuadro a pantalla completa desde el resultado o el mapa.
  await evaluate(`location.hash = 'inicio'`);
  await waitFor('.path');
  await sleep(1000);
  const opened = await click('.res .art-zoom, .art-zoom');
  if (opened && await waitFor('.viewer[open]', 5000)) {
    await checkBigImage('cuadro del mapa');
    await shot('05-cuadro');
    await key('Escape');
  }
  const saved = await evaluate(`Object.keys(localStorage).length`);
  check(saved > 0, 'el progreso queda guardado en el móvil');
} else {
  check(await waitFor('.path, .welcome'), 'tras reiniciar, la app vuelve a abrirse');
  check(await exists('.path') && !(await exists('.welcome')), 'tras reiniciar, abre en el mapa (con el progreso de antes)');
  await sleep(1500);
  await shot('06-reinicio-mapa');
  await checkMusic();
}

ws.close();
console.log(problems.length ? `${problems.length} problema(s)` : 'Recorrido sin problemas');
process.exit(problems.length ? 1 : 0);
