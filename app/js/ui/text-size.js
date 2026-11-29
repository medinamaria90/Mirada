// Tamaño de letra elegido en Ajustes: data-text-size="grande" en <html> (sin atributo, el normal). La escala vive en
// brand.css (--text-scale) y multiplica el tamaño de letra que ya tenga el móvil o el navegador. El selector, aquí.

import { TEXT_SIZES, DEFAULT_TEXT_SIZE, normalizeTextSize } from '../state/schema.js';

const TEXT_SIZE_NAMES = { normal: 'Normal', grande: 'Grande' };
const ATTR = 'data-text-size';

export function applyTextSize(size, doc = document) {
  const t = normalizeTextSize(size);
  const html = doc.documentElement;
  if (t === DEFAULT_TEXT_SIZE) html.removeAttribute(ATTR);
  else html.setAttribute(ATTR, t);
  return t;
}

// Guarda el tamaño en el estado y lo aplica. Devuelve el tamaño normalizado.
export function chooseTextSize(store, size, doc = document) {
  const t = normalizeTextSize(size);
  store.update((st) => ({ ...st, settings: { ...st.settings, textSize: t } }));
  return applyTextSize(t, doc);
}

// Selector de Ajustes: botones segmentados, como los del tema. Cada nombre se ve ya en su tamaño.
export function textSizePicker(current) {
  const t = normalizeTextSize(current);
  const buttons = TEXT_SIZES.map((id) => `<button type="button" class="seg seg-text-${id} ${id === t ? 'is-on' : ''}" data-action="text-size" data-value="${id}" aria-pressed="${id === t}"><span class="seg-num">${TEXT_SIZE_NAMES[id]}</span></button>`).join('');
  return `<div class="setting setting-theme setting-text-size"><span id="text-size-h">Tamaño de letra</span><div class="segs" role="group" aria-labelledby="text-size-h">${buttons}</div></div>`;
}

// Tras pulsar una opción: marca la elegida sin repintar la pantalla.
export function markTextSizePicker(root, size) {
  for (const b of root.querySelectorAll('[data-action="text-size"]')) {
    const on = b.dataset.value === size;
    b.classList.toggle('is-on', on);
    b.setAttribute('aria-pressed', String(on));
  }
}
