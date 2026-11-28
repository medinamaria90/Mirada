// Dónde vive la API del contador de visitas (functions/api/). Vacío = el mismo origen que la app (Cloudflare Pages).
// Si la app se sirve desde otro sitio, aquí va el origen de la API, p. ej. 'https://sfumato.pages.dev' (sin barra
// final); el servidor solo responde con CORS a los orígenes de su lista (functions/_lib/cors.js).
export const API_BASE = '';

export const apiUrl = (path, base = API_BASE) => `${String(base || '').replace(/\/+$/, '')}${path}`;

// Las llamadas a la API nunca esperan mucho: pasado este tiempo se cortan y se sigue como sin red.
export const API_TIMEOUT_MS = 6000;
export const timeoutSignal = (ms = API_TIMEOUT_MS) => (typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(ms) : undefined);
