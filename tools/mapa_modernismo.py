# Edificios del Modernismo y la Viena de 1900 rehechos para que se entiendan a tamaño de móvil (lo usa
# tools/mapa_svg.py, que los pone en lugar de los de marca/tools/mapa.py): la Sagrada Familia con sus agujas de panal
# detrás de la portada iluminada, la Pedrera con su fachada ondulada, balcones, ventanas y chimeneas, el Palacio de la
# Secesión blanco con su cúpula de laurel dorado calada y la noria del Prater con lucecitas en las cabinas.
# Mismo estilo plano; las luces llevan data-lamp (de noche se encienden en tandas y parpadean, ui/map-land.js).
import math

M = None   # marca/tools/mapa.py (lo fija registrar)
ORO, ORO2 = '#E3C76B', '#EBD38A'


def _luz(svg):
    """Una forma que se enciende de noche."""
    return svg.replace('/>', ' data-lamp=""/>', 1)


def _ojiva(cx, pie, ancho, alto, color):
    x0, x1 = cx - ancho / 2, cx + ancho / 2
    return M.P(f'M{M.f(x0)} {M.f(pie)}V{M.f(pie - alto * .6)}Q{M.f(x0)} {M.f(pie - alto * .9)} {M.f(cx)} {M.f(pie - alto)}'
               f'Q{M.f(x1)} {M.f(pie - alto * .9)} {M.f(x1)} {M.f(pie - alto * .6)}V{M.f(pie)}Z', color)


def sagrada(x, y):
    """La Sagrada Familia: cuatro agujas de panal con su remate, detrás de la portada con tres puertas y rosetón."""
    out = [M.sombra(x + 30, y + 2, 34, 7)]
    for i, h in enumerate((70, 84, 84, 70)):
        cx, pie = x + 8 + i * 15, y - 24
        tono, otro = (M.T2, M.T3) if i % 2 == 0 else (M.T3, M.T2)
        out.append(M.P(f'M{M.f(cx - 6)} {M.f(pie)}V{M.f(y - h * .4)}C{M.f(cx - 6)} {M.f(y - h * .85)} {M.f(cx - 1)} {M.f(y - h)} {M.f(cx)} {M.f(y - h)}'
                       f'C{M.f(cx + 1)} {M.f(y - h)} {M.f(cx + 6)} {M.f(y - h * .85)} {M.f(cx + 6)} {M.f(y - h * .4)}V{M.f(pie)}Z', tono))
        out += [M.R(cx - 2.6, y - h * f, 1.6, 1.4, otro) for f in (.5, .62, .74)] + [M.R(cx + 1, y - h * f, 1.6, 1.4, otro) for f in (.56, .68)]
        out.append(M.poly([(cx, y - h - 6), (cx + 2, y - h - 2.6), (cx, y - h + .6), (cx - 2, y - h - 2.6)], M.TOP))
    out += [M.R(x + 2, y - 30, 56, 30, M.T2), M.poly([(x + 20, y - 30), (x + 30, y - 38), (x + 40, y - 30)], M.T2), M.R(x + 2, y - 30, 56, 2, M.T3),
            _luz(_ojiva(x + 14, y, 6, 12, M.LINO)), _luz(_ojiva(x + 30, y, 8, 15, M.LINO)), _luz(_ojiva(x + 46, y, 6, 12, M.LINO)),
            _luz(M.C(x + 30, y - 22, 3.2, M.LINO))]
    return (y, ''.join(out))


def pedrera(x, y, w=48, h=32, d=14):
    """La Pedrera (Casa Milà) de Gaudí, sin una línea recta: el bloque de piedra entero ondulado (silueta, esquinas y
    azotea), las bandas de piedra que ondulan como olas, los balcones de hierro oscuro retorcidos como algas bajo las
    ventanas (que se encienden de noche) y las chimeneas-guerrero con su casco asomando por encima."""
    dx, dy = d * M.KX, d * M.KY
    top = y - h
    # Azotea: cuatro olas de distinta altura, de una esquina redondeada a la otra.
    crestas = [(.0, 3), (.22, -1.5), (.45, 3.5), (.68, -1), (.88, 3), (1, 1)]
    ola = ''.join(f'Q{M.f(x + w * (a + b) / 2)} {M.f(top - ha * 1.4)} {M.f(x + w * b)} {M.f(top - hb)}'
                  for (a, ha), (b, hb) in zip(crestas, crestas[1:]))
    frente = f'M{M.f(x + 1)} {M.f(y)}Q{M.f(x - 2)} {M.f(y - h * .5)} {M.f(x)} {M.f(top - 3)}{ola}Q{M.f(x + w + 2)} {M.f(y - h * .5)} {M.f(x + w - 1)} {M.f(y)}Z'
    lado = (f'M{M.f(x + w - 1)} {M.f(y)}Q{M.f(x + w + 2)} {M.f(y - h * .5)} {M.f(x + w)} {M.f(top - 1)}Q{M.f(x + w + dx * .5)} {M.f(top - dy - 3)} '
            f'{M.f(x + w + dx)} {M.f(top - dy)}Q{M.f(x + w + dx + 1.5)} {M.f(y - h * .5 - dy)} {M.f(x + w + dx - .5)} {M.f(y - dy)}Z')
    azotea = f'M{M.f(x)} {M.f(top - 3)}{ola}Q{M.f(x + w + dx * .5)} {M.f(top - dy - 3)} {M.f(x + w + dx)} {M.f(top - dy)}Q{M.f(x + w * .5 + dx)} {M.f(top - dy - 6)} {M.f(x + dx)} {M.f(top - dy - 3)}Z'
    out = [M.sombra(x + w / 2 + dx / 2, y - dy / 2 + 3, w * .75, w * .22), M.P(lado, M.T3), M.P(azotea, M.TOP), M.P(frente, M.T2)]
    for k in range(3):
        yb = top + 5 + k * (h - 6) / 3
        out.append(M.P(f'M{M.f(x)} {M.f(yb)}Q{M.f(x + w * .25)} {M.f(yb - 2.6)} {M.f(x + w * .5)} {M.f(yb)}Q{M.f(x + w * .75)} {M.f(yb + 2.6)} {M.f(x + w)} {M.f(yb)}'
                       f'V{M.f(yb + 1.8)}Q{M.f(x + w * .75)} {M.f(yb + 4.4)} {M.f(x + w * .5)} {M.f(yb + 1.8)}Q{M.f(x + w * .25)} {M.f(yb - .8)} {M.f(x)} {M.f(yb + 1.8)}Z', M.TOP))
    out.append(M.ventanas(x + 1, top + 4, w - 2, h - 5, 4, 2, arco=True, vw=4, vh=6, puerta=True))
    paso = (w - 2 - 16) / 5
    for fila in range(2):
        yb = top + 4 + (fila + 1) * (h - 5 - 12) / 3 + fila * 6 + 6.6
        for col in range(4):
            vx = x + 1 + paso + col * (4 + paso)
            out.append(M.P(f'M{M.f(vx - 1.4)} {M.f(yb)}q1.2 1.6 2.2 0t2.2 0t2.4 .2', 'none', M.T3, 1.2))
    for k, alto in ((.18, 6), (.4, 7.5), (.62, 6.5), (.84, 7)):
        cx, base = x + w * k + dx * .5, top - dy * .5 - 1
        out.append(M.P(f'M{M.f(cx - 1.6)} {M.f(base)}Q{M.f(cx - 1.4)} {M.f(base - alto * .6)} {M.f(cx - 2.2)} {M.f(base - alto * .75)}'
                       f'C{M.f(cx - 2.4)} {M.f(base - alto - 1.6)} {M.f(cx + 2.4)} {M.f(base - alto - 1.6)} {M.f(cx + 2.2)} {M.f(base - alto * .75)}'
                       f'Q{M.f(cx + 1.4)} {M.f(base - alto * .6)} {M.f(cx + 1.6)} {M.f(base)}Z', M.T3))
    return (y, ''.join(out))


def secesion(x, y, w=28, h=22, d=12):
    """El Palacio de la Secesión (Viena): cubo blanco con cuatro pilones y la cúpula calada de laurel dorado encima;
    de noche, la puerta y dos ventanas encendidas."""
    dx, dy = d * M.KX, d * M.KY
    top = y - h
    cx, base = x + w / 2 + dx / 2, top - dy / 2
    r = w * .36
    out = [M.sombra(x + w / 2 + dx / 2, y - dy / 2 + 3, w * .8, w * .24),
           M.poly([(x + w, y), (x + w, top), (x + w + dx, top - dy), (x + w + dx, y - dy)], M.T3),
           M.poly([(x, top), (x + w, top), (x + w + dx, top - dy), (x + dx, top - dy)], M.T2), M.R(x, top, w, h, M.TOP), M.R(x - 1, top, w + 2, 2.4, M.T2),
           M.ventanas(x, top, w, h, 2, 1, vw=3, vh=6), _luz(_ojiva(x + w / 2, y, 6, 9, M.LINO))]
    out += [M.R(px, top - 6, 3, 6, M.TOP) for px in (x + 1, x + w - 4)]
    out += [M.R(cx - r * .8, base - 2, r * 1.6, 2.5, M.T2),
            M.P(f'M{M.f(cx - r)} {M.f(base - 1.5)}A{M.f(r)} {M.f(r)} 0 0 1 {M.f(cx + r)} {M.f(base - 1.5)}Z', ORO)]
    for k in (-.5, 0, .5):
        out.append(M.P(f'M{M.f(cx + k * r)} {M.f(base - 1.5)}Q{M.f(cx + k * r * .7)} {M.f(base - r * .9)} {M.f(cx)} {M.f(base - r - 1.5)}', 'none', M.T3, .7))
    out.append(M.P(f'M{M.f(cx - r * .86)} {M.f(base - r * .5)}H{M.f(cx + r * .86)}', 'none', M.T3, .7))
    return (y, ''.join(out))


def noria(cx, y, r=22):
    """La noria del Prater: de noche, una lucecita en cada cabina y otra en medio de cada radio."""
    hub = y - r - 4
    out = [M.sombra(cx, y + 1, r * .6, r * .18), M.poly([(cx - r * .5, y), (cx, y - r), (cx + r * .5, y)], M.T2),
           M.C(cx, hub, r, 'none').replace('fill="none"', f'fill="none" stroke="{M.T3}" stroke-width="3"')]
    cabinas = []
    for k in range(8):
        a = math.pi * 2 * k / 8
        px, py = cx + r * math.cos(a), hub + r * math.sin(a)
        out += [M.P(f'M{M.f(cx)} {M.f(hub)}L{M.f(px)} {M.f(py)}', 'none', M.T3, 1.2), _luz(M.C((cx + px) / 2, (hub + py) / 2, .9, M.LINO))]
        cabinas += [M.R(px - 2.5, py - 1.5, 5, 6, M.TEJA, rx=1.5), _luz(M.R(px - 1.3, py - .4, 2.6, 2.6, M.LINO, rx=.8))]
    return (y, ''.join(out + cabinas + [M.C(cx, hub, 3, M.T3)]))


def registrar(m):
    """Cambia en mapa.py estos cuatro edificios por los de aquí (antes de que mapa_svg.py los envuelva)."""
    global M
    M = m
    M.sagrada, M.pedrera, M.secesion, M.noria = sagrada, pedrera, secesion, noria
