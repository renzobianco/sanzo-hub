"""Herramientas para dibujar los diseños pregrabados: todo termina en una sola silueta, lista para el láser.
Lienzo de 600 x 800. `d.over(forma)` tapa lo de atrás y dibuja el borde: así los dibujos se superponen bien sin usar blanco."""
import math, os, random
from fontTools.ttLib import TTFont
from fontTools.pens.recordingPen import DecomposingRecordingPen, RecordingPen
from fontTools.svgLib.path import parse_path
from shapely import affinity as A
from shapely.geometry import LineString, MultiPolygon, Point, Polygon, box
from shapely.ops import unary_union

W, H = 600, 800
FUENTES = os.environ.get("FUENTES", "/tmp/f/node_modules/@fontsource")
pi = math.pi
sen, cos = math.sin, math.cos


def _bez(p, n=14):
    out = []
    for i in range(1, n + 1):
        t = i / n
        q = list(p)
        while len(q) > 1:
            q = [((1 - t) * a[0] + t * b[0], (1 - t) * a[1] + t * b[1]) for a, b in zip(q, q[1:])]
        out.append(q[0])
    return out


def _subtrazos(valor):
    subs, act = [], []
    for op, a in valor:
        if op == "moveTo":
            if len(act) > 1: subs.append((act, False))
            act = [a[0]]
        elif op == "lineTo": act.append(a[0])
        elif op == "curveTo": act += _bez([act[-1], *a])
        elif op == "qCurveTo":
            pts = list(a)
            if pts[-1] is None:  # contorno sin puntos sobre la curva
                pts = pts[:-1]; m = ((pts[0][0] + pts[-1][0]) / 2, (pts[0][1] + pts[-1][1]) / 2); act = [m]; pts.append(m)
            for i, c in enumerate(pts[:-1]):
                fin = pts[-1] if i == len(pts) - 2 else ((c[0] + pts[i + 1][0]) / 2, (c[1] + pts[i + 1][1]) / 2)
                act += _bez([act[-1], c, fin], 9)
        elif op in ("closePath", "endPath"):
            if len(act) > 1: subs.append((act, op == "closePath"))
            act = []
    if len(act) > 1: subs.append((act, False))
    return subs


def _parimpar(anillos):
    g = Polygon()
    for a in anillos:
        if len(a) > 2: g = g.symmetric_difference(Polygon(a).buffer(0))
    return g


def sv(d):
    """Puntos de un path de SVG (el primero)."""
    p = RecordingPen(); parse_path(d, p)
    return _subtrazos(p.value)[0][0]
def pth(d):
    """Forma rellena de un path de SVG."""
    p = RecordingPen(); parse_path(d, p)
    return _parimpar([s for s, _ in _subtrazos(p.value)])

def circ(x, y, r): return Point(x, y).buffer(r, 48)
def ell(x, y, a, b, g=0): return A.translate(A.rotate(A.scale(Point(0, 0).buffer(1, 48), a, b, origin=(0, 0)), g, origin=(0, 0)), x, y)
def rect(x, y, w, h, r=0): return box(x + r, y + r, x + w - r, y + h - r).buffer(r, 16) if r else box(x, y, x + w, y + h)
def pol(*p): return Polygon(p).buffer(0)
def linea(p, w=8, punta=1): return LineString(p).buffer(w / 2, 12, cap_style=punta, join_style=1)
def borde(g, w=8): return g.buffer(w / 2, 12).difference(g.buffer(-w / 2, 12))
def aro(x, y, r, w=8): return circ(x, y, r + w / 2).difference(circ(x, y, r - w / 2))
def arco(x, y, r, a, b, n=60, ry=None): return [(x + r * cos(math.radians(a + (b - a) * i / n)), y + (ry or r) * sen(math.radians(a + (b - a) * i / n))) for i in range(n + 1)]
def reg(x, y, r, n, g=-90): return [(x + r * cos(math.radians(g + 360 * i / n)), y + r * sen(math.radians(g + 360 * i / n))) for i in range(n)]
def estrella(x, y, r, n=5, k=0.42, g=-90): return Polygon([(x + (r if i % 2 == 0 else r * k) * cos(math.radians(g + 180 * i / n)), y + (r if i % 2 == 0 else r * k) * sen(math.radians(g + 180 * i / n))) for i in range(2 * n)])
def suave(p, cerrada=False, n=16):
    """Curva que pasa por los puntos."""
    q = p[-1:] + p + p[:2] if cerrada else [p[0]] + p + [p[-1]]
    out = []
    for i in range(1, len(q) - 2):
        a, b, c, e = q[i - 1:i + 3]
        for k in range(n):
            t = k / n
            out.append(tuple(0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t ** 3) for j in (0, 1)))
    if not cerrada: out.append(p[-1])
    return out
def forma(p, n=16): return Polygon(suave(p, True, n)).buffer(0)
def corazon(x, y, r): return A.translate(A.scale(pth("M0 -0.45C-0.35 -1.05 -1.1 -0.95 -1.1 -0.25C-1.1 0.35 -0.45 0.7 0 1.1C0.45 0.7 1.1 0.35 1.1 -0.25C1.1 -0.95 0.35 -1.05 0 -0.45Z"), r, r, origin=(0, 0)), x, y)
def hoja(x, y, largo, ancho, g):
    """Hoja que sale de (x, y) hacia el ángulo g."""
    h = Polygon(_bez([(0, 0), (largo * .3, -ancho), (largo * .75, -ancho * .7), (largo, 0)]) + _bez([(largo, 0), (largo * .75, ancho * .7), (largo * .3, ancho), (0, 0)])).buffer(0)
    return A.translate(A.rotate(h, g, origin=(0, 0)), x, y)
def rot(g, a, o=(300, 400)): return A.rotate(g, a, origin=o)
def mov(g, x, y): return A.translate(g, x, y)
def esc(g, k, o=(300, 400), ky=None): return A.scale(g, k, ky or k, origin=o)
def espejo(g, x=300): return A.scale(g, -1, 1, origin=(x, 0))
def simet(g, x=300): return unary_union([g, espejo(g, x)])
def une(*g): return unary_union([x for y in g for x in (y if isinstance(y, (list, tuple)) else [y])])

_f = {}
ARCH = dict(bebas="bebas-neue", vibes="great-vibes", pacifico="pacifico", jost="jost", abril="abril-fatface", cinzel="cinzel", playfair="playfair-display", monoton="monoton", rye="rye", brush="caveat-brush", right="righteous")
def texto(s, fuente="bebas", tam=100, x=300, y=400, esp=0, grosor=0):
    """Texto centrado en x, con la base en y."""
    if fuente not in _f:
        n = ARCH[fuente]
        t = TTFont(f"{FUENTES}/{n}/files/{n}-latin-400-normal.woff2")
        _f[fuente] = (t, t.getGlyphSet(), t.getBestCmap(), t["head"].unitsPerEm)
    t, gs, cm, u = _f[fuente]
    px, partes = 0, []
    for c in s:
        n = cm[ord(c)]
        p = DecomposingRecordingPen(gs); gs[n].draw(p)
        # Los contornos de una letra pueden encimarse: se suman los del mismo sentido y se restan los otros.
        an = [a for a, _ in _subtrazos(p.value) if len(a) > 2]
        if fuente == "monoton":  # letra de líneas concéntricas
            if an: partes.append(A.translate(_parimpar(an), px, 0))
            px += gs[n].width + esp * u
            continue
        if an:
            area = lambda a: sum(q[0] * r[1] - r[0] * q[1] for q, r in zip(a, a[1:] + a[:1]))
            signo = area(max(an, key=lambda a: abs(area(a)))) > 0
            g = une([Polygon(a).buffer(0) for a in an if (area(a) > 0) == signo])
            h = [Polygon(a).buffer(0) for a in an if (area(a) > 0) != signo]
            partes.append(A.translate(g.difference(une(h)) if h else g, px, 0))
        px += gs[n].width + esp * u
    g = A.scale(une(partes), tam / u, -tam / u, origin=(0, 0))
    b = g.bounds
    g = A.translate(g, x - (b[0] + b[2]) / 2, y)
    return g.buffer(grosor) if grosor else g
def encaja(s, fuente, ancho, alto, x, arriba, **k):
    """El texto, del tamaño más grande que entra; devuelve la forma y cuánto mide de alto."""
    g = texto(s, fuente, 100, 0, 0, **k); b = g.bounds
    e = min(ancho / (b[2] - b[0]), alto / (b[3] - b[1]))
    g = A.scale(g, e, e, origin=(b[0], b[1]))
    return A.translate(g, x - b[0] - (b[2] - b[0]) * e / 2, arriba - b[1]), (b[3] - b[1]) * e
def en_arco(s, fuente, tam, x, y, r, medio=-90, abajo=False, esp=0.04):
    """Texto sobre una circunferencia."""
    anchos = [texto(c, fuente, tam, 0, 0).bounds if c != " " else (0, 0, tam * .22, 0) for c in s]
    paso = [(b[2] - b[0]) + tam * (0.06 + esp) for b in anchos]
    tot = sum(paso); out = []; p = -tot / 2
    for c, w in zip(s, paso):
        a = math.degrees((p + w / 2) / r); p += w
        if c == " ": continue
        g = texto(c, fuente, tam, 0, 0)
        ang = medio - a if abajo else medio + a
        g = A.rotate(g, ang - 90 if abajo else ang + 90, origin=(0, 0))
        out.append(A.translate(g, x + r * cos(math.radians(ang)), y + r * sen(math.radians(ang))))
    return une(out)


class D:
    def __init__(s): s.g = Polygon(); s.p = []
    def _ya(s):
        if s.p: s.g = unary_union([s.g, *s.p]); s.p = []
        return s
    def add(s, *g): s.p += [x for y in g for x in (y if isinstance(y, (list, tuple)) else [y])]; return s
    def cut(s, *g): s._ya(); s.g = s.g.difference(une(*g)); return s
    def over(s, g, w=8, *dentro):
        """Tapa lo de atrás y dibuja el borde; `dentro` se dibuja recortado a la forma."""
        s.cut(g.buffer(w / 2)); s.add(borde(g, w))
        for x in dentro: s.add(une(x).intersection(g))
        return s
    def line(s, p, w=8, punta=1): return s.add(linea(p, w, punta))
    def rel(s, g, aire=7):
        """Relleno, con un aire alrededor."""
        return s.cut(g.buffer(aire)).add(g)
    def fin(s): return s._ya().g


def a_svg(g, w=W, h=H, x0=0, y0=0):
    g = g.simplify(0.25)
    n = lambda v: f"{v:.1f}".rstrip("0").rstrip(".").replace("-0", "0") if abs(v) < .05 else f"{v:.1f}".rstrip("0").rstrip(".")
    partes = []
    for p in (g.geoms if hasattr(g, "geoms") else [g]):
        if p.geom_type != "Polygon" or p.area < 6: continue
        for a in [p.exterior, *[i for i in p.interiors if Polygon(i).area > 5]]:
            c = [(round(x, 1), round(y, 1)) for x, y in a.coords[:-1]]
            s, (px, py) = f"M{n(c[0][0])} {n(c[0][1])}l", c[0]
            t = []
            for x, y in c[1:]:
                t.append(f"{n(x - px)} {n(y - py)}"); px, py = x, y
            partes.append(s + " ".join(t) + "z")
    return f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="{x0} {y0} {w} {h}"><path fill-rule="evenodd" d="{"".join(partes)}"/></svg>'
