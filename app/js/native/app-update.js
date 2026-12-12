// Aviso de versión nueva en la app Android (plugin propio «AppUpdate», AppUpdatePlugin.java, con Google Play In-App
// Updates). Se comprueba al abrir y al volver a la app; si hay versión nueva, una franja con «Actualizar» abre la
// pantalla de Play que la instala. «Ahora no» la quita hasta la próxima vez que se abra la app.

import { callNative, listenNative } from './bridge.js';
import { shouldOffer, updateBannerHtml } from './app-update-offer.js';
import { loadCss } from '../ui/lazy-css.js';

let dismissed = false;
let banner = null;

function hideBanner() {
  banner?.remove();
  banner = null;
}

async function showBanner() {
  if (banner) return;
  const el = document.createElement('div');
  banner = el;
  await loadCss('css/actualizar.css'); // sin la hoja, la franja saldría sin forma un instante
  if (banner !== el) return; // se quitó mientras llegaba la hoja
  el.className = 'upd-banner';
  el.setAttribute('role', 'status');
  el.setAttribute('aria-live', 'polite');
  el.innerHTML = updateBannerHtml();
  el.querySelector('.upd-go').addEventListener('click', () => {
    callNative('AppUpdate', 'update').catch((err) => console.info('Sin actualizar:', err?.message));
  });
  el.querySelector('.upd-close').addEventListener('click', () => {
    dismissed = true;
    hideBanner();
  });
  document.body.append(el);
}

async function checkUpdate() {
  const res = await callNative('AppUpdate', 'check').catch((err) => ({ available: false, reason: err?.message }));
  if (shouldOffer(res, dismissed)) showBanner();
  else hideBanner();
}

export function startUpdateCheck() {
  checkUpdate();
  listenNative('App', 'resume', checkUpdate);
}
