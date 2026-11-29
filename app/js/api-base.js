// Dónde vive la API del contador de visitas: el Worker de Cloudflare «sfumato-stats» (worker/index.js), en otro origen
// que la app (GitHub Pages). Solo acepta llamadas de la app (CORS, worker/lib/cors.js). Durante los bloqueos de IP de
// Cloudflare en el fútbol puede no contestar: las llamadas se cortan solas y la app sigue sin enterarse.
export const API_BASE = 'https://sfumato-api.dibulios.com';

export const apiUrl = (path, base = API_BASE) => `${String(base || '').replace(/\/+$/, '')}${path}`;

// Las llamadas a la API nunca esperan mucho: pasado este tiempo se cortan y se sigue como sin red.
export const API_TIMEOUT_MS = 6000;
export const timeoutSignal = (ms = API_TIMEOUT_MS) => (typeof AbortSignal?.timeout === 'function' ? AbortSignal.timeout(ms) : undefined);
