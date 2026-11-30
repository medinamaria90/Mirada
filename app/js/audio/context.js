// El AudioContext único de la app y su desbloqueo. Pequeño y sin dependencias: el puente lo carga al arrancar para
// crear y reanudar el contexto dentro del mismo toque del usuario, aunque el motor (pesado, audio/index.js) llegue
// después. Si se creara al llegar el motor, fuera del gesto, la WebView de Android lo deja suspendido y la música no
// suena hasta otro toque con efecto (p. ej. ir a Perfil). El motor usa este mismo contexto.

let ctx = null;

const ctor = () => globalThis.AudioContext || globalThis.webkitAudioContext || null;

/** El contexto de la app; lo crea la primera vez (null si no hay Web Audio). */
export function getContext() {
  if (ctx) return ctx;
  const Ctor = ctor();
  if (!Ctor) return null;
  try { ctx = new Ctor({ latencyHint: 'playback' }); } catch { ctx = new Ctor(); }
  return ctx;
}

/** Estado del contexto: 'running', 'suspended', 'interrupted' (Safari), 'closed' o 'none' si aún no existe. */
export const contextState = () => ctx?.state ?? 'none';
export const isRunning = () => contextState() === 'running';

/**
 * Despierta el contexto: lo crea si hace falta y, si no está sonando, lo reanuda. Llamado dentro de un gesto, el
 * navegador lo permite. Devuelve el contexto (o null).
 */
export function wakeContext() {
  const c = getContext();
  if (!c || c.state === 'running') return c;
  c.resume().catch(() => {});
  try { // iOS: un sonido vacío dentro del gesto termina de desbloquear el audio
    const s = c.createBufferSource();
    s.buffer = c.createBuffer(1, 1, 22050);
    s.connect(c.destination);
    s.start(0);
  } catch { /* no crítico: el resume basta en el resto */ }
  return c;
}

/** Solo para las pruebas: olvida el contexto. */
export function forgetContext() { ctx = null; }
