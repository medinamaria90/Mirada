// POST /api/stats { clave }: las cifras del panel de Superusuario. La primera clave válida que llega queda como la
// buena (si no había ninguna); después se exige. POST para que la clave vaya en el cuerpo y nada se guarde en caché.

import { json } from '../_lib/stats-core.js';
import { readStats } from '../_lib/stats-db.js';
import { checkPass, readBody } from '../_lib/auth.js';

export async function onRequestPost({ request, env }) {
  if (!env.STATS) return json({ error: 'sin base' }, 503);
  const { clave } = await readBody(request);
  const auth = await checkPass(env.STATS, clave);
  if (!auth.ok) return json(auth.body, auth.status);
  return json({ ...(await readStats(env.STATS)), created: auth.created });
}
