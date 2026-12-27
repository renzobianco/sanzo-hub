from base import *
import json

# --- Gran Premio ------------------------------------------------------------
@dis("fierros", "casco", "Casco")
def _():
    d = D()
    c = pth("M92 470C70 250 190 140 330 146C470 152 540 250 536 390C534 440 520 470 500 486L470 560C462 590 440 606 410 606L200 600C130 596 98 540 92 470Z")
    d.over(c, 12)
    d.add(borde(c.buffer(-20), 4))
    v = pth("M300 330C390 316 470 322 528 344L522 452C440 470 372 470 318 454C296 446 288 420 290 390C290 366 288 334 300 330Z")
    d.over(v, 11)
    vi = v.buffer(-13)
    d.add(vi.difference(une(linea([(330, 480), (430, 300)], 22), linea([(372, 480), (472, 300)], 9))))
    fr = [linea(suave([(100, 430), (160, 300), (280, 210), (420, 190), (530, 250)]), 26), linea(suave([(96, 482), (170, 350), (290, 262), (430, 236), (540, 290)]), 9)]
    d.add(une(fr).intersection(c.buffer(-20)).difference(v.buffer(12)))
    d.over(circ(286, 392, 24), 7, circ(286, 392, 9))
    d.add(linea([(330, 520), (470, 512)], 7), linea([(336, 540), (462, 532)], 7), linea([(344, 560), (452, 553)], 7))
    n = texto("27", "bebas", 150, 190, 560); d.rel(n, 10)
    d.add([linea([(20 + i * 26, 640 + i * 24), (580 - i * 60, 640 + i * 24)], 9 - i * 2) for i in range(4)])
    return mov(d.fin(), -14, 16)

@dis("fierros", "monoplaza", "Monoplaza")
def _():
    d = D()
    def rueda(x, y, w, h):
        r = rect(x - w / 2, y - h / 2, w, h, 14); d.cut(r.buffer(8)); d.add(r.difference(une([linea([(x - w / 2 + 12, y - h / 2 + 18 + i * 17), (x + w / 2 - 12, y - h / 2 + 18 + i * 17)], 4) for i in range(int((h - 20) / 17))])))
    # Suspensión
    for y, a, b in ((205, 200, 185), (205, 240, 250), (590, 575, 560), (590, 612, 640)):
        d.add(simet(linea([(292, b), (150, a)], 7)))
    for y, w, h in ((215, 78, 128), (598, 92, 140)):
        rueda(132, y, w, h); rueda(468, y, w, h)
    # Alerón delantero
    d.over(simet(pth("M300 62L110 88L104 134L150 128L300 104Z")), 8, linea([(100, 112), (300, 82)], 4), linea([(500, 112), (300, 82)], 4))
    # Cuerpo
    c = simet(pth("M300 40C278 44 272 90 268 150L250 270C246 300 206 310 200 350L196 480C200 560 256 590 262 640L266 712L300 716Z"))
    d.over(c, 10)
    d.add(simet(linea(suave([(286, 150), (276, 280), (232, 340), (228, 480), (276, 600)]), 5)))
    d.over(simet(pth("M300 290C268 296 262 330 264 372C266 402 280 414 300 414Z")), 9)
    d.over(circ(300, 358, 25), 7, circ(300, 358, 11))
    d.add(simet(linea(arco(300, 340, 44, 180, 270), 7)), linea([(300, 296), (300, 268)], 7))
    d.add(simet(pol((300, 430), (276, 450), (286, 640), (300, 640))).difference(linea([(300, 440), (300, 650)], 8)))
    d.rel(texto("7", "bebas", 92, 300, 236), 4)
    # Alerón trasero
    d.over(rect(150, 690, 300, 52, 8), 9, linea([(150, 716), (450, 716)], 5)); d.over(rect(140, 676, 20, 80, 6), 7); d.over(rect(440, 676, 20, 80, 6), 7)
    return d.fin()

@dis("fierros", "volante", "Volante")
def _():
    d = D()
    c = forma([(130, 250), (300, 215), (470, 250), (548, 330), (552, 470), (500, 560), (450, 500), (400, 470), (300, 520), (200, 470), (150, 500), (100, 560), (48, 470), (52, 330)])
    d.over(c, 12)
    d.over(simet(forma([(70, 350), (120, 300), (138, 380), (132, 470), (100, 520), (66, 450)])), 7)
    for i in range(6): d.add(simet(linea([(84, 360 + i * 24), (118, 352 + i * 24)], 5)))
    d.over(rect(205, 262, 190, 112, 12), 8)
    d.add(texto("8", "bebas", 92, 300, 350)); d.add(texto("LAP 27", "bebas", 24, 246, 300), texto("1:19", "bebas", 24, 354, 300))
    d.add([circ(212 + i * 25, 240, 7) for i in range(8)])
    for x, y, r in ((172, 290, 17), (172, 345, 17), (180, 410, 22), (420, 410, 22), (428, 290, 17), (428, 345, 17)): d.over(circ(x, y, r), 6, circ(x, y, r * .4))
    for x in (250, 300, 350): d.over(circ(x, 430, 21), 6, linea([(x, 430), (x + 9, 416)], 6)); d.add(ondas_rad(x, 430, 27, 32, 12, 3))
    d.add(texto("BOX", "bebas", 26, 180, 455), texto("DRS", "bebas", 26, 420, 455))
    d.add(en_arco("VUELTA RÁPIDA", "bebas", 76, 300, 590, 440), en_arco("SIN LEVANTAR EL PIE", "bebas", 44, 300, 205, 440, 90, True))
    return d.fin()

@dis("fierros", "rueda", "Neumático")
def _():
    d = D(); x, y = 300, 400
    d.add(circ(x, y, 270).difference(circ(x, y, 178)))
    d.cut([aro(x, y, 254, 5), aro(x, y, 192, 5)])
    d.cut(en_arco("GRAN PREMIO", "bebas", 58, x, y, 203), en_arco("BLANDAS", "bebas", 58, x, y, 246, 90, True))
    d.cut([estrella(x + s * 224, y, 18) for s in (-1, 1)])
    d.add(aro(x, y, 164, 8), aro(x, y, 142, 4))
    for i in range(10):
        a = i * 36
        g = pol((x - 12, y - 46), (x - 30, y - 138), (x - 3, y - 138), (x - 3, y - 46)); g2 = pol((x + 12, y - 46), (x + 30, y - 138), (x + 3, y - 138), (x + 3, y - 46))
        d.add(rot(borde(une(g.buffer(-3)), 5), a, (x, y)), rot(g2.buffer(-3), a, (x, y)))
    d.over(circ(x, y, 46), 8); d.add(Polygon(reg(x, y, 26, 6)).difference(circ(x, y, 9))); d.add([circ(*p, 4) for p in reg(x, y, 36, 5)])
    return d.fin()

@dis("fierros", "bandera", "Bandera a cuadros")
def _():
    d = D(); n, m = 8, 6
    def p(u, v): return (92 + u * 440 + v * 10, 120 + v * 330 + 44 * sen(u * 2 * pi * .95 + .4) - u * 34)
    for i in range(n):
        for j in range(m):
            if (i + j) % 2: continue
            a, b, c, e = i / n, (i + 1) / n, j / m, (j + 1) / m
            d.add(Polygon([p(a + (b - a) * k / 6, c) for k in range(7)] + [p(b, e)] + [p(b - (b - a) * k / 6, e) for k in range(7)]))
    d.add(linea([p(k / 40, 0) for k in range(41)] + [p(1, k / 10) for k in range(11)] + [p(1 - k / 40, 1) for k in range(41)] + [p(0, 0)], 7))
    d.over(linea([(84, 96), (128, 640)], 17), 5); d.over(circ(82, 84, 17), 6)
    d.add(encaja("ÚLTIMA VUELTA", "bebas", 400, 110, 340, 520)[0])
    d.add(linea([(160, 648), (520, 648)], 6), linea([(200, 664), (480, 664)], 3))
    return d.fin()

@dis("fierros", "largada", "Largada")
def _():
    d = D()
    d.add(linea([(30, 190), (570, 190)], 12), linea([(30, 214), (570, 214)], 5))
    for i in range(5):
        x = 76 + i * 112
        d.add(linea([(x, 190), (x, 240)], 9)); d.over(rect(x - 44, 238, 88, 268, 18), 9)
        for j in range(3):
            y = 290 + j * 82
            d.add(aro(x, y, 31, 6))
            if j: d.add(circ(x, y, 22))
    d.add(encaja("SE APAGAN LAS LUCES", "bebas", 540, 90, 300, 550)[0]); d.add(encaja("y a fondo", "pacifico", 260, 90, 300, 640)[0])
    return d.fin()

CIRCUITOS = [
    ("Circuito del Río", "5,2", [(120, 560), (110, 420), (170, 330), (120, 230), (190, 120), (300, 90), (330, 180), (270, 260), (330, 330), (450, 250), (500, 150), (550, 230), (520, 390), (420, 430), (400, 520), (300, 580)]),
    ("Circuito de la Costa", "4,8", [(90, 500), (80, 300), (130, 130), (240, 90), (260, 190), (200, 280), (260, 360), (360, 300), (350, 160), (430, 90), (530, 140), (510, 300), (550, 430), (470, 560), (380, 500), (290, 460), (200, 580)]),
    ("Circuito de la Sierra", "6,1", [(80, 330), (110, 170), (230, 130), (290, 210), (380, 200), (430, 100), (540, 130), (540, 260), (440, 320), (470, 410), (550, 470), (500, 580), (390, 570), (340, 440), (230, 400), (200, 500), (240, 580), (130, 580), (70, 470)]),
    ("Circuito del Sur", "5,6", [(150, 580), (70, 480), (140, 390), (90, 280), (110, 140), (220, 90), (330, 130), (310, 240), (220, 300), (290, 380), (410, 340), (440, 210), (520, 140), (560, 260), (520, 420), (540, 540), (430, 590), (330, 510), (240, 500)]),
]
def circuito(nombre, largo, p):
    pts = suave(p, True, 20); ls = LineString(pts + pts[:1]); d = D()
    d.add(ls.buffer(17, 12).difference(ls.buffer(9, 12)), ls.buffer(2.6))
    # La largada, en el tramo más derecho.
    a = pts[10]; b = pts[12]; g = math.degrees(math.atan2(b[1] - a[1], b[0] - a[0]))
    d.cut(A.rotate(rect(a[0] - 13, a[1] - 32, 26, 64), g, origin=a))
    d.add(A.rotate(une([rect(a[0] - 10 + (i % 2) * 10, a[1] - 30 + i * 10, 10, 10) for i in range(6)], linea([(a[0] - 13, a[1] - 31), (a[0] - 13, a[1] + 31)], 3), linea([(a[0] + 13, a[1] - 31), (a[0] + 13, a[1] + 31)], 3)), g, origin=a))
    n = 0
    for i, (x, y) in enumerate(p):
        u, v = p[i - 1], p[(i + 1) % len(p)]; mx, my = x * 2 - u[0] - v[0], y * 2 - u[1] - v[1]; m = math.hypot(mx, my)
        if m < 60: continue
        n += 1; t = texto(str(n), "bebas", 30, x + mx / m * 40, y + my / m * 40 + 11)
        if t.distance(ls) > 22 and t.bounds[0] > 4 and t.bounds[2] < 596: d.add(t)
    d.add(encaja(nombre.upper(), "bebas", 520, 74, 300, 662)[0]); d.add(texto(f"{largo} KM  ·  {n} CURVAS", "jost", 30, 300, 775, esp=.06, grosor=.7))
    return d.fin()
for _i, _c in enumerate(CIRCUITOS): TODO[f"circuito-{_i + 1}"] = ("fierros", _c[0], lambda c=_c: circuito(*c))
letras("fierros", "box-box", "Box, box", ("BOX, BOX", "bebas"), ("hay que cebar", "pacifico", 120), "=", ("DOS SEGUNDOS", "bebas"), ("Y SEGUIMOS", "bebas"))
letras("fierros", "a-fondo", "A fondo", ("DOMINGO", "bebas"), ("de carrera", "pacifico", 130), "*", ("MATE", "bebas", 260), ("Y A FONDO", "bebas"))

# --- Música -------------------------------------------------------------------
@dis("musica", "vinilo", "Vinilo")
def _():
    d = D(); x, y = 300, 400
    d.add(circ(x, y, 275)); d.cut([aro(x, y, r, 2.6 if i % 4 else 6) for i, r in enumerate(range(118, 268, 9))])
    luz = une([Polygon([(x, y), (x + 400 * cos(math.radians(a - 9)), y + 400 * sen(math.radians(a - 9))), (x + 400 * cos(math.radians(a + 9)), y + 400 * sen(math.radians(a + 9)))]) for a in (-52, 128)])
    d.cut(luz.intersection(circ(x, y, 262)).difference(circ(x, y, 114))); d.add([aro(x, y, r, 2.4).intersection(luz) for r in range(122, 262, 9)])
    d.cut(circ(x, y, 104)); d.add(aro(x, y, 98, 6), aro(x, y, 88, 3))
    d.add(en_arco("LADO A", "bebas", 40, x, y, 50), en_arco("33 RPM", "bebas", 32, x, y, 74, 90, True)); d.add(aro(x, y, 13, 6))
    d.add([estrella(x + s * 62, y, 11) for s in (-1, 1)])
    return d.fin()

@dis("musica", "cassette", "Cassette")
def _():
    d = D()
    d.over(rect(30, 200, 540, 356, 30), 12); d.over(rect(66, 232, 468, 224, 18), 7)
    d.add(encaja("Para escuchar mateando", "pacifico", 400, 52, 300, 246)[0]); d.add(linea([(90, 312), (510, 312)], 4))
    d.add([rect(66, y, 468, 9).intersection(rect(66, 232, 468, 224, 18)) for y in (412, 428, 444)])
    d.over(rect(150, 326, 300, 78, 39), 8)
    for x in (196, 404):
        d.over(circ(x, 365, 29), 6); d.add([rot(rect(x - 4, 338, 8, 13), a, (x, 365)) for a in range(0, 360, 60)])
    d.over(rect(250, 341, 100, 48, 5), 5, circ(214, 365, 66).difference(une([aro(214, 365, r, 3) for r in range(40, 66, 6)])))
    d.over(pol((132, 556), (156, 484), (444, 484), (468, 556)), 8); d.add([circ(x, 526, 10) for x in (206, 394)], [rect(x - 9, 514, 18, 18) for x in (262, 338)])
    for x in (54, 546):
        for y in (222, 534): d.add(aro(x, y, 7, 4))
    d.add(texto("A", "bebas", 46, 100, 384), texto("90", "bebas", 46, 498, 384))
    return d.fin()

@dis("musica", "criolla", "Guitarra criolla")
def _():
    d = D()
    c = simet(pth("M300 372C262 372 236 366 208 384C168 410 172 456 186 490C196 520 168 536 154 580C132 660 190 752 300 752Z"))
    d.over(c, 11); d.add(borde(c.buffer(-15), 4))
    x, y = 300, 506
    d.over(circ(x, y, 58), 7); d.add(circ(x, y, 34)); d.add([circ(*p, 4.5) for p in reg(x, y, 46, 22)])
    d.over(rect(238, 642, 124, 26, 6), 7)
    d.over(rect(274, 150, 52, 330), 8)
    d.add([linea([(276, yy), (324, yy)], 4) for yy in (186, 220, 252, 282, 310, 336, 360, 382, 402, 421, 439)])
    d.over(pol((268, 150), (258, 36), (276, 24), (300, 34), (324, 24), (342, 36), (332, 150)), 9)
    d.add([rect(x0, 56, 7, 74, 3) for x0 in (282, 311)])
    for yy in (62, 92, 122): d.add(simet(une(linea([(262, yy), (240, yy)], 6), ell(231, yy, 10, 8))))
    d.add([linea([(281 + i * 7.6, 130), (279 + i * 8.4, 654)], 2.6) for i in range(6)])
    return d.fin()

@dis("musica", "electrica", "Guitarra eléctrica")
def _():
    d = D()
    c = forma([(300, 420), (240, 396), (206, 340), (176, 352), (180, 430), (196, 500), (166, 580), (180, 690), (290, 742), (410, 700), (436, 600), (398, 510), (420, 430), (412, 372), (378, 362), (352, 410)])
    d.over(c, 11)
    d.over(forma([(330, 420), (376, 430), (382, 510), (400, 590), (376, 650), (330, 610), (270, 600), (262, 500), (270, 430)]), 6)
    d.over(rect(276, 120, 48, 340), 8); d.add([linea([(278, y), (322, y)], 4) for y in (160, 196, 230, 262, 292, 320, 346, 370, 392, 412, 430)]); d.add([circ(300, y, 5) for y in (213, 277, 333, 381)])
    d.over(forma([(280, 122), (262, 60), (276, 26), (330, 20), (352, 44), (330, 80), (322, 122)]), 9)
    d.add([une(linea([(268, y), (246, y)], 6), circ(240, y, 9)) for y in (46, 64, 82, 100)])
    for y in (478, 530, 582): d.over(rect(262, y - 13, 76, 26, 12), 6, [circ(273 + i * 10.8, y, 3.4) for i in range(6)])
    d.over(rect(258, 628, 84, 34, 5), 7); d.add([linea([(283 + i * 7, 110), (281 + i * 7.6, 640)], 2.4) for i in range(6)])
    for x, y in ((378, 560), (384, 610), (372, 660)): d.over(circ(x, y, 13), 6)
    for s, x in ((1, 60), (-1, 540)): d.add(Polygon([(x + s * a, 420 + b) for a, b in ((0, 0), (60, -90), (44, -20), (84, -26), (18, 80), (34, 14))]))
    return d.fin()

@dis("musica", "microfono", "Micrófono")
def _():
    d = D()
    c = rect(190, 90, 220, 370, 104); d.over(c, 12)
    d.add([rect(196, y, 208, 11).intersection(c.buffer(-14)) for y in range(130, 440, 25) if not 232 < y < 300])
    d.over(rect(178, 238, 244, 62, 10), 9); d.add(texto("EN VIVO", "bebas", 52, 300, 288))
    d.cut(rect(292, 90, 16, 140)); d.cut(rect(292, 312, 16, 150)); d.add(rect(296, 104, 8, 126), rect(296, 312, 8, 134))
    d.add(simet(linea([(178, 270), (142, 270), (142, 400)] + arco(300, 400, 158, 180, 90, ry=130), 14)))
    d.over(rect(280, 520, 40, 160), 9); d.add([linea([(282, y), (318, y)], 4) for y in (560, 576, 592)]); d.over(rect(200, 680, 200, 30, 14), 9)
    for r in (200, 238, 276): d.add(simet(linea(arco(300, 250, r, 200, 160), 8)) if r > 200 else Polygon())
    return d.fin()

@dis("musica", "bandoneon", "Bandoneón")
def _():
    d = D()
    pa = [(130 + i * 340 / 12, 430 + 60 * sen(pi * i / 12)) for i in range(13)]
    for i in range(12):
        (a, b), (c, e) = pa[i], pa[i + 1]; m = ((a + c) / 2, (b + e) / 2 - 12)
        d.over(Polygon([(a, b - 130), (m[0], m[1] - 136), (c, e - 130), (c, e + 130), (m[0], m[1] + 124), (a, b + 130)]), 6)
        d.add(linea([(m[0], m[1] - 136), (m[0], m[1] + 124)], 3))
    for s in (0, 1):
        g = rect(36, 280, 104, 296, 10); t = [borde(g.buffer(-15), 4), [circ(62 + (i % 3) * 26, 330 + (i // 3) * 30, 8) for i in range(15)], [estrella(88, 520, 24, 8, .55)]]
        q = lambda z: (espejo if s else (lambda w: w))(mov(rot(z, -4, (88, 430)), 26, -8))
        d.over(q(g), 10, *[q(une(z)) for z in t])
        d.add(q(linea([(34, 330)] + suave([(34, 330), (6, 430), (34, 530)]), 12)))
    d.add(encaja("Buenos Aires", "vibes", 440, 120, 300, 640)[0].buffer(1.4)); d.add(encaja("TANGO", "cinzel", 440, 130, 300, 120)[0].buffer(1.5))
    return d.fin()

@dis("musica", "parlantes", "Parlantes")
def _():
    d = D()
    c = rect(130, 60, 340, 680, 26); d.over(c, 12); d.add(borde(c.buffer(-16), 4))
    def cono(x, y, r): d.add(circ(x, y, r).difference(circ(x, y, r - 12)), [aro(x, y, k, 4) for k in range(int(r * .5), int(r - 16), 11)], aro(x, y, r * .4, 7), circ(x, y, r * .24)); d.add([circ(*p, 5) for p in reg(x, y, r + 15, 8, 22)])
    cono(300, 540, 128); cono(300, 285, 88); cono(300, 138, 40)
    d.add([rect(166 + i * 19, 176 - h, 11, h) for i, h in enumerate((30, 56, 40))], [rect(386 + i * 19, 176 - h, 11, h) for i, h in enumerate((44, 62, 28))])
    for r in (0, 40, 80): d.add(simet(linea(arco(300, 540, 200 + r, 205, 155), 9)).difference(rect(110, 0, 380, 800)))
    return d.fin()

@dis("musica", "auriculares", "Auriculares")
def _():
    d = D()
    d.add(borde(une(Polygon(arco(300, 400, 225, 180, 360) + arco(300, 400, 192, 360, 180))), 10)); d.add(linea(arco(300, 400, 172, 205, 335), 6))
    for s in (0, 1):
        q = (lambda z: espejo(z)) if s else (lambda z: z)
        d.over(q(rect(48, 372, 82, 190, 38)), 11, q(linea([(88, 390), (88, 546)], 5))); d.over(q(rect(122, 360, 46, 214, 22)), 10, q(une([linea([(122, y), (168, y)], 4) for y in range(384, 560, 18)])))
    al = [22, 48, 90, 60, 120, 70, 150, 96, 60, 110, 40, 74, 26]
    d.add([rect(196 + i * 16.2, 466 - h / 2, 9, h, 4) for i, h in enumerate(al)])
    d.add(encaja("NO MOLESTAR", "bebas", 400, 90, 300, 640)[0])
    return d.fin()

@dis("musica", "espectro", "Frecuencia")
def _():
    r = random.Random(4); d = D(); x, y = 300, 400; n = 96
    f = [(r.uniform(.5, 1), r.randint(3, 13), r.uniform(0, 6)) for _ in range(5)]
    for i in range(n):
        a = 2 * pi * i / n; h = 26 + 92 * (sum(k * abs(sen(q * a / 2 + z)) for k, q, z in f) / sum(k for k, _, _ in f)) ** 1.7 * r.uniform(.55, 1.25)
        d.add(linea([(x + 172 * cos(a), y + 172 * sen(a)), (x + (172 + h) * cos(a), y + (172 + h) * sen(a))], 6), linea([(x + 160 * cos(a), y + 160 * sen(a)), (x + (160 - h * .28) * cos(a), y + (160 - h * .28) * sen(a))], 4))
    d.over(circ(x, y, 104), 7); d.add(Polygon([(272, 344), (272, 456), (364, 400)]).buffer(6)); return d.fin()

@dis("musica", "bombo", "Bombo legüero")
def _():
    d = D()
    d.over(pth("M110 280L130 600C200 660 400 660 470 600L490 280Z"), 11)
    z = [(114 + i * 372 / 8, 330 if i % 2 == 0 else 590 + 32 * sen(pi * i / 8)) for i in range(9)]
    d.line(z, 9); d.add([circ(x, y, 13) for x, y in z])
    d.over(Polygon(arco(300, 292, 200, 0, 180, ry=62) + arco(300, 330, 200, 180, 0, ry=62)), 8)
    d.over(Polygon(arco(296, 592, 172, 0, 180, ry=52) + arco(296, 626, 170, 180, 0, ry=52)), 8)
    d.over(ell(300, 286, 200, 66), 11); d.add(borde(ell(300, 286, 176, 52), 4))
    r = random.Random(3); d.add([linea([(x, y), (x + r.uniform(-4, 4), y + 12)], 3) for x, y in [(r.uniform(150, 450), r.uniform(246, 320)) for _ in range(60)] if ell(300, 286, 160, 42).contains(Point(x, y))])
    for a, b in (((110, 90), (330, 270)), ((500, 100), (290, 300))): d.over(linea([a, b], 17), 6); d.over(circ(*b, 27), 8, une([linea([(b[0] - 30, b[1] + k), (b[0] + 30, b[1] + k + 8)], 3) for k in range(-24, 26, 10)]))
    d.add(encaja("Chacarera", "pacifico", 330, 90, 300, 690)[0]); return mov(d.fin(), 0, -10)
letras("musica", "subi-el-volumen", "Subí el volumen", ("SUBÍ", "monoton", 220), ("EL VOLUMEN", "bebas"), "~", ("y pasá un mate", "pacifico", 120))
letras("musica", "rock-nacional", "Rock nacional", ("ROCK", "right", 260), ("NACIONAL", "right"), "*", ("y mate amargo", "brush", 120))
letras("musica", "una-mas", "Una más", ("UNA MÁS", "abril"), ("y no jodemos más", "pacifico", 120), "o", ("BIS · BIS · BIS", "bebas", 130))

# --- Fútbol ----------------------------------------------------------------------
@dis("futbol", "cancha", "Cancha")
def _():
    d = D(); d.add(borde(rect(70, 50, 460, 700), 10), linea([(70, 400), (530, 400)], 7), aro(300, 400, 72, 7), circ(300, 400, 9))
    for s in (1, -1):
        q = lambda g: g if s == 1 else A.scale(g, 1, -1, origin=(300, 400))
        d.add(q(borde(rect(160, 50, 280, 122), 7)), q(borde(rect(230, 50, 140, 48), 7)), q(borde(rect(258, 26, 84, 24), 6)), q(circ(300, 134, 6)), q(linea(arco(300, 134, 72, 32, 148), 7).difference(rect(0, 0, 600, 172))))
        for x, a in ((70, 0), (530, 90)): d.add(q(linea(arco(x, 50, 24, a, a + 90), 6)))
    for i in range(10):
        if i % 2 == 0: d.add([linea([(78, 54 + i * 70 + k), (522, 54 + i * 70 + k)], 1.6).difference(d._ya().g.buffer(7)) for k in range(6, 68, 9)])
    return d.fin()

@dis("futbol", "pelota", "Pelota")
def _():
    import itertools
    f = (1 + 5 ** .5) / 2
    ico = [v for a in (-1, 1) for b in (-f, f) for v in ((0, a, b), (a, b, 0), (b, 0, a))]
    n = math.sqrt(1 + f * f); ico = [tuple(c / n for c in v) for v in ico]
    dist = lambda a, b: math.dist(a, b); L = min(dist(a, b) for a, b in itertools.combinations(ico, 2))
    def g(v):
        x, y, z = v; a, b = .32, .24
        x, z = x * cos(a) + z * sen(a), -x * sen(a) + z * cos(a); y, z = y * cos(b) - z * sen(b), y * sen(b) + z * cos(b)
        return x, y, z
    R = 265; P = lambda v: (300 + R * v[0], 400 + R * v[1]); nor = lambda v: tuple(c / math.dist(v, (0, 0, 0)) for c in v)
    mez = lambda a, b, t: nor(tuple(a[i] + (b[i] - a[i]) * t for i in range(3)))
    d = D(); d.add(aro(300, 400, R, 12))
    for v in ico:
        ve = [w for w in ico if abs(dist(v, w) - L) < 1e-6]
        k = [mez(v, w, 1 / 3) for w in ve]
        # ordenar alrededor de v
        u = nor(tuple(k[0][i] - v[i] * sum(k[0][j] * v[j] for j in range(3)) for i in range(3))); w2 = (v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0])
        k.sort(key=lambda q: math.atan2(sum(q[i] * w2[i] for i in range(3)), sum(q[i] * u[i] for i in range(3))))
        an = [g(mez(a, b, t / 8)) for a, b in zip(k, k[1:] + k[:1]) for t in range(8)]
        if max(q[2] for q in an) > .02: d.add(Polygon([P(q) if q[2] >= 0 else P((q[0] / math.hypot(q[0], q[1]), q[1] / math.hypot(q[0], q[1]), 0)) for q in an]).buffer(0).intersection(circ(300, 400, R)))
        for w in ve:
            if v < w:
                s = [g(mez(v, w, 1 / 3 + t / 24)) for t in range(9)]
                s = [q for q in s if q[2] > 0]
                if len(s) > 1: d.add(linea([P(q) for q in s], 8).intersection(circ(300, 400, R)))
    return d.fin()

def camiseta(n, rayas):
    d = D()
    c = simet(pth("M300 178C262 178 240 160 230 140L160 164C120 178 98 206 86 250L52 372L134 398L156 330L156 668L300 676Z"))
    int_ = c.buffer(-10)
    if rayas == 1: d.add([rect(x, 100, 34, 600).intersection(int_) for x in (166, 400)], rect(214, 100, 6, 600).intersection(int_), rect(380, 100, 6, 600).intersection(int_))
    if rayas == 2: d.add(linea([(100, 230), (480, 700)], 70).intersection(int_))
    if rayas == 3: d.add(rect(0, 300, 600, 9).intersection(rect(156, 0, 288, 800)), rect(0, 556, 600, 9).intersection(rect(156, 0, 288, 800)))
    d.add(borde(c, 12)); d.add(simet(linea(suave([(156, 330), (164, 270), (176, 226)]), 6)))
    d.over(Polygon(arco(300, 132, 72, 12, 168, ry=62) + arco(300, 124, 52, 168, 12, ry=40)), 7)
    d.add(simet(linea([(62, 346), (142, 371)], 6)), linea([(162, 650), (438, 650)], 5))
    t = encaja(str(n), "bebas", 178, 236, 300, 312)[0]
    d.cut(t.buffer(20)); d.add(t); d.add(borde(t.buffer(11), 4)); return d.fin()
for _n, _r in ((10, 1), (9, 2), (7, 3), (5, 1), (1, 3), (11, 2)): TODO[f"camiseta-{_n}"] = ("futbol", f"Camiseta {_n}", lambda n=_n, r=_r: camiseta(n, r))

@dis("futbol", "copa", "La copa")
def _():
    d = D()
    d.add(simet(linea(suave([(196, 210), (96, 200), (92, 320), (170, 400), (244, 430)]), 14)))
    c = simet(pth("M300 150L176 150C180 330 214 430 300 450Z")); d.over(c, 11)
    d.add(simet(linea(suave([(214, 176), (224, 320), (262, 410)]), 6)), linea([(180, 186), (420, 186)], 5).intersection(c)); d.add(estrella(300, 296, 62))
    d.over(ell(300, 150, 126, 22), 9); d.over(pth("M276 448L324 448L336 540L264 540Z"), 9); d.over(ell(300, 478, 40, 13), 7)
    d.over(rect(226, 540, 148, 34, 6), 9); d.over(rect(196, 574, 208, 74, 8), 10); d.add(texto("CAMPEÓN", "bebas", 50, 300, 630))
    d.add([estrella(300 + x, 82 + abs(x) * .12, 25) for x in (-90, 0, 90)])
    d.add([ondas_rad(300, 296, 250, 285, 14, 6, 196, 344)]); d.add(simet(une([hoja(120 + 10 * i, 660 - i * 34, 50, 12, -120 + i * 8) for i in range(5)]))); return mov(d.fin(), 0, 26)

@dis("futbol", "jugada", "La jugada")
def _():
    d = D(); d.add(borde(rect(40, 90, 520, 620, 24), 11), borde(rect(56, 106, 488, 588, 14), 3))
    d.add(borde(rect(170, 106, 260, 92), 5), borde(rect(236, 106, 128, 40), 5), linea(arco(300, 160, 62, 38, 142), 5))
    X = lambda x, y, r=17: une(linea([(x - r, y - r), (x + r, y + r)], 9), linea([(x - r, y + r), (x + r, y - r)], 9))
    d.add([X(*p) for p in ((150, 250), (262, 290), (392, 262), (330, 420), (470, 400))]); d.add([aro(*p, 19, 8) for p in ((130, 560), (300, 620), (440, 540), (226, 440))])
    def fl(p, pun=False):
        q = suave(p); (a, b), (c, e) = q[-5], q[-1]; g = math.atan2(e - b, c - a)
        d.add(Polygon([(c + 20 * cos(g), e + 20 * sen(g)), (c + 16 * cos(g + 2.4), e + 16 * sen(g + 2.4)), (c + 16 * cos(g - 2.4), e + 16 * sen(g - 2.4))]))
        ls = LineString(q); d.add([linea([ls.interpolate(t).coords[0], ls.interpolate(t + 13).coords[0]], 7) for t in range(0, int(ls.length) - 12, 25)] if pun else ls.buffer(3.5))
    fl([(300, 592), (320, 520), (416, 500), (432, 480)]); fl([(146, 536), (190, 500), (212, 474)], True); fl([(446, 512), (520, 340), (440, 214), (344, 184)]); fl([(222, 414), (190, 330), (212, 230), (262, 176)], True)
    d.add(texto("GOL", "bebas", 40, 300, 142)); return d.fin()

@dis("futbol", "arco", "Al ángulo")
def _():
    d = D()
    for i in range(1, 16): d.add(linea([(70 + i * 28.8, 250), (100 + i * 25, 520)], 3))
    for j in range(1, 10): d.add(linea([(70 + j * 3, 250 + j * 27), (300, 256 + j * 27), (530 - j * 3, 250 + j * 27)], 3))
    d.over(une(rect(54, 226, 492, 18), rect(54, 226, 18, 310), rect(528, 226, 18, 310)), 7); d.add(linea([(20, 536), (580, 536)], 9))
    x, y = 476, 296; d.cut(circ(x, y, 60)); d.add(aro(x, y, 46, 8), Polygon(reg(x, y, 18, 5))); d.add([linea([(x + 18 * cos(a), y + 18 * sen(a)), (x + 44 * cos(a), y + 44 * sen(a))], 6) for a in [math.radians(-90 + 72 * i) for i in range(5)]])
    d.add([linea(suave([(120 + k * 20, 620 + k * 14), (270 + k * 6, 420 + k * 22), (412 + k * 8, 328 + k * 16)]), 6).difference(circ(x, y, 60)) for k in (0, 1, 2)])
    d.add(encaja("AL ÁNGULO", "bebas", 380, 100, 390, 612)[0].intersection(rect(0, 0, 600, 800))); return mov(d.fin(), 0, -60)
letras("futbol", "se-juega", "Se juega como se vive", ("SE JUEGA", "bebas"), ("como se vive", "pacifico", 130), "*", ("CON LOS", "bebas", 150), ("AMIGOS", "bebas"))
letras("futbol", "domingo", "Domingo de fútbol", ("DOMINGO", "rye"), ("FÚTBOL", "rye", 230), "=", ("asado y mate", "pacifico", 130))

# --- Argentina ----------------------------------------------------------------------
@dis("argentina", "sol", "Sol")
def _():
    d = D(); x, y = 300, 400
    for i in range(32):
        a = i * 360 / 32
        if i % 2 == 0: g = pol((x - 15, y - 132), (x, y - 285), (x + 15, y - 132)); g = une(g.difference(pol((x, y - 132), (x, y - 262), (x + 9, y - 132)).buffer(.1)))
        else: g = Polygon([(x - 12 + 11 * sen(t / 20 * 2.2 * pi), y - 132 - t * 6.4) for t in range(21)] + [(x + (12 - t * .55) + 11 * sen(t / 20 * 2.2 * pi), y - 132 - t * 6.4) for t in range(20, -1, -1)]).buffer(0)
        d.add(rot(g, a, (x, y)))
    d.cut(circ(x, y, 128)); d.add(aro(x, y, 118, 10))
    d.add(simet(une(linea(arco(256, 372, 27, 200, 340), 7), Polygon(arco(256, 384, 24, 180, 360, ry=17) + arco(256, 384, 24, 0, 180, ry=13)).difference(circ(256, 383, 7)), linea(suave([(286, 360), (284, 410), (272, 428), (290, 436)]), 6))))
    d.add(linea(arco(300, 440, 40, 15, 165, ry=26), 7), linea(suave([(262, 454), (284, 448), (300, 453), (316, 448), (338, 454)]), 6), linea(arco(300, 492, 18, 200, 340), 4)); return d.fin()

def _topo(id_):
    j = json.load(open("/tmp/f/node_modules/world-atlas/countries-50m.json")); (kx, ky), (ox, oy) = j["transform"]["scale"], j["transform"]["translate"]
    def arc(i):
        p, x, y = [], 0, 0
        for a, b in j["arcs"][i if i >= 0 else ~i]: x += a; y += b; p.append((x * kx + ox, y * ky + oy))
        return p if i >= 0 else p[::-1]
    g = next(q for q in j["objects"]["countries"]["geometries"] if q.get("id") == id_)
    return une([Polygon([c for i in an[0] for c in arc(i)]).buffer(0) for an in (g["arcs"] if g["type"] == "MultiPolygon" else [g["arcs"]])])
def mapa_arg():
    g = une(_topo("032"), _topo("238").buffer(.12))
    f = lambda lo, la: (lo * .76, -math.degrees(math.log(math.tan(pi / 4 + math.radians(la) / 2))))
    from shapely.ops import transform
    g = transform(lambda x, y: tuple(zip(*[f(a, b) for a, b in zip(x, y)])), g); b = g.bounds; k = 700 / (b[3] - b[1])
    return A.translate(A.scale(g, k, k, origin=(b[0], b[1])), 300 - b[0] - (b[2] - b[0]) * k / 2, 50 - b[1])
@dis("argentina", "mapa", "Mapa")
def _():
    d = D(); g = mapa_arg(); g = une([p for p in g.geoms if p.area > 12]); d.add(borde(g, 6))
    d.add(une([rect(0, y, 600, 5.5) for y in range(40, 780, 13)]).intersection(g.buffer(-7)))
    d.rel(corazon(300, 0, 1).buffer(0), 0) if False else None
    b = g.bounds; d.rel(corazon(b[0] + (b[2] - b[0]) * .45, 262, 21), 9); return d.fin()

@dis("argentina", "obelisco", "Obelisco")
def _():
    d = D(); r = random.Random(5)
    d.add([aro(300, 300, 190, 7)]); d.add([linea([(300 - math.sqrt(max(0, 183 ** 2 - (y - 300) ** 2)), y), (300 + math.sqrt(max(0, 183 ** 2 - (y - 300) ** 2)), y)], w) for y, w in ((330, 3), (350, 4), (372, 5.5), (396, 7), (422, 9), (450, 11))])
    x = 24
    while x < 576:
        w = r.choice((44, 52, 60, 68)); h = r.uniform(120, 270) * (1 - .35 * math.exp(-((x - 270) / 90) ** 2)); w = min(w, 576 - x)
        d.over(rect(x, 640 - h, w, h), 7); d.add([rect(a, b, 7, 11) for a in range(int(x + 11), int(x + w - 12), 15) for b in range(int(640 - h + 16), 620, 24) if r.random() > .28]); x += w
    o = pol((262, 640), (276, 150), (300, 96), (324, 150), (338, 640)); d.over(o, 11); d.add(pol((302, 640), (302, 108), (322, 150), (333, 640))); d.add(linea([(277, 150), (323, 150)], 6))
    d.over(rect(20, 640, 560, 16), 6); d.add(encaja("BUENOS AIRES", "bebas", 540, 90, 300, 682)[0]); return mov(d.fin(), 0, -24)

@dis("argentina", "patagonia", "Patagonia")
def _():
    d = D(); d.add(circ(420, 190, 62))
    def cerro(p, som, w=9): d.over(Polygon(p), w, som)
    p = [(20, 560), (70, 470), (110, 490), (150, 380), (176, 400), (206, 300), (226, 326), (262, 140), (290, 104), (318, 176), (334, 250), (356, 236), (384, 330), (410, 318), (446, 420), (478, 400), (530, 500), (580, 560)]
    som = une([linea([(290 + i * 15, 60), (330 + i * 34, 600)], 5) for i in range(0, 18)]).intersection(Polygon([(290, 104), (300, 230), (286, 330), (312, 430), (300, 560), (580, 560), (530, 500), (478, 400), (446, 420), (410, 318), (384, 330), (356, 236), (334, 250), (318, 176)]))
    cerro(p, som, 10); d.add([linea(q, 6) for q in ([(206, 300), (196, 380), (214, 440)], [(150, 380), (142, 450), (160, 500)], [(262, 140), (258, 260), (240, 330), (254, 420)])])
    r = random.Random(2)
    for x in range(20, 590, 26):
        h = r.uniform(50, 96); d.cut(pol((x - 18, 590), (x, 586 - h), (x + 18, 590)).buffer(4)); d.add([pol((x - 17 + k * 3, 590 - k * h * .27), (x, 590 - h * .45 - k * h * .27), (x + 17 - k * 3, 590 - k * h * .27)) for k in range(3)])
    for i in range(6): d.add([linea([(a, 612 + i * 15), (a + l, 612 + i * 15)], 5) for a, l in ((40 + i * 26, 190 - i * 12), (300 + i * 8, 240 - i * 36))])
    d.add(encaja("PATAGONIA", "cinzel", 480, 80, 300, 706)[0].buffer(1.4)); return mov(d.fin(), 0, -22)

@dis("argentina", "faro", "Faro del sur")
def _():
    d = D(); d.add([Polygon([(300, 176), (300 + s * 290, 176 + a), (300 + s * 290, 176 + b)]).difference(rect(190, 0, 220, 800)) for s in (-1, 1) for a, b in ((-110, -62), (-22, 24), (66, 112))])
    c = pol((246, 250), (354, 250), (382, 610), (218, 610)); d.over(c, 10, [rect(0, y, 600, 58) for y in (300, 416, 532)])
    d.over(rect(262, 138, 76, 78), 8, [linea([(x, 130), (x, 220)], 4) for x in (287, 313)]); d.add(circ(300, 178, 16)); d.over(pth("M252 138C256 96 280 84 300 78C320 84 344 96 348 138Z"), 9); d.add(linea([(300, 78), (300, 50)], 7), circ(300, 46, 8)); d.over(rect(232, 214, 136, 34, 5), 8)
    d.over(forma([(120, 640), (190, 606), (300, 596), (420, 606), (490, 644), (470, 690), (140, 690)]), 9)
    for i in range(5): d.cut(linea([(20 + k * 7, 660 + i * 22 + 9 * sen(k * .36 + i * 1.7)) for k in range(81)], 17)); d.add(linea([(20 + k * 7, 660 + i * 22 + 9 * sen(k * .36 + i * 1.7)) for k in range(81)], 7))
    return d.fin()

def guarda(y, alto, n=5, x0=20, x1=580):
    """Franja de guarda pampa: rombos escalonados."""
    g = []; paso = (x1 - x0) / n; e = alto / 9
    for i in range(n):
        cx = x0 + paso * (i + .5); cy = y + alto / 2
        g += [rect(cx - (4 - k) * e * 1.3 - e * .65, cy + s * k * e - e / 2, 2 * (4 - k) * e * 1.3 + e * 1.3, e) for k in range(5) for s in (-1, 1)]
    r = une(g).buffer(.2); h = []
    for i in range(n):
        cx = x0 + paso * (i + .5); cy = y + alto / 2
        h += [rect(cx - (2 - k) * e * 1.3 - e * .65, cy + s * k * e - e / 2, 2 * (2 - k) * e * 1.3 + e * 1.3, e) for k in range(3) for s in (-1, 1)]
    r = r.difference(une(h)); r = une(r, [rect(x0 + paso * (i + .5) - e * .65, y + alto / 2 - e / 2, e * 1.3, e) for i in range(n)])
    m = [rect(max(x0, x0 + paso * i - (2 - k) * e * 1.3), (y + k * e) if s else (y + alto - (k + 1) * e), min(x1, x0 + paso * i + (2 - k) * e * 1.3) - max(x0, x0 + paso * i - (2 - k) * e * 1.3), e) for i in range(n + 1) for k in range(2) for s in (0, 1)]
    return une(r, m)
@dis("argentina", "guarda-pampa", "Guarda pampa")
def _():
    d = D()
    for y in (60, 300, 540): d.add(guarda(y + 22, 156, 4), rect(20, y, 560, 9), rect(20, y + 191, 560, 9))
    for y in (268, 508): d.add([Polygon([(20 + i * 35, y + 24), (37.5 + i * 35, y), (55 + i * 35, y + 24)]) for i in range(16)])
    return d.fin()

@dis("argentina", "escarapela", "Escarapela")
def _():
    d = D(); x, y = 300, 300
    for s in (-1, 1): d.over(Polygon([(x + s * 20, y + 100), (x + s * 150, y + 380), (x + s * 88, y + 356), (x + s * 50, y + 410), (x - s * 40, y + 120)]), 10, linea([(x + s * 4, y + 110), (x + s * 70, y + 384)], 5), linea([(x + s * 30, y + 110), (x + s * 118, y + 372)], 5))
    for r, n, lleno in ((232, 26, 1), (160, 20, 0), (92, 14, 1)):
        g = Polygon([(x + (r + 9 * cos(n * t)) * cos(t), y + (r + 9 * cos(n * t)) * sen(t)) for t in [2 * pi * k / 360 for k in range(360)]]); d.over(g, 9)
        if lleno: d.add(ondas_rad(x, y, r * .5, r - 14, n * 2, 5))
    d.over(circ(x, y, 40), 9); d.add(ondas_rad(x, y, 14, 27, 16, 5), circ(x, y, 12)); return d.fin()
letras("argentina", "de-aca", "Bien de acá", ("BIEN", "rye", 230), ("de acá", "pacifico", 200, 420), "*", ("ARGENTINA", "rye"))
letras("argentina", "arg-monoton", "Argentina", ("ARG", "monoton", 300), "o", ("tierra de mate", "pacifico", 120), ("34° S  58° O", "bebas", 90, 420))
