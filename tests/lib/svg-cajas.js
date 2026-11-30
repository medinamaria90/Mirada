// Lectura mínima de los SVG del mapa para las pruebas (sin navegador): las formas en orden de pintado, con los grupos
// que las contienen, y la caja (x0, y0, x1, y1) de cada una o de un grupo entero. Las curvas cuentan por sus puntos de
// control y los arcos por sus extremos (en el mapa, arcos pequeños dentro de su fachada: ventanas, arcos de soportal).

const TAG = /<(\/?)([a-zA-Z]+)((?:\s+[a-zA-Z:-]+="[^"]*")*)\s*(\/?)>/g;
const ATTR = /([a-zA-Z:-]+)="([^"]*)"/g;
const SHAPES = new Set(['path', 'rect', 'circle', 'ellipse', 'polygon']);
const attrsOf = (s) => Object.fromEntries([...s.matchAll(ATTR)].map((m) => [m[1], m[2]]));

// Formas en orden: { tag, attrs, groups } (groups: los atributos de cada <g> que la contiene, de fuera adentro).
export function shapesOf(svg) {
  const out = [];
  const stack = [];
  for (const m of svg.matchAll(TAG)) {
    const [, close, tag, rest, self] = m;
    if (tag === 'g') {
      if (close) stack.pop();
      else if (!self) stack.push(attrsOf(rest));
    } else if (!close && SHAPES.has(tag)) out.push({ tag, attrs: attrsOf(rest), groups: [...stack] });
  }
  return out;
}

const NUM = /-?\d*\.?\d+(?:e-?\d+)?/g;
const ARGS = { M: 2, L: 2, T: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, A: 7, Z: 0 };
function pathPoints(d) {
  const pts = [];
  let x = 0;
  let y = 0;
  let start = [0, 0];
  for (const [, cmd, args] of d.matchAll(/([A-Za-z])([^A-Za-z]*)/g)) {
    const up = cmd.toUpperCase();
    const rel = cmd !== up;
    const nums = (args.match(NUM) || []).map(Number);
    const n = ARGS[up];
    if (!n) { [x, y] = start; continue; }
    for (let i = 0; i + n <= nums.length; i += n) {
      const g = nums.slice(i, i + n);
      const bx = rel ? x : 0;
      const by = rel ? y : 0;
      if (up === 'H') x = bx + g[0];
      else if (up === 'V') y = by + g[0];
      else if (up === 'A') { x = bx + g[5]; y = by + g[6]; }
      else {
        for (let k = 0; k < n - 2; k += 2) pts.push([bx + g[k], by + g[k + 1]]);
        x = bx + g[n - 2];
        y = by + g[n - 1];
      }
      pts.push([x, y]);
      if (up === 'M' && i === 0) start = [x, y];
    }
  }
  return pts;
}

// Caja de una forma: { x0, y0, x1, y1 }.
export function boxOf({ tag, attrs: a }) {
  const n = (k) => Number(a[k] || 0);
  if (tag === 'rect') return { x0: n('x'), y0: n('y'), x1: n('x') + n('width'), y1: n('y') + n('height') };
  if (tag === 'circle') return { x0: n('cx') - n('r'), y0: n('cy') - n('r'), x1: n('cx') + n('r'), y1: n('cy') + n('r') };
  if (tag === 'ellipse') return { x0: n('cx') - n('rx'), y0: n('cy') - n('ry'), x1: n('cx') + n('rx'), y1: n('cy') + n('ry') };
  const pts = tag === 'polygon' ? (a.points.match(NUM) || []).map(Number).reduce((o, v, i) => (i % 2 ? o[o.length - 1].push(v) : o.push([v]), o), []) : pathPoints(a.d || '');
  return { x0: Math.min(...pts.map((p) => p[0])), y0: Math.min(...pts.map((p) => p[1])), x1: Math.max(...pts.map((p) => p[0])), y1: Math.max(...pts.map((p) => p[1])) };
}

export const union = (boxes) => boxes.reduce((u, b) => ({ x0: Math.min(u.x0, b.x0), y0: Math.min(u.y0, b.y0), x1: Math.max(u.x1, b.x1), y1: Math.max(u.y1, b.y1) }));
const isShade = (s) => /\bk-shade\b|\bland-shade\b/.test(s.attrs.class || '');

// Piezas del paisaje: cada grupo con el atributo dado (data-edificio, data-sway…), con su caja sin sombras.
export function piecesOf(svg, attr) {
  const shapes = shapesOf(svg);
  const pieces = new Map();
  for (const s of shapes) {
    const g = s.groups.find((a) => attr in a);
    if (!g || isShade(s)) continue;
    if (!pieces.has(g)) pieces.set(g, { attrs: g, shapes: [] });
    pieces.get(g).shapes.push(s);
  }
  return [...pieces.values()].map((p) => ({ ...p, box: union(p.shapes.map(boxOf)) }));
}
