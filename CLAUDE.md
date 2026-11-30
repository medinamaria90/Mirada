# Mirada — reglas del proyecto

Mirada es una web app en español, móvil primero, para aprender a mirar y reconocer pintura clásica
jugando («Duolingo de arte»). Dueña y autora: María Medina Cañete. Lee `docs/TRASPASO.md` antes de
empezar: tiene el estado, las decisiones tomadas y la lista de pendientes en orden.

## Cómo trabajar con María

- Habla en español de España. Respuestas cortas, con lo importante primero. Lee desde el móvil a menudo.
- Quiere sentido crítico: recomienda, lleva la contraria con argumentos y no conviertas un comentario
  suyo en un cambio radical. Ajustes sutiles y coherentes con lo ya validado.
- **El chat principal NUNCA hace el trabajo él mismo** (ni ediciones, ni pruebas, ni comandos largos, ni «un arreglo de una línea»): todo se manda a agentes en segundo plano y el chat solo coordina y contesta al momento. María lo ha pedido muchas veces (27/11). Usa
  modelos ligeros donde baste y el potente solo donde haga falta.
- Si pide instrucciones «paso a paso», da un solo paso cada vez y espera a que diga que lo ha hecho.
  Si tiene que entrar en algún sitio, dale el enlace exacto.
- Conectores primero: si hay un conector (Render, Cloudflare, Gmail, GitHub…) que pueda hacer la tarea, úsalo tú en vez
  de pedirle pasos manuales a María; si falta, propón conectarlo (claude.ai/customize/connectors) antes del paso a mano.
  Decisión de María, 27/11.
- Si el conector existe pero no está cargado en esta sesión, no se le piden pasos a María ni se espera a otra sesión: se lanza al momento una sesión nueva (create_session), que sí lo carga, con instrucciones completas, y se le avisa. Decisión de María, 27/11.
- No pegues ni pidas claves en el chat. Las claves van en variables de entorno o secretos.

## Publicar

- Cada novedad se sube a producción en cuanto está hecha, sin pedir permiso: María la prueba en tiempo real desde el
  móvil y da feedback. Aún no hay usuarios.
- Producción es **GitHub Pages** (desde el 28/11 por la noche) y se publica sola en cada push a `main` que toque
  `app/` o `tools/`: no hay que lanzar nada (`.github/workflows/github-pages.yml`: construye con
  `bash tools/fetch_images.sh app/img` y publica `app/`; ~4 min; límite 1 GB, hoy ~730 MB). Se dejó Cloudflare Pages
  porque las operadoras españolas bloquean IP de Cloudflare durante el fútbol (LaLiga) y la app no cargaba. El dominio
  propio está en Settings → Pages del repo (no hace falta archivo CNAME). GitHub Pages ignora `app/_headers`: el
  service worker pide revalidado el código. Cloudflare Pages (`sfumato.pages.dev`) queda sin construcciones automáticas
  (`despliegue.yml` solo a mano), sin uso (la API de estadísticas es un Worker aparte). Render (`sfumato-arte`) queda parado.
- Pruebas justas: `node --test tests/` antes de publicar; el e2e completo solo cuando el cambio lo
  pida. María hace las pruebas de estrés a mano.

## App Android

- `movil/`: proyecto de Capacitor (appId `com.dibulios.sfumato`, «Sfumato»). Empaqueta `app/` tal cual (`webDir:
  "../app"`, sin paso de build web) con el atlas de miniaturas; las imágenes grandes (`img/w*.jpg`, `img/hd/`) no
  entran: `RemoteImageClient.java` las pide a https://sfumato.dibulios.com/img/… y las guarda en la caché del móvil.
  APK de prueba ~23 MB. Decisión de María, 30/11 (Google no contó la actividad de los testers de una web envuelta).
- Un solo código: `app/js/native/` (`isNative()` en `bridge.js`). En la web no cambia nada; en la app no hay service
  worker ni nube, los enlaces compartidos llevan la dirección pública y hay vibración al acertar y fallar (con
  «Sonidos»), recordatorio de la racha (Ajustes, opcional, pide permiso al encenderlo), hoja de compartir nativa y
  botón «atrás» como el del navegador. Plugins oficiales sin @capacitor/core en la web: se llaman con el puente que
  Capacitor inyecta (`Capacitor.nativePromise`). Un plugin nuevo va en `movil/package.json` y luego `npx cap sync`.
- CI (`.github/workflows/android.yml`): en cada push a `main` que toque `app/` o `movil/`, APK en la release fija
  `android-debug` (https://github.com/medinamaria90/Mirada/releases/download/android-debug/sfumato-debug.apk); a mano o
  con etiqueta `android-v*`, AAB firmado en `android-release`. Firma, pasos de Play Console y prueba cerrada:
  `docs/PLAY.md`. Las claves de firma solo en secretos de GitHub, nunca en el repo.
- En local: `cd movil && npm ci && npx cap sync android && cd android && ./gradlew assembleDebug` (JDK 21 y SDK de
  Android 36; el atlas, en `app/img/s/`).

## Puerta de calidad (obligatoria para toda pantalla o mejora)

Planificador → generador → **evaluador independiente nuevo** que puntúa de 0 a 10 ocho criterios:
Material 3 (equivalente web), UX, accesibilidad, rendimiento, adaptativo, pulido, originalidad y
calidad técnica. Aprueba si todos ≥ 8 y no hay fallos graves (roturas, trampas, pérdida de progreso,
privacidad, datos de arte erróneos). Bucle sin pedir permiso, máximo 5 iteraciones. Al final: tabla de
notas, número de iteraciones y mejoras clave por ronda, sin narrar pasos intermedios. El evaluador no
puede ser quien construyó y no modifica código. Informes anteriores en `docs/eval/`.

## Reglas de producto y diseño

- No se veta ninguna obra por su contenido (desnudos, erotismo…): es arte. Lo que se cuida es el lenguaje: nada de expresiones que, leídas hoy, suenen mal (p. ej. «vírgenes dulces»); se describe con naturalidad y contexto. Decisión de María, 27/11.
- Textos mínimos y en lenguaje humano. Nada de textos de ayuda bajo los botones.
- Lo que un adulto culto no sepa se enseña, no se quita: va con su explicación al lado («una Maestà (una Virgen en su trono)», «el gran museo de Florencia (los Uffizi)», «sfumato (contornos difuminados como humo)»). Pero se explica solo cuando aporta, sin tratar a nadie como tonto: palabras como archiduque, al fresco o marchante no se explican. En caso de duda, sin explicación. Decisión de María, 28/11.
- No te apoyes en un pintor que el usuario aún no ha visto en el camino sin presentarlo en la frase («su alumno Giotto,
  que lo superaría»). Si citas a alguien, di quién era en dos palabras («el poeta Dante», «el biógrafo Vasari») y qué
  significa la cita.
- Una idea por tarjeta: si hay dos anécdotas buenas, dos tarjetas (las historias admiten hasta 5).
- Todo lo que parece pulsable se puede pulsar.
- Colores armoniosos, nada estridente. La interfaz no compite con los cuadros.
- Nunca «ayer» ni «mañana» en textos de la app (los títulos de cuadros no cuentan).
- Cualquier cuadro se abre a pantalla completa al pulsarlo, salvo donde el cuadro es la carátula de un
  destino (mapa, tarjeta «Continuar», medallas), que lleva a su sitio. Sin zoom de página (pellizco o
  doble toque); para ver detalles está la lupa del visor.
- Sin `alert`/`confirm`/`prompt`.
- Música: todas las piezas nuevas son composiciones propias (los clásicos encajados en el motor suenan
  peor). Cada sitio tiene su música: portada, cada época y cada rama (también las «Descubre…»), con un
  tema principal y como mucho dos secundarios (`app/js/audio/playlists.js`). El tema de la portada,
  «Sala de entrada», es el hilo de la app: sus variaciones por época, a lo Animal Crossing. María elige
  con el modo secreto (Perfil → Ajustes, 5 toques en el título, código 1612).
- Código, letras, imágenes y música se sirven desde la propia app (más rápido y sin depender de nadie).
  Un servicio externo se permite si aporta algo claro y no usa cookies ni datos personales (salvo
  aprobación expresa): hoy, Supabase (acceso con Google y progreso en la nube, `app/js/cloud/`; solo con sesión
  iniciada; privacidad en `app/privacidad.html`), aprobado por María 27/11; el alojamiento en GitHub Pages (sin
  cookies), aprobado por María 28/11; y, también aprobados el 28/11, Cloudflare Web Analytics (sin cookies; guion
  diferido que añade `app/js/stats.js` solo en producción) y el contador propio de visitas: Worker de Cloudflare
  `sfumato-stats` en `https://sfumato-api.dibulios.com` con la base D1 `sfumato-stats` (`worker/`, `app/js/stats.js`;
  sin cookies ni datos personales; panel en Superusuario; SPEC §6 bis). Sustituyen a GoatCounter (nunca se configuró).
  Cada servicio nuevo, con el visto bueno de María y anotado aquí.
- **Valor supremo de los textos: que sean didácticos y enganchen.** Que quien lo lea piense «qué
  interesante el arte, quiero saber más de esta gente». Por encima de la exhaustividad: frases vivas,
  anécdotas, el porqué de cada pintor y cada época; nada de tono de enciclopedia. Modelo validado por María:
  las tarjetas del Renacimiento (`contenido/epocas/renacimiento.json`): visión global en pocas líneas y
  curiosidad por saber más. Todo texto nuevo debe estar a su altura.
  Cada historia de nivel 1 deja claro por qué el pintor es importante (referencia de tono: la de
  Botticelli). Las historias tienen de 1 a 5 tarjetas (lo normal, 3; más solo si hace falta para que se
  entienda), de hasta 180 caracteres cada una. Decisión de María, 26/11.
  Si en el camino un pintor aparece después de otro pero vivió antes (una generación o más), la primera
  tarjeta de su nivel 1 lo dice como un salto atrás en el tiempo («Retrocedemos a 1425…») y, si se puede,
  muestra el contraste con lo anterior. Decisión de María, 26/11.
  Todo pintor con niveles de ampliación tiene historias nuevas en cada nivel (decisión de María, 28/11): otra etapa
  de su vida, una obra clave, una anécdota o ampliar algo que el nivel 1 solo apuntó; nunca repetirlo.
- Datos de arte: se pueden escribir de memoria; solo se busca lo dudoso (fechas, lugares, anécdotas
  de las que no se esté seguro), y lo que siga dudoso se deja fuera. Cada texto lleva una fuente de
  referencia (Wikipedia del pintor o de la época, el museo de la obra). Decisión de María, 26/11.
  La fuente se guarda en los datos y se muestra solo en la página «Fuentes y créditos» (Perfil →
  Ajustes), nunca en las tarjetas, las historias ni la ficha (decisión de María, 26/11).
- Solo pintores muertos antes de 1956 (dominio público en Europa) y obras anteriores a 1930; lo
  comprueba `tools/validate_catalog.py`.
- Los autores españoles van sobrerrepresentados, mezclados en su época (no en un bloque aparte).

## Código (skill `buenas-practicas-codigo`)

- JS vanilla con módulos ES, sin dependencias ni paso de build. Motor puro sin DOM (`app/js/engine`),
  estado versionado con migraciones (`app/js/state`), interfaz (`app/js/ui`), audio (`app/js/audio`).
- Nada de archivos monolíticos: cada archivo una responsabilidad; revisa lo que pase de ~300 líneas.
- `const`/`let`, nunca `var`. Valores con significado en constantes con nombre.
- Ningún color escrito a mano fuera del archivo de variables CSS; tampoco en JS. Espaciados, radios,
  duraciones y capas, también en variables.
- Sin código muerto ni `catch` vacíos. Un cambio de comportamiento lleva su prueba.
- Commits pequeños con mensaje claro en español.

## Comandos

```bash
node --test tests/                              # pruebas del motor y del estado (rápidas, sin navegador)
MIRADA_E2E=1 node --test tests/e2e.test.js      # humo en Chrome (~20 s)
bash tests/e2e.sh                               # recorrido completo con auditoría de contraste y táctil (~6 min)
python3 -I tools/catalog_from_pipeline.py app    # regenera app/data/catalog*.json desde catalogo/ (+ textos de tools/catalog_data.py)
bash tools/fetch_images.sh <carpeta>            # baja las imágenes (release catalogo-img); con «app/img» también pinta el atlas
python3 -I tools/make_atlas.py app <carpeta>    # solo el atlas de miniaturas (app/img/s) con las imágenes de <carpeta>
python3 -I tools/validate_catalog.py app [<carpeta>]   # valida catálogo, ramas, atlas y, si se da, las imágenes
python3 tools/serve_local.py 8000 app <carpeta> # servir en local, montando las imágenes de <carpeta> bajo /img/
```

El e2e usa Playwright con Chrome del sistema; si en tu máquina están en otro sitio, pásalos en las
variables `MIRADA_PLAYWRIGHT` (carpeta del paquete) y `MIRADA_CHROME` (ejecutable).

## Estructura

- `app/` — la app estática que se publica (index.html, css, js, data, img, fonts).
- `movil/` — la app Android con Capacitor (ver «App Android»); `docs/PLAY.md`, la guía de Google Play.
- `worker/` — Worker de Cloudflare del contador de visitas (`/api/ping`, `/api/stats`, sin clave) sobre D1; se sube
  con el conector de Cloudflare (SPEC §6 bis).
- `tests/`, `tools/` — pruebas y herramientas (catálogo, atlas de miniaturas, e2e).
- `docs/SPEC.md` — contrato técnico (esquema del catálogo, audio, diseño, calidad).
- `docs/BITACORA.md` — decisiones y versiones, en orden. `docs/eval/` — evaluaciones y auditoría de UX.
- `contenido/lecciones/` — fichas por pintor con fuentes (piloto de 3 pintores).
- `marca/` — fuentes de la propuesta de identidad (en curso, por rondas con María).
- `catalogo/` y `pipeline/` — proceso que reúne las 1.315 obras desde Wikidata/Commons con GitHub Actions. Las imágenes
  (`app/img/w*.jpg`) y el atlas (`app/img/s/`) NO están en el repo: se bajan y se pintan al desplegar (`tools/fetch_images.sh`).
  En local, bájalas a una carpeta temporal fuera del repo y pásala en `MIRADA_IMG_DIR` al e2e.
