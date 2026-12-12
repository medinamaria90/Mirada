// Qué pieza suena en cada sitio (función pura, sin Web Audio). Cada lista (época o rama) tiene un
// tema principal y como mucho dos secundarios (playlists.js):
//  - al entrar suena el principal; de noche, el secundario del día;
//  - al acabar el principal entra un secundario y tras él vuelve el principal (principal, secundario,
//    principal, el otro secundario…), para que un rato en el mismo sitio no sea siempre el mismo tema;
//  - el secundario «del día» cambia cada día (variación suave) y, si suenan varios en la misma visita,
//    se van alternando.
// El modo secreto recorre todas las piezas de la lista, estén o no en ella (piece-info.js, allPieces).
import { pieceKey, getPiece } from './variants.js';
import { PLAYLISTS, MAX_ALT } from './playlists.js';

/** Veces seguidas que acaba el principal antes de dar paso a un secundario (de día). María (12/12): con 2,
 * en el Renacimiento sonaba «todo el rato» la misma; ahora se alternan. */
export const MAIN_RUNS_BEFORE_ALT = 1;
/** Noche a efectos de música por hora local (si quien llama no da `night`; la app da la del reloj del juego). */
export const NIGHT_FROM_HOUR = 21;
export const NIGHT_TO_HOUR = 7;
const DAY_MS = 864e5;
const MIN_PER_HOUR = 60;

/** ¿Es de noche a esa hora local? */
export const isNight = (date) => date.getHours() >= NIGHT_FROM_HOUR || date.getHours() < NIGHT_TO_HOUR;

/** Número de día local (cambia a medianoche en la hora del móvil). */
export const dayIndex = (date) => Math.floor((date.getTime() - date.getTimezoneOffset() * MIN_PER_HOUR * 1000) / DAY_MS);

// «época/base» es la original de otra lista (su clave es la propia época).
const resolve = (list, id) => {
  const [era, own] = String(id).split('/');
  if (own === undefined) return pieceKey(list, id);
  return own === 'base' ? era : id;
};

/** { main, alt: [...] } en claves de pieza, solo con piezas que existen; null si la lista no tiene. */
export function playlistOf(list) {
  const cfg = Object.hasOwn(PLAYLISTS, list) ? PLAYLISTS[list] : null;
  if (!cfg) return null;
  const main = resolve(list, cfg.main);
  if (!getPiece(main)) return null;
  const alt = (cfg.alt || []).map((id) => resolve(list, id)).filter((k) => k !== main && getPiece(k)).slice(0, MAX_ALT);
  return { main, alt };
}

/** ¿Hay lista con esa clave (época o rama)? */
export const hasList = (list) => playlistOf(list) !== null;

/**
 * Siguiente pieza de la lista.
 * @param s.last      pieza que acaba de terminar (null al entrar en el sitio)
 * @param s.mainRuns  veces seguidas que ha terminado el principal en esta visita (contando `last`)
 * @param s.altsPlayed secundarios que ya han sonado en esta visita (para alternarlos)
 * @param s.date      hora local
 * @param s.night     ¿es de noche? (el reloj del juego, como el mapa vivo); por defecto, según `date`
 */
export function nextPiece(list, { last = null, mainRuns = 0, altsPlayed = 0, date = new Date(), night = isNight(date) } = {}) {
  const pl = playlistOf(list);
  if (!pl) return null;
  if (!pl.alt.length) return pl.main;
  const alt = pl.alt[(dayIndex(date) + altsPlayed) % pl.alt.length];
  if (last === null) return night ? alt : pl.main;
  if (last !== pl.main) return pl.main;
  return mainRuns >= (night ? 1 : MAIN_RUNS_BEFORE_ALT) ? alt : pl.main;
}

/**
 * Siguiente pieza de un sitio y lo que hay que recordar de él (sesión): al volver a un sitio la rotación
 * sigue donde se quedó, en vez de empezar otra vez por el principal.
 * @param memo  lo recordado de la lista ({ last, mainRuns, altsPlayed }) o null la primera vez
 * @param o.last pieza que acaba de terminar; null al entrar (cuenta entonces la última que sonó allí)
 * @returns { key, memo } (key null si la lista no tiene)
 */
export function rotate(list, memo, { last = null, date, night } = {}) {
  const pl = playlistOf(list);
  if (!pl) return { key: null, memo };
  const prev = last ?? memo?.last ?? null;
  const mainRuns = prev === pl.main ? (memo?.mainRuns ?? 0) : 0;
  const altsPlayed = memo?.altsPlayed ?? 0;
  const key = nextPiece(list, { last: prev, mainRuns, altsPlayed, date, night });
  return key === pl.main
    ? { key, memo: { last: key, mainRuns: mainRuns + 1, altsPlayed } }
    : { key, memo: { last: key, mainRuns: 0, altsPlayed: altsPlayed + 1 } };
}
