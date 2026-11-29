// HTML del panel de estadísticas del Superusuario (su-stats.js lo conecta): en línea ahora, visitas por día en barras
// (SVG sin librerías; colores y medidas en css/su-stats.css), pantallas y países por su nombre en español.

import { esc } from './dom.js';
import { SCREEN_LABELS } from '../stats-screens.js';

// Geometría del gráfico en unidades del viewBox (se escala al ancho del panel).
const BAR_W = 14;
const BAR_GAP = 6;
const CHART_H = 96;
const LABEL_H = 14;
const VALUE_H = 12;
const UNKNOWN_COUNTRY = 'XX';
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

let regionNames = null;
/** Nombre en español de un país (ES → España). Sin Intl.DisplayNames, el código. */
export function countryName(code) {
  if (code === UNKNOWN_COUNTRY) return 'Desconocido';
  try {
    regionNames ||= new Intl.DisplayNames(['es'], { type: 'region' });
    return regionNames.of(code) || code;
  } catch {
    return code; // navegador sin Intl.DisplayNames
  }
}

export const screenName = (key) => SCREEN_LABELS[key] || key;

const num = (n) => Number(n || 0).toLocaleString('es-ES');
const dayNum = (day) => Number(day.slice(8, 10));
const dayLong = (day) => `${dayNum(day)} ${MONTHS[Number(day.slice(5, 7)) - 1] || ''}`;

/** Barras de las visitas por día (de más antiguo a hoy). */
export function chartSvg(days) {
  const max = Math.max(1, ...days.map((d) => d.n));
  const w = days.length * (BAR_W + BAR_GAP) - BAR_GAP;
  const h = VALUE_H + CHART_H + LABEL_H;
  const bars = days.map((d, i) => {
    const x = i * (BAR_W + BAR_GAP);
    const bh = d.n ? Math.max(2, Math.round((d.n / max) * CHART_H)) : 0;
    const y = VALUE_H + CHART_H - bh;
    const today = i === days.length - 1 ? ' is-today' : '';
    return `<g class="su-bar${today}"><title>${dayLong(d.day)}: ${num(d.n)}</title>`
      + `<rect class="su-bar-track" x="${x}" y="${VALUE_H}" width="${BAR_W}" height="${CHART_H}" rx="3"/>`
      + (bh ? `<rect class="su-bar-fill" x="${x}" y="${y}" width="${BAR_W}" height="${bh}" rx="3"/>` : '')
      + (d.n ? `<text class="su-bar-value" x="${x + BAR_W / 2}" y="${y - 3}">${num(d.n)}</text>` : '')
      + `<text class="su-bar-day" x="${x + BAR_W / 2}" y="${h - 3}">${dayNum(d.day)}</text></g>`;
  }).join('');
  return `<svg class="su-chart" viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${bars}</svg>`;
}

function listHtml(title, rows, nameOf) {
  if (!rows.length) return `<section class="su-list"><h4>${title}</h4><p class="su-empty">Aún nada.</p></section>`;
  const max = rows[0].n || 1;
  const items = rows.map((r) => `<li><span class="su-list-name">${esc(nameOf(r.key))}</span><span class="su-list-n">${num(r.n)}</span>`
    + `<span class="su-list-bar" style="--su-share:${(r.n / max).toFixed(3)}"></span></li>`).join('');
  return `<section class="su-list"><h4>${title}</h4><ol>${items}</ol></section>`;
}

export function statsHtml(data) {
  const days = Array.isArray(data?.days) ? data.days : [];
  const total = days.reduce((a, d) => a + d.n, 0);
  const today = days.at(-1)?.n || 0;
  const label = `Visitas por día en las dos últimas semanas: ${num(total)} en total, ${num(today)} hoy.`;
  return `<div class="su-stats-panel">
    ${data?.created ? '<p class="su-stats-note">Clave guardada. Este móvil la recordará.</p>' : ''}
    <div class="su-online"><span class="su-online-dot" aria-hidden="true"></span><span class="su-online-n">${num(data?.online)}</span>
      <span class="su-online-label">en línea ahora</span></div>
    <figure class="su-days" role="img" aria-label="${label}">
      <figcaption><span>Visitas por día</span><span class="su-days-sum">${num(total)} en 14 días</span></figcaption>
      ${chartSvg(days)}
    </figure>
    ${listHtml('Pantallas', data?.screens || [], screenName)}
    ${listHtml('Países', data?.countries || [], countryName)}
    <button type="button" class="btn btn-quiet btn-wide" data-su-change>Cambiar la clave</button>
  </div>`;
}

export function formHtml({ setup, wrong }) {
  const title = setup ? 'Elige una clave para ver tus estadísticas' : 'Escribe tu clave';
  const note = setup ? 'Al menos 10 caracteres. Solo tú la sabrás.' : wrong ? 'Esa clave no es.' : '';
  return `<form class="su-stats-form" data-form="login" data-setup="${setup ? 1 : 0}">
    <label for="su-pass">${title}</label>
    <input id="su-pass" type="password" autocomplete="${setup ? 'new-password' : 'current-password'}" required maxlength="200">
    <p class="su-stats-note">${note}</p>
    <button type="submit" class="btn btn-primary btn-wide">${setup ? 'Guardar y ver' : 'Ver'}</button>
  </form>`;
}

export const changeHtml = () => `<form class="su-stats-form" data-form="change">
    <label for="su-new-pass">Nueva clave</label>
    <input id="su-new-pass" type="password" autocomplete="new-password" required maxlength="200">
    <p class="su-stats-note">Al menos 10 caracteres.</p>
    <button type="submit" class="btn btn-primary btn-wide">Cambiar</button>
  </form>`;

export const messageHtml = (text) => `<p class="su-stats-msg">${esc(text)}</p>`;
