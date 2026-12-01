// Puerta de ciudad al entrar en cada época (y en cada rama): dos torres con tejado en pirámide, el cuerpo de la puerta
// con su arco (donde va el medallón de la época, path-lore.js) y el ático (donde va el nombre, en una placa:
// path-signs.js), entre dos lienzos de muralla de borde a borde (path-wall.js). Todo en el mismo volumen (path-volume.js)
// y asentado: zócalo, sombra de contacto y sombra suave al pie. Mismo tamaño en todas; cada época, con su guiño
// (path-gate-styles.js). x, y: centro del paso, al pie.

import { f, MAP_W } from './path-layout.js';
import { depth, piece, polyD, rectD, faceFront, faceSide, box, pyramid, plinth, tufts, KY, PLINTH } from './path-volume.js';
import { wallRun, shadeBand, ivy, sunflowers, trencadis } from './path-wall.js';
import { gateStyle, crest, archD, archTop } from './path-gate-styles.js';

// El arco es concéntrico con el medallón (que va LORE_UP por encima del pie, path-layout.js): lo enmarca a cualquier
// ancho de pantalla, con su rosca de dovelas alrededor.
export const CITY = { half: 74, tower: 20, towerD: 14, towerH: 94, roofH: 15, depth: 12, body: 52, attic: 30, arch: 33, ring: 5, slab: 2.5 };
const CITY_W = (CITY.half + CITY.tower) * 2;
const OUT = 14;
const EDGE = { left: -OUT, right: MAP_W + OUT };   // los lienzos salen del mapa por los dos lados (nunca acaban de golpe)
const MOON_W = 0.9;   // filo de luna: una tira estrecha en las aristas con luz
const LANTERN = { dx: 8, y: 34 };
const WINDOWS = [{ y: 82, h: 7.5 }, { y: 63, h: 7 }];
const SLIT = { y: 38, h: 7 };
const PORTAL_BANDS = [5, 15];   // herrajes del portón, sobre el pie
// La muralla va algo por detrás de la puerta (WALL_BACK de fondo): la puerta se adelanta, con su zócalo más alto y su
// sombra más honda, y la cara lateral de la torre derecha baja hasta el suelo.
export const WALL_BACK = 8;
const GATE_PLINTH_H = 9;
const GATE_SHADE = [3, 5.5];
const NICHE = { at: 62, w: 7, y: 22, h: 18 };   // hornacinas ciegas en los machones, a los lados del arco
// Guiños: matas de hiedra que trepan por los lienzos (desde la torre: dx, ancho, alto) y por la torre izquierda; grupos
// de girasoles al pie (dx desde la torre de su lado).
const IVY_WALL = [[-1, 30, 20, 22], [1, 44, 26, 26], [1, 124, 16, 15]];
const IVY_TOWER = { dx: 6, w: 12, h: 44 };
const SUNFLOWERS = [[-1, 22], [-1, 84], [1, 30], [1, 96]];
const QUOIN = { h: 4.4, gap: 8.8, w: [4.4, 2.8] };

// Nombre de la placa del ático: el de la época sin paréntesis, en una o dos líneas de capitales. Si no cabe, uno corto
// fiel a lo que hay al cruzar la puerta (la época de Van Eyck empieza por el Renacimiento del Norte; «Manierismo» sigue
// en su tramo y en la presentación). Nunca se parte una palabra: dos líneas por palabras enteras.
const SHORT = { 'Manierismo y Renacimiento del Norte': 'Renacimiento del Norte' };
export const inscription = (name) => SHORT[name] || String(name).replace(/\s*\(.*\)\s*$/, '');

// Caja de la puerta (torres y tejados, sin las murallas), con el sitio del ático en fracciones de la caja.
export function eraPlace(x, y) {
  const top = y - CITY.towerH - (CITY.towerD * KY) / 2 - CITY.roofH;
  const hh = y - top;
  return {
    box: { x0: x - CITY.half - CITY.tower, x1: x + CITY.half + CITY.tower, y, top, atticAt: CITY.body / hh, atticH: CITY.attic / hh, atticW: (CITY.half * 2 - 4) / CITY_W },
  };
}

// Sillares en la esquina de fuera de cada torre, apenas más claros, alternando largo y corto (dan peso a la arista).
function quoins(x, y, h, right = false) {
  const ds = [];
  for (let k = 0, yy = y - 8; yy > y - h + 6; yy -= QUOIN.gap, k++) {
    const w = QUOIN.w[k % 2];
    ds.push(rectD(right ? x - w : x, yy - QUOIN.h, w, QUOIN.h - 0.7));
  }
  return piece('gate-quoin', ds);
}

// Torre: cara en sombra, frente con sillares, ventanas que se encienden de noche (data-lamp), saetera y tejado en
// pirámide con el mismo fondo que la cara lateral.
function tower(x, y, st) {
  const { tower: w, towerH: h, towerD: d, roofH } = CITY;
  const lamps = WINDOWS.map((wn) => `<path class="land-window" data-lamp d="M${f(x + w / 2 - 2.2)} ${f(y - wn.y + wn.h)}V${f(y - wn.y + 2.2)}a2.2 2.2 0 0 1 4.4 0V${f(y - wn.y + wn.h)}Z"/>`).join('');
  const roof = pyramid(x, y - h, w, d, roofH, { mat: st.roof });
  const tiles = st.extra === 'trencadis' ? trencadis(roofDots(x, y - h, w, roof.apex)) : '';
  return piece('land-side', faceSide(x, y, w, h, d)) + piece('land-front', faceFront(x, y, w, h)) + quoins(st.side === 'left' ? x : x + w, y, h, st.side !== 'left')
    + lamps + piece('land-side', rectD(x + w / 2 - 0.7, y - SLIT.y, 1.4, SLIT.h)) + roof.svg + tiles;
}
// Teselas en la cara con luz del tejado (Modernismo): filas que se estrechan hacia la punta.
function roofDots(x, yTop, w, apex) {
  const out = [];
  for (let r = 1; r <= 3; r++) {
    const t = r / 4;
    const y = yTop + (apex[1] - yTop) * t;
    const x0 = x + (apex[0] - x) * t;
    const x1 = x + w + (apex[0] - x - w) * t;
    for (let k = 1; k < 5 - r; k++) out.push([x0 + ((x1 - x0) * k) / (5 - r), y]);
  }
  return out;
}

// Cuerpo de la puerta: el pasadizo del arco (su intradós en sombra y, al fondo, la boca por la que se ve el sendero o el
// portón si está cerrada), el frente con el arco abierto, dovelas y clave, impostas, ático y su terraza, y el remate.
function gatehouse(x, y, st, locked) {
  const { half, body, attic, depth: d, arch: a, ring, slab } = CITY;
  const [dx, dy] = depth(d);
  const inner = archD(st.arch, x, y, a);
  const far = archD(st.arch, x + dx, y - dy, a);
  const outer = archD(st.arch, x, y, a + ring, ring);
  const top = y - body - attic;
  const doors = locked ? portal(x + dx, y - dy, a, st.arch) : '';
  const key = archTop(st.arch, x, y, a + ring);
  return piece('land-side', inner) + piece('gate-vault', far) + doors
    + piece('land-front', [rectD(x - half, top, half * 2, body + attic), inner], ' fill-rule="evenodd"')
    + piece('gate-ring', [outer, inner], ' fill-rule="evenodd"') + niches(x, y) + piece('land-top', rectD(x - 2.6, key - 1, 5.2, ring + 2.2)) + piece('land-side', rectD(x + 2.6, key - 0.4, 0.9, ring + 1.6))
    + piece('land-top', rectD(x - half - 1, y - body, half * 2 + 2, 1.6)) + piece('gate-eave', rectD(x - half, y - body + 1.6, half * 2, 1.3))
    + box(x - half - 2, top, half * 2 + 4, slab, d + 2) + piece('gate-eave', rectD(x - half, top, half * 2, 1.3))
    + crest(st.crest, x, top - slab, half);
}
// Hornacinas ciegas en los machones (dan escala a la fachada entre el arco y las torres), con su repisa con luz.
function niches(x, y) {
  const { at, w, y: up, h } = NICHE;
  const ds = [x - at, x + at].map((nx) => `M${f(nx - w / 2)} ${f(y - up)}V${f(y - up - h + w / 2)}a${f(w / 2)} ${f(w / 2)} 0 0 1 ${f(w)} 0V${f(y - up)}Z`);
  return piece('land-side', ds) + piece('land-top', [x - at, x + at].map((nx) => rectD(nx - w / 2 - 1, y - up, w + 2, 1.4)));
}
// Portón cerrado al fondo del arco: dos hojas de madera con su junta y dos bandas de herraje.
function portal(x, y, a, kind) {
  const crown = archTop(kind, x, y, a);
  const bands = PORTAL_BANDS.map((dy) => rectD(x - a, y - dy, a * 2, 1.4));
  return piece('gate-wood', archD(kind, x, y, a)) + piece('gate-wood-2', [...bands, rectD(x - 0.6, crown, 1.2, y - crown)]);
}

// Dos faroles junto al arco (se encienden de noche) y el filo de luna en las aristas (solo de noche, mapa-vivo.css).
function lanterns(x, y) {
  const off = CITY.arch + CITY.ring + LANTERN.dx;
  return [x - off, x + off].map((lx) => `<rect class="land-side" x="${f(lx - 0.4)}" y="${f(y - LANTERN.y - 4)}" width=".8" height="4"/><rect class="land-window" data-lamp x="${f(lx - 1.7)}" y="${f(y - LANTERN.y)}" width="3.4" height="4.6" rx="1"/>`).join('');
}
function moon(x, y) {
  const { half, tower: w, towerH, towerD, roofH, body, attic, slab } = CITY;
  const [dx, dy] = depth(towerD);
  const edges = [x - half - w, x + half].flatMap((tx) => {
    const yTop = y - towerH;
    const fl = [tx - 1.5, yTop];
    const apex = [tx + w / 2 + dx / 2, yTop - dy / 2 - roofH];
    return [rectD(tx, yTop, MOON_W, towerH - GATE_PLINTH_H), polyD([fl, apex, [apex[0] + MOON_W, apex[1]], [fl[0] + MOON_W, fl[1]]])];
  });
  return piece('gate-moon', [...edges, rectD(x - half - 2, y - body - attic - slab, half * 2 + 4, MOON_W * 0.8)]);
}

// Guiños al pie de los lienzos (hiedra del Romanticismo, girasoles de la Provenza); yw: el pie de la muralla.
function extras(st, x, yw) {
  const edge = (side) => (side < 0 ? x - CITY.half - CITY.tower : x + CITY.half + CITY.tower + WALL_BACK);
  if (st.extra === 'hiedra') {
    const tower = [x - CITY.half - CITY.tower + IVY_TOWER.dx, yw + 3, IVY_TOWER.w, IVY_TOWER.h];
    return ivy([...IVY_WALL.map(([side, dx, w, h]) => [edge(side) + side * dx, yw + 1, w, h]), tower]);
  }
  if (st.extra === 'girasoles') return sunflowers(SUNFLOWERS.map(([side, dx]) => [edge(side) + side * dx, yw]));
  return '';
}

// La puerta entera, de atrás hacia delante: la muralla (algo retranqueada) con su sombra, zócalo y matas; la sombra
// honda de la puerta; torre izquierda, cuerpo y torre derecha; el lienzo derecho (tapa lo que queda detrás de la cara
// lateral de la torre); el zócalo de la puerta, más alto, con su canto; faroles, guiños y filo de luna.
// style: id de la época o del paisaje de la rama.
export function eraGate(x, y, { locked = false, style = '' } = {}) {
  const st = gateStyle(style);
  const { half, tower: w, arch: a } = CITY;
  const [bx, by] = depth(WALL_BACK);
  const yw = y - by;
  const xl = x - half - w;
  const xr = x + half;
  const wallFoot = (x0, x1) => plinth(x0, x1, yw) + tufts(x0, x1, yw);
  const left = wallRun(st.wall, EDGE.left, xl + bx, yw, st) + wallFoot(EDGE.left, xl);
  const right = wallRun(st.wall, xr + w + bx, EDGE.right, yw, st) + wallFoot(xr + w + bx, EDGE.right);
  const ground = shadeBand(EDGE.left, EDGE.right, yw) + shadeBand(xl, xr + w, y, GATE_SHADE);
  const towers = { left: tower(xl, y, { ...st, side: 'left' }), right: tower(xr, y, { ...st, side: 'right' }) };
  const base = plinth(xl, x - a, y, GATE_PLINTH_H) + plinth(x + a, xr + w, y, GATE_PLINTH_H) + piece('gate-plinth', faceSide(xr + w, y + PLINTH.sink, PLINTH.out, GATE_PLINTH_H + PLINTH.sink, WALL_BACK))
    + tufts(xl, xr + w, y, [[x - a - 4, x + a + 4]]);
  const details = lanterns(x, y) + extras(st, x, yw) + moon(x, y);
  return ground + left + towers.left + gatehouse(x, y, st, locked) + towers.right + right + base + details;
}
