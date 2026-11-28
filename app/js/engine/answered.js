// Cuadros que ya han salido en alguna ronda, de cualquier modo (etapa, sala, repaso, «Repasar a…», reto…), con acierto o
// fallo: el repaso espaciado guarda una entrada por obra respondida, la colección las acertadas y cada pintor las vistas en
// sus rondas. Con eso, «Cuadro nuevo» sale solo la primera vez y lo ya respondido cuenta como visto en su nivel. Puro.

import { artKey } from './srs.js';

const ART_PREFIX = artKey('');

const subjectOf = (q) => (q.type === 'which' ? q.targetArtworkId : q.artworkId);

export function answeredIds(progress) {
  const ids = new Set();
  for (const key of Object.keys(progress?.srs || {})) if (key.startsWith(ART_PREFIX)) ids.add(key.slice(ART_PREFIX.length));
  for (const id of Object.keys(progress?.collection || {})) ids.add(id);
  for (const rec of Object.values(progress?.artists || {})) {
    if (Array.isArray(rec?.works)) for (const id of rec.works) if (typeof id === 'string') ids.add(id);
  }
  return ids;
}

// Marca `seenBefore` en las preguntas de un cuadro nuevo del catálogo que ya ha salido antes (al empezar la ronda).
export function markSeenBefore(questions, progress) {
  const ids = answeredIds(progress);
  return questions.map((q) => (q && q.isNew && ids.has(subjectOf(q)) ? { ...q, seenBefore: true } : q));
}

// ¿Es la primera vez que sale este cuadro? (etiqueta «Cuadro nuevo», su XP extra, su medalla y su felicitación).
export const isFirstSight = (q) => Boolean(q?.isNew) && !q.seenBefore;
