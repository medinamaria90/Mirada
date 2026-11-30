// Botón «atrás» de Android en la app nativa, igual que el «atrás» del navegador en la web: las hojas, el visor y las
// rondas ya escuchan popstate (cada una mete su entrada en el historial al abrirse), así que atrás es history.back().
// Una hoja abierta (dialog) se cierra primero, como con Esc. En la portada sin nada abierto, la app se va a segundo
// plano, como cualquier app de Android.

import { listenNative, callNative } from './bridge.js';

const HOME = /^#?(inicio)?$/;

// Qué hacer al pulsar atrás. Pura: 'dialog' (cerrar la hoja de arriba), 'minimize' (salir a segundo plano),
// 'back' (history.back) o 'home' (a la portada).
export function backAction({ hash = '', state = null, canGoBack = false, dialogOpen = false } = {}) {
  if (dialogOpen) return 'dialog';
  if (HOME.test(hash)) return state != null && canGoBack ? 'back' : 'minimize';
  return canGoBack ? 'back' : 'home';
}

export function installBackButton(win = window) {
  listenNative('App', 'backButton', (data) => {
    const dialogs = [...win.document.querySelectorAll('dialog[open]')].filter((d) => typeof d.requestClose === 'function');
    const action = backAction({ hash: win.location.hash, state: win.history.state, canGoBack: Boolean(data?.canGoBack), dialogOpen: dialogs.length > 0 });
    if (action === 'dialog') dialogs[dialogs.length - 1].requestClose(); // como Esc: cada hoja se cierra a su manera
    else if (action === 'back') win.history.back();
    else if (action === 'home') win.location.replace('#inicio');
    else callNative('App', 'minimizeApp').catch(() => callNative('App', 'exitApp').catch(() => {}));
  });
}
