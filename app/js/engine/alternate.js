// Alternar pintores (decisión de María, 28/11): la guía nunca propone más de SAME_ARTIST_MAX lecciones seguidas del mismo
// pintor (repasos, niveles e historias cuentan igual; progress.recent guarda de quién fue cada ronda, engine/recall.js).
// Al cambiar, va primero a un pintor que quedó a medias (el de lo pendiente más antiguo); si no hay, sigue el orden del
// camino: la parada abierta y, si no, el primer nivel abierto de otro pintor. Nunca propone nada cerrado y, si lo único que
// hay es el mismo pintor, se queda con él. «Repetir» tras una ronda floja no cambia: es la misma lección, no una nueva. Puro.

import { cleanRecent, SAME_ARTIST_MAX, ARTIST } from './recall.js';
import { gateSteps, stepStatus, artistStatus } from './progress.js';
import { deepStatus, deepKey } from './levels.js';
import { levelStepLabel } from './essentials.js';
import { deepRoute, stageRoute } from '../ui/router.js';

const ARTIST_PREFIX = `${ARTIST}:`;
// Pasos que no se cambian: repetir la ronda floja, el cierre de una época y la vuelta a la pantalla de origen.
const KEEP = new Set(['retry', 'closure', 'origin']);

const shortName = (artist) => artist.short || artist.name;

// El pintor de las SAME_ARTIST_MAX últimas rondas, si fue el mismo en todas; '' si no.
export function streakArtist(progress) {
  const rounds = cleanRecent(progress?.recent).slice(-SAME_ARTIST_MAX);
  if (rounds.length < SAME_ARTIST_MAX) return '';
  const [first, ...rest] = rounds.map((keys) => keys.filter((k) => k.startsWith(ARTIST_PREFIX)).map((k) => k.slice(ARTIST_PREFIX.length)));
  return first.find((id) => rest.every((ids) => ids.includes(id))) || '';
}

const pathArtists = (progress, index) => gateSteps(progress, index.steps).filter((s) => s.type === 'artist' && index.artist(s.id));

// Lo que quedó a medias de otros pintores del camino: su nivel 1 empezado sin superar o un nivel «a fondo» empezado y sin
// superar. [{ artistId, level, last }], lo más antiguo primero (a igualdad, en orden del camino).
export function halfDone(progress, index, except = '') {
  const list = [];
  for (const { id } of pathArtists(progress, index)) {
    if (id === except) continue;
    if (artistStatus(progress, index, id) === 'started') {
      list.push({ artistId: id, level: 1, last: progress.artists?.[id]?.last || '' });
      continue;
    }
    if (!progress.artists?.[id]?.mastered) continue;
    for (const l of index.deepLevels(id)) {
      if (deepStatus(progress, index, id, l.id) === 'started') list.push({ artistId: id, level: l.id, last: progress.deep?.[deepKey(id, l.id)]?.last || '' });
    }
  }
  return list.sort((a, b) => (a.last < b.last ? -1 : a.last > b.last ? 1 : 0));
}

const pendingStep = (index, { artistId, level }) => {
  const name = shortName(index.artist(artistId));
  return level > 1
    ? { kind: 'deep', to: deepRoute(artistId, level), label: levelStepLabel(name, level), artistId }
    : { kind: 'stop', to: stageRoute(artistId), label: `Sigue: ${name}`, artistId };
};

// Otro paso que no sea de `except`, o null si no hay ninguno abierto.
export function otherPainterStep(progress, index, except) {
  const half = halfDone(progress, index, except)[0];
  if (half) return pendingStep(index, half);
  const open = gateSteps(progress, index.steps).find((s) => !(s.type === 'artist' && s.id === except) && stepStatus(progress, index, s) === 'available');
  if (open?.type === 'sala' && index.movement(open.id)) return { kind: 'stop', to: `sala-${open.id}`, label: `Sigue: ${index.movement(open.id).name}`, movementId: open.id };
  if (open?.type === 'artist' && index.artist(open.id)) return pendingStep(index, { artistId: open.id, level: 1 });
  for (const { id } of pathArtists(progress, index)) {
    if (id === except || !progress.artists?.[id]?.mastered) continue;
    const level = index.deepLevels(id).find((l) => deepStatus(progress, index, id, l.id) === 'available');
    if (level) return pendingStep(index, { artistId: id, level: level.id });
  }
  return null;
}

// El paso de la guía, cambiado a otro pintor si sería la lección SAME_ARTIST_MAX + 1 seguida del mismo.
export function alternate(progress, index, step) {
  if (!step?.artistId || KEEP.has(step.kind)) return step;
  const who = streakArtist(progress);
  if (step.artistId !== who) return step;
  return otherPainterStep(progress, index, who) || step;
}
