// Ficha de una época (`#ficha-epoca-<movimiento>`), con la estructura de la del pintor: portada, nombre, siglos, dónde y su
// frase; el botón principal («Repasar el Renacimiento» o «Volver al camino»); los círculos de sus tarjetas («Conocer…», las
// cinco oficiales de la presentación, y «Ampliar…», todas las demás, que así no se pierden), que se ven como historias; un
// artículo corto en cinco bloques, cada uno con un cuadro que se abre en grande; y la fila de sus pintores (los conocidos, a su
// ficha; los demás, con candado). Sale de su presentación («Más sobre…»), del medallón de una época ya abierta, de la
// Colección y del cartel de las ramas con época propia. Lo que queda por delante, cerrado: se va a la presentación o al camino.

import { esc, accentStyle, focusHeading, announce } from '../dom.js';
import { icons } from '../icons.js';
import { bottomNav } from '../shell.js';
import { artFrame, tinySrc, smallSrc, mediumSrc } from '../art.js';
import { avatarHtml } from '../avatar.js';
import { loadCss } from '../lazy-css.js';
import { observeDeferred } from '../lazy-img.js';
import { playEra } from '../audio-bridge.js';
import { backButton } from './artist-page.js';
import { loadEra } from './era-cards.js';
import { storySeen, markStorySeen } from '../../state/stories-seen.js';
import { focusOf } from '../../engine/framing.js';
import { regionOf } from '../../engine/stories.js';
import { avatarCrop } from '../../engine/painters.js';
import { whereToMeet } from '../../engine/collection-shelves.js';
import { splitCards, eraPageOpen, eraPageAction, eraPainters, eraShortName } from '../../engine/era-page.js';

const CIRCLES = [
  { key: 'conocer', verb: 'Conocer', set: 'official' },
  { key: 'ampliar', verb: 'Ampliar', set: 'more' },
];
const BACK_LABEL = 'Volver';
const seenKey = (movementId, key) => `epoca:${movementId}:${key}`;

// Círculo de una tanda de tarjetas: la portada es el cuadro de su primera tarjeta, centrado en su detalle o en su foco.
function circleHtml(index, c, cards, label, seen) {
  const card = cards[0];
  const work = index.artwork(card.artwork);
  const part = regionOf(card.region);
  const f = part ? [(part.x0 + part.x1) / 2, (part.y0 + part.y1) / 2] : focusOf(work) || [0.5, 0.4];
  const img = work ? `<img src="${esc(tinySrc(work))}" alt="" decoding="async" style="object-position:${Math.round(f[0] * 100)}% ${Math.round(f[1] * 100)}%">` : '';
  const text = `${c.verb} ${label}`;
  return `<li><button type="button" class="hl ep-hl ${seen ? 'is-done' : 'is-next'}" data-ep="story" data-set="${c.key}" aria-label="${esc(`${text}: ${cards.length} tarjetas`)}">
    <span class="hl-c">${img}${seen ? '' : `<span class="hl-play">${icons.play(12)}</span>`}</span><span class="hl-t">${esc(text)}</span></button></li>`;
}

function heroHtml(ctx, movement, ficha, sets, action, label) {
  const work = ctx.index.artwork(sets.official[0]?.artwork);
  const pos = work ? avatarCrop(work) : null;
  const cover = work ? `<img src="${esc(mediumSrc(work))}" srcset="${esc(smallSrc(work))} 320w, ${esc(mediumSrc(work))} 800w, ${esc(work.img)} 1200w" sizes="(min-width: 720px) 720px, 100vw" alt="" style="object-position:${pos.x}% ${pos.y}%" decoding="async" fetchpriority="high">` : '';
  const seen = (key) => storySeen(seenKey(movement.id, key)) || (key === 'conocer' && Boolean(ctx.store.get().progress.intros?.[movement.id]));
  const circles = CIRCLES.filter((c) => sets[c.set].length).map((c) => circleHtml(ctx.index, c, sets[c.set], label, seen(c.key))).join('');
  return `<header class="ap-hero ep-hero">
    <div class="ap-cover">${cover}</div>
    ${backButton()}
    <div class="ep-id">
      <p class="ep-kicker">Época</p>
      <h1 class="ap-name" id="ep-name">${esc(movement.name)}</h1>
      <p class="ap-meta ep-meta"><span>${esc(movement.period || '')}</span>${ficha?.donde ? `<span>${esc(ficha.donde)}</span>` : ''}</p>
    </div>
    <p class="ap-why">${esc(movement.blurb || '')}</p>
    <div class="ap-actions"><button type="button" class="btn btn-primary" data-ep="go" data-to="${esc(action.to)}">${esc(action.label)}</button></div>
    ${circles ? `<ul class="hl-row ep-row" aria-label="Sus tarjetas">${circles}</ul>` : ''}
  </header>`;
}

// Un bloque del artículo: título, primer párrafo, su cuadro (se abre en grande) y el resto.
function blockHtml(ctx, movementId, b, i) {
  const work = ctx.index.artwork(b.artwork);
  const who = work ? ctx.index.artist(work.artistId) : null;
  const [first, ...rest] = String(b.texto || '').split(/\n\s*\n/).filter(Boolean);
  const figure = work ? `<figure class="ep-fig">${artFrame(work, { alt: '', cls: 'ep-art', label: work.title, small: true, defer: true, zoom: { group: `ep-${movementId}`, label: `Ver en grande: ${work.title}` } })}
      <figcaption>${esc(work.title)}${who ? ` · ${esc(who.short || who.name)}` : ''}</figcaption></figure>` : '';
  const p = (t) => `<p>${esc(t)}</p>`;
  return `<section class="ep-block" aria-labelledby="ep-b${i}"><h2 class="ap-h" id="ep-b${i}">${esc(b.titulo)}</h2>
    ${first ? p(first) : ''}${figure}${rest.map(p).join('')}</section>`;
}

function articleHtml(ctx, movementId, ficha) {
  const blocks = (ficha?.bloques || []).filter((b) => b && b.titulo && b.texto);
  if (!blocks.length) return '';
  return `<div class="ap-section ep-article">${blocks.map((b, i) => blockHtml(ctx, movementId, b, i)).join('')}</div>`;
}

// Sus pintores: retrato y nombre; los conocidos llevan a su ficha, los que esperan dicen dónde se conocen.
function paintersHtml(ctx, painters) {
  if (!painters.length) return '';
  const known = painters.filter((p) => p.state !== 'locked').length;
  const item = ({ artist, state, cover }) => {
    const name = esc(artist.short || artist.name);
    if (state === 'locked') {
      return `<li><button type="button" class="ep-painter is-locked" data-ep="locked" data-id="${esc(artist.id)}" aria-label="${esc(`${artist.name}, por descubrir`)}">
        <span class="ep-face">${avatarHtml(artist, null, 'ep-av')}<span class="ep-lock" aria-hidden="true">${icons.lock(14)}</span></span><span class="ep-pname">${name}</span></button></li>`;
    }
    const face = cover ? { work: cover, ...avatarCrop(cover) } : null;
    return `<li><button type="button" class="ep-painter" data-ep="artist" data-id="${esc(artist.id)}" aria-label="${esc(`${artist.name}: ver su ficha`)}">
      <span class="ep-face">${avatarHtml(artist, face, 'ep-av')}</span><span class="ep-pname">${name}</span></button></li>`;
  };
  return `<section class="ap-section ep-painters" aria-labelledby="ep-p-h"><h2 class="ap-h" id="ep-p-h">Sus pintores <span class="ap-count">${known} de ${painters.length}</span></h2>
    <ul class="ep-prow">${painters.map(item).join('')}</ul><p class="ep-note" hidden></p></section>`;
}

// Las tarjetas de un círculo, como una historia. Al final de «Conocer…», «Ampliar… ›» sigue con las demás.
async function playSet(ctx, movement, sets, key, label, root) {
  const [{ runStory, STORY_END }] = await Promise.all([import('../story-core.js'), loadCss('css/historias.css')]);
  const c = CIRCLES.find((x) => x.key === key);
  const cards = sets[c.set].map((k) => ({ text: k.text, artwork: k.artwork, kicker: k.kicker, region: k.region, whole: true }));
  const next = key === 'conocer' && sets.more.length ? 'ampliar' : '';
  markStorySeen(seenKey(movement.id, key));
  const btn = root.querySelector(`[data-set="${key}"]`);
  btn?.classList.replace('is-next', 'is-done');
  btn?.querySelector('.hl-play')?.remove();
  const { ended } = await runStory(ctx, {
    cards,
    name: movement.name,
    label: `${c.verb} ${label}`,
    accent: movement.accent,
    onPlay: () => {},
    playLabel: BACK_LABEL,
    onMore: next ? () => {} : false,
    moreLabel: next ? `Ampliar ${label} ›` : undefined,
    whoHtml: `<span class="story-who"><span class="story-who-text"><span class="story-name">${esc(movement.name)}</span><span class="story-title">${esc(movement.period || '')}</span></span></span>`,
  });
  if (ended === STORY_END.MORE && next) return playSet(ctx, movement, sets, next, label, root);
  return ended;
}

function goBack(ctx) {
  if (ctx.prevRoute()) history.back();
  else ctx.go('inicio', { replace: true });
}

function wire(ctx, el, movement, sets, label) {
  const note = el.querySelector('.ep-note');
  el.querySelector('.ap-back').addEventListener('click', () => { ctx.audio.sfx('tap'); goBack(ctx); });
  el.addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-ep]');
    if (!b) return;
    ctx.audio.sfx('tap');
    const what = b.dataset.ep;
    if (what === 'go') ctx.go(b.dataset.to);
    else if (what === 'artist') ctx.go(`pintor-${b.dataset.id}`);
    else if (what === 'story') playSet(ctx, movement, sets, b.dataset.set, label, el).catch((err) => console.error(err));
    else if (what === 'locked' && note) {
      const where = whereToMeet(ctx.index, ctx.index.artist(b.dataset.id));
      const text = `Aún no lo conoces: llegará ${where.kind === 'branch' ? `en la rama ${where.name}` : 'más adelante en el camino'}.`;
      note.textContent = text;
      note.hidden = false;
      announce(text);
    }
  });
}

export async function renderEraPage(ctx, el, movementId) {
  const { index } = ctx;
  const movement = index.movement(movementId);
  const progress = ctx.store.get().progress;
  // Cerrada (aún por delante): a su presentación si es del camino; si no, al camino.
  if (!movement || !eraPageOpen(progress, index, movementId)) {
    const visible = movement && index.visibleMovements.includes(movement);
    return ctx.go(visible ? `movimiento-${movementId}` : 'inicio', { replace: true });
  }
  const [{ cards, ficha }] = await Promise.all([loadEra(movementId), loadCss('css/ficha.css'), loadCss('css/niveles.css'), loadCss('css/epoca-ficha.css')]);
  if (!el.isConnected) return undefined;
  const sets = splitCards(cards);
  const label = eraShortName(index, movementId, ficha);
  const action = eraPageAction(progress, index, movementId);
  el.innerHTML = `<div class="page page-artist page-era"><main class="content ap ap-page" id="main" style="${accentStyle(movement.accent)}">
    ${heroHtml(ctx, movement, ficha, sets, action, label)}
    ${articleHtml(ctx, movementId, ficha)}
    ${paintersHtml(ctx, eraPainters(progress, index, movementId))}
  </main>${bottomNav('home')}</div>`;
  playEra(movement.era);
  observeDeferred(el);
  wire(ctx, el, movement, sets, label);
  focusHeading(el);
  return undefined;
}
