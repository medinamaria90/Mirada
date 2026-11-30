// Recordatorio de la racha (app Android): qué avisos programar. Puro, sin DOM ni plugins (se prueba en tests/).
// Se programan los avisos de los próximos días a la hora elegida; el de hoy, solo si aún no se ha jugado y la hora no
// ha pasado. Cada vez que se juega o se abre la app se rehacen, así que nunca avisa un día que ya se ha jugado.

import { dayKey } from '../engine/dates.js';

import { normalizeReminderTime, REMINDER_TIME } from '../state/schema.js';

export const REMINDER_DAYS = 7; // días programados por delante (se renuevan al abrir la app)
export const REMINDER_ID_BASE = 7100; // ids de los avisos: REMINDER_ID_BASE + 0…REMINDER_DAYS

// Textos: sin «ayer» ni «mañana». El primero cuenta la racha que hay en juego; los demás, genéricos.
export function reminderText(streak) {
  return streak > 1
    ? `Llevas ${streak} días seguidos. Un cuadro hoy y la racha sigue.`
    : 'Un cuadro al día y la racha crece.';
}

// now: Date; time: «HH:MM»; playedToday: si hoy ya cuenta para la racha; streak: racha visible hoy.
// Devuelve [{ id, at: Date, body }] en orden.
export function reminderPlan({ now, time, playedToday = false, streak = 0, days = REMINDER_DAYS }) {
  const [, hh, mm] = REMINDER_TIME.exec(normalizeReminderTime(time));
  const out = [];
  for (let i = 0; i <= days && out.length < days; i += 1) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, Number(hh), Number(mm), 0, 0);
    if (i === 0 && (playedToday || at <= now)) continue;
    const alive = i === 0 || (i === 1 && playedToday) ? streak : 0;
    out.push({ id: REMINDER_ID_BASE + i, at, body: reminderText(alive) });
  }
  return out;
}
