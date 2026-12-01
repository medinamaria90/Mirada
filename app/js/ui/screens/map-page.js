// Marca de la pantalla con mapa: html.is-map (márgenes al desplazarse con el teclado o el foco) y .page-map (sin relleno
// abajo: el pie del mapa ya deja el sitio). Antes eran selectores :has() sobre html y la página, que el navegador volvía a
// evaluar con cada cambio del DOM (el rótulo de la barra lateral, una figura que pasa…) y recalculaba los estilos de toda
// la página en pleno desplazamiento. Devuelve cómo quitar la marca.
const maps = new Set();
export function markMapPage(map) {
  if (!map) return () => {};
  maps.add(map);
  document.documentElement.classList.add('is-map');
  map.closest('.page')?.classList.add('page-map');
  return () => {
    maps.delete(map);
    if (!maps.size) document.documentElement.classList.remove('is-map');
  };
}
