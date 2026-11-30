// «Recordar la racha» en Ajustes, solo en la app Android: el interruptor y la hora. Al encenderlo se pide el permiso
// de avisos (nunca antes); si se deniega, el interruptor vuelve a apagado y se avisa. Los avisos, en native/reminder.js.

import { isNative } from '../native/bridge.js';
import { normalizeReminderTime } from '../state/schema.js';

export function reminderHtml(settings, native = isNative()) {
  if (!native) return '';
  const on = Boolean(settings.reminder);
  return `<label class="setting">
      <span>Recordar la racha</span>
      <input type="checkbox" role="switch" class="switch" data-reminder="on" ${on ? 'checked' : ''}>
    </label>
    <label class="setting setting-time" ${on ? '' : 'hidden'}>
      <span>Hora del aviso</span>
      <input type="time" data-reminder="time" value="${normalizeReminderTime(settings.reminderTime)}">
    </label>`;
}

export function wireReminder(ctx, dialog) {
  const toggle = dialog.querySelector('[data-reminder="on"]');
  if (!toggle) return;
  const timeRow = dialog.querySelector('.setting-time');
  const save = (patch) => ctx.store.update((st) => ({ ...st, settings: { ...st.settings, ...patch } }));
  toggle.addEventListener('change', async () => {
    ctx.audio.sfx('tap');
    if (!toggle.checked) {
      save({ reminder: false });
      timeRow.hidden = true;
      return;
    }
    const { askNotifications } = await import('../native/reminder.js');
    const allowed = await askNotifications().catch(() => false);
    toggle.checked = allowed;
    timeRow.hidden = !allowed;
    save({ reminder: allowed });
    if (!allowed) ctx.toast('Sin permiso para avisar');
  });
  timeRow.querySelector('input').addEventListener('change', (ev) => {
    save({ reminderTime: normalizeReminderTime(ev.target.value) });
  });
}
