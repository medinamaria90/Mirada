// Guiño de cada época en su puerta (path-gate.js), sin perder la unidad: misma planta, mismo volumen y misma luz; cambian
// el remate del cuerpo, la forma del arco, el tejado de las torres y el remate de los lienzos (path-wall.js).
//   Renacimiento: almenas güelfas y teja · Norte: hastial escalonado flamenco, pizarra y arco apuntado
//   Barroco: frontón curvo con cartela dorada · Rococó y Neoclasicismo: frontón clásico y balaustrada de jardín
//   Romanticismo: arco apuntado, pizarra y hiedra · Realismo: reloj de estación y tapia de campo
//   Impresionismo: mansarda de pizarra con ojos de buey y verja de hierro · Postimpresionismo: tejadillo provenzal,
//   tapia con teja y girasoles · Simbolismo y Modernismo: arco catenario, ondas y trencadís de Gaudí

import { f } from './path-layout.js';
import { depth, piece, polyD, rectD, box, pyramid, merlons } from './path-volume.js';
import { trencadis } from './path-wall.js';

const BASE = { wall: 'almenas', roof: 'tile', arch: 'medio', crest: 'almenas', extra: '', coping: 'piedra' };
const STYLES = {
  renacimiento: {},
  'manierismo-y-norte': { roof: 'slate', arch: 'ojival', crest: 'escalonado' },
  barroco: { crest: 'curvo' },
  'rococo-neoclasicismo': { wall: 'balaustrada', roof: 'slate', crest: 'fronton' },
  romanticismo: { roof: 'slate', arch: 'ojival', extra: 'hiedra' },
  realismo: { wall: 'tapia', crest: 'reloj' },
  impresionismo: { wall: 'verja', roof: 'slate', crest: 'mansarda' },
  postimpresionismo: { wall: 'tapia', coping: 'teja', crest: 'tejadillo', extra: 'girasoles' },
  'simbolismo-modernismo': { wall: 'ondas', arch: 'catenaria', crest: 'ondas', extra: 'trencadis' },
  // Ramas con paisaje propio.
  gotico: { roof: 'slate', arch: 'ojival' },
  'ukiyo-e': { wall: 'tapia', coping: 'teja', crest: 'tejadillo' },
  virreinatos: { wall: 'tapia', crest: 'curvo' },
  'escuela-rusa': { roof: 'slate' },
};
export const GATE_STYLES = Object.keys(STYLES);
export const gateStyle = (id) => ({ ...BASE, ...(STYLES[id] || {}) });

// Arco del paso (abierto hasta el suelo), de medio ancho a: de medio punto, apuntado o catenario. up: lo que crece la
// rosca de dovelas por arriba (el de medio punto crece solo con el radio).
const SPRING = 10;          // arranque del arco: a la altura del centro del medallón
const POINT_H = 38;
const CATENARY_H = 48;
const CATENARY_W = 1;      // el catenario, del ancho del medallón al pie (sube estrechándose)
const pointR = (a, h) => (a * a + h * h) / (2 * a);
export function archD(kind, x, y, a, up = 0) {
  if (kind === 'catenaria') return `M${f(x - a * CATENARY_W)} ${f(y)}Q${f(x)} ${f(y - 2 * (CATENARY_H + up))} ${f(x + a * CATENARY_W)} ${f(y)}Z`;
  const ys = y - SPRING;
  if (kind === 'ojival') {
    const h = POINT_H + up;
    const r = pointR(a, h);
    return `M${f(x - a)} ${f(y)}V${f(ys)}A${f(r)} ${f(r)} 0 0 1 ${f(x)} ${f(ys - h)}A${f(r)} ${f(r)} 0 0 1 ${f(x + a)} ${f(ys)}V${f(y)}Z`;
  }
  return `M${f(x - a)} ${f(y)}V${f(ys)}A${f(a)} ${f(a)} 0 0 1 ${f(x + a)} ${f(ys)}V${f(y)}Z`;
}
// Altura del intradós en px (por defecto, la clave).
export function archTop(kind, x, y, a, px = x) {
  if (kind === 'catenaria') {
    const w = a * CATENARY_W;
    const t = (Math.min(w, Math.abs(px - x)) + w) / (2 * w);
    return y - 4 * CATENARY_H * t * (1 - t);
  }
  const u = Math.min(a, Math.abs(px - x));
  if (kind === 'ojival') {
    const r = pointR(a, POINT_H);
    return y - SPRING - Math.sqrt(Math.max(0, r * r - (a - u - r) ** 2));
  }
  return y - SPRING - Math.sqrt(a * a - u * u);
}

const dot = (x, y, r) => `M${f(x - r)} ${f(y)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
const lamp = (x, y, r) => piece('land-top', dot(x, y, r + 1.3)) + `<path class="land-window" data-lamp d="${dot(x, y, r)}"/>`;

const CREST_MERLON = { w: 7.5, gap: 4.5, h: 6, d: 5 };   // almenas del cuerpo, mayores que las de los lienzos
// Remates del cuerpo, sobre la terraza del ático (y: su arista de delante; half: medio ancho entre las torres).
const CRESTS = {
  almenas: (x, y, half) => merlons(x - half, x + half, y, CREST_MERLON),
  // Hastial escalonado (Flandes): peldaños con su huella y su cara en sombra, y un ojo de buey que se enciende.
  escalonado(x, y) {
    const steps = [38, 30, 22, 14].map((w, i) => box(x - w, y - i * 5.6, w * 2, 5.6, 4)).join('');
    return steps + lamp(x + 1, y - 11.5, 2.2);
  },
  // Frontón curvo (Barroco) con volutas y una cartela de oro.
  curvo(x, y) {
    const rim = `M${f(x - 43)} ${f(y + 0.5)}Q${f(x)} ${f(y - 35)} ${f(x + 43)} ${f(y + 0.5)}L${f(x + 40)} ${f(y)}Q${f(x)} ${f(y - 30)} ${f(x - 40)} ${f(y)}Z`;
    const [dx, dy] = depth(4);
    const back = `M${f(x - 43 + dx)} ${f(y + 0.5 - dy)}Q${f(x + dx)} ${f(y - 35 - dy)} ${f(x + 43 + dx)} ${f(y + 0.5 - dy)}L${f(x + 43)} ${f(y + 0.5)}Q${f(x)} ${f(y - 35)} ${f(x - 43)} ${f(y + 0.5)}Z`;
    return piece('land-side', back) + piece('land-front', `M${f(x - 40)} ${f(y)}Q${f(x)} ${f(y - 30)} ${f(x + 40)} ${f(y)}Z`) + piece('land-top', rim)
      + `<ellipse class="land-gold" cx="${f(x)}" cy="${f(y - 7)}" rx="3.6" ry="4.6"/>` + piece('land-top', [dot(x - 41, y - 1.8, 2.4), dot(x + 41, y - 1.8, 2.4)]) + piece('land-side', [dot(x - 41, y - 1.8, 0.9), dot(x + 41, y - 1.8, 0.9)]);
  },
  // Frontón clásico (Neoclasicismo): tímpano, cornisa con luz y un óculo.
  fronton(x, y) {
    const outer = [[x - 50, y + 0.6], [x, y - 19], [x + 50, y + 0.6]];
    const inner = [[x - 45, y], [x, y - 15.4], [x + 45, y]];
    return piece('land-top', [polyD(outer), polyD(inner)], ' fill-rule="evenodd"') + piece('land-front', polyD(inner)) + lamp(x, y - 6, 2.4);
  },
  // Reloj de estación (Realismo, el siglo del tren): templete con su tejadillo; la esfera se ilumina de noche.
  reloj(x, y) {
    const roof = pyramid(x - 13, y - 14, 26, 6, 7, { mat: 'tile' });
    return box(x - 13, y, 26, 14, 6) + roof.svg + piece('land-side', [dot(x, y - 7, 5.6)]) + `<path class="gate-clock" d="${dot(x, y - 7, 4.6)}"/>`
      + piece('gate-hand', [rectD(x - 0.45, y - 10.6, 0.9, 3.8), polyD([[x - 0.4, y - 7.4], [x - 3, y - 8.6], [x - 2.8, y - 9.3], [x + 0.4, y - 6.6]])]);
  },
  // Mansarda de pizarra con ojos de buey (el París de Haussmann).
  mansarda(x, y, half) {
    const [dx, dy] = depth(8);
    const h = 11;
    return piece('land-top', polyD([[x - half + 7, y - h], [x + half - 7, y - h], [x + half - 7 + dx, y - h - dy], [x - half + 7 + dx, y - h - dy]]))
      + piece('land-slate', polyD([[x - half + 1, y], [x + half - 1, y], [x + half - 7, y - h], [x - half + 7, y - h]]))
      + piece('gate-iron', rectD(x - half + 7, y - h - 1.4, half * 2 - 14, 0.9)) + lamp(x - 30, y - 5.4, 2.3) + lamp(x + 30, y - 5.4, 2.3);
  },
  // Tejadillo de teja (la Provenza; en la estampa japonesa, el de los muros de los templos).
  tejadillo(x, y, half) {
    const h = 10;
    const rows = [0.35, 0.68].map((t) => rectD(x - half - 2 + 14 * t, y + 0.6 - (h + 0.6) * t, half * 2 + 4 - 28 * t, 0.8));
    return piece('land-tile', polyD([[x - half - 2, y + 0.6], [x + half + 2, y + 0.6], [x + half - 12, y - h], [x - half + 12, y - h]]))
      + piece('land-tile-2', [...rows, rectD(x - half + 12, y - h - 1, half * 2 - 24, 1.4)]);
  },
  // Ondas modernistas con trencadís.
  ondas(x, y, half) {
    const [dx, dy] = depth(5);
    const top = (px) => y - 5 + 2.2 * Math.cos((px - x) / 7);
    const xs = [];
    for (let px = x - half; px < x + half; px += 3) xs.push(px);
    xs.push(x + half);
    const band = polyD([...xs.map((px) => [px, top(px)]), ...xs.slice().reverse().map((px) => [px + dx, top(px) - dy])]);
    return piece('land-top', band) + piece('land-front', polyD([[x - half, y], ...xs.map((px) => [px, top(px)]), [x + half, y]]))
      + trencadis(xs.filter((_, i) => i % 2).map((px) => [px + dx / 2, top(px) - dy / 2]));
  },
};
export const crest = (kind, x, y, half) => (CRESTS[kind] || CRESTS.almenas)(x, y, half);
