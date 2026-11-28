// La guía de los niveles pendiente de enseñarse en el mapa (ui/levels-tour.js): la deja el resultado al pulsar «Ver sus niveles»
// y la recoge la portada al pintarse. { artistId, to } (to: la ruta del siguiente paso del itinerario) o null.

let pending = null;

export const queueLevelsTour = (tour) => { pending = tour; };
export const takeLevelsTour = () => { const t = pending; pending = null; return t; };
