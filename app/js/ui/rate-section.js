// «Valorar Sfumato» en Ajustes, solo en la app Android: abre la ficha de Google Play, donde se deja la nota.
// Es un enlace normal (Capacitor abre fuera las direcciones ajenas a la app, y Android las pasa a Play).

import { isNative } from '../native/bridge.js';

export const PLAY_URL = 'https://play.google.com/store/apps/details?id=com.dibulios.sfumato';

export function rateHtml(native = isNative()) {
  if (!native) return '';
  return `<a class="settings-credits" href="${PLAY_URL}" target="_blank" rel="noopener noreferrer">Valorar Sfumato en Google Play</a>`;
}
