// POST /api/clave { actual, nueva }: cambia la clave del panel sabiendo la actual.

import { json } from '../_lib/stats-core.js';
import { setPassHash } from '../_lib/stats-db.js';
import { checkPass, readBody } from '../_lib/auth.js';
import { hashPass, validPass } from '../_lib/pass.js';

export async function onRequestPost({ request, env }) {
  if (!env.STATS) return json({ error: 'sin base' }, 503);
  const { actual, nueva } = await readBody(request);
  if (!validPass(nueva)) return json({ error: 'corta' }, 400);
  const auth = await checkPass(env.STATS, actual);
  if (!auth.ok) return json(auth.body, auth.status);
  await setPassHash(env.STATS, await hashPass(nueva));
  return json({ ok: true });
}
