// Salvaguardas del progreso (pérdida real del 29/11): el arranque nunca empieza de cero si hay algo que rescatar, ni
// escribe un estado vacío encima de uno con progreso.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultState, SCHEMA_VERSION } from '../app/js/state/schema.js';
import { createStore, readSaved, STORAGE_KEY, BACKUP_KEY, RESCUE_KEY } from '../app/js/state/store.js';
import { wipeProgress } from '../app/js/state/wipe.js';
import { askPersistentStorage, followOtherTabs } from '../app/js/ui/keep-storage.js';
import { memoryStorage } from './helpers.js';

const saved = (xp, version = SCHEMA_VERSION) => JSON.stringify({ version, onboarded: true, progress: { xp, artists: { giotto: { plays: 1 } } }, settings: {}, session: {} });
const xpIn = (storage, key = STORAGE_KEY) => JSON.parse(storage.data[key]).progress.xp;
// Deja correr las promesas pendientes sin temporizadores (otras pruebas del mismo proceso los simulan).
const flush = async () => { for (let i = 0; i < 10; i += 1) await Promise.resolve(); };
const play = (store, xp) => store.update((s) => ({ ...s, progress: { ...s.progress, xp } }));

test('readSaved: distingue vacío, válido, de una versión futura e ilegible', () => {
  assert.equal(readSaved(null).status, 'empty');
  assert.equal(readSaved(saved(10)).status, 'ok');
  assert.equal(readSaved(saved(10, 7)).state.progress.xp, 10, 'un estado de varias versiones atrás se migra');
  assert.equal(readSaved(saved(10, SCHEMA_VERSION + 1)).status, 'future');
  assert.equal(readSaved('{"version":11,"progr').status, 'broken');
  assert.equal(readSaved('[1,2]').status, 'broken');
});

test('arranque: guarda una copia de lo leído antes de migrarlo', () => {
  const raw = saved(300, 7);
  const storage = memoryStorage({ [STORAGE_KEY]: raw });
  const store = createStore({ storage });
  assert.equal(store.get().progress.xp, 300);
  assert.equal(storage.data[BACKUP_KEY], raw);
});

test('arranque: un estado ilegible se aparta y se usa la copia; nunca se escribe vacío encima', () => {
  const storage = memoryStorage({ [STORAGE_KEY]: '{"version":11,"progr', [BACKUP_KEY]: saved(500) });
  const store = createStore({ storage });
  assert.equal(store.get().progress.xp, 500);
  assert.equal(storage.data[RESCUE_KEY], '{"version":11,"progr', 'lo ilegible queda apartado');
  play(store, 510);
  assert.equal(xpIn(storage), 510);
});

test('arranque: ilegible y sin copia, empieza vacío pero conserva lo ilegible', () => {
  const storage = memoryStorage({ [STORAGE_KEY]: '{roto' });
  const store = createStore({ storage });
  assert.deepEqual(store.get(), defaultState());
  assert.equal(storage.data[RESCUE_KEY], '{roto');
});

test('arranque: un estado de una versión más nueva (app vieja en caché) no se toca', () => {
  const future = saved(900, SCHEMA_VERSION + 1);
  const storage = memoryStorage({ [STORAGE_KEY]: future, [BACKUP_KEY]: saved(800) });
  const store = createStore({ storage });
  assert.equal(store.get().progress.xp, 800, 'se juega con la copia');
  play(store, 805);
  store.update((s) => ({ ...s, onboarded: true, settings: { ...s.settings, music: false } }));
  assert.equal(storage.data[STORAGE_KEY], future, 'la app nueva lo leerá entero');
});

test('arranque: guardado vacío y copia con progreso → se recupera la copia', () => {
  const storage = memoryStorage({ [STORAGE_KEY]: JSON.stringify(defaultState()), [BACKUP_KEY]: saved(700) });
  assert.equal(createStore({ storage }).get().progress.xp, 700);
});

test('guardar: un estado sin progreso nunca pisa uno con progreso (otra pestaña recién abierta, por ejemplo)', () => {
  const storage = memoryStorage();
  const empty = createStore({ storage });
  storage.data[STORAGE_KEY] = saved(400); // lo guarda otra pestaña
  empty.update((s) => ({ ...s, settings: { ...s.settings, music: false } }));
  assert.equal(xpIn(storage), 400);
});

test('guardar: sin espacio, libera la copia y reintenta; si aun así falla, avisa una vez', () => {
  const base = memoryStorage({ [STORAGE_KEY]: saved(50) });
  let fails = 0;
  const flaky = { ...base, setItem: (k, v) => { if (fails > 0) { fails -= 1; throw new Error('QuotaExceededError'); } base.setItem(k, v); } };
  const store = createStore({ storage: flaky });
  assert.ok(base.data[BACKUP_KEY], 'copia hecha al arrancar');
  fails = 1; // el primer intento no cabe: se libera la copia y el reintento entra
  play(store, 60);
  assert.equal(xpIn(base), 60);
  assert.equal(base.data[BACKUP_KEY], undefined);
  // Siempre lleno: avisa una sola vez.
  let warnings = 0;
  const never = { ...base, setItem: () => { throw new Error('QuotaExceededError'); } };
  const full = createStore({ storage: never, onSaveError: () => { warnings += 1; } });
  play(full, 70);
  play(full, 80);
  assert.equal(warnings, 1);
});

test('reset («Borrar progreso») sí deja vacío lo guardado y se lleva la copia', () => {
  const storage = memoryStorage({ [STORAGE_KEY]: saved(300) });
  const store = createStore({ storage });
  assert.ok(storage.data[BACKUP_KEY]);
  store.reset();
  assert.equal(xpIn(storage), 0);
  assert.equal(storage.data[BACKUP_KEY], undefined);
  assert.equal(createStore({ storage }).get().progress.xp, 0, 'al recargar no vuelve');
});

test('wipeProgress borra también la copia y lo apartado: al recargar no vuelve el progreso', () => {
  const data = { [STORAGE_KEY]: saved(300), [BACKUP_KEY]: saved(300), [RESCUE_KEY]: '{roto' };
  const storage = memoryStorage(data);
  storage.key = (i) => Object.keys(storage.data)[i];
  Object.defineProperty(storage, 'length', { get: () => Object.keys(storage.data).length });
  wipeProgress(storage, {});
  assert.equal(storage.data[BACKUP_KEY], undefined);
  assert.equal(storage.data[RESCUE_KEY], undefined);
  assert.equal(createStore({ storage }).get().progress.xp, 0);
});

test('otra pestaña más avanzada: se sigue desde ahí y se conserva la ronda de esta', () => {
  const storage = memoryStorage({ [STORAGE_KEY]: saved(100) });
  const store = createStore({ storage });
  store.update((s) => ({ ...s, session: { kind: 'stage' } }));
  assert.equal(store.adopt(saved(250)), true);
  assert.equal(store.get().progress.xp, 250);
  assert.deepEqual(store.get().session, { kind: 'stage' });
  assert.equal(store.adopt(saved(90)), false, 'una menos avanzada no se adopta');
  assert.equal(store.adopt('{roto'), false);
  // Vía el evento «storage» de la ventana.
  const handlers = {};
  const win = { addEventListener: (t, fn) => { handlers[t] = fn; }, removeEventListener: () => {} };
  followOtherTabs(store, STORAGE_KEY, win);
  handlers.storage({ key: STORAGE_KEY, newValue: saved(400) });
  assert.equal(store.get().progress.xp, 400);
});

test('almacenamiento persistente: se pide una vez, cuando ya hay progreso', async () => {
  let asks = 0;
  const nav = { storage: { persisted: async () => false, persist: async () => { asks += 1; return true; } } };
  const store = createStore({ storage: memoryStorage() });
  askPersistentStorage(store, nav);
  await Promise.resolve();
  assert.equal(asks, 0, 'sin progreso no se pide');
  play(store, 10);
  play(store, 20);
  await flush();
  assert.equal(asks, 1);
  // Ya concedido: no se vuelve a pedir; sin la API, no hace nada.
  let asks2 = 0;
  const granted = { storage: { persisted: async () => true, persist: async () => { asks2 += 1; } } };
  askPersistentStorage(createStore({ storage: memoryStorage({ [STORAGE_KEY]: saved(5) }) }), granted);
  await flush();
  assert.equal(asks2, 0);
  assert.equal(typeof askPersistentStorage(store, {}), 'function');
});
