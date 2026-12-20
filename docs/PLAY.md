# Sfumato en Google Play

Guía corta de lo que falta para publicar la app Android (`movil/`, Capacitor). El código, los datos y las letras van
dentro del paquete (no es una web envuelta ni una TWA), así que Play cuenta el uso de los testers como uso de una app.

## Estado (02/12/2026)

- **App creada en Play Console** (cuenta personal de María, es-ES, gratuita):
  https://play.google.com/console/u/0/developers/8701852721944328292/app/4972434969075739484/app-dashboard
  Identificador `com.dibulios.sfumato` (fijo para siempre). Play App Signing activado.
- **Ficha** completa con `docs/play/ficha.md` y `docs/play/graficos/`: textos, icono, gráfico de funciones, 7 capturas,
  categoría Educación, correo de contacto info@dibulios.com (reenvío gratis de Cloudflare Email Routing al Gmail de
  María), web https://sfumato.dibulios.com y privacidad https://sfumato.dibulios.com/privacidad.html.
- **Contenido de la app**: acceso, anuncios (ninguno), público objetivo, seguridad de los datos y declaraciones hechos.
  Clasificación de contenido (IARC): PEGI 3 en Europa (ESRB 13+, USK 12+, 3+ en el resto); se declaró con honestidad
  lo que se ve en los cuadros (violencia histórica, desnudos no eróticos, alcohol y tabaco, poco frecuentes) y que la
  app es educativa. Se puede rehacer cuando se quiera.
- **Llave de subida** generada en el PC de María (PKCS12, alias `sfumato`); los cuatro secretos se guardaron con `gh
  secret set` leyendo archivos locales, sin que nadie escribiera la clave. La llave y su LEEME (con la contraseña) están en
  el PC de María, en `Documentos\claves\sfumato\`, fuera de cualquier repo. Huella SHA-256 de la llave de subida:
  `DC:54:D1:F9:BE:B3:20:C9:79:0E:69:4C:30:A5:52:D0:8E:2A:A9:1F:FF:9F:8C:A6:34:D0:48:F9:C4:F3:36:90`.
- **Prueba cerrada**: canal creado en 178 países con el grupo de Google `testers-community@googlegroups.com` (testers
  de Testers Community, plan Starter) y versión 21 (1.0.21) con sus notas. **Enviada a revisión de Google el
  02/12/2026** (suele tardar hasta 7 días). Alta en Testers Community hecha el mismo día (crédito gastado). Enlace para apuntarse:
  https://play.google.com/apps/testing/com.dibulios.sfumato
- **12/12/2026**: versión 38 (1.0.38) publicada en la prueba cerrada: estadísticas de la app separadas de la web, aviso
  de versión nueva con botón «Actualizar» (Google Play In-App Updates, `AppUpdatePlugin.java`; sale a partir de la
  siguiente versión), músicas sin solaparse, temas de época alternos y dos opciones en el resultado. Para subir un AAB
  desde Chrome se sirvió un momento en `app/play/` de la web y se quitó después (con él, `app/` pasa de 80 MB y falla la
  APK de prueba).
- **14/12/2026**: versión 42 (1.0.42) enviada a revisión en la prueba cerrada, por el informe de Testers Community:
  «atrás» en la portada pide un segundo toque, enlace «Valorar Sfumato en Google Play» en Ajustes y el arreglo de la
  música en segundo plano (no entró en la 1.0.38). Antes de construir un AAB, comprobar que no queda nada fusionado
  después.
- **14/12/2026**: ficha nueva guardada (sin enviar aún): capturas rotuladas (`docs/play/graficos/rotuladas/`, con
  `node tools/play_rotulos.mjs`) y un párrafo más en la descripción. Se envía a revisión cuando Google apruebe la 1.0.42
  (enviarla antes reinicia esa revisión).
- **17/12/2026**: solicitud de acceso a producción enviada (Play daba los tres requisitos por cumplidos). Respuestas
  reales, en lenguaje sencillo: proveedor de pruebas de pago sin nombrarlo, gente del entorno de María, y los cambios de
  la 1.0.38 y la 1.0.42. Google contesta en unos 7 días. Si la rechaza, Testers Community devuelve los 25 € o da 14 días
  más reenviándoles el correo del rechazo en 14 días (support@testerscommunity.com).
- **20/12/2026**: Google concede el acceso a producción. Versión de producción con la 1.0.49 (código 49), en todos los
  países (los 177 de la prueba y el resto del mundo), lanzamiento completo, enviada a revisión ese mismo día. La
  publicación gestionada está desactivada: Google la aprobó en minutos y quedó **publicada en Google Play el 20/12 a las
  22:20** (178 países, 100 %). Notas de la versión: «El recordatorio de la racha ya se activa sin problemas en Ajustes.
  También hemos pulido la música, el camino principal y pequeños detalles.»

## Lo que ya está

- **APK de prueba** (para instalar a mano): https://github.com/medinamaria90/Mirada/releases/download/android-debug/sfumato-debug.apk
  Se rehace solo en cada push a `main` que toque `app/` o `movil/` (`.github/workflows/android.yml`). Firmado con la
  clave de depuración fija del repo (`movil/android/debug.keystore`, contraseña pública «android»): cada APK nuevo
  instala encima del anterior sin perder el progreso. No vale para Play.
- **AAB firmado para Play**: el mismo flujo, lanzado a mano (Actions → «App Android» → Run workflow) o con una
  etiqueta `android-v*`, construye `sfumato.aab` firmado con la **clave de subida** y lo deja en la release fija
  `android-release`: https://github.com/medinamaria90/Mirada/releases/download/android-release/sfumato.aab
  El `versionCode` es el número de ejecución del flujo, así que cada AAB es mayor que el anterior.

## Versión de tienda (repasado el 02/12/2026)

- **Formato:** AAB firmado con la clave de subida (Play no admite APK nuevos). Probado en local con una clave de usar y
  tirar: `bundleRelease` construye y firma bien. El flujo comprueba que el AAB no va sin firmar ni con la clave de
  depuración y deja en el resumen de la ejecución la **huella SHA-256 de la clave de subida** (la misma que enseña Play
  Console en Integridad de la app).
- **versionCode** = número de ejecución del flujo «App Android» (crece siempre, también entre APK de prueba y AAB);
  **versionName** = `1.0.<versionCode>`. Ojo: si se renombra o se vuelve a crear `android.yml`, el número empieza de
  cero y Play rechazaría el AAB; en ese caso hay que sumar un desfase en `movil/android/app/build.gradle`.
- **targetSdk 36** (Android 16): lo que Play exige a apps nuevas y actualizaciones desde el 31/08/2026
  (https://developer.android.com/google/play/requirements/target-sdk). minSdk 24.
- **Permisos** (manifiesto final): internet, vibración, avisos (`POST_NOTIFICATIONS`, se pide solo al encender el
  recordatorio), `RECEIVE_BOOT_COMPLETED` y `WAKE_LOCK` (para reprogramar el recordatorio tras reiniciar). Todos
  normales. La alarma exacta se quita a propósito (es restringida en Play). Sin ID de publicidad.
- **appId `com.dibulios.sfumato`: queda fijado para siempre en la primera subida a Play.** Después no se puede cambiar
  (sería otra app, con otra ficha y sin sus testers ni valoraciones). El dominio de la web, el correo y la URL de
  privacidad sí se pueden cambiar cuando se quiera; el appId no tiene por qué coincidir con el dominio. Si se quiere
  otro, decidirlo **antes** del paso 6 de abajo.

## Firma

- La clave de subida (upload key) vive solo en los secretos del repositorio: `ANDROID_KEYSTORE_B64`,
  `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` y `ANDROID_KEY_PASSWORD` (creados el 02/12/2026). No hay copia en el
  repo. Método preferido para crearlos o cambiarlos: `gh secret set NOMBRE < archivo` desde el PC de María, leyendo de
  archivos locales (el proxy de las sesiones en la nube bloquea la API de secretos).
- Se usa **Play App Signing**: Google guarda la clave con la que se firma la app que llega a los móviles; nosotros solo
  firmamos lo que subimos. Si la clave de subida se perdiera, se pide un restablecimiento en Play Console
  (Configuración de la app → Integridad de la app → Firma de apps → «Solicitar restablecimiento de clave de subida»), se
  genera una nueva y se cambian los cuatro secretos. La app publicada no se ve afectada.
- **Por qué con Cloud Shell y no con un flujo de GitHub que genere la llave:** el repositorio es público, así que los
  artefactos de Actions los puede bajar cualquiera con cuenta de GitHub y los parámetros de un flujo salen en los
  registros; un flujo tampoco puede guardar secretos sin un token personal. Cloud Shell es una terminal de Google en el
  navegador, ya trae `keytool` y la llave no pasa por el chat, por GitHub ni por el ordenador de María.

### Otra forma de generar la llave (Cloud Shell; no se usó)

1. Abrir Cloud Shell con la cuenta de Google de María: https://shell.cloud.google.com/?show=terminal
   (si pregunta, «Autorizar»; no hace falta proyecto ni tarjeta).
2. Pegar este bloque en la terminal y pulsar Intro. Crea la llave con una contraseña al azar y prepara los valores:

   ```bash
   mkdir -p ~/sfumato-llave && cd ~/sfumato-llave && umask 077
   pass=$(openssl rand -base64 24 | tr -d '/+=' | cut -c1-24)
   keytool -genkeypair -keystore subida.jks -storetype PKCS12 -alias sfumato -keyalg RSA -keysize 4096 \
     -validity 10000 -storepass "$pass" -keypass "$pass" -dname "CN=Sfumato, C=ES"
   base64 -w0 subida.jks > ANDROID_KEYSTORE_B64.txt
   printf '%s' "$pass" > ANDROID_KEYSTORE_PASSWORD.txt
   cloudshell edit ANDROID_KEYSTORE_B64.txt ANDROID_KEYSTORE_PASSWORD.txt
   ```

   Se abre el editor con los dos archivos.
3. Abrir la página de secretos del repositorio en otra pestaña:
   https://github.com/medinamaria90/Mirada/settings/secrets/actions/new y crear los cuatro, uno a uno
   («New repository secret» → nombre → valor → «Add secret»):
   - `ANDROID_KEYSTORE_B64`: todo el contenido de `ANDROID_KEYSTORE_B64.txt` (en el editor: Ctrl+A, Ctrl+C).
   - `ANDROID_KEYSTORE_PASSWORD`: el contenido de `ANDROID_KEYSTORE_PASSWORD.txt`.
   - `ANDROID_KEY_PASSWORD`: el mismo valor que el anterior (en PKCS12 son la misma).
   - `ANDROID_KEY_ALIAS`: `sfumato`
4. Comprobar que salen los cuatro en https://github.com/medinamaria90/Mirada/settings/secrets/actions y borrar la llave
   de Cloud Shell: `cd ~ && rm -rf ~/sfumato-llave && history -c`.

### Lanzar la build

1. https://github.com/medinamaria90/Mirada/actions/workflows/android.yml → «Run workflow» → rama `main` → «Run
   workflow». (También vale crear una etiqueta `android-v1.0.N`.)
2. A los ~10 minutos, en el resumen de la ejecución sale «AAB para Play» con su versionCode y la huella de la clave.
   Si sale «Sin los secretos de firma», falta alguno o tiene otro nombre.
3. El AAB queda en https://github.com/medinamaria90/Mirada/releases/download/android-release/sfumato.aab

## Pasos en Play Console

1. **Cuenta de desarrollador** (una vez, 25 USD): https://play.google.com/console/signup — cuenta personal a nombre de
   María, con verificación de identidad. Las cuentas personales nuevas tienen que pasar la prueba cerrada antes de
   poder publicar en producción.
2. **Crear la app**: https://play.google.com/console → «Crear aplicación». Nombre «Sfumato: aprende a mirar arte»,
   idioma predeterminado español (España), aplicación, gratuita (lo de «gratuita» ya no se puede cambiar a de pago).
   El nombre del paquete queda fijado **para siempre** al subir el primer AAB: `com.dibulios.sfumato`.
3. **Ficha de Play Store** (Crecimiento → Presencia en Play Store → Ficha de Play Store principal): textos de
   `docs/play/ficha.md`; icono `docs/play/graficos/icono-512.png`; gráfico de funciones
   `docs/play/graficos/destacada-1024x500.png`; capturas de teléfono `docs/play/graficos/captura-1…7-*.png` en ese orden
   (se rehacen con `node tools/play_graficos.mjs`, instrucciones dentro). Categoría y etiquetas, también en la ficha.
4. **Contenido de la app** (Política → Contenido de la app): respuestas de Seguridad de los datos, clasificación de
   contenido (IARC), anuncios, acceso, público objetivo (18+) y el resto, en `docs/play/ficha.md`. Política de
   privacidad: https://sfumato.dibulios.com/privacidad.html (antes, añadir en ella el correo de contacto cuando esté
   decidido).
5. **Prueba cerrada** (Probar y publicar → Pruebas → Prueba cerrada): crear un canal, una lista de testers por correo
   (cuentas de Google) y subir el AAB. Requisito de las cuentas personales nuevas: **al menos 12 testers que sigan
   apuntados 14 días seguidos**. Los testers aceptan la invitación con el enlace que da Play Console e instalan la app
   desde Play (no el APK de prueba: ese no cuenta).
6. **Subir el AAB**: en el canal de la prueba, «Crear versión» → subir `sfumato.aab` de la release `android-release`
   → notas de la versión → revisar y publicar en el canal. Las siguientes versiones, igual (cada AAB lleva un
   `versionCode` mayor).
7. **Producción**: tras los 14 días, Play Console habilita «Solicitar acceso a producción» (preguntas sobre la prueba).
   Con el visto bueno, se promociona la versión al canal de producción.
