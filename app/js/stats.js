// Contador de visitas propio (Worker de Cloudflare + D1, worker/index.js). Sin cookies ni datos personales:
// un id de sesión al azar que vive solo en esta pestaña (sessionStorage), el tipo de pantalla (sin ids) y, en el
// servidor, el país. Un latido cada minuto mientras la pestaña se ve alimenta «en línea ahora». Todo es «dispara y
// olvida»: nunca espera, nunca lanza y sin red no pasa nada. En local, en pruebas automáticas o con «no rastrear» no
// envía nada. La app Android (Capacitor, servida desde https://localhost) sí cuenta, marcada como «app» y no «web». Se importa en diferido, ya en reposo tras pintar, así que no cuenta en el arranque.

import { parseRoute } from './ui/router.js';
import { apiUrl, timeoutSignal } from './api-base.js';
import { isNative } from './native/bridge.js';

export const PING_PATH = '/api/ping';
// Cloudflare Web Analytics (sin cookies; panel de referencia en la cuenta de María). GitHub Pages no lo inyecta solo:
// se añade el guion oficial, diferido, con las mismas condiciones que el contador. El token es público (va en la página).
export const BEACON_URL = 'https://static.cloudflareinsights.com/beacon.min.js';
export const WEB_ANALYTICS_TOKEN = '46a7fcf44c5f4a5781468bd2fa10ed2a';
export const SESSION_KEY = 'mirada.sesion';
export const BEAT_MS = 60 * 1000;
export const ORIGIN_WEB = 'web';
export const ORIGIN_APP = 'app';
const SESSION_CHARS = 'abcdefghijklmnopqrstuvwxyz0123456789';
const SESSION_LENGTH = 20;
const LOCAL_HOST = /^(localhost|127\.\d+\.\d+\.\d+|\[::1\]|::1|0\.0\.0\.0|.*\.local)$/i;

/** ¿Se cuenta en este entorno? Fuera de localhost (salvo dentro de la app Android), sin navegador automatizado y sin
 *  «no rastrear» ni GPC. */
export function canCount({ hostname, webdriver, doNotTrack, globalPrivacyControl, native = false } = {}) {
  if (webdriver) return false;
  if (!native && (!hostname || LOCAL_HOST.test(String(hostname)))) return false;
  return !(doNotTrack === '1' || doNotTrack === 'yes' || globalPrivacyControl === true);
}

/** Pantalla de un hash: el tipo de ruta sin ids (#etapa-velazquez → stage); las no válidas no se cuentan. */
export function screenOf(hash) {
  const { name } = parseRoute(String(hash || '').replace(/^#/, ''));
  return name === 'invalid' ? '' : name;
}

function newSessionId(random) {
  let id = '';
  for (let i = 0; i < SESSION_LENGTH; i++) id += SESSION_CHARS[random(SESSION_CHARS.length)];
  return id;
}

const cryptoRandom = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;

/** El id de sesión de la pestaña (se crea la primera vez). Sin sessionStorage, dura lo que la página. */
export function sessionId(storage, random = cryptoRandom) {
  try {
    const v = storage?.getItem(SESSION_KEY);
    if (v && /^[a-z0-9]{12,32}$/.test(v)) return v;
  } catch { /* almacenamiento bloqueado: id solo en memoria */ }
  const id = newSessionId(random);
  try { storage?.setItem(SESSION_KEY, id); } catch { /* sin almacenamiento: id solo en memoria */ }
  return id;
}

/** Envío que nunca lanza ni espera: fetch con keepalive, corte a los pocos segundos y el error tragado. text/plain y
 *  sin credenciales: petición simple, sin comprobación previa de CORS aunque la API viva en otro origen. */
export function makeSend(fetchFn, base) {
  const url = apiUrl(PING_PATH, base);
  return (body) => {
    try {
      const p = fetchFn?.(url, {
        method: 'POST', body: JSON.stringify(body), keepalive: true, credentials: 'omit', mode: 'cors',
        headers: { 'Content-Type': 'text/plain' }, signal: timeoutSignal(),
      });
      p?.catch?.(() => {});
      return Boolean(p);
    } catch {
      return false; // sin fetch: el aviso se pierde y la app sigue
    }
  };
}

/** Contador con todo inyectado (para probarlo sin navegador). */
export function createPinger({ enabled, session, send, doc, origin = ORIGIN_WEB, setTimer = setInterval }) {
  let last = '';
  const visible = () => !doc || doc.visibilityState !== 'hidden';
  const screen = (name) => {
    if (!enabled || !name || name === last) return false;
    last = name;
    send({ s: session, t: 'v', p: name, o: origin });
    return true;
  };
  const beat = () => {
    if (!enabled || !visible()) return false;
    send({ s: session, t: 'b', o: origin });
    return true;
  };
  const start = () => {
    if (!enabled) return;
    setTimer(beat, BEAT_MS);
    doc?.addEventListener?.('visibilitychange', () => { if (visible()) beat(); });
  };
  return { enabled, screen, beat, start };
}

/** Añade el guion de Web Analytics (diferido, nunca bloquea; si no carga, no pasa nada). Idempotente. */
export function loadBeacon(doc, token = WEB_ANALYTICS_TOKEN) {
  if (!doc?.createElement || !token || doc.querySelector?.(`script[src="${BEACON_URL}"]`)) return false;
  const s = doc.createElement('script');
  s.defer = true;
  s.src = BEACON_URL;
  s.setAttribute('data-cf-beacon', JSON.stringify({ token }));
  doc.head.appendChild(s);
  return true;
}

let shared = null;

/** Arranca en la página: cuenta la pantalla actual, cada cambio de ruta y el latido. `fixedScreen` para páginas sin
 *  rutas (el test de cultura). Idempotente. */
export function startStats({ fixedScreen = '' } = {}) {
  if (shared || typeof window === 'undefined') return shared;
  const nav = window.navigator || {};
  const native = isNative();
  const enabled = canCount({
    native,
    hostname: window.location.hostname,
    webdriver: nav.webdriver,
    doNotTrack: nav.doNotTrack,
    globalPrivacyControl: nav.globalPrivacyControl,
  });
  let storage = null;
  try { storage = window.sessionStorage; } catch { /* bloqueado */ }
  shared = createPinger({ enabled, session: enabled ? sessionId(storage) : '', send: makeSend(window.fetch?.bind(window)), doc: document,
    origin: native ? ORIGIN_APP : ORIGIN_WEB });
  if (!enabled) return shared;
  if (!native) loadBeacon(document); // Web Analytics es solo de la web
  shared.start();
  if (fixedScreen) shared.screen(fixedScreen);
  else {
    shared.screen(screenOf(location.hash));
    window.addEventListener('hashchange', () => shared.screen(screenOf(location.hash)));
  }
  return shared;
}
