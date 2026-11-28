// Obras que cambian de id en el catálogo (p. ej. un cuadro que estaba dos veces, con dos fichas de Wikidata, y se queda
// con una): lo guardado con el id antiguo pasa al que queda, sin perder visto, colección ni repaso. Puro.
//
// Se aplica al cargar (schema.migrate), sin subir la versión del estado (como state/level-order.js): un móvil con la
// app vieja en caché no rechaza un estado «del futuro». Es idempotente: un id ya traducido no vuelve a cambiar.

// Id antiguo → id que queda.
export const MOVED_WORKS = Object.freeze({
  w110044386: 'w27780651', // Rosales, Ciociara: duplicado de la del Prado (pipeline/excluir.json)
  // Obras retiradas porque el velo de su firma tapaba el cuadro: lo ganado pasa a la que las sustituye, del mismo pintor y nivel.
  w3630761: 'w23009844', // Sofonisba: la miniatura del medallón → Autorretrato ante el caballete
  w18572318: 'w18572287', // Arcimboldo: Verano → Otoño
});

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const ART = 'art:';

export const movedWork = (id) => (typeof id === 'string' && Object.hasOwn(MOVED_WORKS, id) ? MOVED_WORKS[id] : id);
const movedKey = (key) => (key.startsWith(ART) ? ART + movedWork(key.slice(ART.length)) : movedWork(key));

// Cambia las claves; si dos caen en la misma, se queda la que ya estaba con el id nuevo.
function moveKeys(dict) {
  if (!isPlain(dict)) return dict;
  const out = {};
  for (const [k, v] of Object.entries(dict)) {
    const key = movedKey(k);
    if (!(key in out) || key === k) out[key] = v;
  }
  return out;
}

function moveArtists(artists) {
  if (!isPlain(artists)) return artists;
  const out = {};
  for (const [id, rec] of Object.entries(artists)) {
    out[id] = isPlain(rec) && Array.isArray(rec.works) ? { ...rec, works: [...new Set(rec.works.map(movedWork))] } : rec;
  }
  return out;
}

export function migrateMovedWorks(data) {
  if (!isPlain(data) || !isPlain(data.progress)) return data;
  const p = data.progress;
  const stale = Object.keys(MOVED_WORKS).some((id) => JSON.stringify(data.session ?? null).includes(id));
  return {
    ...data,
    ...(stale ? { session: {} } : {}),
    progress: {
      ...p,
      collection: moveKeys(p.collection),
      srs: moveKeys(p.srs),
      artists: moveArtists(p.artists),
      ...(Array.isArray(p.fallados) ? { fallados: p.fallados.map((f) => (isPlain(f) ? { ...f, id: movedWork(f.id) } : f)) } : {}),
    },
  };
}
