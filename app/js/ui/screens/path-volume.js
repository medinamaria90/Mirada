// Piezas en falsa 3D de las puertas y murallas del mapa (path-gate.js, path-wall.js), con la misma convención que el
// paisaje (marca/tools/mapa.py): la profundidad va hacia arriba y a la derecha (KX, KY), la luz viene de delante a la
// izquierda (frente claro, cara derecha en sombra, techo lo más claro) y la sombra cae al pie, algo corrida a la derecha.
// Cada función devuelve trazos (d) o SVG con clases land-*/gate-*: los colores salen de las variables --map-* del tema.

import { f } from './path-layout.js';

export const KX = 0.5;
export const KY = 0.3;
export const depth = (d) => [d * KX, d * KY];

// Trazos: un polígono, un rectángulo; y una pieza que junta muchos trazos de la misma clase (un solo elemento).
export const polyD = (pts) => `${pts.map(([x, y], i) => `${i ? 'L' : 'M'}${f(x)} ${f(y)}`).join('')}Z`;
export const rectD = (x, y, w, h) => `M${f(x)} ${f(y)}h${f(w)}v${f(h)}h${f(-w)}Z`;
export const piece = (cls, ds, extra = '') => {
  const d = [].concat(ds).filter(Boolean).join('');
  return d ? `<path class="${cls}"${extra} d="${d}"/>` : '';
};

// Caras de una caja (x, y: esquina de abajo a la izquierda del frente; w ancho, h alto, d fondo).
export const faceFront = (x, y, w, h) => rectD(x, y - h, w, h);
export function faceSide(x, y, w, h, d) {
  const [dx, dy] = depth(d);
  return polyD([[x + w, y], [x + w, y - h], [x + w + dx, y - h - dy], [x + w + dx, y - dy]]);
}
export function faceTop(x, y, w, h, d) {
  const [dx, dy] = depth(d);
  return polyD([[x, y - h], [x + w, y - h], [x + w + dx, y - h - dy], [x + dx, y - h - dy]]);
}
// Caja entera, de atrás hacia delante: techo, cara derecha y frente.
export const box = (x, y, w, h, d, cls = {}) => piece(cls.top || 'land-top', faceTop(x, y, w, h, d))
  + piece(cls.side || 'land-side', faceSide(x, y, w, h, d)) + piece(cls.front || 'land-front', faceFront(x, y, w, h));

// Tejado en pirámide sobre una torre de frente w y fondo d (yTop: arista alta del frente): dos caras a la vista, la de
// delante con luz y la derecha en sombra, con el mismo desplazamiento que la cara lateral de la torre; el alero vuela
// `eave` y deja una franja de sombra en lo alto del muro. mat: 'tile' (teja), 'slate' (pizarra) o 'top' (piedra).
const ROOF = { tile: ['land-tile', 'land-tile-2'], slate: ['land-slate', 'land-slate-2'], top: ['land-top', 'land-side'] };
export const EAVE_SHADE_H = 2.4;
export function pyramid(x, yTop, w, d, hr, { mat = 'tile', eave = 1.5 } = {}) {
  const [dx, dy] = depth(d);
  const apex = [x + w / 2 + dx / 2, yTop - dy / 2 - hr];
  const fl = [x - eave, yTop + eave * KY];
  const fr = [x + w + eave, yTop + eave * KY];
  const br = [x + w + dx + eave, yTop - dy + eave * KY];
  const [lit, dark] = ROOF[mat];
  return { apex, svg: piece('gate-eave', rectD(x, yTop, w, EAVE_SHADE_H)) + piece(lit, polyD([fl, fr, apex])) + piece(dark, polyD([fr, br, apex])) };
}

// Sombra suave al pie (elipse translúcida como la de las casas del paisaje, corrida a la derecha por la luz) y la de
// contacto: una línea más oscura justo en la base, que asienta la pieza en el suelo.
export const SHADE = { ry: 4.5, dx: 3, dy: 2.5, contact: 1.6 };
export const groundShade = (x0, x1, y, ry = SHADE.ry) => `<ellipse class="land-shade" cx="${f((x0 + x1) / 2 + SHADE.dx)}" cy="${f(y + SHADE.dy)}" rx="${f((x1 - x0) / 2)}" ry="${f(ry)}"/>`;
export const contactD = (x0, x1, y) => rectD(x0, y - SHADE.contact / 2, x1 - x0, SHADE.contact);

// Zócalo: un basamento algo saliente y más oscuro, con su bisel de luz arriba, que entra un poco en la tierra.
export const PLINTH = { h: 6, out: 1.2, bevel: 1.1, sink: 1 };
export function plinth(x0, x1, y, h = PLINTH.h) {
  const { out, bevel, sink } = PLINTH;
  return piece('gate-plinth', polyD([[x0 - out, y + sink], [x0 - out, y - h + bevel], [x0, y - h], [x1, y - h], [x1 + out, y - h + bevel], [x1 + out, y + sink]]))
    + piece('land-top', rectD(x0 - out * 0.5, y - h, x1 - x0 + out, bevel));
}

// Matas de hierba al pie, delante del zócalo, para que la piedra no flote sobre una raya: deterministas por x (las
// mismas en cada pintado) y lejos de los huecos (el paso del sendero).
const TUFT = { step: 29, w: 3.4, h: 4.6, jitter: 16 };
export function tufts(x0, x1, y, gaps = []) {
  const ds = [];
  for (let x = x0 + 7; x < x1 - 4; x += TUFT.step) {
    const k = Math.sin(x * 12.9898) * 43758.5453;
    const j = (k - Math.floor(k) - 0.5) * TUFT.jitter;
    const cx = x + j;
    if (gaps.some(([a, b]) => cx > a - TUFT.w && cx < b + TUFT.w)) continue;
    const h = TUFT.h * (0.75 + (k - Math.floor(k)) * 0.5);
    ds.push(`M${f(cx - TUFT.w)} ${f(y + 1.2)}Q${f(cx - TUFT.w * 0.6)} ${f(y - h * 0.6)} ${f(cx - TUFT.w * 0.9)} ${f(y - h)}Q${f(cx - 0.4)} ${f(y - h * 0.4)} ${f(cx)} ${f(y - h * 1.15)}Q${f(cx + 0.6)} ${f(y - h * 0.4)} ${f(cx + TUFT.w)} ${f(y - h * 0.85)}Q${f(cx + TUFT.w * 0.6)} ${f(y - h * 0.3)} ${f(cx + TUFT.w)} ${f(y + 1.2)}Z`);
  }
  return piece('land-leaf-2', ds);
}

// Fila de almenas sobre el borde de delante de un techo (yTop): cada una, una caja pequeña con su techo y su cara en
// sombra. Tres elementos para toda la fila.
export const MERLON = { w: 6, gap: 5, h: 5, d: 4 };
export function merlons(x0, x1, yTop, { w = MERLON.w, gap = MERLON.gap, h = MERLON.h, d = MERLON.d } = {}) {
  const tops = [];
  const sides = [];
  const fronts = [];
  const n = Math.max(1, Math.floor((x1 - x0 + gap) / (w + gap)));
  const start = x0 + (x1 - x0 - (n * w + (n - 1) * gap)) / 2;
  for (let i = 0; i < n; i++) {
    const x = start + i * (w + gap);
    tops.push(faceTop(x, yTop, w, h, d));
    sides.push(faceSide(x, yTop, w, h, d));
    fronts.push(faceFront(x, yTop, w, h));
  }
  return piece('land-top', tops) + piece('land-side', sides) + piece('land-front', fronts);
}
