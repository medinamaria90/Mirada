// Worker «sfumato-stats»: la API del contador de visitas, aparte de la app (que se sirve desde GitHub Pages). Responde
// en https://sfumato-api.dibulios.com con CORS solo para la app. Rutas, todas POST y sin cookies:
//   /api/ping   aviso del navegador (pantalla vista o latido): sesión al azar, tipo de pantalla y país; nada personal
//   /api/stats  cifras del panel de Superusuario, sin clave: solo agregados, nada personal
// Base D1 «sfumato-stats» en el binding STATS. Despliegue: worker/wrangler.toml (ver docs/SPEC.md §6 bis).

import { parsePing, cleanCountry, json, readBody } from './lib/stats-core.js';
import { recordPing, readStats } from './lib/stats-db.js';
import { corsHeaders } from './lib/cors.js';

async function ping(request, env) {
  const p = parsePing(await readBody(request));
  if (!p) return json({ error: 'aviso no válido' }, 400);
  await recordPing(env.STATS, p, cleanCountry(request.cf?.country));
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}

async function stats(_request, env) {
  return json(await readStats(env.STATS));
}

export const ROUTES = { '/api/ping': ping, '/api/stats': stats };

/** Responde una petición (exportado aparte para probarlo sin Cloudflare). */
export async function handle(request, env) {
  const cors = corsHeaders(request.headers.get('Origin'));
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const route = ROUTES[new URL(request.url).pathname];
  let res;
  if (!route) res = json({ error: 'no existe' }, 404);
  else if (request.method !== 'POST') res = json({ error: 'solo POST' }, 405);
  else if (!env.STATS) res = json({ error: 'sin base' }, 503);
  else res = await route(request, env);
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
  return out;
}

export default { fetch: handle };
