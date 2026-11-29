// Fila «Estadísticas» del Superusuario: abre, en el sitio, las cifras del contador propio (worker/index.js). Sin clave:
// son solo agregados, nada personal, y la fila solo se ve con el modo superusuario. Se refresca cada 30 s mientras se
// ve. Sin red, un aviso corto y nada más.

import { loadCss } from './lazy-css.js';
import { statsHtml, messageHtml } from './su-stats-panel.js';
import { apiUrl, timeoutSignal } from '../api-base.js';

export const STATS_PATH = '/api/stats';
export const REFRESH_MS = 30 * 1000;
// La clave que guardaba la primera versión del panel (29/11): ya no sirve, se borra al abrir Ajustes.
export const OLD_PASS_KEY = 'mirada.su.clave';

/** Lee las cifras. → { kind: 'ok', data } | { kind: 'offline' }. Petición simple y sin credenciales (CORS). */
export async function fetchStats(fetchFn = globalThis.fetch) {
  try {
    const res = await fetchFn(apiUrl(STATS_PATH), {
      method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{}', cache: 'no-store',
      credentials: 'omit', mode: 'cors', signal: timeoutSignal(),
    });
    if (res.status !== 200) return { kind: 'offline' };
    return { kind: 'ok', data: await res.json() };
  } catch {
    return { kind: 'offline' }; // sin red o respuesta rota: se avisa en el panel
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
  try { localStorage.removeItem(OLD_PASS_KEY); } catch { /* sin almacenamiento: nada que borrar */ }
  let timer = 0;
  let busy = false;
  const stop = () => { clearInterval(timer); timer = 0; };
  const visible = () => box.isConnected && !box.hidden && document.visibilityState === 'visible';

  async function load({ quiet = false } = {}) {
    if (busy) return;
    busy = true;
    const r = await fetchStats();
    busy = false;
    if (!box.isConnected) return stop();
    if (r.kind === 'ok') {
      box.innerHTML = statsHtml(r.data);
      if (!timer) timer = setInterval(() => { if (!box.isConnected) stop(); else if (visible()) load({ quiet: true }); }, REFRESH_MS);
      return;
    }
    if (quiet) return; // un refresco sin red deja lo que había
    stop();
    box.innerHTML = messageHtml('Sin conexión. Prueba en un rato.');
  }

  row.addEventListener('click', () => {
    const open = box.hidden;
    box.hidden = !open;
    row.setAttribute('aria-expanded', String(open));
    if (!open) return stop();
    loadCss('css/su-stats.css');
    box.innerHTML = messageHtml('Cargando…');
    load();
  });
}
