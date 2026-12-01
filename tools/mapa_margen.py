# Margen seguro del mapa (lo usa tools/mapa_svg.py): ninguna casa ni edificio queda cortado por el borde de la pantalla
# ni debajo de la barra lateral de desplazamiento (a la derecha, ~30 px del borde; en un móvil de 360 px, ~33 unidades).
#
# Las piezas de edificio llevan una marca (MARCA) al pintarse. Antes de ordenar el paisaje, se agrupan las piezas que
# están juntas (la viñeta: casas, torre y sus árboles) y, si algún edificio del grupo se sale del margen, el grupo entero
# se corre hacia dentro, sin deshacer la composición; igual en vertical, si una torre asoma por encima (o por debajo) de
# su tramo, que la recortaría. El agua, sus barcas y los puentes no se corren (la app lee su sitio). Las farolas sueltas
# (sin edificio en su grupo) no se pintan, ni los árboles que se montan sobre una fuente, farola, obelisco o columna.
# Correr una pieza es sumar dx a sus x (y dy a sus y): atributos x/cx (y/cy) y las coordenadas absolutas de sus trazos
# (M L H V C Q A); las relativas no cambian.
import re

MARCA = '<!--edificio:'            # + nombre de la pieza + '-->'
MARCA_RE = re.compile(r'<!--edificio:([a-z_]+)-->')
FAROLA = '<!--farola-->'           # una farola solo tiene sentido junto a un edificio o una plaza: suelta, se quita
SEGURO = {'izq': 6, 'der': 40}     # unidades de diseño (ancho 390) libres a cada lado: la barra y algo de aire
JUNTOS = {'dy': 40, 'dx': 14}      # dos piezas son del mismo grupo si sus bases y sus anchos están así de cerca
ANCHO_SUELTO = 150                 # lo más ancho (ríos, setos, campos largos) no se agrupa ni se corre
QUIETO = re.compile(r'data-(?:river|lake|boat|bridge)=')

NUM = re.compile(r'-?\d*\.?\d+(?:e-?\d+)?')
TRAZO = re.compile(r'([A-Za-z])([^A-Za-z]*)')
D = re.compile(r'(<path\b[^>]*?\sd=")([^"]*)(")')
ATRIB_X = re.compile(r'(\s(?:x|cx|data-sway)=")(-?[\d.]+)(")')
ATRIB_Y = re.compile(r'(\s(?:y|cy)=")(-?[\d.]+)(")')
TRAMO = {'arriba': 3, 'abajo': 2}  # aire dentro del tramo: lo que se sale de su dibujo se recorta
MONUMENTOS = {'fuente', 'farola', 'obelisco', 'columna', 'parterre'}
TAPA = .05                         # un árbol que tapa más que esto de un monumento (o al revés) se quita
SOMBRA = re.compile(r'<ellipse[^>]*fill="rgba\([^)]*\)"[^>]*/>')
# Posición de las x y de las y en cada grupo de parámetros de un comando absoluto (cuántos lleva, cuáles son x y cuáles y).
XS = {'M': (2, (0,)), 'L': (2, (0,)), 'T': (2, (0,)), 'H': (1, (0,)), 'C': (6, (0, 2, 4)), 'S': (4, (0, 2)), 'Q': (4, (0, 2)), 'A': (7, (5,))}
YS = {'M': (2, (1,)), 'L': (2, (1,)), 'T': (2, (1,)), 'V': (1, (0,)), 'C': (6, (1, 3, 5)), 'S': (4, (1, 3)), 'Q': (4, (1, 3)), 'A': (7, (6,))}


def _f(v):
    r = round(v, 1)
    return str(int(r)) if r == int(r) else str(r)


def _correr_d(d, dx, dy):
    out = []
    for cmd, args in TRAZO.findall(d):
        if cmd not in XS and cmd not in YS:
            out.append(cmd + args)
            continue
        px, xs = XS.get(cmd, (1, ()))
        py, ys = YS.get(cmd, (1, ()))
        nums = [float(n) for n in NUM.findall(args)]
        nums = [n + dx if i % px in xs else n + dy if i % py in ys else n for i, n in enumerate(nums)]
        out.append(cmd + ' '.join(_f(n) for n in nums))
    return ''.join(out)


def correr(svg, dx, dy=0):
    """La pieza, dx unidades a la derecha (o a la izquierda si dx < 0) y dy hacia abajo (o arriba)."""
    if not dx and not dy:
        return svg
    svg = ATRIB_X.sub(lambda m: f'{m.group(1)}{_f(float(m.group(2)) + dx)}{m.group(3)}', svg)
    svg = ATRIB_Y.sub(lambda m: f'{m.group(1)}{_f(float(m.group(2)) + dy)}{m.group(3)}', svg)
    return D.sub(lambda m: m.group(1) + _correr_d(m.group(2), dx, dy) + m.group(3), svg)


def _tapa(a, b):
    ix, iy = min(a[2], b[2]) - max(a[0], b[0]), min(a[3], b[3]) - max(a[1], b[1])
    area = lambda c: max((c[2] - c[0]) * (c[3] - c[1]), 1)
    return ix * iy / min(area(a), area(b)) if ix > 0 and iy > 0 else 0


def caja(svg):
    """(x0, y0, x1, y1) de lo que pinta la pieza, sin sus sombras (elipses translúcidas que pueden asomar)."""
    svg = SOMBRA.sub('', svg)
    xs, ys = [], []
    for m in re.finditer(r'<rect\b[^>]*>', svg):
        a = dict(re.findall(r'\s([a-z-]+)="([^"]*)"', m.group(0)))
        xs += [float(a['x']), float(a['x']) + float(a['width'])]
        ys += [float(a['y']), float(a['y']) + float(a['height'])]
    for m in re.finditer(r'<(?:circle|ellipse)\b[^>]*>', svg):
        a = dict(re.findall(r'\s([a-z-]+)="([^"]*)"', m.group(0)))
        rx, ry = float(a.get('r') or a.get('rx')), float(a.get('r') or a.get('ry'))
        xs += [float(a['cx']) - rx, float(a['cx']) + rx]
        ys += [float(a['cy']) - ry, float(a['cy']) + ry]
    for m in D.finditer(svg):
        for cmd, args in TRAZO.findall(m.group(2)):
            nums = NUM.findall(args)
            if cmd in XS:
                xs += [float(n) for i, n in enumerate(nums) if i % XS[cmd][0] in XS[cmd][1]]
            if cmd in YS:
                ys += [float(n) for i, n in enumerate(nums) if i % YS[cmd][0] in YS[cmd][1]]
    return (min(xs), min(ys or [0]), max(xs), max(ys or [0])) if xs else None


def envolver(svg):
    """Sin marcas; cada edificio o farola, en su <g data-edificio="nombre"> (las pruebas miden cada uno: margen y solapes)."""
    nombre = MARCA_RE.search(svg)
    nombre = nombre.group(1) if nombre else 'farola' if FAROLA in svg else None
    svg = MARCA_RE.sub('', svg).replace(FAROLA, '')
    return f'<g data-edificio="{nombre}">{svg}</g>' if nombre else svg


def dentro(piezas, ancho_mapa, alto):
    """Corre hacia dentro los grupos con algún edificio fuera del margen o del tramo; quita las marcas. piezas: [(orden, svg)].
    Devuelve las piezas y los sitios (x, y) de lo corrido (para que el esparcido no se le monte encima)."""
    medidas = [caja(svg) if svg and svg.count('<') < 400 else None for _, svg in piezas]
    vale = [i for i, m in enumerate(medidas) if m and m[2] - m[0] < ANCHO_SUELTO and not QUIETO.search(piezas[i][1])]
    grupo = {i: i for i in vale}

    def raiz(i):
        while grupo[i] != i:
            grupo[i] = grupo[grupo[i]]
            i = grupo[i]
        return i
    for a in vale:
        for b in vale:
            if a < b and abs(piezas[a][0] - piezas[b][0]) < JUNTOS['dy'] and \
                    medidas[a][0] - JUNTOS['dx'] < medidas[b][2] and medidas[b][0] - JUNTOS['dx'] < medidas[a][2]:
                grupo[raiz(a)] = raiz(b)
    grupos = {}
    for i in vale:
        grupos.setdefault(raiz(i), []).append(i)
    dxs, dys, sueltas = {}, {}, set()
    for miembros in grupos.values():
        if not any(MARCA in piezas[i][1] for i in miembros):
            sueltas |= {i for i in miembros if FAROLA in piezas[i][1]}
            continue
        casas = [medidas[i] for i in miembros if MARCA in piezas[i][1] or FAROLA in piezas[i][1]]
        x0, x1 = min(m[0] for m in casas), max(m[2] for m in casas)
        dx = min(0, ancho_mapa - SEGURO['der'] - x1) or max(0, SEGURO['izq'] - x0)
        y0, y1 = min(m[1] for m in casas), max(m[3] for m in casas)
        dy = max(0, TRAMO['arriba'] - y0) or min(0, alto - TRAMO['abajo'] - y1)
        for i in miembros:
            dxs[i], dys[i] = dx, dy
    movida = lambda i: (medidas[i][0] + dxs.get(i, 0), medidas[i][1] + dys.get(i, 0), medidas[i][2] + dxs.get(i, 0), medidas[i][3] + dys.get(i, 0))
    nombre = lambda i: (MARCA_RE.search(piezas[i][1]) or [None, 'farola' if FAROLA in piezas[i][1] else None])[1]
    monumentos = [movida(i) for i in vale if nombre(i) in MONUMENTOS]
    sueltas |= {i for i in vale if 'data-sway' in piezas[i][1] and not nombre(i) and any(_tapa(movida(i), m) > TAPA for m in monumentos)}
    out = [(orden + dys.get(i, 0), '' if i in sueltas else envolver(correr(svg, dxs.get(i, 0), dys.get(i, 0))) if svg else svg)
           for i, (orden, svg) in enumerate(piezas)]
    sitios = [(medidas[i][0] + dxs[i], piezas[i][0] + dys[i]) for i in dxs if dxs[i] or dys[i]]
    return out, sitios


def sin_montar(sueltos, piezas):
    """Lo esparcido (matas, flores, arbolitos) que no se monta sobre ningún edificio ni monumento ya pintado."""
    cajas = [caja(svg) for _, svg in piezas if svg and 'data-edificio=' in svg]
    return [(orden, svg) for orden, svg in sueltos if not svg or not any(_tapa(caja(svg) or (0, 0, 0, 0), c) > TAPA for c in cajas if c)]
