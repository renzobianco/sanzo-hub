"""
Arma las piezas de las figuras de Sanzo 3D (public/3d/figura/*.bin.gz): cada parte por separado, así en la web se le cambia el color
y se baja solo lo que se usa. Son formas suaves (distancias con unión redondeada) con mechones, rulos y pliegues modelados encima,
pasadas a malla. Solo para la vista previa: no es el archivo que se imprime.

  pip install numpy scipy scikit-image fast-simplification && python3 scripts/figuras3d.py [parte ...]

Formato de cada .bin.gz, ya descomprimido: 6 float32/uint32 (vértices, índices, mínimo x y z, escala), posiciones uint16 x4 (la cuarta = sombra de los
rincones), normales int8 x4 (la cuarta = mezcla con el segundo color) e índices uint16 (o uint32 si pasan de 65535 vértices).
"""
import gzip
import struct
import sys
from pathlib import Path

import fast_simplification
import numpy as np
from scipy.ndimage import gaussian_filter, map_coordinates
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

SALIDA = Path(__file__).resolve().parent.parent / "public" / "3d" / "figura"
V = lambda *a: np.array(a, dtype=np.float32)


# --- Formas ---------------------------------------------------------------
def elip(c, r, giro=0.0):
    """Elipsoide; `giro` = inclinación en el plano xy, en radianes."""
    c, r = V(*c), V(*r)
    co, se = np.cos(giro), np.sin(giro)

    def f(p):
        q = p - c
        q = np.stack([q[..., 0] * co + q[..., 1] * se, -q[..., 0] * se + q[..., 1] * co, q[..., 2]], -1)
        k0 = np.linalg.norm(q / r, axis=-1)
        k1 = np.linalg.norm(q / (r * r), axis=-1)
        return k0 * (k0 - 1) / np.maximum(k1, 1e-6)

    return f


def cap(a, b, ra, rb=None):
    """Cápsula de a hasta b, con el radio que va de ra a rb."""
    a, b, rb = V(*a), V(*b), ra if rb is None else rb

    def f(p):
        pa, ba = p - a, b - a
        h = np.clip((pa @ ba) / (ba @ ba), 0, 1)
        return np.linalg.norm(pa - h[..., None] * ba, axis=-1) - (ra + (rb - ra) * h)

    return f


def caja(c, r, n=2.7):
    """Entre elipsoide y caja: la cabeza cuadradita de los muñecos cabezones."""
    c, r = V(*c), V(*r)
    return lambda p: ((np.abs((p - c) / r) ** n).sum(-1) ** (1 / n) - 1) * r.min()


ancho = lambda f, k: lambda p: f(p * V(1 / k, 1, 1))


def uni(k, *fs):
    """Unión redondeada."""

    def f(p):
        d = fs[0](p)
        for g in fs[1:]:
            e = g(p)
            h = np.maximum(k - np.abs(d - e), 0) / k
            d = np.minimum(d, e) - h * h * k / 4
        return d

    return f


def resta(a, b, k=0.12):
    def f(p):
        d, e = a(p), -b(p)
        h = np.maximum(k - np.abs(d - e), 0) / k
        return np.maximum(d, e) + h * h * k / 4

    return f


inter = lambda a, b, k=0.12: resta(a, lambda p: -b(p), k)
infla = lambda f, d: lambda p: f(p) - d
espejo = lambda f: lambda p: f(np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1))

norm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-6)


def grad(f, p, e=0.015):
    return norm(np.stack([f(p + V(*d)) - f(p - V(*d)) for d in ((e, 0, 0), (0, e, 0), (0, 0, e))], -1))


def pegar(f, p, alto=0.0, veces=5):
    """Lleva puntos a la superficie de f (o a `alto` por encima)."""
    for _ in range(veces):
        p = p - (f(p) - alto)[:, None] * grad(f, p)
    return p


def siembra(f, a, b, dist, filtro, semilla=1, intentos=26000):
    """Puntos repartidos parejo sobre la superficie de f, a `dist` entre sí."""
    azar = np.random.default_rng(semilla)
    p = pegar(f, azar.uniform(a, b, (intentos, 3)).astype(np.float32))
    p = p[(np.abs(f(p)) < 0.03) & filtro(p)]
    elegidos = np.zeros((0, 3), np.float32)
    lista = []
    for q in p:
        if len(lista) == 0 or np.min(np.sum((elegidos - q) ** 2, 1)) > dist * dist:
            lista.append(q)
            elegidos = np.array(lista)
    return elegidos


def mechones(f, raices, rumbo, largo, radio, pasos=5, curva=0.0, alto=(0.0, 0.06), punta=0.3, semilla=2, vaiven=0.25):
    """Mechones que caminan sobre f: devuelve tramos (a, b, ra, rb). `curva` = cuánto giran (rulos)."""
    azar = np.random.default_rng(semilla)
    n = len(raices)
    p = raices.copy()
    nrm = grad(f, p)
    d = rumbo(p) + azar.normal(0, vaiven, (n, 3))
    d = norm(d - (d * nrm).sum(1, keepdims=True) * nrm)
    giro = curva * azar.uniform(0.65, 1.3, n) * azar.choice([-1, 1], n)
    largos = largo * azar.uniform(0.75, 1.25, n)
    radios = radio * azar.uniform(0.8, 1.2, n)
    tramos = []
    for i in range(pasos):
        t0, t1 = i / pasos, (i + 1) / pasos
        q = p + d * (largos / pasos)[:, None]
        q = pegar(f, q, alto[0] + (alto[1] - alto[0]) * t1, 2)
        gr = lambda t: radios * (1 - (1 - punta) * t**1.6) * min(1, 0.75 + t * 1.2)
        tramos.append((p, q, gr(t0), gr(t1)))
        nrm = grad(f, q)
        d = norm(q - p)
        d = norm(d - (d * nrm).sum(1, keepdims=True) * nrm)
        g = giro / pasos * (1 + t1)
        d = d * np.cos(g)[:, None] + np.cross(nrm, d) * np.sin(g)[:, None]
        p = q
    return [(a[i], b[i], ra[i], rb[i]) for i in range(n) for a, b, ra, rb in tramos]


def tramo(a, b, ra, rb=None):
    return (V(*a), V(*b), ra, ra if rb is None else rb)


# --- Perro (sentado, mira a +z) -------------------------------------------
def armar_perro(hocico="corto", cola="pelo", hondo=0.0):
    tronco = uni(
        0.4,
        cap((0, 1.0, -0.7), (0, 2.55, 0.05), 0.92, 0.7),
        espejo(elip((0.72, 0.78, -0.42), (0.48, 0.76, 0.84))),
        elip((0, 2.15, 0.35), (0.72, 0.75, 0.55)),
    )
    dedos = [espejo(cap((x + s * 0.11, 0.24, z), (x + s * 0.13, 0.1, z + 0.12), 0.028)) for x, z in ((0.46, 1.16), (0.93, 0.86)) for s in (-1, 1)]
    patas = uni(
        0.2,
        espejo(cap((0.42, 2.0, 0.35), (0.45, 0.4, 0.62), 0.36, 0.25)),
        espejo(elip((0.46, 0.21, 0.82), (0.31, 0.22, 0.4))),
        espejo(elip((0.93, 0.2, 0.42), (0.3, 0.21, 0.52))),
    )
    for d in dedos:
        patas = resta(patas, d, 0.06)
    craneo = uni(0.4, caja((0, 4.1, 0.3), (1.22, 1.0, 1.0)), cap((0, 2.6, 0.12), (0, 3.45, 0.3), 0.7, 0.68), espejo(elip((0.5, 3.72, 0.75), (0.42, 0.4, 0.45))))
    if hocico == "corto":
        trompa = uni(0.25, elip((0, 3.78, 1.18), (0.5, 0.4, 0.55)), elip((0, 3.52, 1.05), (0.36, 0.22, 0.46)))
        boca = [cap((0, 3.72, 1.72), (0, 3.6, 1.68), 0.028), espejo(cap((0, 3.6, 1.7), (0.3, 3.5, 1.52), 0.03)), espejo(cap((0.3, 3.5, 1.52), (0.46, 3.58, 1.22), 0.026))]
    elif hocico == "chato":
        trompa = uni(0.18, espejo(elip((0.24, 3.72, 1.08), (0.36, 0.34, 0.36))), elip((0, 3.5, 1.0), (0.4, 0.22, 0.38)))
        boca = [cap((0, 3.86, 1.42), (0, 3.6, 1.42), 0.03), espejo(cap((0, 3.6, 1.42), (0.32, 3.46, 1.32), 0.03)), espejo(cap((0.32, 3.46, 1.32), (0.58, 3.56, 1.02), 0.026)), espejo(cap((0.1, 4.12, 1.22), (0.34, 4.22, 1.14), 0.03))]
    else:
        trompa = uni(0.3, elip((0, 3.84, 1.05), (0.52, 0.44, 0.6)), cap((0, 3.8, 1.3), (0, 3.76, 1.95), 0.36, 0.26), cap((0, 3.56, 1.2), (0, 3.56, 1.75), 0.24, 0.17))
        boca = [espejo(cap((0.04, 3.6, 2.13), (0.27, 3.58, 1.85), 0.026)), espejo(cap((0.27, 3.58, 1.85), (0.42, 3.55, 1.25), 0.026)), cap((0, 3.74, 2.24), (0, 3.6, 2.16), 0.024)]
    colas = {
        "pelo": uni(0.2, cap((0, 0.55, -1.35), (0.85, 0.62, -1.62), 0.26, 0.24), cap((0.85, 0.62, -1.62), (1.3, 1.5, -1.45), 0.25, 0.14)),
        "fina": uni(0.2, cap((0, 0.5, -1.35), (0.85, 0.35, -1.6), 0.24, 0.18), cap((0.85, 0.35, -1.6), (1.55, 0.7, -1.25), 0.18, 0.08)),
        "corta": elip((0, 0.85, -1.55), (0.2, 0.18, 0.22)),
        "pompon": uni(0.1, cap((0, 0.6, -1.35), (0.65, 1.15, -1.75), 0.17), elip((0.75, 1.4, -1.8), (0.36, 0.36, 0.36))),
    }
    base = uni(0.3, tronco, patas, craneo, colas[cola])
    cuenca = espejo(elip((0.6, 4.2, 1.2), (0.25, 0.26, 0.14)))
    con_trompa = resta(uni(0.28, base, trompa), cuenca, 0.12)
    for b in boca:
        con_trompa = resta(con_trompa, b, 0.07)
    return con_trompa


def flujo_perro(p):
    """Para dónde cae el pelo: en la cabeza se aleja de la nariz, en el cuerpo va para abajo y atrás."""
    cara = norm(p - V(0, 3.95, 1.7)) + V(0, -0.15, 0)
    cuerpo = V(0, -1, -0.28) + p * V(0.25, 0, 0)
    t = np.clip((p[:, 1:2] - 3.0) / 0.5, 0, 1)
    return norm(cara * t + cuerpo * (1 - t))


lejos_cara = lambda p: ~((np.abs(np.abs(p[:, 0]) - 0.6) < 0.32) & (np.abs(p[:, 1] - 4.2) < 0.32) & (p[:, 2] > 0.9)) & ~((np.abs(p[:, 0]) < 0.3) & (p[:, 2] > 1.42)) & ~((p[:, 1] < 0.42) & (p[:, 2] > 0.1))
CAJA_PERRO = ((-1.75, -0.02, -2.3), (1.75, 5.3, 2.45))


def pelaje(f, semilla, largo=0.46, radio=0.07, dist=0.135):
    r = siembra(f, (-1.7, 0.1, -2.2), (1.7, 5.1, 2.0), dist, lejos_cara, semilla)
    return mechones(f, r, flujo_perro, largo, radio, 4, 0.7, (-0.01, 0.075), 0.18, semilla, 0.32)


mancha = lambda f, blando=0.05: lambda p: np.clip(0.5 - f(p) / (2 * blando), 0, 1)
pecho = elip((0, 1.95, 1.0), (0.42, 0.95, 0.75))
ojitos = espejo(elip((0.6, 4.2, 1.17), (0.225, 0.235, 0.13)))
patitas = lambda alto: lambda p: p[..., 1] - alto + 0.05 * np.sin(9 * p[..., 0])
pepitas = espejo(elip((0.52, 4.62, 1.1), (0.17, 0.1, 0.3)))
bajo_trompa = lambda z: lambda p: np.maximum(p[..., 1] - 3.92 - 0.12 * np.sin(4 * p[..., 0]) ** 2, z - p[..., 2])

mestizo = armar_perro("corto", "pelo")
golden = armar_perro("largo", "pelo")
salchicha = armar_perro("largo", "fina")
frances = armar_perro("chato", "corta")
caniche = armar_perro("corto", "pompon")
rulitos_en = lambda p: lejos_cara(p) & ~((p[:, 2] > 1.0) & (p[:, 1] < 4.0) & (p[:, 1] > 3.35)) & ~((p[:, 1] < 0.75) & (p[:, 2] > 0.05))

# --- Orejas, collar, bandana, moño ----------------------------------------
caida = ancho(espejo(uni(0.22, cap((0.6, 4.72, 0.3), (0.98, 4.92, 0.35), 0.24, 0.2), elip((1.16, 4.5, 0.5), (0.17, 0.52, 0.36), 0.14), cap((1.1, 4.4, 0.55), (1.16, 3.98, 0.68), 0.17, 0.08))), 1.2)
larga = ancho(espejo(uni(0.22, cap((0.62, 4.55, 0.25), (0.98, 4.6, 0.3), 0.22, 0.2), elip((1.12, 3.9, 0.38), (0.14, 0.86, 0.44), 0.08))), 1.2)


def parada_f(p):
    q = np.concatenate([np.abs(p[..., :1]), p[..., 1:]], -1)
    f = resta(elip((0.72, 5.0, 0.25), (0.42, 0.78, 0.24), -0.24), elip((0.72, 5.0, 0.55), (0.27, 0.62, 0.26), -0.24), 0.08)
    return f(q)


oreja_rulos = espejo(elip((1.36, 4.05, 0.3), (0.26, 0.72, 0.42), 0.06))
CUELLO = V(0, 3.02, 0.24)


def aro(radio=0.76, grueso=0.05, alto=0.13):
    def f(p):
        q = p - CUELLO
        y = q[..., 1] * np.cos(0.2) + q[..., 2] * np.sin(0.2)
        z = -q[..., 1] * np.sin(0.2) + q[..., 2] * np.cos(0.2)
        a, b = np.abs(np.hypot(q[..., 0], z) - radio) - grueso, np.abs(y) - alto
        return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - 0.05

    return f


liso = uni(0.35, cap((0, 1.0, -0.7), (0, 2.55, 0.05), 0.92, 0.7), elip((0, 2.15, 0.35), (0.72, 0.75, 0.55)), espejo(cap((0.42, 2.0, 0.35), (0.45, 0.4, 0.62), 0.36, 0.25)), cap((0, 2.6, 0.12), (0, 3.45, 0.3), 0.7, 0.68))


def pano(p):
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    borde = np.maximum.reduce([x * 0.8 - (y - 1.72) * 0.75, y - 3.12 + 0.12 * z, 0.1 - z])
    return inter(resta(infla(liso, 0.2), infla(liso, 0.06), 0.02), lambda q: borde, 0.07)(p)


arruga = lambda y, ancho, cae: [tramo((x0 * ancho, y - cae * (1 - x0 * x0), 0), (x1 * ancho, y - cae * (1 - x1 * x1), 0), 0.07, 0.07) for x0, x1 in zip(np.linspace(-1, 1, 9)[:-1], np.linspace(-1, 1, 9)[1:])]


def sobre(f, tramos, alto):
    """Apoya tramos dibujados de frente (z libre) sobre la cara de adelante de f."""
    res = []
    for a, b, ra, rb in tramos:
        pts = np.stack([a, b])
        pts[:, 2] = 2.2
        for _ in range(30):
            pts[:, 2] -= (f(pts) - alto) * 0.8
        res.append((pts[0], pts[1], ra, rb))
    return res


pliegues_pano = sobre(infla(liso, 0.2), arruga(2.92, 0.62, 0.34) + arruga(2.72, 0.42, 0.34) + arruga(3.0, 0.66, 0.16), -0.035)
nudo = uni(0.06, elip((0, 3.2, -0.62), (0.2, 0.17, 0.16)), cap((0.1, 3.2, -0.68), (0.62, 3.05, -0.85), 0.12, 0.05), cap((-0.1, 3.2, -0.68), (-0.6, 3.0, -0.85), 0.12, 0.05))
bandana = uni(0.08, aro(0.8, 0.07, 0.13), pano, nudo)
mono = uni(0.06, aro(), resta(espejo(uni(0.1, elip((0.42, 2.92, 1.14), (0.36, 0.3, 0.14), 0.12), elip((0.2, 2.92, 1.14), (0.2, 0.15, 0.13)))), espejo(cap((0.3, 2.94, 1.3), (0.62, 3.0, 1.3), 0.05)), 0.08), elip((0, 2.92, 1.18), (0.14, 0.18, 0.16)))
medalla = uni(0.02, elip((0, 2.5, 1.12), (0.23, 0.23, 0.05)), resta(elip((0, 2.76, 1.1), (0.09, 0.09, 0.03)), elip((0, 2.76, 1.1), (0.05, 0.05, 0.08)), 0.01))

# --- Persona (parada, cabezona) --------------------------------------------
craneo = caja((0, 4.95, 0), (1.85, 1.58, 1.5))
oreja = resta(elip((1.86, 4.6, -0.02), (0.2, 0.36, 0.28), -0.05), elip((2.02, 4.62, 0.12), (0.11, 0.21, 0.15), -0.05), 0.08)
mano = lambda: uni(0.07, elip((1.27, 1.42, 0.27), (0.17, 0.25, 0.23)), cap((1.13, 1.5, 0.4), (1.06, 1.3, 0.46), 0.075, 0.06), *[cap((1.27, 1.3, 0.12 + i * 0.12), (1.2, 1.1, 0.16 + i * 0.11), 0.075, 0.06) for i in range(4)])
piel_f = uni(
    0.1,
    craneo,
    espejo(oreja),
    elip((0, 4.3, 1.48), (0.17, 0.13, 0.15)),
    cap((0, 2.6, -0.02), (0, 3.6, 0), 0.42),
    espejo(cap((0.98, 2.35, 0.02), (1.25, 1.9, 0.1), 0.23, 0.21)),
    espejo(cap((1.25, 1.9, 0.1), (1.27, 1.5, 0.25), 0.21, 0.16)),
    espejo(mano()),
)


def costura(f, plano, hondo=0.02, ancho_=0.03):
    """Una rayita marcada donde el plano corta la tela."""
    return lambda p: f(p) + hondo * np.exp(-((plano(p) / ancho_) ** 2))


ruedo = lambda p: 1.52 - p[..., 1] + 0.03 * np.sin(4 * p[..., 0] + 1)
torso = lambda p: inter(uni(0.3, cap((0, 1.5, 0), (0, 2.5, 0), 0.92, 0.72), elip((0, 2.72, -0.02), (0.92, 0.36, 0.54))), ruedo, 0.06)(p * V(1, 1, 1.16))
manga = cap((0.74, 2.74, 0), (1.14, 2.1, 0.05), 0.36, 0.36)
corte = lambda p: (np.abs(p[..., 0]) - 1.08) * 0.53 + (2.2 - p[..., 1]) * 0.85
remera_f = uni(0.16, costura(torso, lambda p: ruedo(p) + 0.12), costura(inter(espejo(manga), corte, 0.05), lambda p: corte(p) + 0.12))
cuello_f = lambda p: np.hypot(np.hypot(p[..., 0], p[..., 2] * 1.05) - 0.49, (p[..., 1] - 2.99 + 0.14 * p[..., 2]) * 0.8) - 0.07
remera = uni(0.04, resta(remera_f, elip((0, 3.16, 0.05), (0.47, 0.3, 0.47)), 0.05), cuello_f)
pliegues_remera = [
    tramo((-0.72, 2.35, 0.42), (-0.2, 2.0, 0.66), 0.08, 0.04), tramo((0.72, 2.3, 0.42), (0.25, 1.92, 0.68), 0.08, 0.04), tramo((-0.8, 1.95, 0.4), (-0.15, 1.7, 0.74), 0.08, 0.05),
    tramo((0.82, 1.8, 0.4), (0.2, 1.64, 0.74), 0.08, 0.04), tramo((0.6, 2.4, -0.5), (-0.3, 1.9, -0.7), 0.08, 0.04), tramo((-0.6, 2.2, -0.55), (0.4, 1.7, -0.74), 0.08, 0.04),
]
pierna = cap((0.43, 1.45, 0), (0.47, 0.42, 0.02), 0.47, 0.43)
botamanga = lambda p: 0.36 - p[..., 1]
pantalon = uni(0.1, elip((0, 1.5, 0), (0.88, 0.42, 0.7)), costura(inter(espejo(pierna), botamanga, 0.05), lambda p: botamanga(p) + 0.16))
pliegues_pantalon = [
    t for s in (-1, 1) for t in (
        tramo((s * 0.12, 1.28, 0.42), (s * 0.55, 1.12, 0.46), 0.07, 0.03), tramo((s * 0.2, 0.92, 0.36), (s * 0.72, 0.8, 0.38), 0.07, 0.04), tramo((s * 0.22, 0.66, 0.36), (s * 0.74, 0.62, 0.34), 0.07, 0.04),
        tramo((s * 0.2, 0.95, -0.36), (s * 0.75, 0.78, -0.34), 0.07, 0.04),
    )
]


def zapatilla(c, dirx, dirz):
    """Botita baja con suela, puntera y cordones, apuntando a (dirx, dirz)."""
    d = norm(V(dirx, 0, dirz))
    l = V(-d[2], 0, d[0])

    def f(p):
        q = p - V(*c)
        x, y, z = q @ d, q[..., 1], q @ l
        r = np.stack([x, y, z], -1)
        horma = uni(0.18, elip((0.28, 0.0, 0), (0.5, 0.27, 0.3)), elip((-0.22, 0.1, 0), (0.36, 0.36, 0.28)))(r)
        suela = np.maximum(infla(lambda s: np.hypot(np.maximum(np.abs(s[..., 0] - 0.06) - 0.42, 0), s[..., 2]) - 0.31, 0.02)(r), np.abs(y + 0.22) - 0.08)
        lengua = np.exp(-(((x + 0.42) / 0.03) ** 2)) * 0.02
        return np.minimum(horma + 0.022 * np.exp(-(((x - 0.38 + 0.4 * z * z) / 0.03) ** 2)) + lengua, suela)

    cordones = [(V(*c) + d * x + l * s * 0.16 + V(0, 0.27 + h, 0), V(*c) + d * (x + 0.09) - l * s * 0.16 + V(0, 0.27 + h - 0.02, 0), 0.034, 0.034) for x, h in ((-0.02, 0.05), (0.1, 0.02), (0.22, -0.02)) for s in (-1, 1)]
    return f, cordones


zap_a, cord_a = zapatilla((0.5, 0.3, 0.2), 0.16, 1)
zap_b, cord_b = zapatilla((-0.5, 0.3, 0.2), -0.16, 1)

ojos = espejo(elip((0.82, 4.58, 1.4), (0.37, 0.38, 0.12)))
ceja = lambda: sobre(craneo, [t for s in (-1, 1) for t in (tramo((s * 0.48, 5.27, 0), (s * 0.82, 5.36, 0), 0.075, 0.1), tramo((s * 0.82, 5.36, 0), (s * 1.18, 5.24, 0), 0.1, 0.05))], 0.02)
nada = elip((0, 0, 0), (0.01, 0.01, 0.01))

# Pelo: un casco finito y los mechones encima.
linea = lambda p: p[..., 2] - (0.72 - 0.5 * np.clip(np.abs(p[..., 0]) - 1.15, 0, 1)) - 1.7 * np.clip(p[..., 1] - 5.55, 0, 2) + 1.1 * np.clip(5.2 - p[..., 1], 0, 2)
nuca = lambda p: np.maximum(4.0 - p[..., 1], np.where(p[..., 2] > -0.45, 4.95 - p[..., 1], -9))
en_casco = lambda p: np.maximum(linea(p), nuca(p))
casco = inter(infla(craneo, 0.13), en_casco, 0.1)
cuero = infla(craneo, 0.12)
corona = V(0.2, 6.7, -0.35)
flujo_corto = lambda p: norm(norm(p - corona) + V(0.35, 0, 0.25))
# Largo: raya al medio, cae para los dos costados.
def caen(p):
    arriba = np.clip((p[:, 1] - 4.7) / 1.3, 0, 1)
    return norm(np.stack([np.sign(p[:, 0]) * (0.1 + 1.6 * arriba), -1 + 0.2 * arriba, -0.25 * arriba * (p[:, 2] > 0)], -1))


raices_pelo = lambda dist, sem, margen=0.0: siembra(cuero, (-2.3, 3.6, -2.1), (2.3, 7, 2.1), dist, lambda p: en_casco(p) < margen, sem)
melena = uni(0.35, cuero, elip((0, 3.9, -0.7), (1.7, 1.8, 0.85)), espejo(elip((1.72, 3.75, -0.12), (0.36, 1.45, 0.6))))
en_melena = lambda p: np.where(p[..., 1] > 4.9, en_casco(p), np.maximum(p[..., 2] - 0.55, 2.0 - p[..., 1] + 0.12 * np.sin(5 * p[..., 0])))
rodete = elip((0, 7.0, -0.45), (0.68, 0.6, 0.66))
jaula = lambda p: norm(np.cross(p - V(0, 7.0, -0.45), V(0.25, 1, 0.1)) + V(0, 0.15, 0))
atado = lambda p: norm(V(0, 6.6, -0.6) - p)


def en_barba(p):
    x, y, z = np.abs(p[..., 0]) / 1.15, p[..., 1], p[..., 2]
    t = np.clip((x - 0.72) / 0.75, 0, 1)
    contorno = y - (4.08 - 0.4 * np.exp(-(((x - 0.92) / 0.22) ** 2)) + 0.8 * t * t * (3 - 2 * t))
    return np.where(z > 0, contorno, 9)


piel_barba = infla(craneo, 0.05)
barba = inter(infla(craneo, 0.075), en_barba, 0.05)


def pelos_barba():
    r = siembra(piel_barba, (-2, 2.9, 0), (2, 5, 1.7), 0.1, lambda p: (en_barba(p) < -0.03) & ~((np.abs(p[:, 0]) < 0.62) & (p[:, 1] > 3.9)), 9)
    # El bigote sale del medio para los costados.
    b = siembra(piel_barba, (-0.7, 3.7, 0.8), (0.7, 4.4, 1.7), 0.085, lambda p: en_barba(p) < -0.02, 10)
    b = b[b[:, 1] > 3.85]
    lados = mechones(piel_barba, b, lambda p: norm(np.stack([np.sign(p[:, 0]) * 1.0, -0.25 - 1.6 * np.clip(np.abs(p[:, 0]) - 0.35, 0, 1), 0 * p[:, 0]], -1)), 0.13, 0.042, 3, 0.3, (0.0, 0.04), 0.4, 10, 0.12)
    return lados + mechones(piel_barba, r, lambda p: norm(V(0, -1, 0.1) + p * V(0.35, 0, 0)), 0.2, 0.046, 3, 0.8, (0.0, 0.05), 0.3, 9)


SIN = lambda p: np.zeros(p.shape[:-1], np.float32)
PERSONA = [piel_f, remera, pantalon, zap_a, zap_b]

# nombre: (forma, mechones, unión, desde, hasta, paso, segundo color, contra qué se hace sombra)
PARTES = {
    "perro-mestizo": (mestizo, lambda: pelaje(mestizo, 11), 0.016, *CAJA_PERRO, 0.042, mancha(pecho, 0.03), "perro"),
    "perro-golden": (golden, lambda: pelaje(golden, 12, 0.72, 0.075, 0.15), 0.016, *CAJA_PERRO, 0.042, mancha(uni(0.2, elip((0, 1.9, 1.0), (0.6, 1.1, 0.8)), bajo_trompa(1.1)), 0.18), "perro"),
    "perro-ovejero": (golden, lambda: pelaje(golden, 13, 0.46, 0.066, 0.13), 0.016, *CAJA_PERRO, 0.042, mancha(uni(0.15, elip((0, 2.0, 1.0), (0.62, 1.15, 0.7)), patitas(0.95), pepitas, lambda p: np.maximum(bajo_trompa(1.05)(p), 3.2 - p[..., 1])), 0.1), "perro"),
    "perro-salchicha": (salchicha, None, 0.05, *CAJA_PERRO, 0.065, mancha(uni(0.05, espejo(elip((0.3, 2.25, 0.95), (0.26, 0.3, 0.5))), patitas(0.62), pepitas, bajo_trompa(1.05)), 0.03), "perro"),
    "perro-frances": (frances, None, 0.05, *CAJA_PERRO, 0.065, mancha(uni(0.1, pecho, elip((0, 3.66, 1.25), (0.62, 0.42, 0.42)), elip((0, 4.5, 1.15), (0.14, 0.6, 0.4))), 0.03), "perro"),
    "perro-caniche": (caniche, lambda: mechones(caniche, siembra(caniche, (-1.7, 0.1, -2.3), (1.7, 5.2, 2), 0.2, rulitos_en, 14), flujo_perro, 0.55, 0.1, 7, 7.0, (0.0, 0.08), 0.55, 14, 0.8), 0.02, *CAJA_PERRO, 0.043, SIN, "perro"),
    "oreja-caida": (caida, lambda: mechones(caida, siembra(caida, (-1.9, 3.7, -0.2), (1.9, 5.3, 1.2), 0.13, lambda p: p[:, 1] > 3.7, 21), lambda p: norm(V(0, -1, 0.15) + p * V(0.2, 0, 0)), 0.36, 0.055, 4, 0.5, (0, 0.05), 0.18, 21), 0.014, (-1.95, 3.6, -0.2), (1.95, 5.4, 1.3), 0.04, SIN, "perro"),
    "oreja-larga": (larga, None, 0.05, (-1.9, 2.8, -0.4), (1.9, 5.1, 1.1), 0.055, SIN, "perro"),
    "oreja-parada": (parada_f, None, 0.05, (-1.4, 4, -0.2), (1.4, 6, 0.8), 0.05, SIN, "perro"),
    "oreja-rulos": (oreja_rulos, lambda: mechones(oreja_rulos, siembra(oreja_rulos, (-1.9, 3.1, -0.4), (1.9, 5, 1), 0.16, lambda p: p[:, 1] > 0, 22), lambda p: V(0, -1, 0) + 0 * p, 0.55, 0.1, 7, 7.0, (0.0, 0.08), 0.55, 22, 0.8), 0.02, (-2, 3, -0.5), (2, 5.1, 1.1), 0.043, SIN, "perro"),
    "nariz-corto": (uni(0.01, resta(elip((0, 3.95, 1.68), (0.2, 0.155, 0.14)), espejo(elip((0.09, 3.93, 1.82), (0.04, 0.035, 0.06))), 0.03), ojitos), None, 0, (-0.9, 3.7, 0.95), (0.9, 4.55, 1.9), 0.028, SIN, "perro"),
    "nariz-chato": (uni(0.01, resta(elip((0, 3.98, 1.34), (0.2, 0.14, 0.12)), espejo(elip((0.09, 3.96, 1.46), (0.04, 0.035, 0.06))), 0.03), ojitos), None, 0, (-0.9, 3.7, 0.95), (0.9, 4.55, 1.7), 0.028, SIN, "perro"),
    "nariz-largo": (uni(0.01, resta(elip((0, 3.92, 2.18), (0.19, 0.15, 0.14)), espejo(elip((0.085, 3.9, 2.32), (0.04, 0.035, 0.06))), 0.03), ojitos), None, 0, (-0.9, 3.7, 0.95), (0.9, 4.55, 2.4), 0.028, SIN, "perro"),
    "collar": (aro(), None, 0, (-1.1, 2.4, -0.9), (1.1, 3.6, 1.4), 0.045, SIN, "perro"),
    "bandana": (bandana, lambda: pliegues_pano, 0.16, (-1.2, 1.5, -1.1), (1.2, 3.6, 1.7), 0.045, SIN, "perro"),
    "mono": (mono, None, 0, (-1.1, 2.4, -0.9), (1.1, 3.6, 1.5), 0.045, SIN, "perro"),
    "chapita": (medalla, None, 0, (-0.4, 2.2, 0.9), (0.4, 3, 1.3), 0.025, SIN, "perro"),
    "piel": (piel_f, None, 0, (-2.2, 0.9, -1.7), (2.2, 6.8, 1.8), 0.065, SIN, "persona"),
    "remera": (remera, lambda: pliegues_remera, 0.22, (-1.7, 1.3, -1.1), (1.7, 3.3, 1.1), 0.045, SIN, "persona"),
    "pantalon": (pantalon, lambda: pliegues_pantalon, 0.2, (-1.1, 0.2, -0.9), (1.1, 2.1, 0.9), 0.045, SIN, "persona"),
    "zapatillas": (uni(0.01, zap_a, zap_b), lambda: cord_a + cord_b, 0.02, (-1.1, -0.05, -0.6), (1.1, 0.95, 1.2), 0.036, SIN, "persona"),
    "ojos": (ojos, None, 0, (-1.3, 4.1, 1.1), (1.3, 5.1, 1.7), 0.03, SIN, "persona"),
    "cejas": (nada, ceja, 0.03, (-1.4, 5, 0.9), (1.4, 5.6, 1.8), 0.04, SIN, "persona"),
    "pelo-corto": (casco, lambda: mechones(cuero, raices_pelo(0.17, 31), flujo_corto, 0.85, 0.095, 6, 0.9, (0.0, 0.2), 0.15, 31, 0.2), 0.015, (-2.5, 3.5, -2.2), (2.5, 7.2, 2.1), 0.047, SIN, "persona"),
    "pelo-rulos": (casco, lambda: mechones(cuero, raices_pelo(0.25, 32, 0.04), flujo_corto, 1.05, 0.12, 11, 6.2, (0.03, 0.34), 0.35, 32, 0.7) + mechones(cuero, raices_pelo(0.4, 36, -0.1), flujo_corto, 1.0, 0.11, 11, 7.0, (0.2, 0.44), 0.3, 36, 0.9), 0.014, (-2.7, 3.5, -2.4), (2.7, 7.4, 2.3), 0.05, SIN, "persona"),
    "pelo-largo": (inter(infla(melena, 0.03), en_melena, 0.1), lambda: mechones(melena, siembra(melena, (-2.4, 2.3, -1.9), (2.4, 7, 1.6), 0.19, lambda p: en_melena(p) < 0.0, 33), caen, 1.3, 0.095, 8, 0.8, (0.0, 0.11), 0.2, 33, 0.12), 0.015, (-2.5, 1.4, -2.1), (2.5, 7.2, 1.9), 0.053, SIN, "persona"),
    "pelo-rodete": (uni(0.1, casco, rodete), lambda: mechones(cuero, raices_pelo(0.17, 34), atado, 1.0, 0.075, 6, 0.2, (0.0, 0.05), 0.4, 34, 0.08) + mechones(rodete, siembra(rodete, (-1, 6.3, -1.4), (1, 7.9, 0.5), 0.2, lambda p: p[:, 1] > 6.5, 35), jaula, 0.9, 0.09, 7, 0.5, (0.0, 0.08), 0.4, 35, 0.15), 0.015, (-2.5, 3.5, -2.2), (2.5, 8, 2), 0.05, SIN, "persona"),
    "barba": (barba, pelos_barba, 0.015, (-2.1, 3.0, -0.2), (2.1, 5.1, 1.85), 0.036, SIN, "persona"),
}


# --- Malla -----------------------------------------------------------------
def grilla(f, a, b, paso):
    ejes = [np.arange(a[i], b[i] + paso, paso, dtype=np.float32) for i in range(3)]
    return ejes, f(np.stack(np.meshgrid(*ejes, indexing="ij"), -1)).astype(np.float32)


def estampar(g, ejes, paso, tramos, k):
    """Suma los mechones a la grilla, cada uno solo en su cajita."""
    o = V(*[e[0] for e in ejes])
    for a, b, ra, rb in tramos:
        m = max(ra, rb) + k + paso * 2
        i0 = np.maximum(((np.minimum(a, b) - m - o) / paso).astype(int), 0)
        i1 = np.minimum(((np.maximum(a, b) + m - o) / paso).astype(int) + 2, g.shape)
        if (i1 <= i0).any():
            continue
        s = tuple(slice(x, y) for x, y in zip(i0, i1))
        e = cap(a, b, ra, rb)(np.stack(np.meshgrid(*[ejes[j][s[j]] for j in range(3)], indexing="ij"), -1))
        d = g[s]
        h = np.maximum(k - np.abs(d - e), 0) / k if k else 0
        g[s] = np.minimum(d, e) - h * h * k / 4


def leer(g, o, paso, p):
    return map_coordinates(g, ((p - o) / paso).T, order=1, mode="nearest")


def escena(cual):
    """Distancia a toda la figura en una grilla gruesa: con eso se oscurecen los rincones."""
    paso = 0.1
    if cual == "perro":
        a, f = V(-2.4, -0.2, -2.9), uni(0.01, mestizo)
        b = V(2.4, 6.4, 3)
    else:
        a, b = V(-3.2, -0.2, -3), V(3.2, 8, 3)
        f = lambda p: np.minimum.reduce([g(p) for g in PERSONA])
    _, g = grilla(f, a, b, paso)
    return g, a, paso


def achicar_cuerpo(p):
    """El perro también es cabezón: del cuello para abajo se achica."""
    t = np.clip((p[:, 1:2] - 2.75) / 0.6, 0, 1)
    t = t * t * (3 - 2 * t)
    chico = p * V(0.92, 0.7, 0.86)
    arriba = p - V(0, 3.05 * 0.3, 0)
    return chico * (1 - t) + arriba * t


def deformar(f, p, n, e=0.01):
    """Mueve los puntos con f y acomoda las normales (cofactores de la matriz de derivadas)."""
    j = np.stack([(f(p + V(*d)) - f(p - V(*d))) / (2 * e) for d in ((e, 0, 0), (0, e, 0), (0, 0, e))], -1)
    cof = np.stack([np.cross(j[:, 1], j[:, 2]), np.cross(j[:, 2], j[:, 0]), np.cross(j[:, 0], j[:, 1])], 1)
    return f(p), norm(np.einsum("nij,nj->ni", cof, n))


def hacer(nombre, escenas):
    f, extra, k, a, b, paso, segundo, cual = PARTES[nombre]
    a, b = V(*a) - paso, V(*b) + paso
    ejes, g = grilla(f, a, b, paso)
    if extra:
        estampar(g, ejes, paso, extra(), k)
        g = gaussian_filter(g, 0.4)
    # Todo apoya plano sobre la base.
    g = np.maximum(g, -ejes[1][None, :, None])
    v, caras, _, _ = marching_cubes(g, 0)
    caras = caras[:, ::-1]
    n = norm(np.stack([map_coordinates(x, v.T, order=1, mode="nearest") for x in np.gradient(g)], -1))
    v = v.astype(np.float32) * paso + a
    cruz = np.cross(v[caras[:, 1]] - v[caras[:, 0]], v[caras[:, 2]] - v[caras[:, 0]])
    if (cruz * n[caras[:, 0]]).sum() < 0:
        caras = caras[:, ::-1]
    # Sombra de los rincones: contra la figura entera y contra la misma pieza (entre mechones).
    ge, oe, pe = escenas[cual]
    luz = np.ones(len(v))
    for d, peso in ((0.06, 0.55), (0.12, 0.9), (0.3, 0.75), (0.65, 0.5), (1.1, 0.3)):
        q = v + n * d
        libre = np.minimum(np.minimum(leer(ge, oe, pe, q), q[:, 1]), leer(g, a, paso, q) if d < 0.5 else 9)
        luz -= peso * np.clip((d - libre) / d, 0, 1) * 0.55
    luz = np.clip(luz, 0.12, 1)
    color2 = segundo(v)
    if cual == "perro":
        v, n = deformar(achicar_cuerpo, v, n)
    # Dos juegos: el de la compu y uno liviano para celulares.
    kb = [escribir(SALIDA / f"{nombre}.bin.gz", v, caras, n, luz, color2, 0.5), escribir(SALIDA / "liviana" / f"{nombre}.bin.gz", v, caras, n, luz, color2, 0.12)]
    return f"{nombre:16} " + "   ".join(kb)


def escribir(archivo, v, caras, n, luz, color2, parte):
    """Achica la malla a esa parte de los triángulos (los detalles quedan en las normales) y la guarda."""
    de = v
    minimo = 1200 / len(caras)
    v, caras = fast_simplification.simplify(v.astype(np.float32), np.ascontiguousarray(caras).astype(np.int32), 1 - min(1, max(parte, minimo)))
    _, cual = cKDTree(de).query(v)
    n, luz, color2 = n[cual], luz[cual], color2[cual]
    mn, escala = v.min(0), float((v.max(0) - v.min(0)).max()) / 65535
    pos = np.concatenate([np.round((v - mn) / escala), np.round(luz * 65535)[:, None]], -1).astype("<u2").tobytes()
    nor = np.concatenate([np.round(n * 127), np.round(color2 * 127)[:, None]], -1).astype("i1").tobytes()
    ind = caras.astype("<u2" if len(v) < 65536 else "<u4").tobytes()
    datos = struct.pack("<2I4f", len(v), caras.size, *mn, escala) + pos + nor + ind
    datos = gzip.compress(datos, 9, mtime=0)
    archivo.write_bytes(datos)
    return f"{len(caras):6} triángulos {len(datos) / 1024:5.0f} KB"


def main():
    from multiprocessing import get_context

    (SALIDA / "liviana").mkdir(parents=True, exist_ok=True)
    escenas = {c: escena(c) for c in ("perro", "persona")}
    global tarea
    tarea = lambda nombre: hacer(nombre, escenas)
    with get_context("fork").Pool(3) as grupo:
        for linea_ in grupo.imap_unordered(correr, sys.argv[1:] or list(PARTES)):
            print(linea_, flush=True)


def correr(nombre):
    return tarea(nombre)


if __name__ == "__main__":
    main()
