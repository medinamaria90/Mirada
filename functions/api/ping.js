// POST /api/ping: aviso del navegador (pantalla vista o latido). Sin cookies, sin IP, sin agente de usuario: solo un
// id de sesión al azar que vive en la pestaña, el tipo de pantalla y el país que da Cloudflare. Responde 204 siempre
// que el aviso sea válido; la app no espera la respuesta.

import { parsePing, cleanCountry, json } from '../_lib/stats-core.js';
import { recordPing } from '../_lib/stats-db.js';
import { readBody } from '../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  const ping = parsePing(await readBody(request));
  if (!ping) return json({ error: 'aviso no válido' }, 400);
  if (!env.STATS) return new Response(null, { status: 204 });
  await recordPing(env.STATS, ping, cleanCountry(request.cf?.country));
  return new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } });
}
