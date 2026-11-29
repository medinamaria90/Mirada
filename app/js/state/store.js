// Almacén con persistencia en localStorage (si existe) y degradación a memoria.

import { migrate, defaultState, MIGRATIONS, SCHEMA_VERSION } from './schema.js';
import { hasProgress, isAhead } from './progress-check.js';

export const STORAGE_KEY = 'mirada.state';
// Copia de seguridad (lo leído al arrancar) y lo ilegible apartado: claves junto a la principal.
const BACKUP_SUFFIX = '.copia';
const RESCUE_SUFFIX = '.rescate';
export const BACKUP_KEY = `${STORAGE_KEY}${BACKUP_SUFFIX}`;
export const RESCUE_KEY = `${STORAGE_KEY}${RESCUE_SUFFIX}`;

// Marca de «la guía de bienvenida ya se ha visto» (clave propia; sin almacenamiento vale la de la sesión).
export const COACH_KEY = 'sfumato.coach';
let coachShown = false;

export function coachSeen() {
  if (coachShown) return true;
  try { return window.localStorage.getItem(COACH_KEY) === '1'; } catch { return false; }
}

export function markCoachSeen() {
  coachShown = true;
  try { window.localStorage.setItem(COACH_KEY, '1'); } catch { /* sin almacenamiento: vale la marca de la sesión */ }
}

/** Olvida la marca de la guía de bienvenida (al borrar el progreso). */
export function forgetCoachSeen() {
  coachShown = false;
  try { window.localStorage.removeItem(COACH_KEY); } catch { /* sin almacenamiento: nada que olvidar */ }
}

export function safeStorage(getStorage) {
  try {
    const s = getStorage();
    if (!s) return null;
    const probe = '__mirada_probe__';
    s.setItem(probe, '1');
    s.removeItem(probe);
    return s;
  } catch {
    return null;
  }
}

// Lectura de lo guardado: 'empty' (nada), 'ok' (con su estado ya migrado), 'future' (de una versión de la app más nueva
// que esta: una copia vieja en caché no debe tocarlo) o 'broken' (ilegible).
export function readSaved(raw) {
  if (raw === null || raw === undefined) return { status: 'empty' };
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    return { status: 'broken' };
  }
  if (!data || typeof data !== 'object' || Array.isArray(data)) return { status: 'broken' };
  if (Number.isInteger(data.version) && data.version > SCHEMA_VERSION) return { status: 'future' };
  try {
    const defaults = defaultState();
    const state = migrate(data, MIGRATIONS, SCHEMA_VERSION, defaults);
    return state === defaults ? { status: 'broken' } : { status: 'ok', state };
  } catch {
    return { status: 'broken' };
  }
}

const readKey = (storage, key) => {
  try {
    return storage.getItem(key);
  } catch {
    return null;
  }
};

/**
 * Salvaguardas del progreso (pérdida real del 29/11):
 * - Al arrancar se guarda una copia de seguridad (`backupKey`) de lo leído, antes de migrarlo. Si lo guardado no se puede
 *   leer, o está vacío y la copia tiene progreso, se usa la copia; nunca se empieza de cero si hay algo que rescatar.
 * - Lo ilegible se aparta en `rescueKey` antes de escribir encima. Un estado de una versión más nueva no se toca: esta
 *   sesión trabaja en memoria y la app nueva lo leerá entero.
 * - Nunca se escribe un estado sin progreso encima de uno con progreso (salvo `reset`, que es «Borrar progreso»).
 * - Si no cabe, se libera la copia y se reintenta; si aun así falla, se avisa con `onSaveError` (una vez).
 */
export function createStore({ storage = null, key = STORAGE_KEY, backupKey = `${key}${BACKUP_SUFFIX}`, rescueKey = `${key}${RESCUE_SUFFIX}`, onSaveError = () => {} } = {}) {
  // readOnly: lo guardado es de una versión más nueva; no se escribe en esta sesión.
  let readOnly = false;
  let warned = false;
  let state = load();
  const listeners = new Set();
  // Modo prueba: mientras hay copia guardada, el estado vive solo en memoria y nada llega al almacenamiento.
  let saved = null;

  function fromBackup() {
    const b = readSaved(readKey(storage, backupKey));
    return b.status === 'ok' && hasProgress(b.state) ? b.state : null;
  }

  function writeBackup(raw) {
    try {
      storage.setItem(backupKey, raw);
    } catch {
      /* sin espacio para la copia: lo principal sigue guardándose */
    }
  }

  function load() {
    if (!storage) return defaultState();
    const raw = readKey(storage, key);
    const read = readSaved(raw);
    if (read.status === 'ok') {
      if (hasProgress(read.state)) {
        writeBackup(raw);
        return read.state;
      }
      return fromBackup() || read.state;
    }
    if (read.status === 'future') {
      readOnly = true;
      return fromBackup() || defaultState();
    }
    if (read.status === 'broken' && readKey(storage, rescueKey) === null) {
      try { storage.setItem(rescueKey, raw); } catch { /* sin espacio: se intenta la copia igualmente */ }
    }
    return fromBackup() || defaultState();
  }

  // ¿Hay progreso guardado que un estado vacío pisaría?
  function storedHasProgress() {
    const read = readSaved(readKey(storage, key));
    return read.status === 'ok' && hasProgress(read.state);
  }

  function write(text) {
    try {
      storage.setItem(key, text);
      return true;
    } catch {
      // Sin espacio: se libera la copia de seguridad (lo principal manda) y se reintenta una vez.
      try {
        storage.removeItem(backupKey);
        storage.setItem(key, text);
        return true;
      } catch {
        if (!warned) {
          warned = true;
          onSaveError();
        }
        return false;
      }
    }
  }

  function persist({ allowEmpty = false } = {}) {
    if (!storage || saved || readOnly) return false;
    if (!allowEmpty && !hasProgress(state) && storedHasProgress()) return false;
    return write(JSON.stringify(state));
  }

  function emit() {
    for (const fn of listeners) {
      try {
        fn(state);
      } catch (err) {
        console.error(err);
      }
    }
  }

  return {
    get: () => state,
    update(updater) {
      const next = updater(state);
      if (!next || next === state) return state;
      state = next;
      persist();
      emit();
      return state;
    },
    /** «Borrar progreso»: el único camino que puede dejar vacío lo guardado (y se lleva la copia de seguridad). */
    reset() {
      state = defaultState();
      readOnly = false;
      persist({ allowEmpty: true });
      try { storage?.removeItem(backupKey); } catch { /* sin almacenamiento: nada que borrar */ }
      emit();
      return state;
    },
    /** Lo ha guardado otra pestaña (evento «storage»): si va más avanzado, se sigue desde ahí (conservando la ronda de esta). */
    adopt(raw) {
      if (saved) return false;
      const read = readSaved(raw);
      if (read.status !== 'ok' || !isAhead(read.state, state)) return false;
      state = { ...read.state, session: state.session };
      emit();
      return true;
    },
    /** Entra en modo prueba: guarda una copia exacta y trabaja sobre `transform(copia)`, sin tocar el almacenamiento. */
    enterTrial(transform) {
      if (saved) return state;
      saved = structuredClone(state);
      state = transform(structuredClone(state));
      emit();
      return state;
    },
    /** Sale del modo prueba: vuelve exactamente a la copia (el almacenamiento nunca cambió). */
    exitTrial() {
      if (!saved) return state;
      state = saved;
      saved = null;
      emit();
      return state;
    },
    inTrial: () => Boolean(saved),
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    persistent: () => Boolean(storage),
  };
}
