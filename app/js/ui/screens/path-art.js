// Dibujos propios del mapa (SVG en línea, coordenadas de diseño de ancho 390): la puerta de salida (muralla con
// su puerta de ciudad y tejados asomando) y «Tu museo» arriba. Los colores van por clases land-* (las
// variables --map-* de brand.css); los árboles llevan data-sway (se mecen con el viento) y las ventanas que se
// encienden de noche, data-lamp (map-land.js las copia a la capa de luces).

import { START_PLAZA, START_GATE_X, START_GATE_Y, f } from './path-layout.js';

const KX = 0.5;   // falsa 3D: la profundidad va hacia arriba y a la derecha
const KY = 0.3;

const cypress = (x, y, h, w = 6) => {
  const body = (k) => `M${f(x)} ${f(y)}C${f(x - w)} ${f(y - h * 0.35)} ${f(x - w)} ${f(y - h * 0.78)} ${f(x)} ${f(y - h)}C${f(x + w * k)} ${f(y - h * 0.78)} ${f(x + w * k)} ${f(y - h * 0.35)} ${f(x)} ${f(y)}Z`;
  return `<g data-sway="${f(x)}"><ellipse class="land-shade" cx="${f(x + 2)}" cy="${f(y + 1)}" rx="${f(w * 1.6)}" ry="${f(w * 0.5)}"/><path class="land-leaf-2" d="${body(1)}"/><path class="land-leaf" d="${body(0.3)}"/></g>`;
};
const tree = (x, y, r) => `<g data-sway="${f(x)}"><ellipse class="land-shade" cx="${f(x + 2)}" cy="${f(y + 1)}" rx="${f(r * 1.1)}" ry="${f(r * 0.35)}"/><rect class="land-side" x="${f(x - 1.5)}" y="${f(y - r * 0.9)}" width="3" height="${f(r * 0.9)}"/><circle class="land-leaf-2" cx="${f(x)}" cy="${f(y - r * 1.4)}" r="${f(r)}"/><circle class="land-leaf" cx="${f(x - r * 0.18)}" cy="${f(y - r * 1.55)}" r="${f(r * 0.8)}"/></g>`;
const flowers = (x, y) => `<ellipse class="land-leaf-2" cx="${f(x)}" cy="${f(y)}" rx="7" ry="2.6"/>${[[-4, -1, 'bloom'], [0, -2.2, 'top'], [3.6, -.6, 'gold'], [-1, .6, 'bloom'], [5.4, -2, 'bloom']].map(([dx, dy, c]) => `<circle class="land-${c}" cx="${f(x + dx)}" cy="${f(y + dy)}" r="1.4"/>`).join('')}`;
// Sombra suave al pie, como la de las casas del paisaje (elipse translúcida, algo corrida a la derecha por la luz).
const SHADE_RY = 4;
const SHADE_DX = 3;
const SHADE_DY = 2;
const shade = (x0, x1, y, ry = SHADE_RY, dx = SHADE_DX) => `<ellipse class="land-shade" cx="${f((x0 + x1) / 2 + dx)}" cy="${f(y + SHADE_DY)}" rx="${f((x1 - x0) / 2)}" ry="${ry}"/>`;
const wall = (x0, x1, y, h) => {
  const d = 8 * KX;
  const merlons = Array.from({ length: Math.floor((x1 - x0) / 10) }, (_, i) => `<rect class="land-front" x="${f(x0 + 2 + i * 10)}" y="${f(y - h - 4)}" width="5" height="4"/>`).join('');
  return `${shade(x0, x1 + d, y)}<path class="land-top" d="M${f(x0)} ${f(y - h)}H${f(x1)}L${f(x1 + d)} ${f(y - h - d * KY / KX)}H${f(x0 + d)}Z"/><rect class="land-front" x="${f(x0)}" y="${f(y - h)}" width="${f(x1 - x0)}" height="${f(h)}"/>${merlons}`;
};
const roof = (x, y, w, h) => `<rect class="land-front" x="${f(x)}" y="${f(y - h)}" width="${f(w)}" height="${f(h)}"/><path class="land-tile" d="M${f(x - 1)} ${f(y - h)}H${f(x + w + 1)}L${f(x + w - 2 + 6 * KX)} ${f(y - h - 9)}H${f(x + 2)}Z"/><rect class="land-window" data-lamp x="${f(x + w / 2 - 2)}" y="${f(y - h + 3)}" width="4" height="5" rx="1"/>`;

const PY = START_PLAZA.y;
const GATE = { left: 173, right: 231, y: START_GATE_Y, tower: 14, h: 38 };   // la puerta, donde el sendero va casi recto
const START_BACK = `${cypress(28, 80, 30)}${cypress(112, 82, 24)}${roof(56, 74, 20, 9)}${roof(262, 80, 22, 10)}${roof(296, 79, 26, 12)}
      <rect class="land-front" x="326" y="44" width="12" height="36"/><path class="land-side" d="M338 80V44L344 40.4V76.4Z"/><path class="land-top" d="M326 44H338L344 40.4H332Z"/><path class="land-tile" d="M325 44H339L335 22Z"/><path class="land-tile-2" d="M339 44L344 40.4L335 22Z"/><path class="land-window" data-lamp d="M330 56V51a2 2 0 0 1 4 0V56Z"/>
      ${wall(-10, GATE.left, GATE.y, 18)}${wall(GATE.right + GATE.tower, 400, GATE.y, 18)}
      ${tree(30, PY + 6, 8)}${tree(134, PY + 2, 7)}${cypress(132, PY + 20, 22)}
      ${flowers(232, PY + 28)}${flowers(340, PY + 24)}${flowers(176, PY + 26)}${flowers(136, PY + 24)}`;
// La primera época entra por la misma puerta de ciudad que las demás, abierta en la muralla (delante del sendero); el
// sendero llega desde abajo y cruza su arco, donde está su medallón.
const START_GATE = { x: START_GATE_X, y: GATE.y };
export const startPlace = () => eraPlace(START_GATE.x, START_GATE.y).box;
export const startArt = () => ({ back: START_BACK, front: eraGate(START_GATE.x, START_GATE.y) });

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

// Puerta de ciudad al entrar en cada época (la época es un lugar, docs/eval/plan-camino-r5.md): dos torreones de tejado
// cónico, el sendero pasa por su arco, donde va el medallón de la época (path-lore.js), y el nombre va en una placa en el
// ático (path-signs.js). Mismo tamaño en todas las épocas. Cerrada: portón de madera en el arco. x, y: centro del paso,
// al pie.
const CITY = { half: 68, body: 50, side: 7, arch: 15, tower: 17, towerH: 80, roof: 19, attic: 28 };
const CITY_W = (CITY.half + CITY.tower) * 2;
const GATE_SHADE_RY = 6;
const GATE_CONTACT_RY = 2.6;                    // la sombra de contacto, más marcada justo al pie
const PLINTH = { h: 5, sink: 1.5, out: 1 };     // zócalo: alto, lo que se hunde en el suelo y lo que sobresale
// Nombre de la placa del ático: el de la época sin paréntesis, en una o dos líneas de capitales. Si no cabe, uno corto
// fiel a lo que hay al cruzar la puerta (la época de Van Eyck empieza por el Renacimiento del Norte; «Manierismo» sigue
// en su tramo y en la presentación). Nunca se parte una palabra: dos líneas por palabras enteras.
const SHORT = { 'Manierismo y Renacimiento del Norte': 'Renacimiento del Norte' };
export const inscription = (name) => SHORT[name] || String(name).replace(/\s*\(.*\)\s*$/, '');
// Caja de la puerta (toda ella), con el sitio del ático en fracciones de la caja.
export function eraPlace(x, y) {
  const top = y - CITY.towerH - CITY.roof;
  const hh = y - top;
  return {
    box: { x0: x - CITY.half - CITY.tower, x1: x + CITY.half + CITY.tower, y, top, atticAt: CITY.body / hh, atticH: CITY.attic / hh, atticW: (CITY.half * 2 - 6) / CITY_W },
  };
}
// Tejado en pirámide sobre el prisma de la torre: cara frontal clara y cara lateral más oscura, con el mismo desplazamiento
// que la cara lateral de la torre (la luz viene de arriba a la izquierda); el pico, sobre el centro de la planta.
const cone = (x, y, w, d) => {
  const ax = x + w / 2 + d / 2;
  const ay = y - d * .3 - CITY.roof;
  return `<path class="land-tile" d="M${f(x - 1.5)} ${f(y)}H${f(x + w + 1.5)}L${f(ax)} ${f(ay)}Z"/><path class="land-tile-2" d="M${f(x + w + 1.5)} ${f(y)}L${f(x + w + d + .5)} ${f(y - d * .6)}L${f(ax)} ${f(ay)}Z"/>`;
};
const townTower = (x, y) => {
  const { tower: w, towerH: h, side: d } = CITY;
  return `<path class="land-side" d="M${f(x + w)} ${f(y)}V${f(y - h)}L${f(x + w + d)} ${f(y - h - d * .6)}V${f(y - d * .6)}Z"/><rect class="land-front" x="${f(x)}" y="${f(y - h)}" width="${w}" height="${h}"/>
    <path class="land-window" data-lamp d="M${f(x + w / 2 - 2)} ${f(y - h + 18)}V${f(y - h + 12)}a2 2 0 0 1 4 0V${f(y - h + 18)}Z"/>${cone(x, y - h, w, d)}`;
};
export function eraGate(x, y, { locked = false } = {}) {
  const { half, body, arch, attic, side: d } = CITY;
  const leaves = locked ? `<path class="land-side" d="M${f(x - arch)} ${f(y)}V${f(y - body + 18)}Q${f(x)} ${f(y - body + 4)} ${f(x + arch)} ${f(y - body + 18)}V${f(y)}Z"/><rect class="land-front" x="${f(x - .6)}" y="${f(y - body + 8)}" width="1.2" height="${f(body - 8)}"/>` : '';
  const x0 = x - half - CITY.tower;
  const x1 = x + half + CITY.tower;
  // Sombra de la puerta en el suelo, la misma que la de las casas y la de la muralla (suave, al pie), y la del vano sobre el
  // sendero que pasa por el arco.
  const shadow = shade(x0, x1 + d, y, GATE_SHADE_RY, 0) + shade(x0 + 4, x1 + d - 4, y - 1, GATE_CONTACT_RY, 0);
  // Zócalo de piedra más oscura al pie de muros y torres, algo hundido en el suelo: la puerta pesa y asienta.
  const plinth = (a, b) => `<rect class="land-side" x="${f(a)}" y="${f(y - PLINTH.h)}" width="${f(b - a)}" height="${f(PLINTH.h + PLINTH.sink)}"/>`;
  const base = `${plinth(x0 - PLINTH.out, x - arch)}${plinth(x + arch, x1 + PLINTH.out)}<path class="land-side" d="M${f(x1 + PLINTH.out)} ${f(y + PLINTH.sink)}V${f(y - PLINTH.h)}L${f(x1 + d + PLINTH.out)} ${f(y - PLINTH.h - d * .6)}V${f(y + PLINTH.sink - d * .6)}Z"/>`;
  const vault = `<path class="gate-vault" d="M${f(x - arch)} ${f(y)}V${f(y - body + 18)}Q${f(x)} ${f(y - body + 4)} ${f(x + arch)} ${f(y - body + 18)}V${f(y)}Z"/>`;
  // Dos faroles junto al arco (se encienden de noche) y el filo de luna en las aristas de la puerta.
  const lantern = (lx) => `<rect class="land-side" x="${f(lx - .4)}" y="${f(y - body + 8)}" width=".8" height="4"/><rect class="land-window" data-lamp x="${f(lx - 1.6)}" y="${f(y - body + 12)}" width="3.2" height="4.4" rx="1"/>`;
  const moon = `<path class="gate-moon" d="M${f(x0)} ${f(y)}V${f(y - CITY.towerH)}M${f(x - half)} ${f(y - body - attic)}H${f(x + half)}M${f(x + half)} ${f(y - CITY.towerH)}V${f(y)}"/>`;
  return `${shadow}
    <path class="land-side" d="M${f(x + half)} ${f(y)}V${f(y - body - attic)}L${f(x + half + d)} ${f(y - body - attic - d * .6)}V${f(y - d * .6)}Z"/>
    <path class="land-front" d="M${f(x - half)} ${f(y)}V${f(y - body - attic)}H${f(x + half)}V${f(y)}H${f(x + arch)}V${f(y - body + 18)}Q${f(x)} ${f(y - body + 4)} ${f(x - arch)} ${f(y - body + 18)}V${f(y)}Z"/>
    <rect class="land-top" x="${f(x - half - 1)}" y="${f(y - body - 1.5)}" width="${f(half * 2 + 2)}" height="1.5"/>
    <path class="land-top" d="M${f(x - half - 2)} ${f(y - body - attic)}H${f(x + half + 2)}L${f(x + half + 2 + d)} ${f(y - body - attic - d * .6)}H${f(x - half - 2 + d)}Z"/>
    <path class="land-side" d="M${f(x + arch - 3.5)} ${f(y)}V${f(y - body + 18)}Q${f(x)} ${f(y - body + 6.5)} ${f(x - arch)} ${f(y - body + 18)}Q${f(x)} ${f(y - body + 4)} ${f(x + arch)} ${f(y - body + 18)}V${f(y)}Z"/>
    ${vault}${leaves}${lantern(x - arch - 6)}${lantern(x + arch + 6)}${townTower(x - half - CITY.tower, y)}${townTower(x + half, y)}${base}${moon}`;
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
