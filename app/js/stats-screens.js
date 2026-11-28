// Tipos de pantalla que cuenta el contador propio (stats.js → /api/ping) y su nombre en el panel de estadísticas.
// Son los nombres de ui/router.js (parseRoute), sin ids: «stage» y no «etapa-velazquez». El servidor solo acepta
// estos (functions/_lib/stats-core.js), así que nadie puede llenar la base con nombres inventados.

export const SCREEN_LABELS = {
  home: 'Mapa (inicio)',
  welcome: 'Bienvenida',
  cuadro: 'Cuadro del día',
  srs: 'Repaso',
  collection: 'Colección',
  works: 'Galería de cuadros',
  profile: 'Perfil',
  medals: 'Logros',
  free: 'Ronda libre',
  weekly: 'Reto semanal',
  credits: 'Fuentes y créditos',
  about: 'Acerca de',
  concepts: 'Preguntas de concepto',
  recall: 'Recordar',
  artist: 'Ficha de pintor',
  deep: 'Nivel a fondo',
  stage: 'Etapa de pintor',
  story: 'Historia',
  eraPage: 'Ficha de época',
  era: 'Época compartida',
  branch: 'Rama',
  review: 'Repaso de época',
  sala: 'Sala',
  gallery: 'Galería de época',
  closure: 'Cierre de época',
  intro: 'Entrada de época',
  test: 'Test de cultura pictórica',
};

export const isScreen = (name) => Object.hasOwn(SCREEN_LABELS, name);
