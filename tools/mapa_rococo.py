# Paisaje del Rococó y el Neoclasicismo (lo usa tools/mapa_svg.py): palacio con jardín a la francesa, templete circular
# de columnas, el columpio entre árboles de Fragonard, pabellón chinesco y fuentes con estanque, en el mismo estilo plano
# y con los colores de la paleta. Casi todas sus paradas llevan desvío de rama y sus carteles ocupan el lado ancho, así
# que las viñetas nuevas no van atadas a una parada: se colocan en el primer hueco libre (sin rótulos, nodos, sendero
# ni otras piezas, dentro del margen seguro) cerca de la altura que les toca, repartidas por el tramo.
# Además, el SVG lleva en data-sky las alturas por donde puede cruzar el globo de Montgolfier (map-critters.js): franjas
# de lado a lado sin paradas ni carteles.

S = None   # tools/mapa_svg.py (lo fija registrar)
M = None   # marca/tools/mapa.py

HENO, BLOOM, ORO, CARNE = '#E6D9B8', '#E9BFB5', '#E3C76B', '#E8C9A0'
HUECO = {'xs': (64, 100, 136, 254, 290, 326), 'paso': 15, 'arriba': 50, 'abajo': 30, 'aire': 6, 'nodo': 42, 'sendero': 28,
         'sobre': 26}   # sobre: aire de más encima de rótulos y carteles (con letra grande crecen hacia arriba)
CIELO = {'aire': 34, 'paso': 6}   # el globo, a esta distancia de paradas y carteles


def parterre(x, y, w=72, d=24):
    """Jardín a la francesa sobre el suelo, en la proyección del mapa: el paseo del eje hacia el palacio, que se abre hacia
    quien mira, cuatro parterres en trapecio de seto bajo (con su lateral a la vista) y el pilón elíptico en el centro.
    Sin fondo ni borde: es suelo. x, y: esquina de abajo a la izquierda (lo más cercano)."""
    cx, mid = x + w / 2, y - d / 2
    seto = lambda pts: M.poly([(px, py + 1.6) for px, py in pts], M.VERDE2) + M.poly(pts, M.VERDE)
    out = [M.poly([(cx - 3.5, y - d), (cx + 3.5, y - d), (cx + 7, y), (cx - 7, y)], HENO)]
    for lado in (-1, 1):
        cerca = lambda f: cx + lado * f
        out += [seto([(cerca(6), y - d + 1), (cerca(w * .34), y - d + 1), (cerca(w * .38), mid - 2), (cerca(8), mid - 2)]),
                seto([(cerca(9), mid + 2.5), (cerca(w * .4), mid + 2.5), (cerca(w * .46), y - 1.6), (cerca(11), y - 1.6)]),
                M.poly([(cerca(w * .14), mid - 6), (cerca(w * .26), mid - 6), (cerca(w * .27), mid - 4.4), (cerca(w * .15), mid - 4.4)], HENO)]
    out += [M.E(cx, mid, 8, 3.4, M.T2), M.E(cx, mid - .3, 6.4, 2.5, M.AGUA), M.R(cx - .6, mid - 5, 1.2, 4.6, M.T2)]
    return (y - d, ''.join(out))


def templete(cx, y, r=15):
    """Templete circular de columnas (un tholos neoclásico): gradas, columnata, cornisa y cúpula baja."""
    h, base = r * 1.25, y - 4
    out = [M.sombra(cx + 3, y + 2, r * 1.35, r * .34), M.E(cx, y, r + 4, (r + 4) * .3, M.T3), M.R(cx - r - 4, base, 2 * r + 8, 4, M.T3),
           M.E(cx, base, r + 4, (r + 4) * .3, M.T2), M.R(cx - r + 2, base - h, 2 * r - 4, h, M.T3)]
    for k in (-1, -.55, 0, .55, 1):
        px = cx + k * r * .92
        out += [M.R(px - 1.6, base - h, 3.2, h, M.T2), M.R(px + .6, base - h, 1, h, M.T3)]
    top = base - h
    out += [M.R(cx - r - 1, top - 4, 2 * r + 2, 4, M.T2), M.E(cx, top - 4, r + 1, (r + 1) * .3, M.TOP),
            M.P(f'M{M.f(cx - r)} {M.f(top - 4)}C{M.f(cx - r)} {M.f(top - 4 - r * .8)} {M.f(cx + r)} {M.f(top - 4 - r * .8)} {M.f(cx + r)} {M.f(top - 4)}Z', M.T3),
            M.P(f'M{M.f(cx - r)} {M.f(top - 4)}C{M.f(cx - r)} {M.f(top - 4 - r * .8)} {M.f(cx + r * .45)} {M.f(top - 4 - r * .8)} {M.f(cx + r * .4)} {M.f(top - 4)}Z', M.T2),
            M.R(cx - 1, top - 4 - r * .62 - 5, 2, 5, M.T3)]
    return (y, ''.join(out))


def columpio(x, y, ancho=30):
    """El columpio de Fragonard: la rama entre dos árboles (van aparte), las cuerdas y una dama de rosa en el asiento."""
    sx = x + ancho / 2
    cuerda = lambda cx: M.R(cx - .4, y - 20, .8, 13, M.T3)
    out = [M.sombra(sx + 1, y + 1, 6, 1.6), M.R(x + 2, y - 21, ancho - 4, 1.8, M.T3, rx=.9), cuerda(sx - 4), cuerda(sx + 4), M.R(sx - 5, y - 8, 10, 1.6, M.T3, rx=.8),
           M.poly([(sx - 1, y - 14), (sx - 6, y - 7.6), (sx + 5, y - 7.6), (sx + 1.6, y - 14)], BLOOM), M.C(sx, y - 15.6, 1.9, CARNE), M.E(sx - .4, y - 17.2, 2.8, 1, ORO)]
    return (y + 1, ''.join(out))


def pabellon(x, y, w=18, h=12, d=10):
    """Pabellón chinesco: cuerpo claro con ventanas en arco y doble tejado de aleros curvados hacia arriba, con remate dorado."""
    dx, dy = d * M.KX, d * M.KY
    cx = x + w / 2 + dx / 2
    alero = lambda ancho, base, alto: M.P(f'M{M.f(cx - ancho)} {M.f(base)}Q{M.f(cx - ancho * .6)} {M.f(base - 1)} {M.f(cx - ancho * .5)} {M.f(base - alto)}'
                                          f'H{M.f(cx + ancho * .5)}Q{M.f(cx + ancho * .6)} {M.f(base - 1)} {M.f(cx + ancho)} {M.f(base)}Q{M.f(cx)} {M.f(base - 2.4)} {M.f(cx - ancho)} {M.f(base)}Z', M.TEJA)
    out = [M.sombra(cx, y - dy / 2 + 3, w * .8, w * .25), M.poly([(x + w, y), (x + w, y - h), (x + w + dx, y - h - dy), (x + w + dx, y - dy)], M.T3), M.R(x, y - h, w, h, M.TOP),
           M.ventanas(x, y - h, w, h, 2, 1, arco=True, vw=4, vh=6), alero(w * .78, y - h + 1, 6), M.R(cx - w * .28, y - h - 9, w * .56, 4, M.TOP),
           alero(w * .5, y - h - 7, 5), M.R(cx - .5, y - h - 16, 1, 4, M.T3), M.C(cx, y - h - 16.5, 1.6, ORO)]
    return (y, ''.join(out))


def palacio(x, y):
    """Palacio de recreo con su jardín a la francesa delante (un guiño a Versalles, sin copiarlo): cuerpo central más
    alto con frontón y dos alas más bajas y algo retrasadas, en la misma perspectiva que las casas; el jardín, en el suelo."""
    techo = dict(teja=M.PIZARRA, teja2=M.PIZARRA2)
    frontis = (y - 15.5, M.poly([(x - 8, y - 38), (x, y - 44), (x + 8, y - 38)], M.T2) + M.R(x - 8.5, y - 38.6, 17, 1.4, M.T3))
    return [M.casa_larga(x - 40, y - 18, 28, 15, 12, win=(3, 1), arco=True, **techo), M.casa_larga(x + 12, y - 18, 28, 15, 12, win=(3, 1), arco=True, **techo),
            M.casa_larga(x - 13, y - 16, 26, 22, 14, win=(3, 2), arco=True, **techo), frontis,
            M.cono(x - 48, y - 14, 18), M.cono(x + 50, y - 16, 18), M.parterre(x - 36, y + 12)]


def estanque(x, y):
    return [M.lago(x, y + 10, 30, 9), M.fuente(x, y + 2, 16), M.podado(x - 42, y + 6), M.podado(x + 34, y + 6)]


# Viñetas que se colocan en huecos, cada una una función (x, y) → piezas: palacio con su jardín, templete, columpio,
# pabellón chinesco, estanque, invernadero de naranjos (orangerie) con su jardín delante y un templete pequeño. Los
# jardines a la francesa van siempre delante de un edificio, en el suelo.
NUEVAS = [lambda x, y: palacio(x, y), lambda x, y: [M.templete(x, y + 8), M.cono(x - 30, y + 6, 22), M.cono(x + 30, y + 4, 20)],
          lambda x, y: [M.arbol(x - 15, y + 8, 9), M.arbol(x + 15, y + 8, 9), M.columpio(x - 15, y + 8), M.podado(x + 32, y + 10, 12, 10)],
          lambda x, y: [M.pabellon(x - 9, y + 8), M.cono(x - 24, y + 8, 18)], lambda x, y: estanque(x, y),
          lambda x, y: [M.casa_larga(x - 26, y - 8, 52, 14, 12, win=(5, 1), arco=True), M.naranjo(x - 36, y - 4, 8), M.naranjo(x + 38, y - 6, 8),
                        M.parterre(x - 34, y + 18, 68, 22)],
          lambda x, y: [M.templete(x, y + 8, 12), M.podado(x - 30, y + 10, 12, 10), M.podado(x + 22, y + 10, 12, 10)]]


def _bloqueos(out, puntos):
    """Cajas (x0, y0, x1, y1) por donde no puede ir una viñeta nueva: rótulos y carteles, paradas y lo ya pintado."""
    a, n = HUECO['aire'], HUECO['nodo']
    cajas = [(r['x0'] - a, r['y0'] - HUECO['sobre'], r['x1'] + a, r['y1'] + a) for r in S.LIBRE['rotulos']]
    cajas += [(x - n, y - n, x + n, y + n) for x, y in puntos]
    for _, svg in out:
        c = svg and S.MG.caja(svg)
        if c and c[2] - c[0] < S.MG.ANCHO_SUELTO:
            cajas.append((c[0] - a, c[1] - a, c[2] + a, c[3] + a))
    return cajas


def _cabe(piezas, cajas):
    if any(not svg for _, svg in piezas):
        return False   # alguna pieza cayó bajo un rótulo
    c = [S.MG.caja(svg) for _, svg in piezas]
    x0, y0, x1, y1 = min(b[0] for b in c), min(b[1] for b in c), max(b[2] for b in c), max(b[3] for b in c)
    if x0 < S.MG.SEGURO['izq'] or x1 > S.W - S.MG.SEGURO['der']:
        return False
    road = S.LIBRE.get('road')
    if road and any(x0 - HUECO['sendero'] < road(yy) < x1 + HUECO['sendero'] for yy in range(int(y0), int(y1) + 1, 4)):
        return False
    return not any(x0 < b[2] and b[0] < x1 and y0 < b[3] and b[1] < y1 for b in cajas)


def colocar(out, puntos, h):
    """Pone cada viñeta nueva en el primer hueco que le cabe, empezando por su altura en el reparto del tramo."""
    nuevas = []
    for k, vineta in enumerate(NUEVAS):
        meta = h * (k + .5) / len(NUEVAS)
        sitios = sorted(((x, y) for y in range(HUECO['arriba'], int(h) - HUECO['abajo'], HUECO['paso']) for x in HUECO['xs']),
                        key=lambda s: (abs(s[1] - meta), s[0]))
        cajas = _bloqueos(out + nuevas, puntos)
        for x, y in sitios:
            antes = {k2: list(v) for k2, v in S.OCUPADO.items()}
            piezas = vineta(x, y)
            if _cabe(piezas, cajas):
                nuevas += piezas
                break
            for k2, v in antes.items():
                S.OCUPADO[k2][:] = v
    return nuevas


def deco_rococo(p, h):
    out = []
    x = S.lado(p[0])     # palacio con escalinata y jardín a la francesa
    out += [M.casa_larga(x - 40, p[0][1] + 10, 80, 26, 16, win=(5, 1), arco=True, teja=M.PIZARRA, teja2=M.PIZARRA2), M.escalinata(x - 22, p[0][1] + 13, 44),
            M.cono(x - 48, p[0][1] + 16, 26), M.cono(x + 48, p[0][1] + 16, 26), M.podado(x - 36, p[0][1] + 30, 12, 10), M.podado(x + 24, p[0][1] + 30, 12, 10)]
    if len(p) > 1:
        x = S.lado(p[1])  # estanque con fuente y tilos recortados
        out += [M.lago(x, p[1][1] + 14, 38, 12), M.fuente(x, p[1][1] + 2, 18), M.podado(x - 48, p[1][1] + 8), M.podado(x + 32, p[1][1] + 8),
                M.podado(x - 48, p[1][1] + 28), M.podado(x + 32, p[1][1] + 28), M.cono(x - 24, p[1][1] + 34, 18), M.cono(x + 20, p[1][1] + 34, 18)]
    if len(p) > 2:
        x = S.lado(p[2])  # templete neoclásico
        out += [M.arcada(x - 22, p[2][1] + 12, 44, 28, 14, 1), (p[2][1] + 13, M.R(x - 16, p[2][1] - 22, 32, 6, M.T3)), M.columna(x - 32, p[2][1] + 12, 28),
                M.columna(x + 32, p[2][1] + 12, 28), M.cono(x - 48, p[2][1] + 14, 24), M.cono(x + 48, p[2][1] + 14, 24)]
    out += S.seguidas(p, 3, [
        lambda x, y, i: [M.casa_larga(x - 24, y + 12, 48, 20, 14, win=(3, 1), arco=True, teja=M.PIZARRA, teja2=M.PIZARRA2), M.cono(x - 38, y + 16, 22), M.cono(x + 38, y + 16, 22)],
        lambda x, y, i: [M.casa(x - 20, y + 14, 20, 13, 10), M.campos(x - 40, y + 32, 60, 14), M.almiar(x + 20, y + 18, 13), M.arbol(x + 40, y + 8, 8)],
        lambda x, y, i: [M.columna(x - 14, y + 10, 30), M.columna(x + 14, y + 10, 30), M.cono(x - 36, y + 14, 22), M.podado(x + 30, y + 26, 12, 10)],
        lambda x, y, i: [M.molino(x - 8, y + 12, 18, 30), M.arbol(x + 26, y + 16, 9), M.arbol(x - 36, y + 20, 7)],
        lambda x, y, i: estanque(x, y + 8),
    ], 'rococo')
    puntos = [(q[0], q[1] + S.VINETA_SUBE) for q in p]
    out += colocar(out, puntos, h)
    return out + S.margenes(p, h, lambda x, y, i: S.conos(x, y, i) if i % 2 else M.podado(x - 6, y, 12, 10))


def cielo(era):
    """Alturas (y) por donde el globo puede cruzar de lado a lado sin pasar por encima de paradas ni carteles."""
    a = CIELO['aire']
    malas = [(r['y0'] - a, r['y1'] + a) for r in era.get('labels', [])] + [(q['y'] - a - 20, q['y'] + a + 20) for q in era['points']]
    return [y for y in range(a, era['h'] - a, CIELO['paso']) if not any(y0 < y < y1 for y0, y1 in malas)]


PIEZAS = {'parterre': parterre, 'templete': templete, 'columpio': columpio, 'pabellon': pabellon}


def registrar(mod, m):
    """Pone las piezas nuevas en mapa.py (antes de que mapa_svg.py las envuelva) y da el paisaje y el cielo del globo."""
    global S, M
    S, M = mod, m
    for nombre, pieza in PIEZAS.items():
        setattr(M, nombre, pieza)
    return deco_rococo, cielo
