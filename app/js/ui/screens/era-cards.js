// Tarjetas de una época (data/epocas/<movimiento>.json): en la presentación de la época se desliza a la derecha
// para ver la época en sus cinco tarjetas «oficiales» (las que dan la visión global); la última lleva «Más sobre…», que abre
// la ficha de la época (screens/era-page.js), donde están todas (ocho, o nueve con una extra). Cada tarjeta, un cuadro de la
// época (se abre en grande). Su fuente queda en los datos y se ve en «Fuentes y créditos». Sin tarjetas, la presentación
// queda como estaba. Arriba, «Compartir» manda el enlace a la época en tarjetas (h/epoca-<id>.html, ui/story-share.js).

import { esc, $, $$ } from '../dom.js';
import { icons } from '../icons.js';
import { artFrame } from '../art.js';
import { loadCss } from '../lazy-css.js';
import { eraUrl, shareLink, NOTES } from '../story-share.js';
import { cardFrame } from '../../engine/framing.js';
import { regionOf } from '../../engine/stories.js';
import { splitCards } from '../../engine/era-page.js';

const cache = new Map();

// Tarjetas válidas de unos datos, o null si no lo son (el archivo no es de esta época o no trae tarjetas).
export function cardsOf(data, movementId) {
  if (!data || data.movementId !== movementId || !Array.isArray(data.cards)) return null;
  const cards = data.cards.filter((c) => c && typeof c.kicker === 'string' && typeof c.text === 'string');
  return cards.length ? cards : null;
}

// Datos de una época ({ cards, ficha }; cards: [] si no tiene): sus tarjetas y el artículo de su ficha (screens/era-page.js).
// También los usa «Fuentes y créditos» para listar sus fuentes. Solo se recuerda lo que llega bien: un fallo (sin red, un
// 404 o una respuesta a medias durante un despliegue) no deja la época sin tarjetas el resto de la sesión, que en la app
// instalada puede durar días; se reintenta la próxima vez.
export function loadEra(movementId) {
  if (!cache.has(movementId)) {
    const pending = fetch(new URL(`../../../data/epocas/${movementId}.json`, import.meta.url), { cache: 'no-cache' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        const cards = cardsOf(data, movementId);
        if (!cards) throw new Error('sin tarjetas');
        return { cards, ficha: data.ficha && typeof data.ficha === 'object' ? data.ficha : null };
      })
      .catch((err) => {
        console.warn(`Tarjetas de ${movementId} no disponibles:`, err.message);
        cache.delete(movementId);
        return { cards: [], ficha: null };
      });
    cache.set(movementId, pending);
  }
  return cache.get(movementId);
}

// Tarjetas de una época ([] si no tiene).
export const loadCards = (movementId) => loadEra(movementId).then((era) => era.cards);

// Caja del cuadro de una tarjeta: la proporción de la obra entera (o de su `region`, si la tarjeta enseña un detalle a
// propósito), para que nada se recorte y el hueco quede reservado antes de que llegue la imagen.
function artBoxAttrs(w, card) {
  const { ratio, box } = cardFrame(w, regionOf(card.region));
  const place = box ? `;--rl:${box.left}%;--rt:${box.top}%;--rw:${box.width}%;--rh:${box.height}%` : '';
  return `class="era-card-art${box ? ' is-region' : ''}" style="--card-ar:${ratio.toFixed(4)}${place}"`;
}

export function cardHtml(index, card, n, total) {
  const w = index.artwork(card.artwork);
  const who = w ? index.artist(w.artistId) : null;
  return `<section class="era-slide era-card" role="group" aria-roledescription="tarjeta" aria-label="${n} de ${total}: ${esc(card.kicker)}">
    ${w ? `<div ${artBoxAttrs(w, card)}>${artFrame(w, { alt: '', cls: 'era-art', label: w.title, zoom: { group: 'era-cards', label: `Ver en grande: ${w.title}` } })}</div>
      <p class="era-card-work">${esc(w.title)}${who ? ` · ${esc(who.short || who.name)}` : ''}</p>` : ''}
    <p class="era-chip">${esc(card.kicker)}</p>
    <p class="era-text">${esc(card.text)}</p>
  </section>`;
}

// Tarjetas listas para montar: las cinco oficiales y su hoja de estilo (el resto se lee en la ficha de la época). La
// presentación espera a ambas antes de pintarse, para salir ya en su forma final (montar el carrusel sobre una portada ya
// pintada la hacía saltar).
export async function prepareEraCards(movementId) {
  const [cards] = await Promise.all([loadCards(movementId), loadCss('css/epocas.css')]);
  return splitCards(cards).official;
}

// «Más sobre el Renacimiento ›»: el enlace a la ficha de la época, en la última tarjeta. label: su nombre corto con artículo.
export const aboutHtml = (label) => `<button type="button" class="era-about" data-era-about>Más sobre ${esc(label)}${icons.next(16)}</button>`;

// root: el .welcome de la presentación. La portada (cuadros, título, frase) pasa a ser la primera diapositiva. Se llama
// antes de que la pantalla se pinte (sin salto); si llega tarde (red muy lenta), late la monta con un fundido suave.
// about: { label, go() } pone en la última tarjeta «Más sobre <label> ›», que abre la ficha de la época (go).
export function mountEraCards(ctx, root, movementId, cards, { late = false, about = null } = {}) {
  const body = $('.welcome-body', root);
  if (!cards.length || !body || !root.isConnected || $('.era-track', root)) return;
  const enter = $('[data-action="enter"]', body);
  const cover = [...body.children].filter((c) => c !== enter);
  // Mover la portada al carrusel le quita el foco (el título lo tiene al abrir): se le devuelve, y Enter sigue entrando.
  const focused = root.contains(document.activeElement) ? document.activeElement : null;
  const total = cards.length + 1;
  const track = document.createElement('div');
  track.className = 'era-track';
  track.setAttribute('tabindex', '0');
  track.setAttribute('aria-roledescription', 'carrusel');
  track.setAttribute('aria-label', 'La época en tarjetas');
  const first = document.createElement('section');
  first.className = 'era-slide era-cover';
  first.setAttribute('role', 'group');
  first.setAttribute('aria-label', `1 de ${total}`);
  first.append(...cover);
  first.insertAdjacentHTML('beforeend', `<button type="button" class="era-more" data-era="next">Descubre la época${icons.next(16)}</button>`);
  track.append(first);
  track.insertAdjacentHTML('beforeend', cards.map((c, i) => cardHtml(ctx.index, c, i + 2, total)).join(''));
  if (about) {
    track.lastElementChild.insertAdjacentHTML('beforeend', aboutHtml(about.label));
    $('[data-era-about]', track).addEventListener('click', () => { ctx.audio.sfx('tap'); about.go(); });
  }
  body.prepend(track);
  wireCards(ctx, body, track, total);
  root.classList.add('has-era-cards');
  if (late) root.classList.add('era-late');
  if (focused && !focused.contains(document.activeElement)) focused.focus({ preventScroll: true });
  root.insertAdjacentHTML('beforeend', `<button type="button" class="icon-btn era-share" aria-label="Compartir">${icons.share(20)}</button>`);
  $('.era-share', root).addEventListener('click', async () => {
    ctx.audio.sfx('tap');
    const note = NOTES[await shareLink({ url: eraUrl(movementId), title: ctx.index.movement(movementId)?.name || '' })];
    if (note) ctx.toast(note);
  });
}

// Puntos y paso de tarjeta: uno por diapositiva (el actual, alargado), solo como indicador (nueve botones no caben con
// toque de --hit; se pasa deslizando, con las flechas en el carrusel o con «Descubre…», que lleva a la segunda). scope:
// donde van los puntos (tras el carrusel) y se escuchan los toques.
export function wireCards(ctx, scope, track, total) {
  const dots = `<div class="era-dots" aria-hidden="true">${Array.from({ length: total }, () => '<span class="era-dot"><span></span></span>').join('')}</div>`;
  track.insertAdjacentHTML('afterend', dots);
  const slides = $$('.era-slide', track);
  const go = (i) => slides[Math.max(0, Math.min(total - 1, i))].scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
  const sync = () => {
    const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    $$('.era-dot', scope).forEach((d, k) => d.classList.toggle('is-now', k === i));
  };
  sync();
  track.addEventListener('scroll', () => requestAnimationFrame(sync), { passive: true });
  scope.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-era]');
    if (!b) return;
    ctx.audio.sfx('tap');
    go(1);
  });
}
