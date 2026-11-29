// Rango general (docs/propuesta-pintores.md §5): XP + niveles «a fondo». Sin XP no se sube aunque se hagan
// niveles, y sin niveles el XP no basta, así que repasar sin más no sube. Nunca se baja (progress.rank
// guarda el más alto alcanzado). Puro.
//
// Unidad «a fondo»: un nivel de etapa dominado (2..n) de cualquier pintor, o un pintor de una rama
// dominado (cuenta como un «a fondo»: las ramas «Descubre…», de escuela, gótica y de estampa japonesa).
//
// Calibración (29/11, docs/BITACORA.md): jugador típico de 10 min al día ≈ 3-4 rondas ≈ XP_PER_DAY puntos (una ronda de
// 10 preguntas con el 80 % de aciertos da ~150). Los dos primeros, rápidos para enganchar; desde el tercero, cada vez más
// lentos y atados al contenido: el Renacimiento solo (unos 10 días) deja en Aficionado, y los últimos piden casi todas
// las épocas «a fondo» y los niveles superados (meses).

import { deepStatus } from './levels.js';

// Ritmo de referencia de la calibración (solo documenta las cifras de abajo; el motor no lo usa para nada más).
export const XP_PER_DAY = 500;
// Escala de los rangos: sube cuando cambian los umbrales, y el rango guardado se recalcula (state/rank-scale.js).
export const RANK_SCALE = 2;

// need: grand = grandes maestros «hasta el nivel k» (básico + «a fondo» 2..k); complete = grandes
// maestros con todos sus niveles; eras = épocas con algún «a fondo»; deep = unidades «a fondo» en total.
// days: tiempo estimado al ritmo de XP_PER_DAY (orientativo, para la tabla de la bitácora y las pruebas).
export const RANKS = [
  { name: 'Curioso', xp: 0, days: 0 },
  { name: 'Aficionado', xp: 300, days: 1 }, // la primera sesión
  { name: 'Copista', xp: 4000, eras: 2, days: 10 }, // acabado el Renacimiento y ya en la época siguiente
  { name: 'Oficial de taller', xp: 9000, deep: 6, eras: 3, grand: { count: 1, upTo: 2 }, days: 20 },
  { name: 'Conocedor', xp: 20000, deep: 15, eras: 5, grand: { count: 3, upTo: 3 }, days: 45 },
  { name: 'Conservador', xp: 35000, deep: 35, eras: 7, complete: 2, days: 75 },
  { name: 'Comisario', xp: 55000, deep: 60, eras: 9, complete: 5, days: 120 },
  { name: 'Gran maestro', xp: 80000, deep: 90, eras: 9, complete: 10, days: 180 },
];

const isStageArtist = (a) => a.category === 'gran-maestro' || a.category === 'maestro';

// Cifras del progreso que miden los rangos.
export function rankStats(progress, index) {
  let deep = 0;
  const eras = new Set();
  const grand = []; // por gran maestro: niveles «a fondo» seguidos desde el 2 que lleva dominados (null: sin dominar el básico)
  let complete = 0;
  for (const a of index.artists) {
    const mastered = Boolean(progress.artists?.[a.id]?.mastered);
    const levels = index.deepLevels(a.id);
    const done = levels.filter((l) => deepStatus(progress, index, a.id, l.id) === 'mastered');
    let units = done.length;
    if (!isStageArtist(a) && mastered) units += 1; // pintor de rama dominado
    if (units) { deep += units; eras.add(a.movementId); }
    if (a.category === 'gran-maestro') {
      let run = 0;
      for (const l of levels) { if (deepStatus(progress, index, a.id, l.id) !== 'mastered') break; run = l.id; }
      grand.push(mastered ? run || 1 : 0);
      if (mastered && done.length === levels.length) complete += 1;
    }
  }
  return { xp: Math.max(0, Number(progress.xp) || 0), deep, eras: eras.size, grand, complete };
}

function missing(rank, stats) {
  const out = [];
  const need = (key, have, want) => { if (have < want) out.push({ key, have, need: want }); };
  need('xp', stats.xp, rank.xp);
  if (rank.deep) need('deep', stats.deep, rank.deep);
  if (rank.eras) need('eras', stats.eras, rank.eras);
  if (rank.complete) need('complete', stats.complete, rank.complete);
  if (rank.grand) need('grand', stats.grand.filter((v) => v >= rank.grand.upTo).length, rank.grand.count);
  return out;
}

// { index, name, next, missing } con lo que falta para el siguiente (lista de { key, have, need }).
// `index` nunca baja del rango ya guardado en progress.rank.
export function rankFor(progress, index) {
  const stats = rankStats(progress, index);
  let reached = 0;
  RANKS.forEach((r, i) => { if (!missing(r, stats).length) reached = i; });
  const stored = Math.min(RANKS.length - 1, Math.max(0, Number(progress.rank) || 0));
  const i = Math.max(reached, stored);
  const next = RANKS[i + 1] || null;
  return { index: i, name: RANKS[i].name, next, missing: next ? missing(next, stats) : [], stats };
}

// Tras aplicar una ronda (o el Cuadro del día) a `next`, guarda el rango y devuelve el evento de subida, o null. Solo se
// celebra lo que esta ronda ha ganado: el listón es el rango que ya daba el progreso de antes (`prev`), no solo el
// guardado, que tras recalibrar la escala puede ir por detrás (state/rank-scale.js) y daría una subida falsa.
export function settleRank(prev, next, index) {
  const stored = Math.max(0, Number(next.rank) || 0);
  const before = Math.max(stored, rankFor(prev, index).index);
  const after = rankFor(next, index).index;
  next.rank = Math.max(stored, after);
  return after > before ? { type: 'rank', index: after, name: RANKS[after].name } : null;
}
