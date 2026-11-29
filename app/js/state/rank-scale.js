// Rangos recalibrados (29/11, engine/ranks.js): subían demasiado deprisa. progress.rank guarda el más alto alcanzado y
// nunca baja, así que con los umbrales nuevos se recalcula: se pone a 0 y el rango vuelve a salir del progreso real
// (rankFor), aunque quede por debajo del de antes (aún no hay usuarios; decisión de María). La subida falsa que eso
// daría en la ronda siguiente la evita engine/ranks.js settleRank. Puro.
//
// Como state/pass-rule.js: se aplica al cargar (schema.migrate), sin subir la versión del estado. La marca
// progress.rankScale dice con qué escala se guardó el rango.

import { RANK_SCALE } from '../engine/ranks.js';

const isPlain = (v) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);

export function migrateRankScale(state) {
  if (!isPlain(state) || !isPlain(state.progress)) return state;
  if ((Number(state.progress.rankScale) || 0) >= RANK_SCALE) return state;
  return { ...state, progress: { ...state.progress, rank: 0, rankScale: RANK_SCALE } };
}
