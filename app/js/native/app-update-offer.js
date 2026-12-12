// Cuándo y cómo se ofrece una versión nueva de la app (sin DOM, para poder probarlo). La pantalla, en app-update.js.

export const UPDATE_TEXT = 'Hay una versión nueva de Sfumato';
export const UPDATE_ACTION = 'Actualizar';
export const UPDATE_CLOSE = 'Ahora no';

// Se ofrece si Play dice que hay versión nueva y no se ha cerrado el aviso en esta sesión.
export function shouldOffer(res, dismissed) {
  return Boolean(res?.available) && !dismissed;
}

export function updateBannerHtml() {
  return `<p class="upd-text">${UPDATE_TEXT}</p>`
    + `<button type="button" class="btn btn-primary upd-go">${UPDATE_ACTION}</button>`
    + `<button type="button" class="btn btn-ghost upd-close">${UPDATE_CLOSE}</button>`;
}
