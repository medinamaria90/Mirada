// Arranque de lo propio de la app Android (Capacitor): hoja de compartir nativa, botón «atrás», recordatorio de la
// racha, aviso de versión nueva y fin de la pantalla de bienvenida. main.js solo lo importa si isNative(); en la web no se carga.

import { callNative } from './bridge.js';
import { installShareShim } from './share-shim.js';
import { installBackButton } from './back-button.js';
import { startReminders } from './reminder.js';
import { startUpdateCheck } from './app-update.js';

export function startNative(store) {
  installShareShim();
  installBackButton();
  startReminders(store);
  startUpdateCheck();
  callNative('SplashScreen', 'hide').catch(() => { /* sin pantalla de bienvenida: nada que quitar */ });
}
