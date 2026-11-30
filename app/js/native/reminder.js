// Recordatorio diario de la racha en la app Android (plugin oficial @capacitor/local-notifications). Opcional: está
// apagado hasta que se enciende en Ajustes, y el permiso de avisos se pide justo entonces, nunca al abrir la app.
// Qué avisos van y cuándo, en reminder-plan.js.

import { callNative, listenNative } from './bridge.js';
import { reminderPlan, REMINDER_DAYS, REMINDER_ID_BASE } from './reminder-plan.js';
import { dayKey } from '../engine/dates.js';
import { visibleStreak } from '../engine/progress.js';

const ALL_IDS = Array.from({ length: REMINDER_DAYS + 1 }, (_, i) => ({ id: REMINDER_ID_BASE + i }));
const GRANTED = 'granted';
const SYNC_DELAY_MS = 800; // agrupa los cambios seguidos del estado en una sola reprogramación

export async function notificationsAllowed() {
  const res = await callNative('LocalNotifications', 'checkPermissions');
  return res?.display === GRANTED;
}

// Pide el permiso (Android 13+ enseña su diálogo; antes, ya está concedido). Devuelve si se puede avisar.
export async function askNotifications() {
  if (await notificationsAllowed().catch(() => false)) return true;
  const res = await callNative('LocalNotifications', 'requestPermissions').catch(() => null);
  return res?.display === GRANTED;
}

// Rehace los avisos según el estado: los quita todos y, si el recordatorio está encendido y hay permiso, programa
// los de los próximos días.
export async function syncReminder(state, now = new Date()) {
  await callNative('LocalNotifications', 'cancel', { notifications: ALL_IDS }).catch(() => {});
  const { settings, progress } = state;
  if (!settings.reminder || !(await notificationsAllowed().catch(() => false))) return;
  const today = dayKey(now);
  const plan = reminderPlan({ now, time: settings.reminderTime, playedToday: progress.streak?.last === today, streak: visibleStreak(progress.streak || {}, today) });
  const notifications = plan.map(({ id, at, body }) => ({ id, title: 'Sfumato', body, schedule: { at: at.toISOString(), allowWhileIdle: true } }));
  await callNative('LocalNotifications', 'schedule', { notifications }).catch((err) => console.info('Sin recordatorio:', err?.message));
}

// Lo que cambia los avisos: el recordatorio, su hora y el último día jugado.
const keyOf = (s) => `${s.settings.reminder}|${s.settings.reminderTime}|${s.progress.streak?.last}`;

export function startReminders(store) {
  let last = '';
  let timer = null;
  const sync = (force = false) => {
    const key = keyOf(store.get());
    if (!force && key === last) return;
    last = key;
    clearTimeout(timer);
    timer = setTimeout(() => syncReminder(store.get()), SYNC_DELAY_MS);
  };
  store.subscribe(() => sync());
  // Al volver a la app otro día, el aviso de hoy puede sobrar o faltar: se rehace.
  listenNative('App', 'resume', () => sync(true));
  sync(true);
}
