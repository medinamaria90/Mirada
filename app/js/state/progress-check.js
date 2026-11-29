// ¿Cuánto progreso hay en un estado? Lo usan el almacén (para no pisar progreso con un estado vacío), la mudanza y la
// nube (para quedarse con el más avanzado). Puro.

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

// ¿Hay progreso? XP o algún pintor empezado.
export function hasProgress(state) {
  const p = state?.progress;
  return (Number(p?.xp) || 0) > 0 || (isPlain(p?.artists) && Object.keys(p.artists).length > 0);
}

// Cuánto ha avanzado: XP y, a igualdad, pintores empezados.
function advance(state) {
  const p = state?.progress || {};
  return [Number(p.xp) || 0, isPlain(p.artists) ? Object.keys(p.artists).length : 0];
}

export function isAhead(a, b) {
  const [xa, na] = advance(a);
  const [xb, nb] = advance(b);
  return xa > xb || (xa === xb && na > nb);
}
