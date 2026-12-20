// App Android con Capacitor (movil/): un solo código. En la web isNative() es falso y nada cambia; en la app,
// vibración al acertar y fallar, recordatorio de la racha, botón «atrás», enlaces públicos y sin nube.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isNative, shareBase, WEB_ORIGIN, callNative } from '../app/js/native/bridge.js';
import { hapticFor } from '../app/js/native/haptics.js';
import { reminderPlan, reminderText, REMINDER_DAYS, REMINDER_ID_BASE } from '../app/js/native/reminder-plan.js';
import { backAction } from '../app/js/native/back-button.js';
import { reminderHtml } from '../app/js/ui/reminder-section.js';
import { toNotifications } from '../app/js/native/reminder.js';
import { cloudReady } from '../app/js/cloud/config.js';
import { defaultState, migrate, normalizeReminderTime, DEFAULT_REMINDER_TIME } from '../app/js/state/schema.js';
import { storyUrl, eraUrl } from '../app/js/ui/story-share.js';
import { canCount } from '../app/js/stats.js';

test('en la web (sin window.Capacitor) no es la app nativa y los plugins no se llaman', async () => {
  assert.equal(isNative(), false);
  await assert.rejects(callNative('Haptics', 'impact'));
});

test('los enlaces que se comparten: la dirección de la página en la web, la pública en la app', () => {
  assert.equal(shareBase('https://sfumato.dibulios.com/#perfil', false), 'https://sfumato.dibulios.com/');
  assert.equal(shareBase('http://localhost:8000/index.html#inicio', false), 'http://localhost:8000/index.html');
  assert.equal(shareBase('https://localhost/#inicio', true), WEB_ORIGIN);
  assert.equal(storyUrl('giotto', 1, shareBase('https://localhost/#x', true)), 'https://sfumato.dibulios.com/h/giotto-1.html');
  assert.equal(eraUrl('barroco', 'https://sfumato.dibulios.com/#inicio'), 'https://sfumato.dibulios.com/h/epoca-barroco.html');
});

test('vibración: acierto y fallo, solo con los efectos encendidos', () => {
  assert.deepEqual(hapticFor('correct', { sfx: true })[0], 'impact');
  assert.deepEqual(hapticFor('wrong', { sfx: true }), ['notification', { type: 'ERROR' }]);
  assert.deepEqual(hapticFor('streak', { sfx: true })[0], 'notification');
  assert.equal(hapticFor('wrong', { sfx: false }), null);
  assert.equal(hapticFor('tap', { sfx: true }), null);
  assert.equal(hapticFor('correct', null), null);
});

test('recordatorio: hoy solo si no se ha jugado y no ha pasado la hora; luego los próximos días', () => {
  const now = new Date(2026, 10, 30, 18, 0);
  const plan = reminderPlan({ now, time: '20:30', playedToday: false, streak: 4 });
  assert.equal(plan.length, REMINDER_DAYS);
  assert.equal(plan[0].id, REMINDER_ID_BASE);
  assert.deepEqual([plan[0].at.getDate(), plan[0].at.getHours(), plan[0].at.getMinutes()], [30, 20, 30]);
  assert.match(plan[0].body, /4 días seguidos/);
  assert.equal(plan[1].body, reminderText(0));

  const played = reminderPlan({ now, time: '20:30', playedToday: true, streak: 5 });
  assert.equal(played[0].at.getDate(), 1); // el de hoy sobra: se ha jugado
  assert.match(played[0].body, /5 días seguidos/);
  assert.equal(played.length, REMINDER_DAYS);

  const late = reminderPlan({ now: new Date(2026, 10, 30, 21, 0), time: '20:30' });
  assert.equal(late[0].at.getDate(), 1); // la hora de hoy ya pasó
  assert.ok(late.every((n, i) => i === 0 || n.at > late[i - 1].at));
});

test('los textos del recordatorio nunca dicen «ayer» ni «mañana»', () => {
  for (const n of [0, 1, 2, 30]) assert.doesNotMatch(reminderText(n), /ayer|mañana/i);
});

test('la hora del recordatorio se normaliza y el estado guardado lo recibe apagado', () => {
  assert.equal(normalizeReminderTime('07:05'), '07:05');
  assert.equal(normalizeReminderTime('25:00'), DEFAULT_REMINDER_TIME);
  assert.equal(normalizeReminderTime(null), DEFAULT_REMINDER_TIME);
  assert.equal(defaultState().settings.reminder, false);
  const old = defaultState();
  delete old.settings.reminder;
  old.settings.reminderTime = 'xx';
  const out = migrate(old);
  assert.equal(out.settings.reminder, false);
  assert.equal(out.settings.reminderTime, DEFAULT_REMINDER_TIME);
});

test('recordatorio: los avisos no piden alarmas exactas (sin permiso, Android abriría un ajuste bloqueado)', () => {
  const [n] = toNotifications(reminderPlan({ now: new Date(2026, 10, 30, 10, 0), time: '20:30', streak: 2 }));
  assert.equal(n.isExactNotification, false);
  assert.equal(n.schedule.allowWhileIdle, true);
});

test('Ajustes: el recordatorio solo aparece en la app, con su hora, y sin textos de ayuda', () => {
  assert.equal(reminderHtml({ reminder: true, reminderTime: '21:00' }, false), '');
  const html = reminderHtml({ reminder: false, reminderTime: '21:00' }, true);
  assert.match(html, /Recordar la racha/);
  assert.match(html, /type="time"[^>]*value="21:00"/);
  assert.match(html, /setting-time" hidden/);
  assert.doesNotMatch(reminderHtml({ reminder: true, reminderTime: '21:00' }, true), /setting-time" hidden/);
});

test('botón «atrás»: cierra lo abierto o vuelve como en el navegador; en la portada, la app se va a segundo plano', () => {
  assert.equal(backAction({ hash: '#inicio', state: null, canGoBack: true }), 'minimize');
  assert.equal(backAction({ hash: '', state: null, canGoBack: false }), 'minimize');
  assert.equal(backAction({ hash: '#inicio', state: { miradaViewer: true }, canGoBack: true }), 'back');
  assert.equal(backAction({ hash: '#perfil', state: null, canGoBack: true }), 'back');
  assert.equal(backAction({ hash: '#perfil', state: null, canGoBack: false }), 'home');
  assert.equal(backAction({ hash: '#inicio', state: null, canGoBack: false, dialogOpen: true }), 'dialog');
});

test('sin nube en la app Android', () => {
  assert.equal(cloudReady('https://abc.supabase.co', 'k', true), false);
  assert.equal(cloudReady('https://abc.supabase.co', 'k', false), true);
});

test('en la app no se registra el service worker y el arranque nativo solo se carga allí', () => {
  const main = readFileSync(new URL('../app/js/main.js', import.meta.url), 'utf8');
  assert.match(main, /if \(isNative\(\) \|\| !\('serviceWorker' in navigator\)\) return;/);
  assert.match(main, /if \(isNative\(\)\) import\('\.\/native\/boot\.js'\)/);
});

test('la app Android: id, nombre y la web de la app tal cual, sin las imágenes grandes', () => {
  const cfg = JSON.parse(readFileSync(new URL('../movil/capacitor.config.json', import.meta.url), 'utf8'));
  assert.equal(cfg.appId, 'com.dibulios.sfumato');
  assert.equal(cfg.appName, 'Sfumato');
  assert.equal(cfg.webDir, '../app');
  const client = readFileSync(new URL('../movil/android/app/src/main/java/com/dibulios/sfumato/RemoteImageClient.java', import.meta.url), 'utf8');
  assert.match(client, /https:\/\/sfumato\.dibulios\.com/);
});

// Lo que se declara en Google Play (docs/play/ficha.md, Seguridad de los datos) tiene que seguir siendo verdad.
test('Google Play: la app no cuenta visitas, la privacidad la cubre y no pide permisos restringidos', () => {
  // La app de Capacitor se sirve desde https://localhost: el contador y la analítica no se cargan.
  assert.equal(canCount({ hostname: 'localhost' }), false);
  const privacy = readFileSync(new URL('../app/privacidad.html', import.meta.url), 'utf8');
  assert.match(privacy, /app de Android/);
  const manifest = readFileSync(new URL('../movil/android/app/src/main/AndroidManifest.xml', import.meta.url), 'utf8');
  assert.match(manifest, /SCHEDULE_EXACT_ALARM" tools:node="remove"/);
  assert.doesNotMatch(manifest, /uses-permission android:name="android\.permission\.(ACCESS_\w+_LOCATION|CAMERA|RECORD_AUDIO|READ_\w+|WRITE_EXTERNAL_STORAGE|USE_EXACT_ALARM)"/);
  const sdk = readFileSync(new URL('../movil/android/variables.gradle', import.meta.url), 'utf8');
  assert.ok(Number(/targetSdkVersion = (\d+)/.exec(sdk)[1]) >= 36, 'Play exige API 36 desde el 31/08/2026');
});
