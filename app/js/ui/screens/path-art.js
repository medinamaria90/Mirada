// Dibujos propios del mapa (SVG en línea, coordenadas de diseño de ancho 390): la salida (la ciudad tras la muralla
// y su puerta, path-gate.js) y «Tu museo» arriba. Los colores van por clases land-* (las
// variables --map-* de brand.css); los árboles llevan data-sway (se mecen con el viento) y las ventanas que se
// encienden de noche, data-lamp (map-land.js las copia a la capa de luces).

import { START_PLAZA, START_GATE_X, START_GATE_Y, f } from './path-layout.js';
import { depth, piece, polyD, faceFront, faceSide, pyramid } from './path-volume.js';
import { eraGate, eraPlace } from './path-gate.js';

const START_STYLE = 'renacimiento';   // la salida es la puerta de la primera época

const cypress = (x, y, h, w = 6) => {
  const body = (k) => `M${f(x)} ${f(y)}C${f(x - w)} ${f(y - h * 0.35)} ${f(x - w)} ${f(y - h * 0.78)} ${f(x)} ${f(y - h)}C${f(x + w * k)} ${f(y - h * 0.78)} ${f(x + w * k)} ${f(y - h * 0.35)} ${f(x)} ${f(y)}Z`;
  return `<g data-sway="${f(x)}"><ellipse class="land-shade" cx="${f(x + 2)}" cy="${f(y + 1)}" rx="${f(w * 1.6)}" ry="${f(w * 0.5)}"/><path class="land-leaf-2" d="${body(1)}"/><path class="land-leaf" d="${body(0.3)}"/></g>`;
};
const tree = (x, y, r) => `<g data-sway="${f(x)}"><ellipse class="land-shade" cx="${f(x + 2)}" cy="${f(y + 1)}" rx="${f(r * 1.1)}" ry="${f(r * 0.35)}"/><rect class="land-side" x="${f(x - 1.5)}" y="${f(y - r * 0.9)}" width="3" height="${f(r * 0.9)}"/><circle class="land-leaf-2" cx="${f(x)}" cy="${f(y - r * 1.4)}" r="${f(r)}"/><circle class="land-leaf" cx="${f(x - r * 0.18)}" cy="${f(y - r * 1.55)}" r="${f(r * 0.8)}"/></g>`;
const flowers = (x, y) => `<ellipse class="land-leaf-2" cx="${f(x)}" cy="${f(y)}" rx="7" ry="2.6"/>${[[-4, -1, 'bloom'], [0, -2.2, 'top'], [3.6, -.6, 'gold'], [-1, .6, 'bloom'], [5.4, -2, 'bloom']].map(([dx, dy, c]) => `<circle class="land-${c}" cx="${f(x + dx)}" cy="${f(y + dy)}" r="1.4"/>`).join('')}`;
// Casa detrás de la muralla de salida, como las del paisaje (marca/tools/mapa.py, casa): hastial de frente, tejado a dos
// aguas con la cumbrera hacia el fondo y cara derecha en sombra. La base queda tapada por el lienzo; asoman el tejado y
// la ventana de arriba (que se enciende de noche).
const house = (x, y, w, h, d, r) => {
  const [dx, dy] = depth(d);
  const cx = x + w / 2;
  const yt = y - h;
  return piece('land-tile-2', polyD([[cx, yt - r], [x, yt], [x + dx, yt - dy], [cx + dx, yt - r - dy]])) + piece('land-side', faceSide(x, y, w, h, d))
    + piece('land-tile', polyD([[cx, yt - r], [x + w, yt], [x + w + dx, yt - dy], [cx + dx, yt - r - dy]])) + piece('land-front', faceFront(x, y, w, h))
    + piece('land-front', polyD([[x - 1, yt], [cx, yt - r - 1], [x + w + 1, yt]]))
    + `<rect class="land-window" data-lamp x="${f(cx - 2)}" y="${f(yt + 1.6)}" width="4" height="5" rx="1"/>`;
};
// Torrecilla de la ciudad, detrás de la muralla: el mismo tejado en pirámide que las torres de la puerta.
const turret = (x, y, w, h) => piece('land-side', faceSide(x, y, w, h, w)) + piece('land-front', faceFront(x, y, w, h))
  + `<path class="land-window" data-lamp d="M${f(x + w / 2 - 2)} ${f(y - h + 13)}V${f(y - h + 8)}a2 2 0 0 1 4 0V${f(y - h + 13)}Z"/>` + pyramid(x, y - h, w, w, 12).svg;

const PY = START_PLAZA.y;
// Detrás de la muralla de salida (su pie, en START_GATE_Y): tejados de la ciudad, una torrecilla y cipreses; delante,
// en el prado, árboles y flores. La muralla y la puerta van delante del sendero (startArt().front).
const START_BACK = `${cypress(28, 82, 32)}${house(44, 80, 22, 26, 14, 10)}${house(86, 80, 18, 24, 12, 9)}${cypress(132, 84, 26)}
      ${turret(326, 82, 12, 42)}
      ${tree(30, PY + 6, 8)}${tree(134, PY + 4, 7)}${cypress(122, PY + 22, 22)}
      ${flowers(232, PY + 28)}${flowers(340, PY + 24)}${flowers(176, PY + 26)}${flowers(136, PY + 26)}`;
// La primera época entra por la misma puerta de ciudad que las demás, con su muralla (delante del sendero); el
// sendero llega desde abajo y cruza su arco, donde está su medallón.
export const startPlace = () => eraPlace(START_GATE_X, START_GATE_Y).box;
export const startArt = () => ({ back: START_BACK, front: eraGate(START_GATE_X, START_GATE_Y, { style: START_STYLE }) });

// «Tu museo»: cúpula y columnas; sus ventanas se encienden de noche. Va en lo alto de una loma del mismo prado que la
// última época (clase tint: el color y la luz del suelo), con la colina lejana detrás como horizonte; delante del
// sendero (front), la escalinata de la puerta, donde muere el camino.
const MUSEUM_STEPS = [{ x: 179, w: 32, y: 95 }, { x: 175, w: 40, y: 99 }, { x: 171, w: 48, y: 103 }];
const MUSEUM_STEP_H = 4;
const MUSEUM_TREAD_H = 1.5;
export function museumArt() {
  const back = `<path class="land-far" d="M-10 92V62C60 40 130 66 200 48C270 32 330 62 400 44V92Z"/>
      <path class="tint" d="M-10 96V78C90 62 150 86 240 70C310 58 350 82 400 70V96Z"/>
      <ellipse class="land-shade" cx="197" cy="100" rx="60" ry="8"/>
      <rect class="land-front" x="146" y="66" width="98" height="30"/>
      <rect class="land-side" x="232" y="66" width="12" height="30"/>
      <path class="land-top" d="M140 66H250L256 60H146Z"/>
      ${[158, 180, 202, 224].map((x) => `<rect class="land-window" data-lamp x="${x}" y="72" width="8" height="24" rx="1"/>`).join('')}
      <path class="land-side" d="M190 96V85a5 5 0 0 1 10 0V96Z"/>
      <path class="land-side" d="M171 66C171 38 219 38 219 66Z"/>
      <path class="land-front" d="M171 66C171 38 209 38 207 66Z"/>
      <rect class="land-front" x="192" y="34" width="6" height="9"/><path class="land-side" d="M191 34L195 26L199 34Z"/>
      <rect class="land-front" x="128" y="62" width="6" height="34"/><rect class="land-side" x="126" y="60" width="10" height="3"/>
      <rect class="land-front" x="256" y="62" width="6" height="34"/><rect class="land-side" x="254" y="60" width="10" height="3"/>
      ${cypress(108, 98, 50, 8)}${cypress(284, 98, 46, 8)}${flowers(150, 108)}${flowers(244, 110)}`;
  const front = MUSEUM_STEPS.map(({ x, w, y }) => `<rect class="land-front" x="${x}" y="${y}" width="${w}" height="${MUSEUM_STEP_H}"/><rect class="land-top" x="${x}" y="${y}" width="${w}" height="${MUSEUM_TREAD_H}"/>`).join('');
  return { back, front };
}

// Pretiles de un puente del sendero (delante del sendero, que pasa entre ellos; el tablero, el agua y la sombra los
// pinta el paisaje). b: centro y largo del paso recto (path-layout.js).
const RAIL = { w: 4, gap: 15, inset: 5, post: 7 };
export function bridgeRails(b) {
  const len = b.len - 2 * RAIL.inset;
  const y0 = b.y - len / 2;
  const rail = (x) => `<rect class="land-front bridge-rail" x="${f(x)}" y="${f(y0)}" width="${RAIL.w}" height="${f(len)}" rx="1"/>
      ${[y0, b.y - RAIL.post / 2, y0 + len - RAIL.post].map((y) => `<rect class="land-side bridge-rail" x="${f(x - 1)}" y="${f(y)}" width="${RAIL.w + 2}" height="${RAIL.post}" rx="1.5"/>`).join('')}`;
  return `<rect class="land-shade" x="${f(b.x + RAIL.gap + RAIL.w)}" y="${f(y0 + 3)}" width="3" height="${f(len)}"/>${rail(b.x - RAIL.gap - RAIL.w)}${rail(b.x + RAIL.gap)}`;
}
