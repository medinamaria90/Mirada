// Qué tapa cada luz del mapa (sin DOM). Las luces de las ventanas van en una capa propia por encima del paisaje
// (map-land.js: se encienden y parpadean capas enteras), así que hay que devolverles el orden de profundidad: a cada luz
// la tapa todo lo opaco que en su dibujo se pinta después que ella y la pisa (la casa, el árbol o la torre de delante).

export const LAMP_REACH = 1.2;   // el halo de la luz (--map-lamp-halo / 2): también se tapa

const overlaps = (a, b, pad) => a.x - pad < b.x + b.w && b.x - pad < a.x + a.w && a.y - pad < b.y + b.h && b.y - pad < a.y + a.h;

// items: lo que pinta el dibujo, en su orden ({ box: { x, y, w, h }, lamp, clear }: lamp, una luz; clear, algo que no
// tapa, como una sombra translúcida u otra luz). Devuelve, por índice de cada luz tapada, los índices de lo que la tapa.
export function lampCovers(items) {
  const covers = new Map();
  items.forEach((item, i) => {
    if (!item.lamp) return;
    const over = [];
    for (let j = i + 1; j < items.length; j++) {
      const other = items[j];
      if (!other.lamp && !other.clear && overlaps(item.box, other.box, LAMP_REACH)) over.push(j);
    }
    if (over.length) covers.set(i, over);
  });
  return covers;
}
