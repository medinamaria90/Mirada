// Vibración háptica de la app Android al acertar y al fallar (plugin oficial @capacitor/haptics). Va con los
// efectos: con «Sonidos» apagado en Ajustes, tampoco vibra. En la web no hace nada.

import { callNative, isNative } from './bridge.js';

// Efecto de sonido → llamada háptica. El resto de efectos (toques, medallas…) no vibran.
const HAPTIC_FOR = Object.freeze({
  correct: ['impact', { style: 'LIGHT' }],
  streak: ['notification', { type: 'SUCCESS' }],
  wrong: ['notification', { type: 'ERROR' }],
});

// La llamada háptica para un efecto, o null si no toca (efectos apagados, efecto sin vibración). Pura.
export function hapticFor(name, settings) {
  if (!settings || !settings.sfx) return null;
  return HAPTIC_FOR[name] || null;
}

export function playHaptic(name, settings, native = isNative()) {
  const call = native ? hapticFor(name, settings) : null;
  if (call) callNative('Haptics', ...call).catch(() => { /* sin motor de vibración: el sonido basta */ });
}
