# Sfumato en Google Play

Guía corta de lo que falta para publicar la app Android (`movil/`, Capacitor). El código, los datos y las letras van
dentro del paquete (no es una web envuelta ni una TWA), así que Play cuenta el uso de los testers como uso de una app.

## Lo que ya está

- **APK de prueba** (para instalar a mano): https://github.com/medinamaria90/Mirada/releases/download/android-debug/sfumato-debug.apk
  Se rehace solo en cada push a `main` que toque `app/` o `movil/` (`.github/workflows/android.yml`). Firmado con la
  clave de depuración fija del repo (`movil/android/debug.keystore`, contraseña pública «android»): cada APK nuevo
  instala encima del anterior sin perder el progreso. No vale para Play.
- **AAB firmado para Play**: el mismo flujo, lanzado a mano (Actions → «App Android» → Run workflow) o con una
  etiqueta `android-v*`, construye `sfumato.aab` firmado con la **clave de subida** y lo deja en la release fija
  `android-release`: https://github.com/medinamaria90/Mirada/releases/download/android-release/sfumato.aab
  El `versionCode` es el número de ejecución del flujo, así que cada AAB es mayor que el anterior.

## Firma

- **Pendiente (30/11):** los secretos aún no existen. Desde la sesión de Claude no se pueden crear (el proxy bloquea la
  API de secretos de GitHub Actions). Hay que generar la clave de subida (`keytool -genkeypair -keystore subida.jks
  -alias sfumato -keyalg RSA -keysize 4096 -validity 10000`) y guardar los cuatro secretos en
  https://github.com/medinamaria90/Mirada/settings/secrets/actions (el .jks en base64 en `ANDROID_KEYSTORE_B64`),
  y borrar las copias locales. Hasta entonces, el paso del AAB se salta con un aviso.
- La clave de subida (upload key) vive solo en los secretos del repositorio: `ANDROID_KEYSTORE_B64`,
  `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` y `ANDROID_KEY_PASSWORD`. No hay copia en el repo ni en ningún PC.
- Se usa **Play App Signing**: Google guarda la clave con la que se firma la app que llega a los móviles; nosotros solo
  firmamos lo que subimos. Si la clave de subida se perdiera, se pide un restablecimiento en Play Console
  (Configuración de la app → Integridad de la app → Firma de apps → «Solicitar restablecimiento de clave de subida»), se
  genera una nueva y se cambian los cuatro secretos. La app publicada no se ve afectada.

## Pasos en Play Console

1. **Cuenta de desarrollador** (una vez, 25 USD): https://play.google.com/console/signup — cuenta personal a nombre de
   María, con verificación de identidad. Las cuentas personales nuevas tienen que pasar la prueba cerrada antes de
   poder publicar en producción.
2. **Crear la app**: Play Console → «Crear aplicación». Nombre «Sfumato», idioma español (España), aplicación, gratuita.
   El nombre del paquete queda fijado al subir el primer AAB: `com.dibulios.sfumato`.
3. **Ficha de Play Store** (Crecimiento → Ficha de Play Store): descripción breve (80 caracteres) y completa, icono de
   512 × 512 (`app/icons/icon-512.png`), gráfico de funciones de 1024 × 500 y al menos 2 capturas de móvil.
4. **Contenido de la app** (Política → Contenido de la app):
   - Política de privacidad: https://sfumato.dibulios.com/privacidad.html
   - Seguridad de los datos: en esta fase la app no recoge ni comparte datos (el progreso se queda en el móvil; sin
     cuenta, sin nube, sin anuncios). Las imágenes se piden a sfumato.dibulios.com sin datos personales.
   - Anuncios: no. Acceso a la app: sin restricciones. Público objetivo: adultos (18+), para no entrar en el programa
     de familias. Clasificación de contenido: cuestionario de IARC (arte, sin violencia; hay desnudos artísticos:
     responder con sinceridad).
5. **Prueba cerrada** (Probar y publicar → Pruebas → Prueba cerrada): crear un canal, una lista de testers por correo
   (cuentas de Google) y subir el AAB. Requisito de las cuentas personales nuevas: **al menos 12 testers que sigan
   apuntados 14 días seguidos**. Los testers aceptan la invitación con el enlace que da Play Console e instalan la app
   desde Play (no el APK de prueba: ese no cuenta).
6. **Subir el AAB**: en el canal de la prueba, «Crear versión» → subir `sfumato.aab` de la release `android-release`
   → notas de la versión → revisar y publicar en el canal. Las siguientes versiones, igual (cada AAB lleva un
   `versionCode` mayor).
7. **Producción**: tras los 14 días, Play Console habilita «Solicitar acceso a producción» (preguntas sobre la prueba).
   Con el visto bueno, se promociona la versión al canal de producción.
