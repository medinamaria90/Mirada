// Escena de un tramo del mapa para la vida de paso (map-critters.js, map-sky.js): lee del paisaje en línea lo que
// tools/mapa_svg.py marca (ríos, lagos, puentes, árboles, huecos libres) y el sendero, estén donde estén, y lo da en
// unidades del SVG con lo necesario para pasarlas a píxeles del tramo (el SVG se estira a lo ancho y a lo alto).

const VIEW_PAD_PX = 96;            // franja de arriba y de abajo que tapan la cabecera y la barra de pestañas
const TRAIL_STEP = 3;              // unidades de sendero entre muestra y muestra
const BIG_TREE = 14;               // alto mínimo (unidades) de un árbol donde se posa un pájaro
const BRIDGE_REACH = 14;           // lo que se alarga el paso del puente más allá de cada orilla
const LAKE_NEAR = 30;              // un puente a esta distancia de un lago lo cruza

const nums = (s) => String(s || '').trim().split(/\s+/).map(Number);
const pairs = (s) => String(s || '').trim().split(/\s+/).filter(Boolean).map((p) => p.split(',').map(Number));

// Centro del río a la altura x: tools/mapa_svg.py → mapa.py rio() ondula las dos orillas a la vez cada 60 unidades
// (curvas cuadráticas, de ahí el 2t(1-t)), así que el cauce serpentea sin cambiar de ancho.
export const RIVER_WAVE = 60;
export function riverCenter(river, x) {
  const span = Math.max(0, Math.min(x, river.x1) - river.x0);
  const i = Math.floor(span / RIVER_WAVE);
  const t = (span - i * RIVER_WAVE) / RIVER_WAVE;
  return river.y + 2 * t * (1 - t) * river.wave * (i % 2 ? -1 : 1);
}

// Muestras del sendero (en unidades del SVG) con su longitud acumulada. El sendero es «M x y» y curvas «C» absolutas
// (path-curve.js segmentsD): se calculan aquí, aplanando cada curva en trocitos rectos. Preguntárselo al navegador punto
// a punto (getPointAtLength) costaba de 30 a 100 ms por tramo en un ordenador y varias veces más en un móvil.
const CURVE_PIECES = 48;           // trocitos rectos por curva (a este paso, el error es de centésimas de unidad)
const PATH_RE = /^M\s*(-?[\d.]+)[\s,]+(-?[\d.]+)((?:\s*C(?:[\s,]*-?[\d.]+){6})*)\s*$/;
const bez = (a, b, c, d, t) => {
  const u = 1 - t;
  return u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
};
export function samplePath(d, step = TRAIL_STEP) {
  const m = PATH_RE.exec(String(d || '').trim());
  if (!m) return null;
  const n = (m[3].match(/-?[\d.]+/g) || []).map(Number);
  let x = Number(m[1]);
  let y = Number(m[2]);
  const out = [{ x, y, l: 0 }];
  let len = 0;
  let next = step;
  for (let i = 0; i + 5 < n.length; i += 6) {
    const [x1, y1, x2, y2, x3, y3] = n.slice(i, i + 6);
    const [x0, y0] = [x, y];
    for (let k = 1; k <= CURVE_PIECES; k++) {
      const t = k / CURVE_PIECES;
      const nx = bez(x0, x1, x2, x3, t);
      const ny = bez(y0, y1, y2, y3, t);
      const piece = Math.hypot(nx - x, ny - y);
      while (piece > 0 && next <= len + piece) {
        const f = (next - len) / piece;
        out.push({ x: x + (nx - x) * f, y: y + (ny - y) * f, l: next });
        next += step;
      }
      len += piece;
      x = nx;
      y = ny;
    }
  }
  return out;
}

function trailSamples(path) {
  if (!path) return [];
  const fast = samplePath(path.getAttribute?.('d'));
  if (fast) return fast;
  if (typeof path.getTotalLength !== 'function') return [];
  const total = path.getTotalLength();
  const out = [];
  for (let l = 0; l <= total; l += TRAIL_STEP) {
    const p = path.getPointAtLength(l);
    out.push({ x: p.x, y: p.y, l });
  }
  return out;
}

// Tramo del sendero que cruza una banda horizontal (un río bajo un puente): de la muestra que entra a la que sale,
// el trozo más cercano a x.
export function trailCrossing(samples, x, yTop, yBottom) {
  const runs = [];
  let run = null;
  samples.forEach((s) => {
    if (s.y >= yTop && s.y <= yBottom) {
      if (!run) { run = []; runs.push(run); }
      run.push(s);
    } else run = null;
  });
  const dist = (r) => Math.min(...r.map((s) => Math.abs(s.x - x)));
  const best = runs.sort((a, b) => dist(a) - dist(b))[0];
  return best && best.length > 1 ? best : null;
}

// Lo que no cambia de un tramo (en unidades del SVG): ríos, lagos, sendero, puentes, árboles y huecos. Se mide una vez por
// paisaje: muestrear el sendero y medir cada árbol fuerza al navegador a calcular la geometría y era lo que más costaba de
// cada escena (un parón visible en un móvil medio).
const fixedParts = new WeakMap();
function fixedOf(li, svg) {
  const trailPath = li.querySelector('.path-trail .trail-fill:not(.is-done)');
  const hit = fixedParts.get(svg);
  if (hit && hit.trailPath === trailPath) return hit;
  const rivers = [...svg.querySelectorAll('[data-river]')].map((g) => {
    const [x0, x1, y, h, wave] = nums(g.dataset.river);
    return { x0, x1, y, h, wave };
  });
  const lakes = [...svg.querySelectorAll('[data-lake]')].map((g) => {
    const [cx, y, rx, ry] = nums(g.dataset.lake);
    return { cx, y, rx, ry };
  });
  const trail = trailSamples(trailPath);
  // Puentes con agua debajo: los del sendero se cruzan por el sendero; los sueltos, de lado a lado del tablero.
  const bridges = [...svg.querySelectorAll('[data-bridge]')].map((g) => {
    const [cx, y, w] = nums(g.dataset.bridge);
    const river = rivers.find((r) => Math.abs(r.y - y) < r.h);
    const lake = lakes.find((k) => Math.abs(k.cx - cx) < k.rx + LAKE_NEAR && Math.abs(k.y - y) < LAKE_NEAR);
    if (!river && !lake) return null;
    const half = (river ? river.h / 2 : 0) + BRIDGE_REACH;
    const run = trailCrossing(trail, cx, y - half, y + half);
    const onTrail = run && run.some((s) => Math.abs(s.x - cx) < w / 2);
    return { cx, y, w, run: onTrail ? run : null };
  }).filter(Boolean);
  const trees = [...svg.querySelectorAll('[data-sway]')].map((g) => {
    const b = g.getBBox();
    return { x: b.x + b.width / 2, y: b.y + Math.min(3, b.height * 0.12), h: b.height };
  }).filter((t) => t.h >= BIG_TREE);
  // sky: alturas por donde el globo del Rococó cruza sin pasar sobre paradas ni carteles (tools/mapa_rococo.py).
  const sky = svg.dataset.sky ? nums(svg.dataset.sky) : [];
  const fixed = { trailPath, rivers, lakes, trail, bridges, trees, sky, free: pairs(svg.dataset.free).map(([x, y]) => ({ x, y })) };
  fixedParts.set(svg, fixed);
  return fixed;
}

export function sceneOf(li) {
  const svg = li?.querySelector('svg.path-land');
  if (!svg || !svg.viewBox?.baseVal) return null;
  const vb = svg.viewBox.baseVal;
  const box = li.getBoundingClientRect();
  if (!box.width || !box.height) return null;
  const sx = box.width / vb.width;
  const sy = box.height / vb.height;
  const view = {
    top: Math.max(0, (VIEW_PAD_PX - box.top) / sy),
    bottom: Math.min(vb.height, (window.innerHeight - VIEW_PAD_PX - box.top) / sy),
  };
  const inView = (y, pad = 0) => y >= view.top + pad && y <= view.bottom - pad;
  const { rivers, lakes, bridges, trees, trail, free, sky } = fixedOf(li, svg);
  return {
    li, svg, box, sx, sy, w: vb.width, h: vb.height, view, inView, rivers, lakes, bridges, trees, trail, free, sky,
    // De unidades del SVG a píxeles del tramo.
    px: (x, y) => [x * sx, y * sy],
  };
}

// Lo que se ve de la escena ahora (con un margen para que nada asome pegado al borde).
export function visibleParts(scene, pad = 12) {
  const { inView } = scene;
  return {
    rivers: scene.rivers.filter((r) => inView(r.y, pad)),
    lakes: scene.lakes.filter((k) => inView(k.y, pad)),
    bridges: scene.bridges.filter((b) => inView(b.y, pad)),
    trees: scene.trees.filter((t) => inView(t.y, pad)),
    free: scene.free.filter((f) => inView(f.y, pad)),
  };
}
