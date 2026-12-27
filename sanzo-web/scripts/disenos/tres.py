from base import *

# --- Juegos ---------------------------------------------------------------------
def carta(d, n):
    c = rect(80, 50, 440, 700, 34); d.over(c, 12); b = borde(c.buffer(-22), 5); d.add(b); d.cut(rect(200, 60, 40, 30), rect(360, 60, 40, 30), rect(200, 710, 40, 30), rect(360, 710, 40, 30)) if n == 7 else None
    for x, y, s in ((124, 132, 0), (476, 668, 180)): d.cut(rect(x - 26, y - 56, 52, 72)); d.add(rot(texto(str(n), "abril", 68, x, y), s, (x, y if not s else y)) if not s else rot(texto(str(n), "abril", 68, x, y), 180, (x, y)))
@dis("juegos", "ancho-espada", "Ancho de espada")
def _():
    d = D(); carta(d, 1)
    d.over(pth("M300 130L332 190L326 500L274 500L268 190Z"), 10, linea([(300, 150), (300, 500)], 5)); d.over(forma([(200, 516), (240, 494), (300, 500), (360, 494), (400, 516), (396, 546), (300, 532), (204, 546)]), 9); d.over(rect(280, 536, 40, 96, 8), 9, [linea([(278, 550 + i * 16), (322, 560 + i * 16)], 5) for i in range(6)]); d.over(circ(300, 652, 25), 9, circ(300, 652, 10))
    for s in (-1, 1): d.add(simet(une([hoja(214 - 8 * sen(i * .5), 440 - i * 42, 54, 14, -90 + (34 if j else -34)) for i in range(6) for j in (0, 1)], linea(suave([(230, 480), (206, 360), (216, 200)]), 5))))
    return d.fin()
@dis("juegos", "siete-oro", "Siete de oro")
def _():
    d = D(); carta(d, 7)
    for x, y in ((205, 200), (395, 200), (205, 400), (395, 400), (205, 600), (395, 600), (300, 300)): r = 56; d.over(circ(x, y, r), 8); d.add(aro(x, y, r - 12, 3), estrella(x, y, 34, 8, .5)); d.cut(circ(x, y, 9)); d.add([circ(x + 45 * cos(a), y + 45 * sen(a), 0.1) for a in (0,)])
    return d.fin()
@dis("juegos", "joystick", "Joystick")
def _():
    d = D(); d.add(linea(suave([(300, 270), (300, 200), (360, 170), (340, 110), (270, 90), (280, 30)]), 9)); c = simet(pth("M300 280L190 270C110 270 70 330 50 440C34 540 60 590 110 590C160 590 180 520 224 500L300 500Z")); d.over(c, 12)
    d.over(une(rect(130, 346, 34, 96, 5), rect(99, 377, 96, 34, 5)).buffer(0), 8); d.add([circ(a, b, 16) for a, b in ((453, 352), (453, 436), (411, 394), (495, 394))]); d.cut([circ(a, b, 8) for a, b in ((453, 352), (453, 436))])
    for x in (232, 368): d.over(circ(x, 452, 36), 8, aro(x, 452, 20, 5))
    d.over(rect(250, 320, 100, 60, 10), 7, linea([(262, 350), (338, 350)], 4)); d.add(encaja("UNA MÁS Y APAGO", "bebas", 500, 90, 300, 650)[0]); return mov(d.fin(), 0, 26)
def pixeles(filas, p, x=300, y=400): 
    w, h = len(filas[0]), len(filas); return une([rect(x + (j - w / 2) * p + 1.2, y + (i - h / 2) * p + 1.2, p - 2.4, p - 2.4) for i, f in enumerate(filas) for j, c in enumerate(f) if c == "#"])
@dis("juegos", "vidas", "Vidas")
def _():
    d = D(); lleno = ["..##...##..", ".####.####.", "###########", "###########", "###########", ".#########.", "..#######..", "...#####...", "....###....", ".....#....."]; vacio = ["..##...##..", ".#..#.#..#.", "#....#....#", "#.........#", "#.........#", ".#.......#.", "..#.....#..", "...#...#...", "....#.#....", ".....#....."]
    d.add(pixeles(lleno, 36, 300, 270)); d.add(pixeles(lleno, 15, 110, 560), pixeles(lleno, 15, 300, 560), pixeles(vacio, 15, 490, 560)); d.add(encaja("CONTINUAR", "bebas", 540, 90, 300, 664)[0]); return mov(d.fin(), 0, -10)
@dis("juegos", "dados", "Dados")
def _():
    d = D()
    def dado(x, y, s, g, caras):
        q = lambda z: rot(z, g, (x, y)); h = s * .5; T = lambda u, v, c: {0: (x + (u - v) * s * .87, y - s * .5 + (u + v) * h - h * 1), 1: (x - s * .87 + u * s * .87, y - h + u * h + v * s), 2: (x + u * s * .87, y + h - u * h - 0 + v * s - 0)}[c]
        T = lambda u, v, c: {0: (x + (u - v) * s * .87, y - s + (u + v) * h), 1: (x - s * .87 + u * s * .87, y - h + u * h + v * s), 2: (x + u * s * .87, y + h * 0 - u * h + v * s)}[c]
        for c in (0, 1, 2):
            f = Polygon([T(*p, c) for p in ((0, 0), (1, 0), (1, 1), (0, 1))]); d.over(q(f.buffer(-7).buffer(7)), 9)
            for a, b in {1: [(.5, .5)], 2: [(.27, .27), (.73, .73)], 3: [(.25, .25), (.5, .5), (.75, .75)], 5: [(.25, .25), (.75, .25), (.5, .5), (.25, .75), (.75, .75)], 6: [(.27, .22), (.27, .5), (.27, .78), (.73, .22), (.73, .5), (.73, .78)]}[caras[c]]: d.add(q(Polygon([T(a + .085 * cos(t), b + .085 * sen(t), c) for t in [2 * pi * i / 24 for i in range(24)]])))
    dado(220, 280, 165, -10, (6, 3, 2)); dado(396, 540, 150, 14, (5, 1, 6)); d.add([linea(arco(220, 280, 226, a, a + 26), 6) for a in (150, 262)], [linea(arco(396, 540, 210, a, a + 26), 6) for a in (20, 80)]); return d.fin()
@dis("juegos", "ajedrez", "Jaque")
def _():
    d = D(); d.add(une(rect(289, 60, 22, 92), rect(262, 88, 76, 22))); d.over(pth("M300 150C220 130 190 210 236 290L364 290C410 210 380 130 300 150Z"), 11, linea([(300, 170), (300, 280)], 5)); d.over(rect(222, 288, 156, 30, 12), 9); d.over(rect(204, 318, 192, 24, 10), 9)
    d.over(pth("M246 342L354 342C356 440 384 520 420 580L180 580C216 520 244 440 246 342Z"), 11); d.add(une(linea(suave([(322, 356), (326, 450), (372, 566)]), 9), linea(suave([(338, 356), (346, 450), (392, 566)]), 4))); d.over(rect(160, 580, 280, 40, 14), 10); d.over(rect(136, 620, 328, 50, 14), 11); d.add([rect(148 + i * 38.2, 632 + (i % 2) * 14, 38, 13) for i in range(8)]); d.add(encaja("JAQUE", "cinzel", 330, 80, 300, 694, grosor=1.6)[0]); return d.fin()
letras("juegos", "retruco", "Quiero retruco", ("QUIERO", "rye"), ("RETRUCO", "rye"), "*", ("y si no tengo nada", "pacifico", 120), ("TAMBIÉN", "bebas"))
letras("juegos", "falta-envido", "Falta envido", ("FALTA", "abril"), ("ENVIDO", "abril"), "=", ("33 de mano", "pacifico", 150))
letras("juegos", "game-over", "Una partida más", ("GAME", "monoton"), ("OVER", "monoton"), "~", ("bueno, una más", "pacifico", 120))

# --- Oficios ----------------------------------------------------------------------
@dis("oficios", "salud", "Salud")
def _():
    d = D(); d.add(simet(linea(suave([(210, 90), (176, 100), (170, 220), (220, 330), (300, 360)]), 13))); d.add(simet(rot(rect(204, 74, 34, 26, 8), -8, (220, 88)))); d.add(linea(suave([(300, 360), (300, 470), (360, 560), (450, 520), (456, 410)]), 13)); d.over(circ(456, 372, 48), 11, circ(456, 372, 24))
    p = [(30, 670), (170, 670), (196, 630), (222, 700), (252, 560), (290, 760), (322, 640), (346, 670), (430, 670)]; d.add(linea(p, 10)); d.rel(corazon(490, 672, 42), 6); return d.fin()
@dis("oficios", "arquitectura", "Arquitectura")
def _():
    d = D(); d.add([linea([(20 + i * 35, 420), (20 + i * 35, 780)], 2) for i in range(17)], [linea([(20, 420 + i * 36), (580, 420 + i * 36)], 2) for i in range(11)])
    p = borde(rect(90, 456, 420, 288), 13); d.cut(rect(84, 450, 432, 300)); d.add(p, linea([(300, 456), (300, 570)], 10), linea([(300, 630), (300, 744)], 10), linea([(300, 600), (380, 600)], 10), linea([(440, 600), (510, 600)], 10)); d.cut(rect(150, 740, 60, 14), rect(84, 510, 14, 70)); d.add(linea(arco(150, 744, 60, 270, 360), 4), linea([(150, 744), (150, 684)], 5), linea([(88, 510), (88, 580)], 3), linea([(94, 510), (94, 580)], 3), linea(arco(380, 600, 60, 0, 90), 4), linea([(380, 600), (380, 660)], 5))
    d.add(texto("ESTAR", "bebas", 34, 196, 620), texto("MATE", "bebas", 34, 404, 540), texto("3,20", "bebas", 24, 420, 706))
    d.over(pol((282, 130), (300, 130), (196, 418), (184, 440), (182, 414)), 8); d.over(pol((318, 130), (300, 130), (404, 418), (416, 440), (418, 414)), 8); d.add(linea(arco(300, 130, 210, 64, 116), 7)); d.over(circ(300, 120, 36), 9, circ(300, 120, 14)); d.over(rect(286, 40, 28, 46, 6), 8); return d.fin()
@dis("oficios", "docencia", "Docencia")
def _():
    d = D(); d.over(simet(pth("M300 420C240 380 150 370 60 390L60 640C150 620 240 630 300 670Z")), 11); d.add(linea([(300, 420), (300, 670)], 8), simet(une([linea(suave([(96, 440 + k * 38), (190, 434 + k * 38), (264, 460 + k * 38)]), 5) for k in range(5)]))); d.add(linea(suave([(50, 664), (150, 646), (240, 654), (300, 694), (360, 654), (450, 646), (550, 664)]), 8))
    q = lambda z: rot(z, 38, (300, 230)); d.over(q(une(rect(276, 90, 48, 240), pol((276, 330), (324, 330), (300, 390)))), 9, q(une(linea([(292, 90), (292, 330)], 4), linea([(308, 90), (308, 330)], 4), linea([(270, 330), (330, 330)], 5), rect(270, 80, 60, 40), pol((290, 368), (310, 368), (300, 392))))); d.add([estrella(x, y, r, 4, .3) for x, y, r in ((130, 260, 22), (190, 150, 13), (470, 300, 18), (100, 160, 10))]); return d.fin()
@dis("oficios", "codigo", "Programación")
def _():
    d = D(); c = rect(30, 170, 540, 440, 24); d.over(c, 12); d.add(linea([(30, 236), (570, 236)], 8), [aro(70 + i * 38, 203, 10, 5) for i in range(3)]); filas = [("while", " (despierto) {"), ("  mate", ".cebar(80);"), ("  if", " (lavado) {"), ("    yerba", ".cambiar();"), ("  }", ""), ("}", "")]
    for i, (a, b) in enumerate(filas): s = a.strip() + b; g, h = encaja(s, "jost", 1000, 34 if "(" in s else 30, 0, 0); w = g.bounds; an = min(430, len(s) * 19); g, _ = encaja(s, "jost", an, 44, 0, 0, grosor=1.6); w = g.bounds; d.add(mov(g, 104 + 30 * (len(a) - len(a.strip())) / 2 - w[0], 262 + i * 56 + (0 if len(s) > 2 else -6))); d.add(texto(str(i + 1), "bebas", 28, 66, 292 + i * 56))
    d.add(linea([(200, 660), (400, 660)], 14), linea([(300, 612), (300, 660)], 30)); return d.fin()
@dis("oficios", "derecho", "Derecho")
def _():
    d = D(); d.over(rect(288, 130, 24, 500), 9); d.over(circ(300, 112, 24), 9); d.over(rect(200, 630, 200, 34, 6), 10); d.over(rect(160, 664, 280, 40, 6), 10); d.over(simet(pth("M300 190C240 170 180 200 110 196L110 214C180 222 240 206 300 224Z")), 7)
    for s in (0, 1): q = (lambda z: espejo(z)) if s else (lambda z: z); d.add(q(une(linea([(120, 214), (44, 440)], 4), linea([(120, 214), (196, 440)], 4), linea([(120, 214), (120, 440)], 4)))); d.over(q(Polygon(arco(120, 440, 84, 0, 180, ry=66))), 10); d.over(q(ell(120, 440, 84, 10)), 6)
    return d.fin()
@dis("oficios", "cocina", "Cocina")
def _():
    d = D(); d.over(forma([(190, 420), (130, 340), (150, 240), (230, 220), (300, 160), (370, 220), (450, 240), (470, 340), (410, 420), (404, 470), (196, 470)]), 12); d.over(rect(186, 440, 228, 92, 8), 11, linea([(180, 470), (420, 470)], 5)); d.add([linea(suave([(x, 430), (x + k, 360), (x, 300)]), 6) for x, k in ((240, -12), (300, 0), (360, 12))])
    for g in (52, -52): q = lambda z: rot(z, g, (300, 640)); d.over(q(pth("M284 700L284 470C330 470 344 600 330 700Z")) if g > 0 else q(pth("M290 700L290 560L266 540L266 470L276 470L276 530L294 530L294 470L306 470L306 530L324 530L324 470L334 470L334 540L310 560L310 700Z")), 7); d.over(q(rect(280, 700, 44 if g > 0 else 34, 110, 14)), 7)
    d.cut(rect(150, 540, 300, 0.1)); return mov(d.fin(), 0, 0)
@dis("oficios", "peluqueria", "Peluquería")
def _():
    d = D(); 
    for s in (0, 1): q = lambda z: espejo(z) if s else z; d.over(q(rot(pth("M286 100C276 200 280 330 288 440L316 440C322 330 318 200 286 100Z"), 14, (300, 420))), 9); d.over(q(linea([(306, 430), (232, 560)], 26)), 8); d.over(q(ell(196, 630, 62, 78, 24)), 11); d.cut(q(ell(196, 630, 40, 56, 24))); d.add(q(borde(ell(196, 630, 40, 56, 24), 6)))
    d.over(circ(300, 414, 17), 7, circ(300, 414, 6)); d.over(rect(462, 120, 54, 420, 10), 9); d.add([rect(470, 136 + i * 21, 52, 11) for i in range(19)]); d.cut(rect(522, 100, 60, 460)); return mov(d.fin(), -20, 0)
@dis("oficios", "gimnasio", "Gimnasio")
def _():
    d = D(); d.over(rect(20, 382, 560, 28, 10), 9)
    for i, (x, h) in enumerate(((100, 250), (148, 330), (196, 180))): d.over(simet(rect(x - 22, 396 - h / 2, 44, h, 13)).buffer(0), 10); d.add(simet(linea([(x - 6, 396 - h / 2 + 22), (x - 6, 396 + h / 2 - 22)], 4)))
    d.add(encaja("UNA SERIE MÁS", "bebas", 540, 110, 300, 630)[0], encaja("y mate", "pacifico", 230, 100, 300, 110)[0]); return d.fin()
@dis("oficios", "taller", "Taller")
def _():
    d = D(); q = lambda z, g: rot(z, g, (300, 400)); ll = une(rect(276, 200, 48, 400), circ(300, 180, 74), circ(300, 620, 74)).difference(une(rect(274, 80, 52, 110), Polygon(reg(300, 620, 40, 6)))); d.over(q(ll, 40), 11); de = une(rect(289, 90, 22, 300), pol((280, 76), (320, 76), (311, 110), (289, 110))); d.over(q(de, -40), 9); d.over(q(rect(262, 390, 76, 300, 26), -40), 11, [q(linea([(x, 430), (x, 660)], 5), -40) for x in (282, 300, 318)]); g = Polygon([(300 + r * cos(t), 90 + 0 + r * sen(t)) for i in range(48) for t in [2 * pi * i / 48] for r in [(58 if (i // 2) % 2 else 74)]]); d.over(g, 7, aro(300, 90, 24, 7)); return d.fin()
@dis("oficios", "fotografia", "Fotografía")
def _():
    d = D(); d.over(rect(180, 190, 180, 90, 16), 10); d.over(rect(40, 250, 520, 360, 34), 12); d.add(linea([(46, 320), (554, 320)], 6), linea([(46, 540), (554, 540)], 6), [linea([(60 + i * 12, 330), (60 + i * 12, 530)], 2.6) for i in range(41)]); d.over(circ(300, 430, 140), 12); d.add(aro(300, 430, 112, 5), aro(300, 430, 78, 8)); d.add([rot(linea([(300 + 78 * cos(.2), 430 + 78 * sen(.2)), (300 - 34, 430 + 34)], 5), i * 60, (300, 430)).intersection(circ(300, 430, 78)) for i in range(6)]); d.over(rect(450, 270, 74, 34, 8), 7); d.over(circ(104, 240, 26), 8); d.add(linea(arco(300, 430, 126, 200, 250), 7)); return d.fin()
letras("oficios", "lunes", "Modo lunes", ("LUNES", "right"), ("cargando...", "pacifico", 140), "=", ("FALTAN", "bebas"), ("DOS MATES", "bebas"))
letras("oficios", "reunion", "Reunión", ("ESTO PODÍA", "bebas"), ("SER UN", "bebas", 170, 380), ("mail", "vibes", 220, 420), "~", ("PERO TRAJE MATE", "bebas"))

# --- Cine --------------------------------------------------------------------------
@dis("cine", "claqueta", "Claqueta")
def _():
    d = D(); f = lambda y: une([Polygon([(50 + i * 100, y), (100 + i * 100, y), (70 + i * 100, y + 62), (20 + i * 100, y + 62)]) for i in range(-1, 7)]); c = rect(40, 330, 520, 330, 16); d.over(c, 12, f(330)); d.add(linea([(40, 394), (560, 394)], 8)); q = lambda z: rot(z, -14, (50, 320)); d.over(q(rect(40, 256, 520, 62, 8)), 11, q(espejo(f(256)))); d.over(circ(66, 322, 11), 5)
    d.add(linea([(40, 500), (560, 500)], 6), linea([(220, 500), (220, 660)], 6), linea([(390, 500), (390, 660)], 6), encaja("MATE, CÁMARA, ACCIÓN", "bebas", 470, 60, 300, 420)[0]); 
    for x, a, b in ((130, "ESCENA", "7"), (305, "TOMA", "3"), (475, "ROLLO", "24")): d.add(texto(a, "bebas", 34, x, 542), texto(b, "bebas", 100, x, 642))
    return d.fin()
@dis("cine", "pochoclos", "Pochoclos")
def _():
    d = D(); r = random.Random(11); c = pol((130, 330), (470, 330), (426, 720), (174, 720))
    for y, n, a in ((180, 3, 80), (236, 5, 140), (296, 6, 170)):
        for i in range(n): x = 300 - a + 2 * a * i / (n - 1) + r.uniform(-8, 8); yy = y + r.uniform(-10, 10); s = 40; d.over(une([circ(x + s * .55 * cos(t), yy + s * .5 * sen(t), s * .52) for t in [r.uniform(0, 1) + k * 1.57 for k in range(4)]]), 8, linea(arco(x - 5, yy, 14, 20, 170), 5))
    d.over(c, 12, [pol((130 + i * 48.6, 330), (154 + i * 48.6, 330), (174 + 18 + i * 36, 720), (174 + i * 36, 720)) for i in range(7)]); d.over(ell(300, 530, 104, 66), 10); d.add(encaja("POCHOCLO", "right", 170, 60, 300, 510)[0]); d.over(Polygon([(120, 318)] + [(120 + i * 30, 318 + (22 if i % 2 else 0) + 16) for i in range(13)] + [(480, 300), (120, 300)]).buffer(2), 8) if False else None; return mov(d.fin(), 0, -20)
@dis("cine", "entrada", "Entrada")
def _():
    d = D(); c = rect(60, 60, 480, 680, 20).difference(une([circ(x, y, 26) for x in (60, 540) for y in (560,)])).difference(une([circ(60 + i * 40, y, 11) for i in range(13) for y in (60, 740)])); d.over(c, 11); d.add([rect(94 + i * 22, 557, 12, 6) for i in range(19)]); d.add(encaja("ADMITE UNO", "bebas", 380, 90, 300, 112)[0], encaja("Cine", "vibes", 340, 200, 300, 220)[0].buffer(2), separador("*", 456, 340), texto("FILA 7 · BUTACA 12", "bebas", 40, 300, 520)); r = random.Random(2); x = 120
    while x < 478: w = r.choice((4, 6, 10, 14)); d.add(rect(x, 604, w, 90)); x += w + r.choice((5, 7, 9))
    return d.fin()
@dis("cine", "rollo", "Proyector")
def _():
    d = D(); 
    for x, y, r in ((210, 230, 140), (430, 260, 104)): d.over(circ(x, y, r), 11); d.add(aro(x, y, r - 14, 4)); [d.over(circ(x + r * .55 * cos(a), y + r * .55 * sen(a), r * .22), 7) for a in [math.radians(18 + k * 72) for k in range(5)]]; d.over(circ(x, y, r * .15), 7)
    d.over(rect(150, 390, 300, 200, 20), 12, [linea([(180, 430 + i * 20), (270, 430 + i * 20)], 6) for i in range(6)]); d.over(circ(370, 490, 50), 9, circ(370, 490, 22)); d.over(pol((450, 440), (510, 420), (510, 560), (450, 540)), 9); d.add([linea([(530, 490 + a * .3), (590, 490 + a)], 7) for a in (-90, -30, 30, 90)]); d.add(linea([(220, 590), (160, 740)], 13), linea([(300, 590), (300, 740)], 13), linea([(380, 590), (440, 740)], 13)); return d.fin()
letras("cine", "silencio", "Silencio", ("SILENCIO", "monoton", 170), ("SE TOMA MATE", "bebas"), "*", ("toma 1, mate 14", "pacifico", 120))
letras("cine", "capitulo", "Un capítulo más", ("UN CAPÍTULO", "bebas"), ("más", "vibes", 220, 380), "=", ("SON LAS 4 AM", "bebas"))
letras("cine", "fin", "Fin", ("fin", "vibes", 330, 480), "o", ("PRÓXIMAMENTE", "bebas"), ("otro mate", "pacifico", 140, 400))

# --- Familia ------------------------------------------------------------------------
letras("familia", "mama", "Mamá", ("la mejor", "pacifico", 130, 420), ("MAMÁ", "abril", 280), "v", ("DEL MUNDO", "bebas"), ("Y CEBA BIEN", "bebas", 130))
letras("familia", "papa", "Papá", ("PAPÁ", "right", 280), ("lo arregla todo", "pacifico", 120), "=", ("O LLAMA", "bebas", 150), ("A ALGUIEN", "bebas"))
letras("familia", "abuela", "Abuela", ("ABUELA", "abril"), ("¿comiste?", "pacifico", 170, 460), "v", ("LLEVATE UN", "bebas"), ("TUPPER", "bebas"))
letras("familia", "abuelo", "Abuelo", ("EL ABUELO", "rye"), ("más canchero", "pacifico", 130), "*", ("DEL BARRIO", "rye"))
letras("familia", "hermanos", "Hermanos", ("HERMANOS", "bebas"), ("a veces enemigos", "pacifico", 110), "~", ("SIEMPRE", "bebas"), ("CON MATE", "bebas"))
letras("familia", "tia", "La tía copada", ("LA TÍA", "right"), ("copada", "vibes", 230, 480), "v", ("ES ESTA", "right"))
letras("familia", "padrinos", "Padrino", ("PADRINO", "cinzel"), ("de lujo", "vibes", 190, 420), "*", ("OFICIAL", "cinzel"))
letras("familia", "amigas", "Amigas", ("AMIGAS", "abril"), ("terapia sin turno", "pacifico", 110), "o", ("TRAÉ FACTURAS", "bebas"))
letras("familia", "la-seno", "La seño", ("LA SEÑO", "abril"), ("más querida", "pacifico", 140), "v", ("DEL COLE", "bebas"))
letras("familia", "jefa", "La jefa", ("LA JEFA", "bebas"), ("de esta casa", "pacifico", 130), "=", ("NO SE DISCUTE", "bebas"))
@dis("familia", "arbol", "Árbol de la familia")
def _():
    d = D(); r = random.Random(8)
    def ra(x, y, l, g, w, n):
        x2, y2 = x + l * cos(math.radians(g)), y + l * sen(math.radians(g)); d.add(linea([(x, y), (x2, y2)], w))
        if n == 0: d.rel(corazon(x2, y2, r.uniform(13, 21)), 3); return
        for s in ((-28, 26) if n % 2 else (-34, 0, 32)): ra(x2, y2, l * r.uniform(.68, .8), g + s + r.uniform(-6, 6), w * .64, n - 1)
    ra(300, 660, 170, -90, 34, 4); d.add(simet(pth("M284 600C280 660 240 684 190 696L300 696L300 600Z")), linea([(110, 696), (490, 696)], 8)); return d.fin()
@dis("familia", "casa", "Casa")
def _():
    d = D(); d.over(rect(400, 190, 48, 120), 9); d.over(pol((110, 360), (490, 360), (490, 640), (110, 640)), 11); d.over(pol((60, 372), (300, 160), (540, 372)), 12, [linea([(60, 250 + i * 22), (540, 250 + i * 22)], 3.4) for i in range(6)]); d.over(rect(262, 460, 76, 180, 6), 9, circ(322, 556, 6))
    for x in (150, 372): d.over(rect(x, 420, 78, 90, 6), 8, linea([(x + 39, 420), (x + 39, 510)], 5), linea([(x, 465), (x + 78, 465)], 5)); d.over(rect(x - 6, 514, 90, 24, 5), 6); d.add([hoja(x + 8 + i * 16, 514, 24, 7, -90 + (i - 2) * 10) for i in range(5)])
    d.rel(corazon(300, 304, 25), 6); d.add([corazon(424 + a, 150 - b, s) for a, b, s in ((0, 0, 14), (22, 42, 19), (-4, 94, 25))]); d.add(linea([(30, 640), (570, 640)], 9), encaja("hogar, dulce mate", "pacifico", 500, 90, 300, 672)[0]); return d.fin()

# --- Frases ---------------------------------------------------------------------------
for _id, _n, *_f in [
 ("hoy-si", "Hoy sí", ("HOY SÍ", "abril", 260), ("o mañana", "pacifico", 150, 460), "~", ("SIN PRESIÓN", "bebas")),
 ("todo-pasa", "Todo pasa", ("TODO", "monoton"), ("PASA", "monoton"), "=", ("menos el mate frío", "pacifico", 110)),
 ("despacio", "Despacio", ("DESPACIO", "right"), ("que es temprano", "pacifico", 120), "o", ("SIEMPRE ES", "bebas"), ("TEMPRANO", "bebas")),
 ("sin-apuro", "Sin apuro", ("sin", "vibes", 180, 300), ("APURO", "abril", 230), "*", ("NI RELOJ", "bebas")),
 ("agua-y-fe", "Agua y fe", ("AGUA", "bebas"), ("caliente", "pacifico", 150), ("Y FE", "bebas", 260)),
 ("no-me-hablen", "No me hablen", ("NO ME HABLEN", "bebas"), ("hasta el", "pacifico", 140, 380), ("TERCER", "bebas"), ("MATE", "bebas", 260)),
 ("buen-dia", "Buen día", ("buen día", "vibes", 220), "v", ("PARA TODOS", "bebas"), ("menos para el tráfico", "pacifico", 100)),
 ("lo-hice", "Lo hice", ("LO HICE", "right"), ("con miedo", "pacifico", 150), "=", ("Y CON MATE", "right")),
 ("reite", "Reíte", ("REÍTE", "abril", 270), ("que es gratis", "pacifico", 130), "~", ("Y HACE BIEN", "bebas")),
 ("aca-y-ahora", "Acá y ahora", ("ACÁ", "monoton", 230), ("y ahora", "vibes", 200), "*", ("CON VOS", "bebas")),
 ("plan-b", "Plan B", ("PLAN A:", "bebas"), ("mate", "pacifico", 180, 420), "=", ("PLAN B:", "bebas"), ("más mate", "pacifico", 180)),
 ("mirame", "Prohibido", ("PROHIBIDO", "rye"), ("tocar este termo", "pacifico", 120), "*", ("TIENE DUEÑO", "rye")),
 ("domingo-eterno", "Domingo eterno", ("DOMINGO", "cinzel"), ("eterno", "vibes", 230), "o", ("SIN DESPERTADOR", "bebas")),
 ("asi-nomas", "Así nomás", ("ASÍ", "bebas", 300), ("nomás", "pacifico", 200), "~", ("QUEDÓ HERMOSO", "bebas")),
]: letras("frases", _id, _n, *_f)

# --- Patrones: ocupan todo el frente ----------------------------------------------------
M = rect(16, 16, 568, 768, 16)
def patron(id, nombre):
    def f(fn): TODO[id] = ("patrones", nombre, lambda: une(fn()).intersection(M)); return fn
    return f
@patron("escamas", "Escamas")
def _():
    d = D(); r = 71
    for j in range(24):
        for i in range(-1, 6): x = 16 + i * 142 + (71 if j % 2 else 0); y = 0 + j * 36; d.over(circ(x, y, r - 3), 6); d.add([aro(x, y, k, 4) for k in (50, 34)], circ(x, y, 14)); 
    return [d.fin()]
@patron("ondas", "Ondas")
def _(): return [linea([(x, 10 + j * 26 + 22 * sen(x / 62 + j * .34) * (0.35 + .65 * sen(j * .21) ** 2)) for x in range(0, 606, 6)], 5 + 5 * abs(sen(j * .21))) for j in range(32)]
@patron("triangulos", "Triángulos")
def _():
    r = random.Random(13); g = []; s = 94.7; h = 96
    for j in range(8):
        for i in range(-1, 13):
            x = 16 + i * s / 2; y = 16 + j * h; up = (i + j) % 2 == 0; t = pol((x, y + h), (x + s / 2, y), (x + s, y + h)) if up else pol((x, y), (x + s, y), (x + s / 2, y + h)); t = t.buffer(-4, join_style=2); k = r.randrange(5)
            g.append(t if k == 0 else une([rect(0, y + q, 600, 5) for q in range(6, 96, 12)]).intersection(t).union(borde(t, 3)) if k == 1 else une(borde(t, 4), borde(t.buffer(-13, join_style=2), 4)) if k == 2 else borde(t, 5) if k == 3 else une(borde(t, 4), [linea([(x + s / 2 + q - 200, y - 100), (x + s / 2 + q + 200, y + 300)], 4).intersection(t) for q in range(-160, 160, 14)]))
    return g
@patron("azulejos", "Azulejos")
def _():
    g = []; s = 142
    for j in range(-1, 6):
        for i in range(4):
            x, y = 16 + s * (i + .5), 32 + s * (j + .5); p = une([hoja(x, y, 60, 17, a) for a in range(45, 405, 90)]).difference(circ(x, y, 13)); g += [p, circ(x, y, 7), [linea(arco(x + a * s / 2, y + b * s / 2, 40, q, q + 90), 6) for a, b, q in ((-1, -1, 0), (1, -1, 90), (1, 1, 180), (-1, 1, 270))], [linea(arco(x + a * s / 2, y + b * s / 2, 27, q, q + 90), 4) for a, b, q in ((-1, -1, 0), (1, -1, 90), (1, 1, 180), (-1, 1, 270))], [estrella(x + a * s / 2, y + b * s / 2, 17, 8, .55) for a in (-1, 1) for b in (-1, 1)], [hoja(x + cos(math.radians(a)) * 71, y + sen(math.radians(a)) * 71, 34, 9, a + 180) for a in (0, 90, 180, 270)]]
    return [z for q in g for z in (q if isinstance(q, list) else [q])]
@patron("laberinto", "Laberinto")
def _():
    r = random.Random(5); g = []; s = 71
    for j in range(11):
        for i in range(8):
            x, y = 16 + i * s, 8 + j * s; a = r.random() < .5
            for w in (0,): g += [linea(arco(x + (0 if a else s), y, s / 2 + k, 0 if a else 90, 90 if a else 180), 6) for k in (-15, 0, 15)] + [linea(arco(x + (s if a else 0), y + s, s / 2 + k, 180 if a else 270, 270 if a else 360), 6) for k in (-15, 0, 15)]
    return g
@patron("puntos", "Trama de puntos")
def _(): return [circ(16 + i * 17.2 + (8.6 if j % 2 else 0), 16 + j * 15, max(.9, 8.2 * (.5 + .5 * sen(math.hypot(i * 17 - 200, j * 15 - 260) / 62)))) for j in range(53) for i in range(34)]
@patron("hojas", "Hojas")
def _():
    d = D()
    for j in range(9):
        for i in range(-1, 5): x = 80 + i * 142 + (71 if j % 2 else 0); y = 90 + j * 94; [d.over(hoja(x, y, 92, 27, a), 6, linea([(x, y), (x + 74 * cos(math.radians(a)), y + 74 * sen(math.radians(a)))], 3)) for a in (-152, -28, -90)]; d.add(linea([(x, y), (x, y + 30)], 6))
    return [d.fin()]
@patron("zigzag", "Zigzag")
def _():
    g = []; y = -20; r = random.Random(3)
    for w, a in [(16, 13), (5, 11), (5, 13), (28, 14), (5, 11), (5, 17)] * 8:
        y += w / 2 + a; g.append(linea([(16 + i * 47.33, y + (34 if i % 2 else 0)) for i in range(-1, 14)], w, 2)); y += w / 2
    return g
@patron("deco", "Abanicos deco")
def _():
    d = D()
    for j in range(13):
        for i in range(-1, 5): x = 16 + i * 189.4 + (94.7 if j % 2 else 0); y = 100 + j * 70; f = Polygon(arco(x, y, 94, 180, 360)); d.cut(f.buffer(3)); d.add(linea(arco(x, y, 91, 180, 360), 6), linea(arco(x, y, 78, 180, 360), 3), [pol((x + 22 * cos(t - .05), y + 22 * sen(t - .05)), (x + 70 * cos(t - .075), y + 70 * sen(t - .075)), (x + 70 * cos(t + .075), y + 70 * sen(t + .075)), (x + 22 * cos(t + .05), y + 22 * sen(t + .05))) for t in [math.radians(190 + k * 20) for k in range(9)]], Polygon(arco(x, y, 14, 180, 360)))
    return [d.fin()]
@patron("guardas", "Guardas")
def _():
    from uno import guarda; g = [guarda(28, 120, 4, 16, 584), guarda(340, 120, 4, 16, 584), guarda(652, 120, 4, 16, 584)]
    for y in (170, 480): g += [rect(0, y, 600, 8), rect(0, y + 142, 600, 8), [linea([(16 + i * 47.3, y + 34 + k * 24 + (36 if i % 2 else 0)) for i in range(-1, 14)], 11, 2) for k in range(3)]]
    return [z for q in g for z in (q if isinstance(q, list) else [q])]
