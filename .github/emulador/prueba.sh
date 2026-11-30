#!/usr/bin/env bash
# Prueba el APK en el emulador ya arrancado: instala, abre, comprueba que sigue vivo y guarda logcat y capturas.
# Uso: bash .github/emulador/prueba.sh <apk> <carpeta de salida>
set -u
APK="$1"
OUT="$2"
PKG=com.dibulios.sfumato
WAIT_S=20
mkdir -p "$OUT"

shot() { adb exec-out screencap -p > "$OUT/$1.png"; }
alive() { [ -n "$(adb shell pidof "$PKG" | tr -d '\r')" ]; }

adb logcat -c
adb install -r "$APK" || exit 1
adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null
sleep "$WAIT_S"
shot arranque
status=0
if alive; then echo "La app sigue abierta tras ${WAIT_S} s"; else echo "::error::La app se ha cerrado"; status=1; fi

if [ "$status" = 0 ] && [ -f .github/emulador/recorrido.mjs ]; then
  pid=$(adb shell pidof "$PKG" | tr -d '\r')
  adb forward tcp:9222 "localabstract:webview_devtools_remote_${pid}"
  node .github/emulador/recorrido.mjs "$OUT" || status=1
  # Reinicio: se cierra y se vuelve a abrir; el progreso tiene que seguir ahí.
  adb shell am force-stop "$PKG"
  adb shell monkey -p "$PKG" -c android.intent.category.LAUNCHER 1 > /dev/null
  sleep "$WAIT_S"
  shot reinicio
  if alive; then
    pid=$(adb shell pidof "$PKG" | tr -d '\r')
    adb forward --remove-all
    adb forward tcp:9222 "localabstract:webview_devtools_remote_${pid}"
    node .github/emulador/recorrido.mjs "$OUT" reinicio || status=1
  else
    echo "::error::La app se ha cerrado tras reiniciar"; status=1
  fi
fi

adb logcat -d > "$OUT/logcat.txt"
adb logcat -d -b crash > "$OUT/crash.txt"
grep -n -A40 "FATAL EXCEPTION" "$OUT/logcat.txt" | head -80
cat "$OUT/crash.txt" | head -80
exit "$status"
