// Hoja de compartir nativa en la app Android. El WebView de Android no trae la Web Share API, así que aquí se le da
// una con los plugins oficiales @capacitor/share y @capacitor/filesystem: navigator.share y navigator.canShare
// funcionan como en el móvil y los sitios que ya comparten (historias, Cuadro del día, perfil…) no cambian.

import { callNative } from './bridge.js';

const SHARE_FILE_DIR = 'compartir';
const CANCELLED = /cancel/i; // el plugin rechaza con «Share canceled» si se cierra la hoja sin elegir

function abortError() {
  try { return new DOMException('Compartir cancelado', 'AbortError'); } catch { return Object.assign(new Error('Compartir cancelado'), { name: 'AbortError' }); }
}

const toBase64 = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).replace(/^data:[^,]*,/, ''));
  reader.onerror = () => reject(reader.error);
  reader.readAsDataURL(blob);
});

// Un archivo (la tarjeta del perfil) se guarda en la caché de la app y se comparte por su ruta.
async function fileUri(file) {
  const path = `${SHARE_FILE_DIR}/${String(file.name || 'sfumato.jpg').replace(/[^\w.-]/g, '_')}`;
  const res = await callNative('Filesystem', 'writeFile', { path, data: await toBase64(file), directory: 'CACHE', recursive: true });
  return res.uri;
}

export async function nativeShare({ title, text, url, files } = {}) {
  const options = { dialogTitle: 'Compartir' };
  if (title) options.title = title;
  if (text) options.text = text;
  if (url) options.url = url;
  if (files && files.length) options.files = await Promise.all([...files].map(fileUri));
  try {
    await callNative('Share', 'share', options);
  } catch (err) {
    if (CANCELLED.test(String(err?.message || err))) throw abortError();
    throw err;
  }
}

export function installShareShim(nav = navigator) {
  const define = (name, value) => Object.defineProperty(nav, name, { value, configurable: true, writable: true });
  define('share', nativeShare);
  define('canShare', (data) => Boolean(data && (data.text || data.url || data.title || (data.files && data.files.length))));
}
