// Lógica pura del contador propio (sin D1 ni red, para probarla con node --test): validar un aviso, el día en
// hora de España, rellenar los 14 días del gráfico y ordenar listas. El Worker (worker/index.js) la usa con la base.

import { isScreen } from '../../app/js/stats-screens.js';

export const KIND_VISIT = 'visita';
export const KIND_SCREEN = 'pantalla';
export const KIND_COUNTRY = 'pais';
export const KIND_ORIGIN = 'origen'; // de dónde llega la visita: la web o la app Android
export const ORIGIN_WEB = 'web';
export const ORIGIN_APP = 'app';
export const ONLINE_WINDOW_MS = 2 * 60 * 1000; // «en línea ahora»: sesiones vistas en los últimos 2 minutos
export const SESSION_KEEP_MS = 6 * 60 * 60 * 1000; // una sesión dormida más de 6 h se borra (y cuenta como visita nueva)
export const KEEP_DAYS = 400; // los contadores diarios se guardan algo más de un año
export const CHART_DAYS = 14;
export const TOP_LIMIT = 12;
export const CLEANUP_ONE_IN = 50; // la limpieza va en 1 de cada 50 avisos: pocas escrituras
export const UNKNOWN_COUNTRY = 'XX';
const TIME_ZONE = 'Europe/Madrid';
const SESSION_RE = /^[a-z0-9]{12,32}$/;
const COUNTRY_RE = /^[A-Z]{2}$/;
const DAY_MS = 86400000;

/** Aviso del navegador ({ s: sesión, t: 'v' pantalla | 'b' latido, p: pantalla, o: 'web' | 'app' }) → limpio, o null
 *  si no vale. Sin `o` (versiones anteriores de la web) o con un valor raro, cuenta como web. */
export function parsePing(body) {
  if (!body || typeof body !== 'object') return null;
  const session = String(body.s ?? '');
  if (!SESSION_RE.test(session)) return null;
  const origin = body.o === ORIGIN_APP ? ORIGIN_APP : ORIGIN_WEB;
  if (body.t === 'b') return { session, beat: true, screen: '', origin };
  if (body.t !== 'v') return null;
  const screen = String(body.p ?? '');
  return isScreen(screen) ? { session, beat: false, screen, origin } : null;
}

/** El país que da Cloudflare (dos letras); Tor, desconocido o raro → XX. Nunca se guarda la IP. */
export const cleanCountry = (c) => (COUNTRY_RE.test(String(c || '')) && c !== 'T1' ? c : UNKNOWN_COUNTRY);

/** Día 'AAAA-MM-DD' en hora de España (el de María), para una marca de tiempo en ms. */
export function dayKey(ms) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(ms));
}

/** Los últimos `n` días (de más antiguo a hoy). */
export function lastDays(nowMs, n = CHART_DAYS) {
  const days = [];
  for (let i = n - 1; i >= 0; i--) days.push(dayKey(nowMs - i * DAY_MS));
  return [...new Set(days)]; // el cambio de hora no repite días
}

/** Filas { day, n } de la base → 14 días seguidos, con 0 donde no hubo nadie. */
export function fillDays(rows, nowMs, n = CHART_DAYS) {
  const byDay = new Map((rows || []).map((r) => [r.day, Number(r.n) || 0]));
  return lastDays(nowMs, n).map((day) => ({ day, n: byDay.get(day) || 0 }));
}

/** Filas { key, n } → lista ordenada de mayor a menor (desempate alfabético), como mucho `limit`. */
export function topList(rows, limit = TOP_LIMIT) {
  return (rows || [])
    .map((r) => ({ key: String(r.key), n: Number(r.n) || 0 }))
    .filter((r) => r.n > 0)
    .sort((a, b) => b.n - a.n || a.key.localeCompare(b.key))
    .slice(0, limit);
}

export const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});

/** Cuerpo JSON de la petición, o {} si no lo es (se aceptan text/plain de sendBeacon y application/json). */
export async function readBody(request, maxBytes = 1024) {
  try {
    const text = await request.text();
    return text.length <= maxBytes ? JSON.parse(text) || {} : {};
  } catch {
    return {}; // cuerpo vacío o no JSON: se trata como sin datos
  }
}
