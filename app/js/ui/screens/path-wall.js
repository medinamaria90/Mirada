// Lienzos de muralla a cada lado de la puerta de una época (path-gate.js), de borde a borde del mapa: marcan la frontera
// entre dos épocas. Mismo volumen que la puerta (path-volume.js): paseo de ronda (techo), frente y remate; la sombra
// suave al pie (corrida a la derecha como la de las casas) y la de contacto. El zócalo y las matas los pone la puerta.
// Cada época remata el suyo a su manera (almenas, tapia, balaustrada, verja de hierro u ondas modernistas); algunas
// añaden un guiño (hiedra, girasoles).

import { f } from './path-layout.js';
import { depth, piece, polyD, rectD, faceFront, faceTop, box, pyramid, contactD, merlons, SHADE } from './path-volume.js';

export const WALL_D = 18;                       // fondo del lienzo: su paseo de ronda se ve detrás del remate
export const WALL_H = { almenas: 30, tapia: 24, balaustrada: 12, verja: 9, ondas: 26 };
// Lo más alto de cada remate sobre el pie (el paisaje deja libre esa franja: tools/mapa-layout.mjs).
export const WALL_TOP = 42;
const BALUSTER = { step: 5, w: 2.2, h: 7 };
const PEDESTAL = { step: 46, w: 6, h: 12 };
const IRON = { step: 4.5, h: 18, rails: [3.5, 15], pillar: 52, pillarW: 8, pillarH: 31 };
const WAVE = { amp: 2.6, len: 9, rise: 3, eave: 1.8 };
const SHADE_BANDS = [3, 6.5];
const BUTTRESS = { step: 44, w: 5, k: 0.72 };   // contrafuertes de la tapia de campo
const TILE_STEP = 4;                            // canales del tejadillo de teja

// Sombra al pie de un tramo largo: dos bandas translúcidas (más oscura junto al muro, que se desvanece), con el mismo
// color y desplazamiento que la de las casas, y la línea de contacto.
export const shadeBand = (x0, x1, y, bands = SHADE_BANDS) => bands.map((h) => `<rect class="land-shade" x="${f(x0 + SHADE.dx)}" y="${f(y - 1)}" width="${f(x1 - x0)}" height="${f(h)}" rx="${f(h / 2)}"/>`).join('')
  + piece('gate-contact', contactD(x0, x1 + SHADE.dx, y));

const body = (x0, x1, y, h, front = 'land-front') => piece('land-top', faceTop(x0, y, x1 - x0, h, WALL_D)) + piece(front, faceFront(x0, y, x1 - x0, h));

const CROWN = {
  almenas(x0, x1, y) {
    const h = WALL_H.almenas;
    return body(x0, x1, y, h) + merlons(x0 + 1, x1 - 1, y - h);
  },
  // Tapia de campo: de mampuesto con albardilla volada y contrafuertes (Realismo), o encalada con tejadillo de teja árabe
  // de canal (la Provenza de Van Gogh y Cézanne).
  tapia(x0, x1, y, { coping = 'piedra' } = {}) {
    const h = WALL_H.tapia;
    if (coping === 'piedra') {
      let buttresses = '';
      for (let x = x0 + BUTTRESS.step / 2; x < x1 - BUTTRESS.w; x += BUTTRESS.step) {
        buttresses += box(x, y, BUTTRESS.w, h * BUTTRESS.k, BUTTRESS.w) + pyramid(x, y - h * BUTTRESS.k, BUTTRESS.w, BUTTRESS.w, 2.6, { mat: 'top', eave: 0.4 }).svg;
      }
      return body(x0, x1, y, h, 'gate-rubble') + box(x0 - 1.5, y - h, x1 - x0 + 3, 3, WALL_D + 3) + piece('gate-eave', rectD(x0, y - h, x1 - x0, 1.8)) + buttresses;
    }
    const [dx, dy] = depth(WALL_D);
    const top = y - h - dy / 2 - 3.4;
    const tile = polyD([[x0 - 1.5, y - h + 1], [x1 + 1.5, y - h + 1], [x1 + 1.5 + dx / 2, top], [x0 - 1.5 + dx / 2, top]]);
    const ridges = [];
    for (let x = x0; x < x1; x += TILE_STEP) ridges.push(polyD([[x, y - h + 1], [x + 1.1, y - h + 1], [x + 1.1 + dx / 2, top], [x + dx / 2, top]]));
    return body(x0, x1, y, h, 'gate-lime') + piece('land-tile', tile)
      + piece('land-tile-2', [...ridges, rectD(x0 - 1.5 + dx / 2, top - 0.6, x1 - x0 + 3, 1.1), rectD(x0 - 1.5, y - h + 0.2, x1 - x0 + 3, 1.3)])
      + piece('gate-eave', rectD(x0, y - h + 1.5, x1 - x0, 2));
  },
  // Balaustrada de jardín (Rococó): murete, balaustres, pasamanos y pedestales con su remate de bola.
  balaustrada(x0, x1, y) {
    const h = WALL_H.balaustrada;
    const base = body(x0, x1, y, h) + box(x0 - 1, y - h, x1 - x0 + 2, 2, WALL_D + 2);
    const yb = y - h - 2;
    const fronts = [];
    const sides = [];
    for (let x = x0 + 2; x < x1 - BALUSTER.w; x += BALUSTER.step) {
      fronts.push(`M${f(x)} ${f(yb)}h${BALUSTER.w}l-.5 -2.4q1 -1.6 0 -3.2l.5 -1.4h-${BALUSTER.w}l.5 1.4q-1 1.6 0 3.2Z`);
      sides.push(rectD(x + BALUSTER.w - 0.3, yb - BALUSTER.h, 0.7, BALUSTER.h));
    }
    let posts = '';
    for (let x = x0 + PEDESTAL.step / 2; x < x1 - PEDESTAL.w; x += PEDESTAL.step) {
      posts += box(x, yb, PEDESTAL.w, PEDESTAL.h, 6) + `<circle class="land-top" cx="${f(x + PEDESTAL.w / 2 + 1)}" cy="${f(yb - PEDESTAL.h - 3)}" r="2.8"/>`
        + piece('land-side', `M${f(x + PEDESTAL.w / 2 + 1)} ${f(yb - PEDESTAL.h - 5.8)}a2.8 2.8 0 0 1 0 5.6a1.7 2.8 0 0 0 0 -5.6Z`);
    }
    return base + piece('land-side', sides) + piece('land-front', fronts) + box(x0, yb - BALUSTER.h, x1 - x0, 2, 6) + posts;
  },
  // Verja de hierro sobre murete, entre pilares de piedra con su caperuza (los parques de París).
  verja(x0, x1, y) {
    const h = WALL_H.verja;
    const yb = y - h - 2;
    const bars = [];
    for (let x = x0 + 2; x < x1 - 1; x += IRON.step) bars.push(rectD(x, yb - IRON.h, 0.9, IRON.h), polyD([[x - 0.7, yb - IRON.h], [x + 0.45, yb - IRON.h - 2.6], [x + 1.6, yb - IRON.h]]));
    IRON.rails.forEach((r) => bars.push(rectD(x0, yb - r - 0.9, x1 - x0, 0.9)));
    let pillars = '';
    for (let x = x0 + IRON.pillar / 3; x < x1 - IRON.pillarW; x += IRON.pillar) {
      pillars += box(x, y, IRON.pillarW, IRON.pillarH, IRON.pillarW) + pyramid(x - 0.5, y - IRON.pillarH, IRON.pillarW + 1, IRON.pillarW, 4, { mat: 'top', eave: 0.8 }).svg;
    }
    return body(x0, x1, y, h) + box(x0 - 1, y - h, x1 - x0 + 2, 2, WALL_D + 1) + piece('gate-iron', bars) + pillars;
  },
  // Modernismo: el lienzo acaba en una ola, con trencadís (mosaico de azulejo roto) en su albardilla.
  ondas(x0, x1, y) {
    const h = WALL_H.ondas;
    const [dx, dy] = depth(WALL_D);
    const top = (x) => y - h - WAVE.rise + WAVE.amp * Math.cos((x - x0) / WAVE.len);
    const xs = [];
    for (let x = x0; x < x1; x += 3) xs.push(x);
    xs.push(x1);
    const front = polyD([[x0, y], ...xs.map((x) => [x, top(x)]), [x1, y]]);
    const band = polyD([...xs.map((x) => [x, top(x)]), ...xs.slice().reverse().map((x) => [x + dx, top(x) - dy])]);
    const eave = polyD([...xs.map((x) => [x, top(x)]), ...xs.slice().reverse().map((x) => [x, top(x) + WAVE.eave])]);
    return piece('land-top', band) + piece('land-front', front) + piece('gate-eave', eave) + trencadis(xs.filter((_, i) => i % 2).map((x) => [x + dx / 2, top(x) - dy / 2]));
  },
};

// Trencadís: teselas de colores (las del propio mapa: flor, oro, hoja y pizarra), repartidas sin repetir el color vecino.
const TESSERA = ['land-bloom', 'land-gold', 'land-leaf', 'land-slate'];
export function trencadis(points, r = 1.05) {
  const by = TESSERA.map(() => []);
  points.forEach(([x, y], i) => by[(((i * 3 + Math.round(x)) % TESSERA.length) + TESSERA.length) % TESSERA.length].push(`M${f(x - r)} ${f(y)}a${r} ${r} 0 1 0 ${f(2 * r)} 0a${r} ${r} 0 1 0 ${f(-2 * r)} 0Z`));
  return TESSERA.map((cls, i) => piece(cls, by[i])).join('');
}

// Hiedra (Romanticismo): una mata que trepa por el muro desde el suelo y acaba arriba en lóbulos desiguales, con hojas
// de luz arriba a la izquierda. spots: [x, pie, ancho, alto].
const IVY_PROFILE = [0.55, 0.85, 1, 0.72, 0.5, 0.8];
export function ivy(spots) {
  const dark = [];
  const lit = [];
  const leaf = (cx, cy, r) => `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`;
  spots.forEach(([x, y, w, h], k) => {
    const n = Math.max(2, Math.round(w / 6));
    const r = w / (2 * n);
    let d = `M${f(x - w / 2)} ${f(y)}`;
    for (let i = 0; i < n; i++) {
      const top = y - h * IVY_PROFILE[(i + k) % IVY_PROFILE.length];
      const cx = x - w / 2 + r * (2 * i + 1);
      d += `V${f(top + r)}a${f(r)} ${f(r * 1.15)} 0 0 1 ${f(2 * r)} 0`;
      lit.push(leaf(cx - r * 0.3, top + r * 0.7, r * 0.5), leaf(cx + r * 0.2, top + r * 2.6, r * 0.4));
    }
    dark.push(`${d}V${f(y)}Z`);
  });
  return piece('land-leaf-2', dark) + piece('land-leaf', lit);
}

// Girasoles al pie (Postimpresionismo): tallo, hoja y flor; unos más altos que otros.
export function sunflowers(spots) {
  const stems = [];
  const heads = [];
  const hearts = [];
  for (const [x, y] of spots) {
    [[-3, 11], [0, 14], [3.4, 9.5]].forEach(([dx, h]) => {
      stems.push(rectD(x + dx - 0.4, y - h, 0.8, h + 1), `M${f(x + dx)} ${f(y - h * 0.45)}q2.6 -1.6 3.6 0.4q-2 0.6 -3.6 -0.4Z`);
      heads.push(`M${f(x + dx - 2.5)} ${f(y - h)}a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0 -5 0Z`);
      hearts.push(`M${f(x + dx - 1)} ${f(y - h)}a1 1 0 1 0 2 0a1 1 0 1 0 -2 0Z`);
    });
  }
  return piece('land-leaf-2', stems) + piece('land-gold', heads) + piece('land-tile-2', hearts);
}

// Un lienzo de x0 a x1 con el pie en y: el cuerpo y su remate (la sombra, el zócalo y las matas, corridos de borde a
// borde, los pone la puerta).
export const wallRun = (kind, x0, x1, y, opts = {}) => (CROWN[kind] || CROWN.almenas)(x0, x1, y, opts);
