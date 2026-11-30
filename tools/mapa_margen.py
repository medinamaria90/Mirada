# Margen seguro del mapa (lo usa tools/mapa_svg.py): ninguna casa ni edificio queda cortado por el borde de la pantalla
# ni debajo de la barra lateral de desplazamiento (a la derecha, ~30 px del borde; en un móvil de 360 px, ~33 unidades).
#
# Las piezas de edificio llevan una marca (MARCA) al pintarse. Antes de ordenar el paisaje, se agrupan las piezas que
# están juntas (la viñeta: casas, torre y sus árboles) y, si algún edificio del grupo se sale del margen, el grupo entero
# se corre hacia dentro, sin deshacer la composición. El agua, sus barcas y los puentes no se corren (la app lee su sitio).
# Las farolas sueltas (sin edificio en su grupo) no se pintan. Correr una pieza es sumar dx a sus x: atributos x/cx y las
# coordenadas absolutas de sus trazos (M L H C Q A); las relativas no cambian.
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
SOMBRA = re.compile(r'<ellipse[^>]*fill="rgba\([^)]*\)"[^>]*/>')
# Posición de las x y de las y en cada grupo de parámetros de un comando absoluto (cuántos lleva, cuáles son x y cuáles y).
XS = {'M': (2, (0,)), 'L': (2, (0,)), 'T': (2, (0,)), 'H': (1, (0,)), 'C': (6, (0, 2, 4)), 'S': (4, (0, 2)), 'Q': (4, (0, 2)), 'A': (7, (5,))}
YS = {'M': (2, (1,)), 'L': (2, (1,)), 'T': (2, (1,)), 'V': (1, (0,)), 'C': (6, (1, 3, 5)), 'S': (4, (1, 3)), 'Q': (4, (1, 3)), 'A': (7, (6,))}


def _f(v):
    r = round(v, 1)
    return str(int(r)) if r == int(r) else str(r)


def _correr_d(d, dx):
    out = []
    for cmd, args in TRAZO.findall(d):
        if cmd not in XS:
            out.append(cmd + args)
            continue
        paso, xs = XS[cmd]
        nums = [float(n) for n in NUM.findall(args)]
        nums = [n + dx if i % paso in xs else n for i, n in enumerate(nums)]
        out.append(cmd + ' '.join(_f(n) for n in nums))
    return ''.join(out)


def correr(svg, dx):
    """La pieza, dx unidades a la derecha (o a la izquierda si dx < 0)."""
    if not dx:
        return svg
    svg = ATRIB_X.sub(lambda m: f'{m.group(1)}{_f(float(m.group(2)) + dx)}{m.group(3)}', svg)
    return D.sub(lambda m: m.group(1) + _correr_d(m.group(2), dx) + m.group(3), svg)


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


def dentro(piezas, ancho_mapa):
    """Corre hacia dentro los grupos con algún edificio fuera del margen; quita las marcas. piezas: [(orden, svg)].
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
    dxs, sueltas = {}, set()
    for miembros in grupos.values():
        if not any(MARCA in piezas[i][1] for i in miembros):
            sueltas |= {i for i in miembros if FAROLA in piezas[i][1]}
            continue
        casas = [medidas[i] for i in miembros if MARCA in piezas[i][1] or FAROLA in piezas[i][1]]
        x0, x1 = min(m[0] for m in casas), max(m[2] for m in casas)
        dx = min(0, ancho_mapa - SEGURO['der'] - x1) or max(0, SEGURO['izq'] - x0)
        for i in miembros:
            dxs[i] = dx
    out = [(orden, '' if i in sueltas else envolver(correr(svg, dxs.get(i, 0))) if svg else svg) for i, (orden, svg) in enumerate(piezas)]
    sitios = [(medidas[i][0] + dx, piezas[i][0]) for i, dx in dxs.items() if dx]
    return out, sitios
