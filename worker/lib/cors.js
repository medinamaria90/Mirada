// CORS de la API: la app (GitHub Pages) y la API (Worker de Cloudflare) viven en orígenes distintos. Solo se responde a
// la app: la web y la app Android (Capacitor sirve la web desde https://localhost); sin cookies (credenciales nunca).

export const ALLOWED_ORIGINS = new Set(['https://sfumato.dibulios.com', 'https://localhost']);
const MAX_AGE_S = '86400';

/** Cabeceras CORS para un origen permitido; {} si no lo es (o si no hay Origin: misma web). */
export function corsHeaders(origin) {
  if (!origin || !ALLOWED_ORIGINS.has(origin)) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': MAX_AGE_S,
    Vary: 'Origin',
  };
}
