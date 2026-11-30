// Puente mínimo con la app Android (Capacitor, carpeta movil/). En la web no hace nada: `isNative()` es falso y la
// app se comporta igual que siempre. Sin @capacitor/core: el puente nativo que Capacitor inyecta en el WebView
// (window.Capacitor) ya trae nativePromise y nativeCallback, que es todo lo que hace falta para llamar a los plugins
// oficiales sin paso de build.

// Dirección pública de la app: los enlaces que se comparten desde la app Android apuntan aquí (no a https://localhost).
export const WEB_ORIGIN = 'https://sfumato.dibulios.com/';

const cap = () => globalThis.Capacitor;

export const isNative = () => {
  try { return Boolean(cap()?.isNativePlatform?.()); } catch { return false; }
};

// Llama a un método de un plugin nativo; devuelve su promesa. Fuera de la app falla con un error claro.
export function callNative(plugin, method, options = {}) {
  if (!isNative() || typeof cap().nativePromise !== 'function') return Promise.reject(new Error(`Sin app nativa: ${plugin}.${method}`));
  return cap().nativePromise(plugin, method, options);
}

// Escucha un evento de un plugin nativo (p. ej. App «backButton»). Fuera de la app no hace nada.
export function listenNative(plugin, eventName, fn) {
  if (!isNative() || typeof cap().nativeCallback !== 'function') return;
  cap().nativeCallback(plugin, 'addListener', { eventName }, (data) => fn(data));
}

// Base de los enlaces que se comparten: la dirección de la página en la web; la pública en la app.
export const shareBase = (href = globalThis.location?.href || WEB_ORIGIN, native = isNative()) => (native ? WEB_ORIGIN : String(href).split('#')[0]);
