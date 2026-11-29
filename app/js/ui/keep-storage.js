// Que el navegador no borre el progreso por su cuenta y que otra pestaña no lo pise.
// - Almacenamiento persistente (navigator.storage.persist): sin él, Chrome y Safari pueden vaciar localStorage cuando
//   falta espacio o tras días sin abrir la app. Se pide cuando ya hay progreso (Firefox pregunta; Chrome y Safari deciden
//   solos), una vez por sesión.
// - Otra pestaña que guarda (evento «storage»): si va más avanzada, esta sigue desde ahí en vez de pisarla.

import { hasProgress } from '../state/progress-check.js';

export function askPersistentStorage(store, nav = globalThis.navigator) {
  const api = nav?.storage;
  if (!api || typeof api.persist !== 'function') return () => {};
  let asked = false;
  const ask = (state) => {
    if (asked || !hasProgress(state)) return;
    asked = true;
    Promise.resolve(typeof api.persisted === 'function' ? api.persisted() : false)
      .then((already) => (already ? true : api.persist()))
      .catch((err) => console.info('Almacenamiento persistente no disponible:', err.message));
  };
  ask(store.get());
  if (asked) return () => {};
  const off = store.subscribe((state) => { ask(state); if (asked) off(); });
  return off;
}

export function followOtherTabs(store, key, win = globalThis.window) {
  const onStorage = (ev) => { if (ev.key === key && ev.newValue) store.adopt(ev.newValue); };
  win?.addEventListener('storage', onStorage);
  return () => win?.removeEventListener('storage', onStorage);
}
