# Sfumato en Google Play: ficha, Seguridad de los datos y clasificación

Textos para copiar en Play Console (español de España). Los gráficos están en `docs/play/graficos/` y se rehacen con
`tools/play_graficos.mjs`. Pasos y enlaces en `docs/PLAY.md`.

## Valores pendientes de decidir

Se cambian aquí y en Play Console en cualquier momento (no quedan fijados con la primera subida, a diferencia del appId):

| Campo | Valor provisional | Estado |
|---|---|---|
| Correo de contacto (público en la ficha) | `info@dibulios.com` | Decidido 02/12 (reenvío gratis de Cloudflare a su Gmail) |
| Web | https://sfumato.dibulios.com | Decidido 02/12 (se queda dibulios.com) |
| Política de privacidad | https://sfumato.dibulios.com/privacidad.html | Decidido 02/12 |

Si cambia el dominio: además de estos tres campos, la app pide las imágenes grandes a `https://sfumato.dibulios.com`
(`movil/android/.../RemoteImageClient.java`, `REMOTE_BASE`) y comparte enlaces a esa dirección
(`app/js/native/bridge.js`, `WEB_ORIGIN`). Eso se cambia en el código y sale en la siguiente versión; no bloquea la subida.

## Ficha de Play Store

**Nombre de la app** (30 de 30; cambiado el 20/12/2026 por decisión de María: el nombre de la ficha no tiene por qué ser el de dentro de la app, que sigue siendo «Sfumato»):

> Aprende historia de la pintura

**Descripción breve** (76 de 80):

> Sfumato: historia de la pintura de forma interactiva, de Leonardo a Van Gogh

**Icono de la ficha** (20/12/2026, elegido por María): la cara de *El nacimiento de Venus* de Botticelli
(`docs/play/graficos/icono-512.png`, recorte de la HD `w151047`). El icono del móvil sigue siendo el arco de la marca.

**Capturas** (20/12/2026): las 8 de `docs/play/graficos/rotuladas/`, en ese orden (historia de Vermeer, celebración con Velázquez,
camino, ronda, cuadro del día, cómo reconocer a Caravaggio, colección, ficha de Tiziano: un pintor distinto en cada una, como pidió María). Se rehacen con `tools/play_graficos.mjs` y
`tools/play_rotulos.mjs`.

**Descripción completa** (rehecha el 20/12; se copia tal cual):

```text
Sfumato te enseña la historia de la pintura de forma interactiva: jugando, un poco cada día y con una historia fascinante detrás de cada cuadro. ¿Sabrías distinguir un Velázquez de un Zurbarán? ¿Un Monet de un Renoir? En unas semanas, sí.

UN CAMINO POR SIETE SIGLOS DE PINTURA
Avanzas por un mapa que recorre la historia del arte, del Renacimiento a las vanguardias: Leonardo, Botticelli, El Greco, Caravaggio, Velázquez, Rembrandt, Vermeer, Goya, Monet, Van Gogh, Klimt… Cada parada es un pintor y cada época tiene su propio paisaje.

HISTORIAS QUE ENGANCHAN
Antes de jugar, cada pintor se presenta en unas pocas tarjetas: quién era, por qué importa y la anécdota que no olvidarás. Como unas stories, pero de historia del arte.

ADIVINA QUIÉN LO PINTÓ
«¿Quién lo pintó?», «¿De qué época es?», «¿Cuál es de Goya?». Rondas cortas con cuadros de verdad, mezclados con los de los pintores que ya conoces. Los que fallas vuelven más adelante, hasta que se quedan.

APRENDE A MIRAR
Cada pintor trae sus pistas: en qué fijarte para reconocerlo y con quién no confundirlo. Poco a poco empiezas a ver la luz de Vermeer, la pincelada de Van Gogh o el humo del sfumato de Leonardo.

CELEBRA CADA MAESTRO
Cuando dominas a un gran pintor, lo celebras con su sello de maestro. Sube de rango, gana medallas y desbloquea niveles para profundizar en tus favoritos, con historias nuevas en cada nivel.

EL CUADRO DEL DÍA
Cada día, un detalle de una obra y pocos intentos para adivinar de quién es. Rápido, adictivo y perfecto para el café.

TU COLECCIÓN
Cada cuadro que reconoces entra en tu colección, ordenada por épocas y pintores. Ábrelo a pantalla completa y usa la lupa para ver la pincelada de cerca.

RAMAS PARA IR MÁS ALLÁ
Además del camino principal, ramas para descubrir más: escuelas, épocas, el gótico o la estampa japonesa de Hokusai.

UN POCO CADA DÍA
Racha y meta diaria para coger el hábito, con un recordatorio opcional a la hora que elijas. Cada época suena con su propia música, compuesta para la app.

PARA ENTENDER LO QUE VES EN UN MUSEO
Si alguna vez has recorrido el Prado, el Louvre o los Uffizi sin saber muy bien qué mirar, Sfumato es para ti. No hace falta saber nada de arte: empiezas con Botticelli y Leonardo y, casi sin darte cuenta, aprendes historia del arte.

EN CIFRAS
• Más de 170 pintores y casi 1.500 cuadros.
• Once épocas y estilos, del gótico a las vanguardias.
• Los grandes españoles, de El Greco a Sorolla pasando por Velázquez, Murillo y Goya, en su época junto a sus contemporáneos.

SIN ANUNCIOS Y SIN CUENTA
No hace falta registrarse: tu progreso se queda en tu móvil y lo que ya has visto funciona sin conexión. Todas las obras son de dominio público; sus fuentes y créditos están dentro de la app.
```

**Notas de la versión** (primera prueba cerrada):

> Primera versión de prueba. Cuéntanos qué te gusta y qué no: cada comentario cuenta.

## Categoría y etiquetas

- **Tipo:** aplicación. **Categoría: Educación.** Encaja con lo que es, y en Educación compite con menos apps que en
  Juegos → Preguntas y respuestas (la alternativa si Educación no funcionara).
- **Etiquetas** (Ficha de Play Store → Etiquetas; hasta 5, de la lista que ofrece Play): elegir las que más se
  acerquen a *Arte*, *Aprendizaje*, *Cultura general*, *Preguntas y respuestas* e *Historia*.

## Política de privacidad

https://sfumato.dibulios.com/privacidad.html (existe y responde). Repasada el 02/12/2026 contra el código:

- **Contador propio y Cloudflare Web Analytics** (`app/js/stats.js`): cubiertos en «Visitas». Solo en la web: en la app
  Android la página se sirve desde `https://localhost` y `canCount` no cuenta nada (lo comprueba
  `tests/app-android.test.js`).
- **Nube opcional (Supabase, acceso con Google)**: cubierta en «Si entras con Google». Hoy está apagada en la web
  (`app/js/cloud/config.js` sin URL ni clave) y en la app no existe (`cloudReady` es falso en Android).
- **App Android**: se ha añadido el apartado «En la app de Android»: sin cuenta ni contador, imágenes descargadas de la
  web (GitHub Pages ve la IP para servirlas, sin cookies), recordatorio local y copia de seguridad de Android.
- **Correo de contacto** en «Quién»: info@dibulios.com (añadido el 02/12).

## Seguridad de los datos (borrador de respuestas)

Play Console → Política → Contenido de la app → Seguridad de los datos. Basado en lo que hace el código de la app
Android hoy (comprobado en `app/js/stats.js`, `app/js/cloud/`, `app/js/native/`, `RemoteImageClient.java` y todo
`fetch` de `app/js/`):

| Lo que sale del móvil | Adónde | ¿Datos de usuario? |
|---|---|---|
| Imágenes grandes de los cuadros (solo la primera vez) | sfumato.dibulios.com (GitHub Pages) | No: una petición de archivo sin identificadores, sin cookies ni cuerpo |
| Contador de visitas y Web Analytics | — | No sale nada: apagado en la app (`localhost`) |
| Progreso, ajustes | — | Se queda en el móvil (almacenamiento del WebView) |
| Recordatorio diario | — | Notificación local programada en el móvil |
| Compartir (historia, perfil) | La app que elija la persona | Lo envía ella con el menú de Android; la app no recibe nada |

Respuestas:

1. **¿Tu app recoge o comparte alguno de los tipos de datos de usuario obligatorios?** → **No.**
2. Con «No», Play no pregunta por cifrado ni borrado. La ficha mostrará «No se recogen datos» y «No se comparten datos
   con terceros».
3. **Eliminación de cuenta** (pregunta aparte): la app no permite crear cuentas → no aplica.

**Si algún día se enciende la nube en la app** (acceso con Google), hay que cambiar las respuestas antes de publicar esa
versión: Sí recoge → Información personal: correo electrónico, nombre (y foto) · Actividad en la app: progreso del
juego. Finalidad: funcionalidad de la app y gestión de la cuenta. No se comparte. Se cifra en tránsito. Opcional
(se juega sin cuenta). Se puede pedir el borrado (en la app y con un enlace web de borrado, que Play exige).

## Clasificación del contenido (cuestionario IARC, borrador)

Play Console → Política → Contenido de la app → Clasificación del contenido. Correo de contacto: el pendiente de arriba.

- **Categoría:** «Referencia, noticias o educación» (si Play lo trata como juego por las rondas, elegir «Juego» y
  responder lo mismo).
- **Violencia:** **Sí, imágenes estáticas** en obras de arte históricas (martirios, batallas, *Judit decapitando a
  Holofernes*, *Saturno devorando a su hijo*, *El 3 de mayo*), con algo de sangre. No es interactiva, nadie la ejerce
  en la app y no se premia.
- **Desnudos o contenido sexual:** **Sí, desnudos no sexuales** en pintura clásica (Venus, mitologías). Sin contenido
  sexual explícito ni actividad sexual.
- **Lenguaje malsonante:** No. **Sustancias (drogas, alcohol, tabaco):** No (como mucho, una copa de vino en un
  bodegón o un banquete pintado; no se promueve). **Miedo/terror:** No (alguna obra inquietante, como las Pinturas
  negras de Goya, sin intención de asustar).
- **Juegos de azar (apuestas o simulados):** No. **Compras:** No.
- **Interacción entre usuarios** (chat, contenido de otros, ubicación compartida): No. Compartir con el menú de Android
  no es interacción dentro de la app.
- **¿Comparte la ubicación del usuario?** No. **¿Contenido generado por usuarios?** No.

Resultado esperable: PEGI 12 o 16 por los desnudos y la violencia pintada. Es coherente con el público objetivo
(18+, ver `docs/PLAY.md`), y mejor así que quedarse corto: una clasificación falsa puede tumbar la app.

## Otras declaraciones de «Contenido de la app»

- **Anuncios:** no contiene anuncios.
- **Acceso a la app:** todas las funciones están disponibles sin credenciales ni acceso especial.
- **Público objetivo:** 18 años o más. **¿Atrae a niños?** No. (Evita el programa de Familias y sus requisitos.)
- **App de noticias:** no. **App gubernamental:** no. **Funciones financieras:** ninguna. **Salud:** no es app de salud.
- **Permisos:** solo los normales (internet, vibración, avisos, reinicio para reprogramar el recordatorio). Ninguno
  restringido: ni alarma exacta, ni ubicación, ni almacenamiento, ni servicio en primer plano. No hay formularios de
  permisos que rellenar.
- **ID de publicidad:** la app no lo usa (Play preguntará: responder «No»).
