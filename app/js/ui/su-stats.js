// Fila «Estadísticas» del Superusuario: abre, en el sitio, las cifras del contador propio (functions/api/stats.js).
// La primera vez María elige una clave (se guarda en el servidor solo su huella); después la app la recuerda en este
// navegador. Se refresca cada 30 s mientras se ve. Sin red, un aviso corto y nada más.

import { loadCss } from './lazy-css.js';
import { formHtml, changeHtml, statsHtml, messageHtml } from './su-stats-panel.js';
import { apiUrl, timeoutSignal } from '../api-base.js';

export const STATS_PATH = '/api/stats';
export const PASS_PATH = '/api/clave';
export const PASS_KEY = 'mirada.su.clave';
export const REFRESH_MS = 30 * 1000;
export const MIN_PASS = 10;

const readPass = () => { try { return localStorage.getItem(PASS_KEY) || ''; } catch { return ''; } };
const savePass = (v) => { try { if (v) localStorage.setItem(PASS_KEY, v); else localStorage.removeItem(PASS_KEY); } catch { /* sin almacenamiento: se pedirá otra vez */ } };

// text/plain y sin credenciales: petición simple, sirve igual en el mismo origen que con la API en otro (CORS).
async function post(path, body, fetchFn) {
  const res = await fetchFn(apiUrl(path), {
    method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body), cache: 'no-store',
    credentials: 'omit', mode: 'cors', signal: timeoutSignal(),
  });
  let data = {};
  try { data = await res.json(); } catch { /* respuesta sin JSON */ }
  return { status: res.status, data };
}

/** Lee las cifras. → { kind: 'ok', data } | 'setup' (aún no hay clave) | 'wrong' | 'wait' | 'offline'. */
export async function fetchStats(clave, fetchFn = globalThis.fetch) {
  try {
    const { status, data } = await post(STATS_PATH, { clave }, fetchFn);
    if (status === 200) return { kind: 'ok', data };
    if (status === 401) return { kind: data.setup ? 'setup' : 'wrong' };
    if (status === 429) return { kind: 'wait' };
    return { kind: 'offline' };
  } catch {
    return { kind: 'offline' }; // sin red: se avisa en el panel
  }
}

export async function changePass(actual, nueva, fetchFn = globalThis.fetch) {
  try {
    const { status } = await post(PASS_PATH, { actual, nueva }, fetchFn);
    return status === 200 ? 'ok' : status === 401 ? 'wrong' : status === 429 ? 'wait' : 'error';
  } catch {
    return 'error'; // sin red
  }
}

export const statsRowHtml = () => `<button type="button" class="setting su-stats" data-su-stats aria-expanded="false" aria-controls="su-stats-box">
    <span>Estadísticas</span><span class="su-stats-chev" aria-hidden="true">›</span>
  </button>
  <div class="su-stats-box" id="su-stats-box" aria-live="polite" hidden></div>`;

/** Conecta la fila (ya pintada dentro de `root`). */
export function wireStats(root) {
  const row = root.querySelector('[data-su-stats]');
  const box = root.querySelector('.su-stats-box');
  if (!row || !box) return;
  let timer = 0;
  let busy = false;
  const stop = () => { clearInterval(timer); timer = 0; };
  // No se refresca mientras se ve o mientras se está cambiando la clave (se borraría lo escrito).
  const visible = () => box.isConnected && !box.hidden && document.visibilityState === 'visible' && !box.querySelector('[data-form="change"]');

  async function load(clave, { quiet = false } = {}) {
    if (busy) return;
    busy = true;
    const r = await fetchStats(clave);
    busy = false;
    if (!box.isConnected) return stop();
    if (r.kind === 'ok') {
      savePass(clave);
      box.innerHTML = statsHtml(r.data);
      if (!timer) timer = setInterval(() => { if (!box.isConnected) stop(); else if (visible()) load(readPass(), { quiet: true }); }, REFRESH_MS);
      return;
    }
    if (quiet && r.kind === 'offline') return; // un refresco sin red deja lo que había
    stop();
    if (r.kind === 'wrong') savePass('');
    box.innerHTML = r.kind === 'offline' ? messageHtml('Sin conexión. Prueba en un rato.')
      : r.kind === 'wait' ? messageHtml('Demasiados intentos. Prueba dentro de una hora.')
      : formHtml({ setup: r.kind === 'setup', wrong: r.kind === 'wrong' && Boolean(clave) });
    box.querySelector('input')?.focus();
  }

  row.addEventListener('click', () => {
    const open = box.hidden;
    box.hidden = !open;
    row.setAttribute('aria-expanded', String(open));
    if (!open) return stop();
    loadCss('css/su-stats.css');
    box.innerHTML = messageHtml('Cargando…');
    load(readPass());
  });

  box.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.target;
    const input = form.querySelector('input');
    const value = input.value;
    if (form.dataset.form === 'login') {
      if (form.dataset.setup === '1' && value.length < MIN_PASS) { input.setCustomValidity(`Al menos ${MIN_PASS} caracteres`); input.reportValidity(); return; }
      load(value);
      return;
    }
    if (value.length < MIN_PASS) { input.setCustomValidity(`Al menos ${MIN_PASS} caracteres`); input.reportValidity(); return; }
    const r = await changePass(readPass(), value);
    if (r === 'ok') { savePass(value); load(value); return; }
    form.querySelector('.su-stats-note').textContent = r === 'wait' ? 'Demasiados intentos. Prueba dentro de una hora.' : 'No se ha podido cambiar. Prueba otra vez.';
  });
  box.addEventListener('input', (ev) => ev.target.setCustomValidity?.(''));
  box.addEventListener('click', (ev) => {
    if (ev.target.closest('[data-su-change]')) {
      ev.target.closest('[data-su-change]').replaceWith(document.createRange().createContextualFragment(changeHtml()));
      box.querySelector('[data-form="change"] input')?.focus();
    }
  });
}
