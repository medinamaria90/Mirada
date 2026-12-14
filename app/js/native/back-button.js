// Botón «atrás» de Android en la app nativa, igual que el «atrás» del navegador en la web: las hojas, el visor y las
// rondas ya escuchan popstate (cada una mete su entrada en el historial al abrirse), así que atrás es history.back().
// Una hoja abierta (dialog) se cierra primero, como con Esc. En la portada sin nada abierto, el primer «atrás» avisa
// y solo el segundo, seguido, manda la app a segundo plano: así no se sale sin querer.

import { listenNative, callNative } from './bridge.js';
import { toast } from '../ui/toast.js';

const HOME = /^#?(inicio)?$/;
export const EXIT_WINDOW_MS = 2000; // tiempo para el segundo «atrás», como en otras apps de Android
export const EXIT_HINT = 'Pulsa otra vez para salir';
const EXIT_HINT_EXTRA_MS = 300; // el aviso sigue a la vista hasta que de verdad se acaba el plazo

// En la portada: 'exit' si el «atrás» anterior fue hace menos de EXIT_WINDOW_MS; si no, 'warn' (avisar).
export function exitStep(lastPressAt, now) {
  return lastPressAt != null && now - lastPressAt < EXIT_WINDOW_MS ? 'exit' : 'warn';
}

// Qué hacer al pulsar atrás. Pura: 'dialog' (cerrar la hoja de arriba), 'minimize' (salir a segundo plano),
// 'back' (history.back) o 'home' (a la portada).
export function backAction({ hash = '', state = null, canGoBack = false, dialogOpen = false } = {}) {
  if (dialogOpen) return 'dialog';
  if (HOME.test(hash)) return state != null && canGoBack ? 'back' : 'minimize';
  return canGoBack ? 'back' : 'home';
}

export function installBackButton(win = window) {
  let lastHomePress = null;
  listenNative('App', 'backButton', (data) => {
    const dialogs = [...win.document.querySelectorAll('dialog[open]')].filter((d) => typeof d.requestClose === 'function');
    const action = backAction({ hash: win.location.hash, state: win.history.state, canGoBack: Boolean(data?.canGoBack), dialogOpen: dialogs.length > 0 });
    if (action === 'dialog') dialogs[dialogs.length - 1].requestClose(); // como Esc: cada hoja se cierra a su manera
    else if (action === 'back') win.history.back();
    else if (action === 'home') win.location.replace('#inicio');
    else if (exitStep(lastHomePress, Date.now()) === 'warn') {
      lastHomePress = Date.now();
      toast(EXIT_HINT, { ms: EXIT_WINDOW_MS + EXIT_HINT_EXTRA_MS });
    } else {
      lastHomePress = null;
      callNative('App', 'minimizeApp').catch(() => callNative('App', 'exitApp').catch(() => {}));
    }
  });
}
