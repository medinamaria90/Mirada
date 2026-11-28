// Middleware de /api/*: responde a las comprobaciones previas de CORS y añade las cabeceras a cada respuesta.

import { corsHeaders } from '../_lib/cors.js';

export async function onRequest({ request, next }) {
  const cors = corsHeaders(request.headers.get('Origin'));
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  const res = await next();
  if (!Object.keys(cors).length) return res;
  const out = new Response(res.body, res);
  for (const [k, v] of Object.entries(cors)) out.headers.set(k, v);
  return out;
}
