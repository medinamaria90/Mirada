# Piezas del mapa rehechas para que se entiendan (lo usa tools/mapa_svg.py, que las pone en lugar de las de
# marca/tools/mapa.py): el castillo y el faro sobre un peñasco de roca (no sobre una pirámide lisa), la abadía en ruinas
# con el muro roto en escalones y sillares caídos (no un mordisco), el café con el toldo pegado a la fachada (no flotando)
# y la farola con su poste y su base.
# Mismo estilo plano: cara de luz (stone-front) y cara de sombra (stone-side), sin trazos; la sombra, al pie.
import re

M = None   # marca/tools/mapa.py (lo fija registrar)
SOMBRA = re.compile(r'<ellipse[^>]*fill="rgba\([^)]*\)"[^>]*/>')


def sin_sombra(res):
    """La pieza sin su sombra al pie (cuando va encima de otra, su sombra flotaría en el aire)."""
    return SOMBRA.sub('', res[1])


def pena(cx, y, w, h, top=.34):
    """Peñasco: silueta irregular de roca con una arista de luz y sombra y alguna grieta; arriba, una meseta de medio
    ancho 2·top·w donde se apoya lo que lleve encima (en y - h). La sombra, al pie."""
    t = w * top
    luz = [(cx - w / 2, y), (cx - w * .44, y - h * .3), (cx - w * .38, y - h * .36), (cx - w * .36, y - h * .62), (cx - t - 3, y - h * .78),
           (cx - t, y - h), (cx + t, y - h), (cx + t + 4, y - h * .84), (cx + w * .4, y - h * .66), (cx + w * .42, y - h * .4), (cx + w / 2, y)]
    sombra = [(cx + w * .1, y - h), (cx + t, y - h), (cx + t + 4, y - h * .84), (cx + w * .4, y - h * .66), (cx + w * .42, y - h * .4),
              (cx + w / 2, y), (cx + w * .14, y), (cx + w * .2, y - h * .3), (cx + w * .08, y - h * .55), (cx + w * .16, y - h * .8)]
    grieta = [(cx - w * .2, y - h * .9), (cx - w * .14, y - h * .6), (cx - w * .18, y - h * .3), (cx - w * .16, y - h * .3), (cx - w * .11, y - h * .6)]
    return (M.sombra(cx + 4, y + 2, w * .52, w * .07) + M.poly(luz, M.T2) + M.poly(sombra, M.T3) + M.poly(grieta, M.T3))


def castillo(x, y):
    """Castillo romántico sobre su peñasco (al modo de Friedrich): murallas y tres torres de aguja en la meseta."""
    piezas = [M.muralla(x + 8, y - 24, 64, 14, 10), M.torre(x, y - 24, 14, 36, 'aguja', ar=18, win=(1, 1)),
              M.torre(x + 58, y - 24, 14, 32, 'aguja', ar=16, win=(1, 1)), M.torre(x + 28, y - 30, 18, 44, 'aguja', ar=22, win=(1, 2))]
    return (y + 10, pena(x + 40, y + 10, 116, 34, .38) + ''.join(sin_sombra(p) for p in piezas))


def faro(x, y):
    """Faro en lo alto de un risco junto al agua: la torre apoyada en la meseta del peñasco. x: centro del risco; y: su pie."""
    return (y, pena(x, y, 76, 36, .22) + sin_sombra(M.torre(x - 6, y - 36, 10, 28, 'plano', win=(1, 1), arco=False)))


def ruina(x, y):
    """Abadía en ruinas: hastial con la puerta y una ventana ojivales vacías; a la derecha el muro se ha venido abajo
    en escalones de sillares y hay piedras caídas al pie."""
    escalones = [(x + 32, y - 54), (x + 32, y - 46), (x + 38, y - 46), (x + 38, y - 38), (x + 44, y - 38), (x + 44, y - 30),
                 (x + 50, y - 30), (x + 50, y - 22), (x + 55, y - 22)]
    frente = [(x, y), (x, y - 42), (x + 26, y - 58)] + escalones + [(x + 55, y)]
    lado = [(x + 55, y), (x + 55, y - 22), (x + 60, y - 25), (x + 60, y - 16), (x + 65, y - 19), (x + 65, y - 9), (x + 69, y - 11), (x + 69, y)]
    ojiva = lambda x0, x1, pie, alto: M.P(f'M{M.f(x0)} {M.f(pie)}V{M.f(pie - alto * .6)}Q{M.f(x0)} {M.f(pie - alto * .85)} {M.f((x0 + x1) / 2)} {M.f(pie - alto)}'
                                         f'Q{M.f(x1)} {M.f(pie - alto * .85)} {M.f(x1)} {M.f(pie - alto * .6)}V{M.f(pie)}Z', M.T3)
    caidos = M.R(x + 58, y - 3, 5, 3, M.T2) + M.R(x + 64, y - 2.4, 4, 2.4, M.T3) + M.R(x + 71, y - 2.6, 4.4, 2.6, M.T2)
    return (y, M.sombra(x + 34, y + 2, 38, 6) + M.poly(lado, M.T3) + M.poly(frente, M.T2) + ojiva(x + 20, x + 34, y, 34)
            + ojiva(x + 23, x + 31, y - 40, 12) + caidos)


def cupula(cx, y, r, tambor=18, alto=1.05, linterna=True, nervios=False, color=None, color2=None):
    """Cúpula sobre su tambor, con las ventanas del tambor por debajo del borde de la cúpula (antes el borde las tapaba
    a medias y de noche se veían luces cortadas)."""
    color, color2 = color or M.T2, color2 or M.T3
    ty = y - tambor
    borde = r * .3
    out = [M.sombra(cx, y + 2, r * 1.2, r * .36), M.R(cx - r, ty, 2 * r, tambor, color), M.R(cx + r * .45, ty, r * .55, tambor, color2),
           M.E(cx, y, r, r * .3, color), M.E(cx, ty, r, borde, M.T3),
           M.ventanas(cx - r, ty + borde, 2 * r, tambor - borde, 4, 1, arco=True, vw=4, vh=min(7, tambor - borde - 2)),
           M.P(f'M{M.f(cx - r)} {M.f(ty)}C{M.f(cx - r)} {M.f(ty - r * alto)} {M.f(cx + r)} {M.f(ty - r * alto)} {M.f(cx + r)} {M.f(ty)}Z', color2),
           M.P(f'M{M.f(cx - r)} {M.f(ty)}C{M.f(cx - r)} {M.f(ty - r * alto)} {M.f(cx + r * .55)} {M.f(ty - r * alto)} {M.f(cx + r * .5)} {M.f(ty)}Z', color)]
    if nervios:
        for k in (-.5, -.15, .2):
            xx = cx + r * k
            out.append(M.P(f'M{M.f(xx)} {M.f(ty)}Q{M.f(cx + (xx - cx) * .5)} {M.f(ty - r * alto * .6)} {M.f(cx)} {M.f(ty - r * alto * .75)}', 'none', M.LINO, 1.2))
    if linterna:
        top = ty - r * alto * .75
        out += [M.R(cx - 3, top - 9, 6, 10, color), M.R(cx + 1, top - 9, 2, 10, color2), M.poly([(cx - 4, top - 9), (cx, top - 15), (cx + 4, top - 9)], M.T3)]
    return (y, ''.join(out))


TOLDO = '#E7C98A'


def cafe(x, y, w=40, h=30):
    """Café de París: fachada con su toldo pegado encima de las ventanas (con el festón colgando) y mesitas al pie."""
    yy, base = M.caja(x, y, w, h, 18, win=(2, 1), cornisa=True)
    top = y - h * .85
    toldo = M.R(x - 2, top, w + 4, 5, TOLDO) + ''.join(M.P(f'M{M.f(x - 2 + i * 7)} {M.f(top + 5)}q3.5 4 7 0Z', TOLDO) for i in range(int((w + 4) // 7)))
    mesas = ''.join(M.E(x + 8 + i * 14, y + 6, 4, 1.5, M.LINO) + M.R(x + 8 + i * 14 - .8, y + 2, 1.6, 4, M.T3) for i in range(3))
    return (y + 6, base + toldo + mesas)


def farola(x, y, h=18):
    """Farola: base, poste y farol; la luz (data-lamp) se enciende de noche con su halo (map-land.js)."""
    return (y, M.sombra(x + 1, y + 1, 4, 1.4) + M.R(x - 2.2, y - 2, 4.4, 2, M.T3, rx=.8) + M.R(x - 1.1, y - h, 2.2, h, M.T3)
            + M.R(x - 3.4, y - h - 6.5, 6.8, 7.5, M.T3, rx=1.6) + M.R(x - 2, y - h - 5, 4, 4, M.LINO, rx=1))


def registrar(m):
    """Cambia en mapa.py las piezas que no se entendían por las de aquí (antes de que mapa_svg.py las envuelva)."""
    global M
    M = m
    M.castillo, M.ruina, M.farola, M.faro, M.cafe, M.cupula = castillo, ruina, farola, faro, cafe, cupula
