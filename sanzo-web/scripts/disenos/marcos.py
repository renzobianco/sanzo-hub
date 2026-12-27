"""Los marcos que se combinan con cualquier diseño. Lienzo de 600 x 900; cada uno dice en qué caja entra el dibujo."""
from trazo import *
from uno import guarda
FW, FH = 600, 900
def m_deco():
    def escal(m, w): p = [(m + 44, m), (FW - m - 44, m), (FW - m - 44, m + 22), (FW - m - 22, m + 22), (FW - m - 22, m + 44), (FW - m, m + 44), (FW - m, FH - m - 44), (FW - m - 22, FH - m - 44), (FW - m - 22, FH - m - 22), (FW - m - 44, FH - m - 22), (FW - m - 44, FH - m), (m + 44, FH - m), (m + 44, FH - m - 22), (m + 22, FH - m - 22), (m + 22, FH - m - 44), (m, FH - m - 44), (m, m + 44), (m + 22, m + 44), (m + 22, m + 22), (m + 44, m + 22)]; return Polygon(p).exterior.buffer(w / 2, join_style=2)
    return une(escal(10, 9), escal(28, 4), [estrella(x, y, 15, 4, .35) for x in (24, FW - 24) for y in (24, FH - 24)], Polygon(reg(300, 28, 11, 4)), Polygon(reg(300, FH - 28, 11, 4))), (74, 84, 452, 732)
def m_arco():
    f = lambda m, w: borde(une(rect(m, 300, FW - 2 * m, FH - 300 - m), circ(300, 300, 300 - m).intersection(rect(0, 0, 600, 301))), w)
    return une(f(8, 9), f(25, 4), [estrella(300 + 232 * cos(math.radians(a)), 300 + 232 * sen(math.radians(a)), 11 if a != -90 else 19, 4, .35) for a in range(-150, -29, 20)]), (74, 222, 452, 620)
def m_ovalo():
    e = lambda k, w: borde(ell(300, 450, 292 - k, 442 - k), w); p = LineString(ell(300, 450, 272, 422).exterior.coords)
    return une(e(0, 8), e(40, 4), [circ(*p.interpolate(i / 84, True).coords[0], 5.5) for i in range(84)]), (118, 170, 364, 560)
def m_estampilla():
    c = rect(14, 14, 572, 872); ag = [circ(14 + i * 40.86, y, 12) for i in range(15) for y in (14, 886)] + [circ(x, 14 + i * 41.52, 12) for i in range(22) for x in (14, 586)]
    return une(borde(c.difference(une(ag)), 7), borde(rect(52, 52, 496, 796), 5), texto("ARGENTINA", "bebas", 46, 178, 830, esp=.05), texto("80°", "bebas", 60, 498, 832), linea([(52, 780), (548, 780)], 5)), (78, 76, 444, 680)
def m_rayos():
    o = ell(300, 450, 236, 372); r = []
    for i in range(60): a = 2 * pi * i / 60; k = .055 if i % 2 == 0 else .016; r.append(Polygon([(300, 450), (300 + 900 * cos(a - k / 2), 450 + 900 * sen(a - k / 2)), (300 + 900 * cos(a + k / 2), 450 + 900 * sen(a + k / 2))]))
    return une(une(r).intersection(rect(10, 10, 580, 880, 22)).difference(o.buffer(16)), borde(o, 6)), (128, 190, 344, 520)
def m_guarda():
    return une([une(guarda(y + 16, 96, 6, 12, 588), rect(12, y, 576, 7), rect(12, y + 121, 576, 7)) for y in (8, 764)]), (24, 160, 552, 580)
def m_laureles():
    g = []
    for s in (-1, 1):
        p = suave([(300 + s * 24, 872), (300 + s * 190, 800), (300 + s * 272, 610), (300 + s * 270, 400)]); t = LineString(p); g.append(t.buffer(3.5))
        for i in range(13):
            q, q2 = t.interpolate(.07 + i * .072, True), t.interpolate(.08 + i * .072, True); a = math.degrees(math.atan2(q2.y - q.y, q2.x - q.x)); L = 74 - i * 2.4
            for k in (34, -34): z = math.radians(a + k); g.append(hoja(q.x, q.y, L, 14, a + k).difference(linea([(q.x, q.y), (q.x + L * .7 * cos(z), q.y + L * .7 * sen(z))], 3)))
    return une(g, estrella(300, 866, 22), [estrella(300 + a, 40 + abs(a) * .16, 19 if a else 28) for a in (-100, -52, 0, 52, 100)]).intersection(rect(2, 2, 596, 896)), (112, 100, 376, 640)
def m_medalla():
    f = Polygon([(300 + (286 + 9 * cos(40 * t)) * cos(t), 450 + (286 + 9 * cos(40 * t)) * sen(t)) for t in [2 * pi * k / 720 for k in range(720)]])
    return une(borde(f, 7), aro(300, 450, 254, 5), aro(300, 450, 240, 3), [une(linea([(60, y), (540, y)], 7), linea([(110, y + s * 18), (490, y + s * 18)], 4), estrella(300, y + s * 48, 17), estrella(250, y + s * 44, 9), estrella(350, y + s * 44, 9)) for y, s in ((128, -1), (772, 1))]), (128, 278, 344, 344)
MARCOS = {"deco": m_deco, "arco": m_arco, "ovalo": m_ovalo, "estampilla": m_estampilla, "rayos": m_rayos, "guarda": m_guarda, "laureles": m_laureles, "medalla": m_medalla}
def armar_marcos(sal):
    cajas = {}
    for id, f in MARCOS.items():
        g, caja = f(); open(f"{sal}/marco-{id}.svg", "w").write(a_svg(g, FW, FH)); cajas[id] = caja
    return cajas
