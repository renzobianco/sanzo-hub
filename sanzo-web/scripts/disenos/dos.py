from base import *
import colorsys

# --- Aire libre ----------------------------------------------------------------
def pino(x, y, h, a=.5):
    g = [pol((x - h * a * (1 - k * .19) * .62, y - k * h * .2), (x, y - h * .42 - k * h * .19), (x + h * a * (1 - k * .19) * .62, y - k * h * .2)) for k in range(4)]
    return une(g, rect(x - h * .03, y - 2, h * .06, h * .1))
@dis("aire", "cumbres", "Cumbres")
def _():
    d = D(); d.add(aro(300, 300, 88, 8), [linea([(300 - math.sqrt(max(0, 80 ** 2 - k * k)), 300 + k), (300 + math.sqrt(max(0, 80 ** 2 - k * k)), 300 + k)], 4) for k in range(0, 78, 13)])
    def cap(p, paso, w, dx):
        g = Polygon(p + [(600, 640), (0, 640)]).intersection(rect(24, 0, 552, 640)); cx, cy = min(p, key=lambda q: q[1])
        d.over(g, 9, [linea([(cx + i * paso, cy + 14 + abs(i) * 5), (cx + i * paso + dx, 660)], w) for i in range(1, 26)])
    cap([(0, 500), (90, 400), (130, 430), (220, 280), (262, 330), (350, 220), (410, 320), (450, 300), (600, 470)], 15, 3.4, 90)
    cap([(0, 560), (110, 450), (190, 540), (300, 400), (380, 500), (460, 420), (600, 560)], 17, 5, 60)
    for i, (x, h) in enumerate([(50, 100), (96, 130), (140, 92), (180, 118), (420, 108), (466, 140), (512, 104), (552, 126)]): d.rel(pino(x, 626, h), 5)
    d.cut(rect(0, 634, 600, 170)); d.add(linea([(24, 640), (576, 640)], 9), encaja("RESPIRÁ HONDO", "bebas", 540, 100, 300, 668)[0]); return mov(d.fin(), 0, -60)

def topografia(sem):
    """Curvas de nivel de un terreno inventado."""
    import numpy as np
    r = random.Random(sem); n = 151; xs = np.linspace(0, 1, n); X, Y = np.meshgrid(xs, np.linspace(0, 1.36, int(n * 1.36)))
    Z = sum(r.uniform(.4, 1.1) * r.choice((1, 1, 1, -1)) * np.exp(-(((X - r.uniform(-.1, 1.1)) / (s := r.uniform(.13, .34))) ** 2 + ((Y - r.uniform(-.1, 1.4)) / (s * r.uniform(.7, 1.5))) ** 2)) for _ in range(11))
    Z = (Z - Z.min()) / (Z.max() - Z.min()); out = []
    from shapely.ops import linemerge
    for k in range(1, 17):
        nivel, seg = k / 17, []
        for i in range(Z.shape[0] - 1):
            for j in range(n - 1):
                q = [(j, i, Z[i, j]), (j + 1, i, Z[i, j + 1]), (j + 1, i + 1, Z[i + 1, j + 1]), (j, i + 1, Z[i + 1, j])]
                c = [(a[0] + (b[0] - a[0]) * (nivel - a[2]) / (b[2] - a[2]), a[1] + (b[1] - a[1]) * (nivel - a[2]) / (b[2] - a[2])) for a, b in zip(q, q[1:] + q[:1]) if (a[2] < nivel) != (b[2] < nivel)]
                for a, b in zip(c[::2], c[1::2]): seg.append(LineString([(round(a[0] * 3.76 + 18, 2), round(a[1] * 3.76 + 18, 2)), (round(b[0] * 3.76 + 18, 2), round(b[1] * 3.76 + 18, 2))]))
        if seg: out.append(linemerge(seg).simplify(.5).buffer(3.6 if k % 4 == 0 else 1.8))
    return une(out).intersection(rect(18, 18, 564, 764, 18))
for _i, _s in enumerate((3, 11, 27, 42)): TODO[f"relieve-{_i + 1}"] = ("aire", f"Relieve {_i + 1}", lambda s=_s: topografia(s))

@dis("aire", "ola", "La ola")
def _():
    d = D(); d.add(circ(300, 400, 268)); m = circ(300, 400, 258); d.cut(m)
    d.add(circ(400, 262, 52))
    ola = pth("M20 520C90 500 130 380 230 300C330 224 440 262 452 350C458 400 420 430 388 414C412 398 408 356 366 350C300 342 270 420 300 490C330 556 430 580 590 540L590 700L20 700Z")
    dentro = [linea([(x + 0, y) for x, y in _bz([(20 + k * 6, 540 + k * 16), (110 + k * 8, 500 + k * 14), (150 + k * 10, 400 + k * 12), (244 + k * 4, 322 + k * 12)], 24)] + _bz([(244 + k * 4, 322 + k * 12), (260 + k * 2, 312 + k * 12), (280, 306 + k * 10), (300, 304 + k * 9)], 8), 6) for k in range(1, 12)]
    o = ola.intersection(m); d.cut(o.buffer(5)); d.add(borde(ola, 9).intersection(m), une(dentro).intersection(o.buffer(-10)).difference(pth("M300 330L460 330L460 500L300 500Z")))
    for k in range(6): d.cut(linea([(30 + i * 9, 556 + k * 22 + 10 * sen(i * .42 + k * 1.3)) for i in range(62)], 16)); d.add(linea([(30 + i * 9, 556 + k * 22 + 10 * sen(i * .42 + k * 1.3)) for i in range(62)], 7).intersection(m))
    d.add([circ(x, y, r) for x, y, r in ((470, 372, 7), (486, 410, 5), (452, 424, 6), (420, 446, 4), (480, 340, 4))])
    return d.cut(circ(300, 400, 500).difference(circ(300, 400, 268))).fin()
def _bz(p, n=20):
    from trazo import _bez
    return [p[0]] + _bez(p, n)

@dis("aire", "carpa", "Carpa")
def _():
    d = D(); r = random.Random(6)
    d.add([estrella(r.uniform(40, 560), r.uniform(60, 330), r.choice((5, 7, 10)), 4, .3) for _ in range(26)]); d.cut(circ(452, 170, 66)); d.add(circ(452, 170, 50).difference(circ(474, 156, 44)))
    for x, h in ((60, 230), (120, 300), (180, 210), (430, 220), (486, 310), (546, 240)): d.rel(pino(x, 580, h, .52), 6)
    c = pol((300, 330), (492, 600), (108, 600)); d.over(c, 11, [linea([(300, 330), (108 + i * 16, 604)], 3) for i in range(1, 7)], [linea([(300, 330), (492 - i * 16, 604)], 3) for i in range(1, 7)])
    d.over(pol((300, 380), (366, 600), (234, 600)), 8); d.add(pol((300, 398), (300, 594), (244, 594))); d.add(linea([(300, 330), (286, 306)], 8), linea([(300, 330), (314, 306)], 8), linea([(30, 602), (570, 602)], 10))
    d.add(encaja("LEJOS DEL WIFI", "bebas", 500, 100, 300, 634)[0]); return mov(d.fin(), 0, -10)

@dis("aire", "brujula", "Brújula")
def _():
    d = D(); x, y = 300, 400
    d.add(aro(x, y, 262, 11), aro(x, y, 216, 4), aro(x, y, 118, 4)); d.add([linea([(x + 222 * cos(t), y + 222 * sen(t)), (x + (252 if i % 6 == 0 else 238) * cos(t), y + (252 if i % 6 == 0 else 238) * sen(t))], 6 if i % 6 == 0 else 3) for i in range(72) for t in [2 * pi * i / 72]])
    for g, R, k in ((45, 150, 34), (0, 206, 44)):
        for i in range(4):
            a = pol((x, y), (x, y - R), (x + k * .72, y - k * .72)); b = pol((x, y), (x, y - R), (x - k * .72, y - k * .72)); gg = g + 90 * i
            d.cut(rot(une(a, b), gg, (x, y)).buffer(4)); d.add(rot(a, gg, (x, y)), rot(borde(b.buffer(-2), 4), gg, (x, y)))
    d.over(circ(x, y, 17), 6, circ(x, y, 7))
    for s, a, b in (("N", 0, -290), ("S", 0, 326), ("E", 306, 18), ("O", -306, 18)): d.add(texto(s, "cinzel", 50, x + a * .97, y + b, grosor=1.5))
    return esc(d.fin(), .93)

@dis("aire", "fogata", "Fogata")
def _():
    d = D()
    f = pth("M300 150C330 240 440 300 430 430C424 520 360 560 300 560C240 560 176 520 170 430C166 360 214 330 220 260C250 290 262 320 262 346C300 300 312 220 300 150Z"); d.over(f, 11)
    d.over(pth("M306 310C330 370 384 400 376 470C370 520 336 544 300 544C262 544 232 520 228 472C226 432 256 418 262 380C282 398 286 410 288 424C304 396 312 350 306 310Z"), 8); d.add(pth("M302 432C314 462 340 478 334 508C330 530 316 540 300 540C282 540 268 528 268 506C268 484 284 480 288 462C296 468 300 452 302 432Z"))
    for g in (14, -14): t = rot(rect(130, 566, 340, 44, 20), g, (300, 588)); d.over(t, 10, rot(une([linea([(160 + k, 580 + k * .05), (400 - k, 580 + k * .05)], 4) for k in (0, 50)], linea([(200, 596), (430, 596)], 4)), g, (300, 588)))
    d.add([circ(*p) for p in ((190, 210, 6), (400, 190, 7), (440, 270, 5), (150, 300, 5), (366, 130, 5), (238, 140, 5))]); d.add(encaja("una más y a dormir", "pacifico", 460, 90, 300, 676)[0]); return mov(d.fin(), 0, -60)

@dis("aire", "pesca", "Pesca")
def _():
    d = D(); p = lambda s: s
    c = pth("M90 400C170 290 330 280 440 370L540 290C520 360 520 440 540 510L440 430C330 520 170 510 90 400Z"); d.over(c, 11)
    d.add(linea(suave([(208, 326), (232, 400), (208, 474)]), 7)); d.over(circ(156, 384, 17), 6, circ(156, 384, 7)); d.add(linea(suave([(92, 402), (120, 416), (146, 420)]), 5))
    es = une([linea(arco(250 + i * 26, 332 + j * 25 + (i % 2) * 12, 14, -80, 80), 4) for i in range(8) for j in range(6)]); d.add(es.intersection(c.buffer(-14)).difference(Polygon(suave([(208, 326), (240, 400), (208, 474)]) + [(60, 474), (60, 326)])))
    d.over(pth("M260 300C300 230 370 230 400 330"), 8) if False else d.add(borde(pth("M250 303C290 236 350 236 392 334Z").difference(c.buffer(5)), 8)); d.add([linea([(540 - k * 3, 306 + k * 12), (456 + k * 1.5, 372 + k * 4)], 4) for k in range(2)], [linea([(538 - k * 3, 494 - k * 12), (456 + k * 1.5, 428 - k * 4)], 4) for k in range(2)])
    d.add([linea([(60 + i * 8, y + 9 * sen(i * .4 + y)) for i in range(61)], 7) for y in (586, 612)]); d.add(encaja("HOY PICA", "rye", 420, 100, 300, 170)[0]); return mov(d.fin(), 0, 0)
letras("aire", "sin-senal", "Sin señal", ("SIN SEÑAL", "bebas"), ("y feliz", "pacifico", 170, 420), "~", ("AGUA CALIENTE", "bebas"), ("Y PAISAJE", "bebas"))
letras("aire", "ruta", "Ruta", ("RUTA", "right", 260), ("mate y playlist", "pacifico", 130), "=", ("NO HAY APURO", "bebas"))

# --- Cosmos -----------------------------------------------------------------------
def luna(x, y, r, f):
    """f de -1 a 1: qué parte se ve."""
    disco = circ(x, y, r); media = disco.intersection(rect(x, y - r, r, 2 * r) if f >= 0 else rect(x - r, y - r, r, 2 * r)); k = abs(f)
    e = A.scale(circ(x, y, r), abs(1 - 2 * k) + 1e-3, 1, origin=(x, y)); return media.difference(e) if k < .5 else une(media, e)
@dis("cosmos", "fases", "Fases de la luna")
def _():
    d = D(); x, y = 300, 400
    for i in range(8):
        a = math.radians(-90 + i * 45); f = [1, .78, .5, .2, 0, -.2, -.5, -.78][i]; cx, cy = x + 218 * cos(a), y + 218 * sen(a); d.add(aro(cx, cy, 46, 5)); 
        if f: d.add(luna(cx, cy, 38, f))
    d.add(circ(x, y, 112)); r = random.Random(9); d.cut([c for a, b, q in ((-40, -46, 24), (34, -20, 17), (-18, 28, 30), (52, 44, 13), (20, -72, 10), (-70, 10, 11), (16, 80, 12)) for c in (aro(x + a, y + b, q, 5), circ(x + a + 3, y + b + 3, q * .45))])
    d.add(aro(x, y, 132, 3), [estrella(x + 160 * cos(a), y + 160 * sen(a), 9, 4, .3) for a in [math.radians(-67.5 + 45 * i) for i in range(8)]]); return d.fin()
def saturno(d, x, y, r, g=-18):
    ar = une([ell(x, y, r * a, r * a * .3).difference(ell(x, y, r * b, r * b * .3)) for a, b in ((2.15, 1.98), (1.9, 1.58), (1.5, 1.42))]); atras = ar.intersection(rect(x - 3 * r, y - 3 * r, 6 * r, 3 * r)); ade = ar.difference(atras)
    q = lambda z: rot(z, g, (x, y)); d.add(q(atras)); d.over(circ(x, y, r), 9, [q(une(linea(arco(x, y - r * 1.4 + k, r * 1.7, 20, 160, ry=r * .5), 5))) for k in (r * .5, r * .72, r * 1.6)]); d.cut(q(ade.buffer(5))); d.add(q(ade))
@dis("cosmos", "saturno", "Saturno")
def _():
    d = D(); r = random.Random(12); d.add([estrella(r.uniform(20, 580), r.uniform(20, 780), r.choice((5, 7, 13)), 4, .28) for _ in range(46)]); d.cut(ell(300, 400, 300, 170, -18)); saturno(d, 300, 400, 132); return d.fin()
@dis("cosmos", "sistema", "Sistema solar")
def _():
    d = D(); x, y = 300, 330; d.add(circ(x, y, 32), ondas_rad(x, y, 40, 52, 16, 5))
    for i, (R, r, a) in enumerate(((76, 9, 30), (108, 13, 200), (142, 14, 110), (174, 11, 320), (212, 27, 235), (248, 21, 60), (276, 15, 150))):
        d.add(aro(x, y, R, 2.6)); cx, cy = x + R * cos(math.radians(a)), y + R * sen(math.radians(a)); d.cut(circ(cx, cy, r + 7)); d.add(aro(cx, cy, r - 2, 5) if i in (1, 4) else circ(cx, cy, r))
        if i == 4: d.add([linea([(cx - 22, cy + k), (cx + 22, cy + k)], 3.4).intersection(circ(cx, cy, r)) for k in (-9, 0, 9)])
        if i == 5: d.add(rot(borde(ell(cx, cy, 36, 9), 4).difference(circ(cx, cy, r + 3)), -20, (cx, cy)))
    d.add(encaja("USTED ESTÁ ACÁ", "bebas", 420, 74, 300, 676)[0], linea([(300 + 142 * cos(math.radians(110)), 330 + 142 * sen(math.radians(110)) + 26), (251, 660)], 3.4)); return d.fin()
@dis("cosmos", "cohete", "Cohete")
def _():
    d = D(); r = random.Random(7); d.add([estrella(r.uniform(20, 580), r.uniform(20, 600), r.choice((5, 8, 12)), 4, .28) for _ in range(30)]); d.cut(rect(180, 40, 240, 600))
    d.over(simet(pth("M300 560L200 560C200 480 220 440 250 420L300 420Z")), 10); c = simet(pth("M300 70C236 130 220 260 226 380C230 470 240 520 250 560L300 560Z")); d.over(c, 11)
    d.add(linea(arco(300, 200, 78, 18, 162, ry=22), 7).intersection(c)); d.add(pth("M300 84C262 124 242 170 236 206C276 224 324 224 364 206C358 170 338 124 300 84Z").difference(circ(300, 170, 0.1))); d.over(circ(300, 300, 40), 9, circ(300, 300, 24).difference(circ(310, 290, 20)))
    d.add(linea([(238, 470), (362, 470)], 6), linea([(242, 490), (358, 490)], 6), linea([(300, 420), (300, 556)], 9)); d.over(rect(258, 560, 84, 22, 4), 8)
    d.over(pth("M264 590C250 650 280 690 300 750C320 690 350 650 336 590Z"), 9); d.add(pth("M284 594C278 630 290 660 300 690C310 660 322 630 316 594Z")); return d.fin()
@dis("cosmos", "astronauta", "Astronauta matero")
def _():
    d = D(); d.add([estrella(a, b, c, 4, .28) for a, b, c in ((70, 130, 12), (520, 110, 14), (90, 330, 7), (530, 300, 9), (460, 60, 6), (140, 60, 7), (560, 450, 7), (40, 470, 9))])
    d.over(rect(176, 380, 248, 220, 40), 10); d.over(forma([(200, 420), (300, 396), (400, 420), (420, 560), (400, 700), (320, 706), (300, 640), (280, 706), (200, 700), (180, 560)]), 11)
    d.over(forma([(206, 430), (150, 470), (120, 560), (152, 594), (196, 560), (222, 500)]), 10); d.over(rect(232, 480, 136, 78, 12), 8, [circ(256 + i * 22, 504, 7) for i in range(3)], rect(250, 526, 60, 14, 5), rect(322, 498, 30, 40, 5))
    d.add(linea([(184, 640), (290, 650)], 6), linea([(416, 640), (310, 650)], 6))
    m = forma([(414, 520), (440, 500), (492, 500), (516, 520), (512, 580), (464, 606), (418, 580)]); d.over(m, 9, linea([(412, 536), (520, 536)], 5)); d.add(linea([(470, 500), (520, 400), (536, 392)], 9)); d.over(forma([(394, 430), (440, 480), (450, 540), (420, 566), (384, 540), (376, 490)]), 10)
    d.over(circ(300, 260, 140), 12); d.add(borde(circ(300, 260, 122), 4)); v = forma([(206, 250), (240, 186), (300, 170), (360, 186), (394, 250), (380, 320), (300, 346), (220, 320)]); d.over(v, 9); d.add(v.buffer(-13).difference(une(linea([(236, 330), (330, 160)], 20), linea([(272, 346), (364, 178)], 8)))); d.over(simet(rect(146, 226, 26, 68, 10)), 8); return d.fin()
@dis("cosmos", "galaxia", "Galaxia")
def _():
    r = random.Random(20); d = D(); g = []
    for b in range(3):
        for i in range(230):
            t = i / 230; a = b * 2 * pi / 3 + t * 5.4; R = 26 + 262 * t ** .9; s = 5 + 30 * t; x, y = 300 + R * cos(a) + r.gauss(0, s * .5), 400 + R * sen(a) + r.gauss(0, s * .5)
            if math.hypot(x - 300, y - 400) < 285: g.append(circ(x, y, r.choice((2.4, 3, 3.6, 5)) * (1.35 - t * .5)))
    d.add(g, circ(300, 400, 30)); return d.fin()
letras("cosmos", "tierra-llamando", "Tierra llamando", ("TIERRA", "monoton", 200), ("LLAMANDO", "bebas"), "*", ("ya voy, estoy mateando", "pacifico", 110))

# --- Signos: la constelación de cada uno (forma simplificada) ---------------------------
SIG = {"Aries": ("21 MAR · 19 ABR", [(110, 300), (300, 210), (430, 270), (470, 340)], [(0, 1), (1, 2), (2, 3)]),
 "Tauro": ("20 ABR · 20 MAY", [(80, 120), (220, 260), (290, 330), (330, 380), (370, 320), (500, 150), (430, 450), (520, 520), (360, 300)], [(0, 1), (1, 2), (2, 3), (3, 4), (4, 8), (8, 5), (3, 6), (6, 7)]),
 "Géminis": ("21 MAY · 20 JUN", [(180, 110), (330, 90), (190, 230), (330, 220), (170, 380), (350, 370), (120, 510), (210, 520), (330, 520), (450, 480), (80, 260), (450, 250)], [(0, 2), (1, 3), (2, 3), (2, 4), (3, 5), (4, 6), (4, 7), (5, 8), (5, 9), (2, 10), (3, 11)]),
 "Cáncer": ("21 JUN · 22 JUL", [(300, 100), (300, 250), (290, 340), (130, 500), (460, 470)], [(0, 1), (1, 2), (2, 3), (2, 4)]),
 "Leo": ("23 JUL · 22 AGO", [(110, 400), (190, 290), (420, 300), (460, 220), (400, 150), (320, 130), (270, 180), (450, 420), (220, 420)], [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (2, 7), (7, 8), (8, 0), (1, 8)]),
 "Virgo": ("23 AGO · 22 SEP", [(80, 200), (190, 260), (300, 230), (400, 170), (510, 130), (320, 340), (230, 400), (270, 520), (420, 380), (520, 470)], [(0, 1), (1, 2), (2, 3), (3, 4), (2, 5), (5, 6), (6, 7), (1, 6), (5, 8), (8, 9)]),
 "Libra": ("23 SEP · 22 OCT", [(300, 110), (150, 250), (420, 260), (130, 420), (180, 520), (440, 420)], [(0, 1), (0, 2), (1, 2), (1, 3), (3, 4), (2, 5)]),
 "Escorpio": ("23 OCT · 21 NOV", [(460, 90), (500, 170), (490, 260), (390, 220), (330, 270), (300, 350), (270, 450), (200, 520), (110, 500), (90, 420), (140, 390)], [(0, 3), (1, 3), (2, 3), (3, 4), (4, 5), (5, 6), (6, 7), (7, 8), (8, 9), (9, 10)]),
 "Sagitario": ("22 NOV · 21 DIC", [(140, 170), (230, 220), (320, 170), (400, 240), (380, 350), (260, 340), (190, 420), (300, 460), (480, 190), (490, 330), (150, 520), (330, 550)], [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 1), (5, 6), (4, 7), (3, 8), (4, 9), (3, 9), (6, 10), (7, 11), (5, 2)]),
 "Capricornio": ("22 DIC · 19 ENE", [(490, 150), (470, 210), (330, 270), (200, 260), (90, 240), (160, 370), (260, 470), (370, 500), (420, 380)], [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (5, 6), (6, 7), (7, 8), (8, 1)]),
 "Acuario": ("20 ENE · 18 FEB", [(80, 260), (190, 200), (300, 230), (360, 170), (420, 210), (510, 190), (380, 330), (300, 420), (360, 510), (460, 480), (210, 340)], [(0, 1), (1, 2), (2, 3), (3, 4), (4, 5), (2, 6), (6, 7), (7, 8), (8, 9), (2, 10)]),
 "Piscis": ("19 FEB · 20 MAR", [(110, 120), (170, 90), (200, 150), (150, 190), (180, 310), (230, 420), (290, 540), (370, 450), (440, 380), (500, 330), (540, 370), (520, 430), (460, 430)], [(0, 1), (1, 2), (2, 3), (3, 0), (3, 4), (4, 5), (5, 6), (6, 7), (7, 8), (8, 9), (9, 10), (10, 11), (11, 12), (12, 8)])}
def signo(n):
    f, p, l = SIG[n]; r = random.Random(n); d = D(); m = une(rect(40, 300, 520, 330), circ(300, 300, 260)).buffer(0); d.add(borde(m, 8), borde(m.buffer(-13), 3)); q = [(300 + (x - 300) * .86, 330 + (y - 320) * .9) for x, y in p]
    for a, b in l: d.add(linea([q[a], q[b]], 4))
    for i, (x, y) in enumerate(q): k = 26 if i == len(q) // 3 else 16; d.cut(circ(x, y, k * .72)); d.add(estrella(x, y, k, 8 if k > 20 else 4, .34))
    z = d._ya().g.buffer(16); d.add([circ(x, y, s) for x, y, s in [(r.uniform(60, 540), r.uniform(60, 610), r.choice((2.2, 3, 4))) for _ in range(90)] if m.buffer(-26).contains(Point(x, y)) and not z.contains(Point(x, y))])
    d.add(encaja(n.upper(), "cinzel", 500, 74, 300, 662, grosor=1.6)[0]); d.add(texto(f, "jost", 27, 300, 780, esp=.09, grosor=.7)); return d.fin()
for _n in SIG: TODO["signo-" + _n.lower().replace("é", "e").replace("á", "a")] = ("signos", _n, lambda n=_n: signo(n))

# --- Mascotas ------------------------------------------------------------------------------
def huella(x, y, r): return une(forma([(x, y - r * .12), (x + r * .42, y + r * .22), (x + r * .52, y + r * .66), (x + r * .2, y + r * .74), (x, y + r * .66), (x - r * .2, y + r * .74), (x - r * .52, y + r * .66), (x - r * .42, y + r * .22)]), [ell(x + s * r * a, y - r * b, r * .18, r * .27, s * g) for s in (-1, 1) for a, b, g in ((.24, .5, 8), (.62, .12, 24))])
@dis("mascotas", "huella", "Huella")
def _():
    d = D(); g = huella(300, 380, 270); d.add(g); d.cut(corazon(300, 482, 56)); return d.fin()
def cara(orejas, hocico, *mas, cab=None):
    d = D(); c = cab or simet(pth("M300 170C220 170 176 220 172 310C168 400 190 480 236 530C262 556 280 562 300 562Z")).buffer(0)
    if orejas[0] == "atras": d.over(simet(orejas[1]), 11, *[simet(z) for z in orejas[2:]])
    d.over(c, 12)
    for m in mas: d.add(simet(m).intersection(c.buffer(-5)))
    if hocico: d.over(simet(hocico), 7)
    if orejas[0] == "adelante": d.over(simet(orejas[1]), 11, *[simet(z) for z in orejas[2:]])
    return d
def ojos(d, x, y, r=17): 
    for s in (-1, 1): d.cut(circ(300 + s * x, y, r + 7)); d.add(circ(300 + s * x, y, r).difference(circ(300 + s * x + 5, y - 6, r * .32)))
def nariz(d, y, a=36, b=24): n = simet(pth(f"M300 {y - b}L{300 - a * .8} {y - b}C{300 - a * 1.2} {y - b * .2} {300 - a * .4} {y + b} 300 {y + b}Z")); d.rel(n, 5); d.add(linea([(300, y + b), (300, y + b + 22)], 6), simet(linea(suave([(300, y + b + 22), (276, y + b + 40), (250, y + b + 30)]), 7)))
def pelitos(ps, l=20, g=80): return une([linea([(x, y), (x + l * cos(math.radians(g + k)), y + l * sen(math.radians(g + k)))], 4) for x, y, k in ps])
@dis("mascotas", "salchicha", "Salchicha")
def _():
    d = cara(("adelante", pth("M214 196C150 190 104 260 96 360C90 440 116 500 152 498C196 494 206 420 210 350C212 290 226 240 214 196Z"), linea(suave([(176, 250), (142, 340), (142, 450)]), 5)), pth("M300 360C262 360 236 400 226 450C218 510 250 556 300 560Z"))
    ojos(d, 58, 320, 19); nariz(d, 412, 40, 26); d.add(simet(ell(254, 270, 15, 8, -16))); d.add([circ(300 + s * a, b, 3.6) for s in (-1, 1) for a, b in ((44, 470), (52, 490), (34, 492))]); d.over(simet(pth("M300 566L196 548C190 590 200 610 212 622L300 640Z")), 9) 
    d.over(circ(300, 662, 32), 8, corazon(300, 662, 15)); return mov(d.fin(), 0, -20)
@dis("mascotas", "frenchie", "Bulldog francés")
def _():
    d = cara(("atras", pth("M262 230C250 170 200 96 150 84C112 110 112 210 150 300Z"), pth("M228 226C214 180 184 134 156 116C140 146 144 200 162 250Z")), None, cab=forma([(300, 206), (404, 216), (468, 310), (474, 430), (416, 526), (300, 552), (184, 526), (126, 430), (132, 310), (196, 216)]))
    ojos(d, 112, 334, 25); d.add(linea(suave([(262, 292), (300, 280), (338, 292)]), 6), linea(suave([(272, 262), (300, 252), (328, 262)]), 6)); d.over(simet(pth("M300 384C250 370 190 400 196 460C202 510 260 500 300 470Z")), 8); d.rel(simet(pth("M300 352L268 352C250 372 268 396 300 398Z")), 5); d.add(linea([(300, 398), (300, 470)], 7), [circ(300 + s * a, b, 4) for s in (-1, 1) for a, b in ((46, 432), (66, 446), (50, 460))])
    d.add(linea(arco(300, 478, 42, 20, 160, ry=26), 6)); d.over(simet(pth("M300 566L190 540C178 590 196 616 214 626L300 648Z")), 9, simet(circ(236, 590, 6)), simet(circ(268, 604, 6))); return mov(d.fin(), 0, 20)
@dis("mascotas", "ovejero", "Orejas paradas")
def _():
    d = cara(("atras", pth("M196 270C160 200 150 110 172 60C222 90 262 150 276 210Z"), pth("M210 238C188 190 182 140 188 106C218 134 240 170 250 206Z")), pth("M300 392C262 396 240 430 236 476C236 530 262 562 300 564Z"), pth("M172 300C230 280 262 330 268 400C240 420 226 460 226 520L150 520L150 300Z").difference(circ(236, 330, 30)), cab=simet(pth("M300 184C230 184 180 230 168 310C160 380 190 430 226 500C246 550 270 572 300 572Z")))
    ojos(d, 64, 330, 17); nariz(d, 446, 34, 23); d.add(pelitos([(150, 380, 50), (160, 410, 40), (176, 440, 30)], 26), espejo(pelitos([(150, 380, 50), (160, 410, 40), (176, 440, 30)], 26))); d.add(simet(linea(suave([(200, 520), (170, 600), (180, 680)]), 9)), pelitos([(260, 620, 0), (300, 640, 10), (340, 620, 20), (280, 660, 5), (320, 664, 14)], 30)); return mov(d.fin(), 0, 30)
@dis("mascotas", "caniche", "Rulos")
def _():
    r = random.Random(4); d = D()
    def rulos(x, y, a, b, n, q): return une(ell(x, y, a, b), [circ(x + a * cos(t), y + b * sen(t), q) for t in [2 * pi * i / n for i in range(n)]])
    def esp(x, y, k): return linea([(x + (2 + t * k / 14) * cos(t * .75), y + (2 + t * k / 14) * sen(t * .75)) for t in range(15)], 4.6)
    for s in (-1, 1): d.over(rulos(300 + s * 158, 380, 48, 108, 13, 24), 10, [esp(300 + s * (158 + a), 380 + b, 15) for a, b in ((-20, -80), (20, -52), (-18, -14), (22, 20), (-14, 58), (14, 92))])
    d.over(simet(pth("M300 260C230 260 200 310 200 390C200 480 240 548 300 552Z")), 11); d.over(rulos(300, 214, 112, 76, 15, 30), 10, [esp(300 + a, 214 + b, 17) for a, b in ((-90, -30), (-40, -66), (20, -70), (80, -40), (-100, 24), (-48, -8), (6, -20), (60, 8), (104, 20), (-20, 44), (34, 52))])
    ojos(d, 50, 366, 17); d.over(rulos(300, 478, 64, 46, 11, 17), 8); nariz(d, 446, 32, 20); d.over(simet(pth("M300 574L208 556C198 590 210 612 222 620L300 640Z")), 9, simet(circ(250, 600, 6))); return mov(d.fin(), 0, 20)
@dis("mascotas", "gato", "Gato")
def _():
    c = forma([(300, 214), (390, 226), (446, 320), (434, 440), (370, 510), (300, 526), (230, 510), (166, 440), (154, 320), (210, 226)]); d = cara(("atras", pth("M160 330C140 230 142 150 164 96C214 130 260 180 280 230Z"), pth("M182 270C170 216 170 176 178 148C210 172 232 198 246 226Z")), None, cab=c)
    for s in (-1, 1): e = ell(300 + s * 66, 342, 36, 27, s * -10); d.over(e, 7); d.add(ell(300 + s * 66, 342, 9, 24))
    d.rel(simet(pth("M300 402L278 402C272 416 288 428 300 430Z")), 4); d.add(linea([(300, 430), (300, 446)], 6), simet(linea(suave([(300, 446), (280, 464), (256, 454)]), 7))); d.add([linea(suave([(300 + s * 116, 420 + k * 18), (300 + s * 180, 412 + k * 24), (300 + s * 240, 420 + k * 34)]), 5) for s in (-1, 1) for k in (-1, 0, 1)])
    d.add([linea([(300 + a, 226), (300 + a * .8, 226 + l)], 8) for a, l in ((-34, 46), (0, 60), (34, 46))]); d.add(encaja("yo mando acá", "pacifico", 420, 100, 300, 600)[0]); return mov(d.fin(), 0, 0)
@dis("mascotas", "gato-luna", "Gato en la luna")
def _():
    d = D(); l = circ(300, 340, 250).difference(circ(390, 290, 206)); d.add(l); r = random.Random(3); d.add([estrella(a, b, c, 4, .28) for a, b, c in ((420, 160, 15), (500, 260, 9), (360, 230, 8), (480, 380, 12), (400, 330, 7), (540, 160, 7))])
    g = pth("M300 566C250 566 232 530 240 480C246 440 262 420 262 390C244 370 240 340 246 300L268 322C282 316 300 316 314 322L336 300C342 340 338 370 320 390C324 430 360 460 362 520C364 550 350 566 330 566Z"); d.rel(mov(g, 20, -40), 9); d.rel(mov(linea(suave([(340, 552), (400, 556), (420, 610), (380, 650), (350, 630)]), 17), 20, -40), 8); return mov(d.fin(), 0, 60)
@dis("mascotas", "hueso", "Hueso")
def _():
    d = D(); c = lambda k: rot(une(rect(170, 366, 260, 68), [circ(x, y, 54) for x in (164, 436) for y in (354, 446)]).buffer(k), -32)
    d.over(c(6), 12); d.add(borde(c(-12), 4)); d.add(rot(texto("BUEN CHICO", "bebas", 58, 300, 421), -32)); d.add([huella(*p) for p in ((150, 210, 46), (230, 150, 34), (460, 590, 46), (376, 650, 34))]); return d.fin()
letras("mascotas", "me-espera", "Me espera en casa", ("ME VOY", "bebas"), ("que mi perro", "pacifico", 130), "v", ("ME ESPERA", "bebas"))
letras("mascotas", "pelos", "Con pelos", ("TODO LO MÍO", "abril"), ("viene con", "pacifico", 130, 420), "o", ("PELOS", "abril", 240))

# --- Flores -------------------------------------------------------------------------------
def tallo(d, p, w=8): d.line(suave(p), w)
def nervio(x, y, l, a, g, w=8, n=4):
    h = hoja(x, y, l, a, g); t = math.radians(g); return h, une(linea([(x, y), (x + l * .9 * cos(t), y + l * .9 * sen(t))], 4), [linea([(x + l * k * cos(t), y + l * k * sen(t)), (x + l * k * cos(t) + a * 1.1 * cos(t + s * .8), y + l * k * sen(t) + a * 1.1 * sen(t + s * .8))], 3) for k in [.2 + .6 * i / n for i in range(n)] for s in (-1, 1)])
def conhoja(d, *a, w=8, **k): h, n = nervio(*a, **k); d.over(h, w, n)
@dis("flores", "girasol", "Girasol")
def _():
    d = D(); tallo(d, [(300, 420), (306, 600), (292, 780)], 13); conhoja(d, 302, 650, 170, 52, -28); conhoja(d, 298, 700, 160, 48, 206)
    for R, n, a, f in ((236, 18, 32, 10), (214, 18, 30, 0)):
        for i in range(n): g = f + i * 20; p = hoja(300 + 70 * cos(math.radians(g)), 270 + 70 * sen(math.radians(g)), R - 70, a, g); d.over(p, 7, linea([(300 + 90 * cos(math.radians(g)), 270 + 90 * sen(math.radians(g))), (300 + (R - 60) * cos(math.radians(g)), 270 + (R - 60) * sen(math.radians(g)))], 3))
    d.over(circ(300, 270, 98), 8); d.add([circ(300 + 7.6 * math.sqrt(k) * cos(k * 2.39996), 270 + 7.6 * math.sqrt(k) * sen(k * 2.39996), 2.4 + k * .012) for k in range(142)]); return d.fin()
@dis("flores", "espigas", "Espigas")
def _():
    d = D()
    for x, dx, y, k in ((300, 0, 60, 1), (210, -90, 130, .9), (390, 90, 130, .9), (140, -150, 230, .78), (460, 150, 230, .78)):
        p = suave([(300 + dx * .05, 740), (300 + dx * .35, 560), (x + dx * .3, y + 260), (x + dx * .55, y)]); d.line(p, 6); n = len(p); t = LineString(p); L = t.length
        for i in range(11):
            q = t.interpolate(L - i * 25 * k); q2 = t.interpolate(L - i * 25 * k - 4); g = math.degrees(math.atan2(q.y - q2.y, q.x - q2.x)); r = (11 + min(i, 5) * 2.4) * k
            for s in (-1, 1): d.rel(hoja(q.x, q.y, r * 1.9, r * .62, g + s * 48), 2.5)
            d.rel(hoja(q.x, q.y, r * 1.6, r * .5, g), 2.5)
    for g, l in ((-150, 150), (-30, 150), (-168, 110), (-12, 110)): d.over(hoja(300, 690, l, 13, g), 6)
    d.over(rect(264, 640, 72, 26, 8), 7); d.over(hoja(300, 654, 90, 26, 40), 7); d.over(hoja(300, 654, 90, 26, 140), 7); d.over(circ(300, 653, 13), 6); return d.fin()
def rama(d, p, n, l, a, g0=52, w=7, nn=4, desde=.12):
    t = LineString(suave(p)); d.add(t.buffer(4))
    for i in range(n):
        for s in (-1, 1):
            u = desde + (1 - desde) * (i + (.25 if s > 0 else 0)) / n; q, q2 = t.interpolate(u, True), t.interpolate(min(1, u + .01), True); q0 = t.interpolate(u - .01, True); g = math.degrees(math.atan2(q2.y - q0.y, q2.x - q0.x)); k = 1 - .45 * u
            conhoja(d, q.x, q.y, l * k, a * k, g + s * g0, w=w, n=nn)
    q, q0 = t.interpolate(1, True), t.interpolate(.98, True); conhoja(d, q.x, q.y, l * .6, a * .6, math.degrees(math.atan2(q.y - q0.y, q.x - q0.x)), w=w, n=nn)
@dis("flores", "olivo", "Olivo")
def _():
    d = D(); rama(d, [(240, 760), (300, 560), (290, 340), (350, 130)], 8, 160, 21, nn=0)
    for x, y in ((236, 470), (370, 400), (228, 300), (392, 250), (374, 590)): d.over(ell(x, y, 21, 28, 14), 7, linea(arco(x, y, 10, 200, 280, ry=16), 4))
    return d.fin()
@dis("flores", "eucalipto", "Eucalipto")
def _():
    d = D(); t = LineString(suave([(340, 770), (290, 580), (310, 360), (260, 80)])); d.add(t.buffer(4))
    for i in range(11):
        for s in (-1, 1): u = .1 + i * .08; q = t.interpolate(u, True); r = 50 * (1 - u * .55); x, y = q.x + s * r * 1.35, q.y - r * .5; d.add(linea([(q.x, q.y), (x, y)], 5)); d.over(ell(x, y, r, r * .86, s * -24), 7, linea([(q.x, q.y), (x + s * r * .55, y - r * .24)], 4), [linea([(x + s * r * k, y - r * k * .4), (x + s * r * (k + .3), y - r * k * .4 + v * r * .5)], 2.6) for k in (-.4, 0) for v in (-1, 1)])
    d.over(ell(258, 74, 15, 24, -14), 6); return d.fin()
@dis("flores", "monstera", "Monstera")
def _():
    d = D(); c = simet(pth("M300 180C240 80 60 130 70 330C78 500 200 620 300 690Z")); co = []
    for i, (y0, g, l) in enumerate(((300, 196, 215), (372, 184, 240), (446, 170, 230), (516, 158, 200), (584, 146, 150))): t = math.radians(g); x0 = 300 - 70 + i * 6; co.append(Polygon([(x0, y0), (x0 + l * 1.2 * cos(t) + 4, y0 - l * 1.2 * sen(t) * -1 - 16), (x0 + l * 1.2 * cos(t) - 4, y0 + l * 1.2 * sen(t) + 16)]).buffer(7))
    c = c.difference(simet(une(co))).buffer(-5).buffer(5); c = max(c.geoms, key=lambda q: q.area) if hasattr(c, "geoms") else c
    d.over(c, 11); d.add(linea([(300, 184), (300, 684)], 7)); d.add(simet(une([linea(suave([(300, y), (230, y - 20), (150 + k, y - 6)]), 4.5) for y, k in ((270, -20), (340, -20), (412, -14), (484, 10), (556, 40))])).intersection(c.buffer(-14))); d.cut(simet(une([ell(262, y, 15, 7, 12) for y in (306, 376, 448)])).buffer(4)); d.add(simet(une([borde(ell(262, y, 15, 7, 12), 4) for y in (306, 376, 448)]))); d.line(suave([(300, 190), (310, 100), (350, 40)]), 13); return d.fin()
@dis("flores", "tulipanes", "Tulipanes")
def _():
    d = D(); 
    def tul(x, y, k, g): 
        q = lambda z: rot(esc(mov(z, x, y), k, (x, y)), g, (x, y)); d.over(q(pth("M-10 0C-70 0 -84 -70 -74 -150C-40 -130 -20 -110 0 -80C20 -110 40 -130 74 -150C84 -70 70 0 10 0Z")), 9); d.over(q(pth("M0 0C-50 -10 -50 -100 0 -168C50 -100 50 -10 0 0Z")), 9, q(une(linea([(0, -10), (0, -110)], 4), linea([(-14, -20), (-18, -80)], 4), linea([(14, -20), (18, -80)], 4))))
    for p in ([(300, 760), (300, 500), (300, 250)], [(290, 760), (240, 560), (150, 370)], [(310, 760), (360, 560), (450, 370)]): tallo(d, p, 10)
    d.over(pth("M296 760C190 700 130 600 120 500C200 540 280 640 300 750Z"), 9, linea(suave([(140, 526), (220, 620), (290, 740)]), 4)); d.over(pth("M304 760C410 700 470 600 480 500C400 540 320 640 300 750Z"), 9, linea(suave([(460, 526), (380, 620), (310, 740)]), 4)); tul(150, 372, .95, -20); tul(450, 372, .95, 20); tul(300, 254, 1.15, 0); return d.fin()
@dis("flores", "margaritas", "Margaritas")
def _():
    d = D()
    def m(x, y, r, n=13): 
        for i in range(n): g = 360 * i / n; d.over(ell(x + r * .62 * cos(math.radians(g)), y + r * .62 * sen(math.radians(g)), r * .4, r * .15, g), 6)
        d.over(circ(x, y, r * .27), 7); d.add([circ(x + a, y + b, 3) for a, b in ((-8, -6), (8, -8), (0, 6), (-12, 8), (12, 6), (0, -14))])
    for p in ([(300, 770), (310, 560), (300, 220)], [(296, 770), (250, 600), (160, 400)], [(304, 770), (380, 640), (446, 480)]): tallo(d, p, 8)
    conhoja(d, 262, 640, 120, 30, 200); conhoja(d, 350, 690, 130, 32, -20); conhoja(d, 306, 520, 110, 28, -40); m(300, 190, 150); m(150, 390, 112); m(452, 470, 112); return d.fin()
@dis("flores", "amapola", "Amapola")
def _():
    d = D(); tallo(d, [(290, 330), (320, 540), (290, 780)], 10); tallo(d, [(300, 640), (400, 560), (420, 460)], 7); d.over(ell(420, 436, 26, 38, 8), 8, linea([(420, 404), (426, 470)], 4))
    d.over(forma([(300, 330), (150, 300), (100, 170), (190, 80), (300, 100), (420, 70), (500, 180), (440, 300)]), 10); d.over(forma([(300, 350), (180, 350), (110, 260), (170, 190), (300, 260), (420, 190), (490, 270), (420, 350)]), 10, [linea([(300, 330), (300 + 190 * cos(math.radians(a)), 330 + 150 * sen(math.radians(a)))], 3) for a in range(190, 352, 14)])
    d.over(ell(300, 262, 34, 26), 8, [linea([(300, 262), (300 + 40 * cos(a), 262 + 30 * sen(a))], 3.4) for a in [math.radians(k * 45) for k in range(8)]]); d.add([une(linea([(300 + 42 * cos(a), 262 + 32 * sen(a)), (300 + 62 * cos(a), 262 + 48 * sen(a))], 3), circ(300 + 64 * cos(a), 262 + 50 * sen(a), 5)) for a in [math.radians(k * 24) for k in range(15)]]); conhoja(d, 312, 580, 150, 34, 206, n=5); conhoja(d, 300, 700, 140, 32, -24, n=5); return d.fin()
@dis("flores", "cactus", "Cactus")
def _():
    d = D(); r = random.Random(1); pin = lambda x, y: une([linea([(x, y), (x + 11 * cos(a), y + 11 * sen(a))], 3) for a in (-2.4, -1.57, -.7)])
    for s, y0, y1 in ((-1, 420, 260), (1, 470, 320)): d.over(linea(suave([(300, y0 + 40), (300 + s * 96, y0 + 36), (300 + s * 132, y0 - 20), (300 + s * 134, y1)]), 62), 10); d.add([linea([(300 + s * 134 + k, y0 - 20), (300 + s * 134 + k, y1)], 3.6) for k in (-12, 12)])
    d.over(rect(238, 110, 124, 500, 62), 11, [linea([(300 + k, 150), (300 + k, 600)], 4) for k in (-32, 0, 32)]); d.add([pin(300 + a, b) for a in (-48, -16, 16, 48) for b in range(190 + (a % 3) * 14, 520, 62)])
    for i in range(7): d.over(ell(300 + 30 * cos(math.radians(180 + i * 30)), 112 + 30 * sen(math.radians(180 + i * 30)), 28, 12, 180 + i * 30), 6)
    d.over(pol((190, 570), (410, 570), (384, 740), (216, 740)), 11); d.over(rect(176, 550, 248, 44, 8), 10); d.add([Polygon([(206 + i * 32, 660), (222 + i * 32, 624), (238 + i * 32, 660)]) for i in range(6)], linea([(206, 676), (394, 676)], 5)); return d.fin()
@dis("flores", "corona", "Corona de flores")
def _():
    d = D(); x, y = 300, 400; d.add(aro(x, y, 214, 5))
    for i in range(30): a = i * 12; s = 1 if i % 2 else -1; t = math.radians(a); d.over(hoja(x + 214 * cos(t), y + 214 * sen(t), 74, 17, a + 90 + s * 40), 6, linea([(x + 214 * cos(t), y + 214 * sen(t)), (x + 214 * cos(t) + 58 * cos(math.radians(a + 90 + s * 40)), y + 214 * sen(t) + 58 * sen(math.radians(a + 90 + s * 40)))], 3))
    for a, r in ((130, 62), (105, 44), (156, 44), (-50, 62), (-75, 44), (-24, 44)):
        t = math.radians(a); cx, cy = x + 214 * cos(t), y + 214 * sen(t)
        for k in range(3): d.over(Polygon([(cx + r * (1 - k * .29) * (1 + .13 * cos(6 * u + k)) * cos(u), cy + r * (1 - k * .29) * (1 + .13 * cos(6 * u + k)) * sen(u)) for u in [2 * pi * j / 90 for j in range(90)]]), 6)
        d.add(circ(cx, cy, r * .16))
    d.add(encaja("florecer", "vibes", 300, 120, 300, 340)[0].buffer(1.5)); return d.fin()

# --- Mate -----------------------------------------------------------------------------------
def dib_mate(d, x, y, k, rayas=True):
    q = lambda z: A.translate(A.scale(z, k, k, origin=(0, 0)), x, y); w = 10
    d.add(q(linea([(18, -70), (92, -230)], 15 )), q(linea([(92, -230), (118, -248), (150, -250)], 17)))
    c = pth("M-78 -100C-120 -40 -128 40 -100 90C-76 130 -40 140 0 140C40 140 76 130 100 90C128 40 120 -40 78 -100Z"); d.over(q(c), w)
    if rayas: d.add(q(une([linea(arco(0, -100 + k2 * 40, 122, 20, 160, ry=26), 5) for k2 in (3.2, 3.6)], [pol((-90 + i * 26, 52), (-77 + i * 26, 28), (-64 + i * 26, 52), (-77 + i * 26, 76)) for i in range(7)]).intersection(c.buffer(-12))))
    d.over(q(ell(0, -100, 84, 22)), w); d.add(q(ell(0, -98, 62, 11).difference(linea([(18, -70), (40, -118)], 26)))); d.over(q(pth("M-50 138L50 138L62 164L-62 164Z")), w)
@dis("mate", "mate", "El mate")
def _():
    d = D(); dib_mate(d, 290, 440, 1.75); d.add([linea(suave([(200 + i * 60, 210), (184 + i * 60, 170), (212 + i * 60, 130), (196 + i * 60, 84)]), 8) for i in range(3)]); return mov(d.fin(), -10, 10)
@dis("mate", "equipo", "Equipo completo")
def _():
    d = D(); d.over(linea(suave([(300, 300), (372, 310), (380, 420), (372, 540), (300, 550)]), 20), 7); d.over(rect(116, 220, 184, 460, 30), 11, rect(100, 610, 220, 9), rect(100, 262, 220, 9)); d.over(rect(140, 176, 136, 44, 8), 9); d.over(rect(156, 90, 104, 86, 14), 10, [linea([(x, 96), (x, 170)], 4) for x in range(174, 250, 17)]); d.add(texto("80°", "bebas", 104, 208, 470)); d.add(linea([(150, 494), (266, 494)], 5)); dib_mate(d, 430, 570, .82); d.add(linea([(50, 706), (560, 706)], 9)); return d.fin()
@dis("mate", "yerba", "Rama de yerba")
def _():
    d = D(); rama(d, [(300, 770), (320, 560), (280, 340), (310, 170)], 5, 190, 46, 50, 8, 6, .16); d.over(ell(250, 640, 0.1, .1), 1)
    for x, y in ((340, 640), (362, 618), (336, 610)): d.over(circ(x, y, 13), 6)
    return d.fin()
@dis("mate", "pava", "La pava")
def _():
    d = D(); d.add(linea(suave([(170, 330), (180, 180), (300, 130), (420, 180), (430, 330)]), 20)); d.cut(linea(suave([(170, 330), (180, 180), (300, 130), (420, 180), (430, 330)]), 6)); d.over(pth("M420 460C480 440 500 380 530 320L574 334C560 420 520 520 440 560Z"), 10)
    c = pth("M190 340L410 340C460 400 480 500 460 620L140 620C120 500 140 400 190 340Z"); d.over(c, 12, linea([(100, 570), (500, 570)], 6), linea(suave([(196, 400), (170, 470), (172, 540)]), 8)); d.over(ell(300, 340, 118, 26), 9); d.over(pth("M214 332C230 296 370 296 386 332Z"), 9); d.over(circ(300, 288, 18), 8); d.add([linea(suave([(540 + i * 22, 290 - i * 6), (528 + i * 22, 250), (548 + i * 22, 220), (536 + i * 22, 180)]), 6) for i in range(2)]); d.add([hoja(150 + i * 50, 684, 44 + (i % 2) * 16, 15, -90) for i in range(7)]); d.add(linea([(110, 690), (490, 690)], 8)); return d.fin()
letras("mate", "no-lo-laves", "No me lo laves", ("NO ME LO", "bebas"), ("LAVES", "bebas", 300), "~", ("atte. el cebador", "pacifico", 120))
letras("mate", "ochenta", "80 grados", ("80°", "abril", 300, 420), ("NI UNO MÁS", "bebas"), "=", ("si hierve, se tira", "pacifico", 120))
letras("mate", "primero-mate", "Primero mate", ("PRIMERO", "right"), ("MATE", "right", 260), "*", ("después vemos", "pacifico", 140))
letras("mate", "amargo", "Amargo", ("AMARGO", "rye"), ("como corresponde", "pacifico", 120), "o", ("SIN AZÚCAR", "bebas"), ("Y SIN VUELTAS", "bebas"))
letras("mate", "la-ronda", "La ronda", ("GRACIAS", "abril"), "=", ("SE DICE", "bebas"), ("solo si no querés más", "pacifico", 110))
letras("mate", "otro", "Cebame otro", ("cebame", "vibes", 230), ("OTRO", "abril", 280), "v", ("Y CONTAME TODO", "bebas"))
letras("mate", "horario", "Horario de mate", ("HORARIO", "bebas"), ("de mate", "pacifico", 150, 420), "=", ("DE 00:00", "bebas"), ("A 23:59", "bebas"))
