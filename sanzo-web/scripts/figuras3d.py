"""
Arma las piezas de las figuras de Sanzo 3D (public/3d/figuras.bin): cada parte por separado, así en la web se le cambia el color.
Son formas suaves (distancias con unión redondeada) pasadas a malla. Solo para la vista previa: no es el archivo que se imprime.

  pip install numpy scikit-image && python3 scripts/figuras3d.py

Formato: uint32 largo del encabezado, encabezado JSON (parte -> desde, vértices, índices, min, paso) y, por parte,
posiciones int16 x3, normales int8 x3 (+1 de relleno) e índices uint16.
"""
import json
import struct
from pathlib import Path

import numpy as np
from skimage.measure import marching_cubes

SALIDA = Path(__file__).resolve().parent.parent / "public" / "3d" / "figuras.bin"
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


def rulos(f, amp=0.1, frec=4.6):
    return lambda p: f(p) - amp * (np.sin(frec * p[..., 0]) * np.sin(frec * p[..., 1] + 1) * np.sin(frec * p[..., 2] + 2) + 0.35)


def bolitas(c, r, n, tam, filtro, semilla=3):
    """Rulos: bolitas repartidas sobre un elipsoide."""
    azar = np.random.default_rng(semilla)
    i = np.arange(n) + 0.5
    fi, te = np.arccos(1 - 2 * i / n), np.pi * (1 + 5**0.5) * i
    pts = V(*c) + np.stack([np.cos(te) * np.sin(fi), np.cos(fi), np.sin(te) * np.sin(fi)], -1) * V(*r)
    return uni(0.18, *[elip(q, [tam * azar.uniform(0.82, 1.15)] * 3) for q in pts if filtro(q)])


# --- Perro (sentado, mira a +z) -------------------------------------------
tronco = uni(
    0.45,
    cap((0, 1.05, -0.7), (0, 2.55, 0.2), 1.15, 0.86),
    espejo(elip((0.85, 0.8, -0.35), (0.6, 0.82, 0.95))),
)
patas = uni(
    0.25,
    espejo(cap((0.52, 2.0, 0.6), (0.52, 0.4, 0.95), 0.42, 0.34)),
    espejo(elip((0.52, 0.27, 1.12), (0.42, 0.28, 0.5))),
    espejo(elip((1.05, 0.27, 0.55), (0.4, 0.28, 0.62))),
)
cabeza = uni(0.5, elip((0, 4.25, 0.45), (1.38, 1.25, 1.2)), cap((0, 2.6, 0.25), (0, 3.5, 0.4), 0.85, 0.85))
cola = uni(0.3, cap((0, 0.65, -1.6), (0.8, 0.95, -2.05), 0.3, 0.25), cap((0.8, 0.95, -2.05), (1.25, 1.65, -1.95), 0.25, 0.17))
perro = uni(0.35, tronco, patas, cabeza, cola)
perro_rulos = uni(0.3, rulos(uni(0.35, tronco, cabeza, espejo(cap((0.52, 2.0, 0.6), (0.52, 0.8, 0.9), 0.46, 0.46))), 0.11), patas, elip((1.2, 1.5, -2.0), (0.5, 0.5, 0.5)), cola)
pompon = bolitas((0, 5.25, 0.25), (0.95, 0.62, 0.8), 26, 0.42, lambda q: q[1] > 4.9)

oreja_caida = espejo(uni(0.3, elip((1.42, 4.1, 0.35), (0.27, 0.95, 0.56), 0.16), elip((1.08, 4.88, 0.3), (0.42, 0.3, 0.45))))
oreja_larga = espejo(uni(0.3, elip((1.5, 3.75, 0.4), (0.25, 1.3, 0.6), 0.12), elip((1.1, 4.8, 0.32), (0.42, 0.3, 0.45))))
oreja_parada = espejo(uni(0.2, elip((0.98, 5.45, 0.2), (0.46, 1.0, 0.26), -0.28)))
oreja_rulos = espejo(bolitas((1.5, 4.0, 0.35), (0.22, 0.8, 0.4), 20, 0.34, lambda q: True, 5))

pecho = lambda base: inter(infla(base, 0.05), elip((0, 1.95, 1.15), (0.62, 1.15, 0.75)), 0.05)
hocico = elip((0, 3.88, 1.52), (0.66, 0.52, 0.62))
hocico_largo = uni(0.3, elip((0, 3.9, 1.5), (0.6, 0.5, 0.6)), elip((0, 3.8, 2.05), (0.44, 0.38, 0.6)))
nariz = elip((0, 4.13, 2.08), (0.25, 0.18, 0.16))
nariz_larga = elip((0, 4.0, 2.6), (0.24, 0.18, 0.16))
ojos_perro = espejo(elip((0.6, 4.45, 1.48), (0.2, 0.24, 0.13)))
brillo_perro = espejo(elip((0.66, 4.54, 1.595), (0.065, 0.075, 0.04)))
# Manchas de color en la cara, arriba de los ojos (salchicha, rottweiler…).
cejas_perro = espejo(elip((0.52, 4.88, 1.37), (0.2, 0.12, 0.12)))


def anillo(p):
    # Collar: un aro inclinado alrededor del cuello.
    q = p - V(0, 3.02, 0.36)
    y = q[..., 1] * np.cos(0.16) + q[..., 2] * np.sin(0.16)
    z = -q[..., 1] * np.sin(0.16) + q[..., 2] * np.cos(0.16)
    r = np.hypot(q[..., 0], z) - 1.0
    a, b = np.abs(r) - 0.05, np.abs(y) - 0.15
    return np.hypot(np.maximum(a, 0), np.maximum(b, 0)) + np.minimum(np.maximum(a, b), 0) - 0.09


def zona_bandana(p):
    x, y, z = p[..., 0], p[..., 1], p[..., 2]
    return np.maximum.reduce([np.abs(x) * 0.86 - (y - 1.75) * 0.72, y - 3.1, -z + 0.2])


bandana = uni(0.1, anillo, inter(infla(uni(0.35, tronco, patas, cabeza), 0.13), zona_bandana, 0.08))
mono = uni(0.08, espejo(uni(0.12, elip((0.52, 2.98, 1.5), (0.5, 0.38, 0.17), 0.12))), elip((0, 2.98, 1.55), (0.19, 0.22, 0.2)))
chapita = elip((0, 2.55, 1.42), (0.27, 0.27, 0.07))

# --- Persona (sentada con las piernas cruzadas) ----------------------------
craneo = uni(0.35, elip((0, 4.98, 0.05), (1.72, 1.6, 1.55)), elip((0, 4.5, 0.12), (1.5, 1.2, 1.38)))
piel = uni(
    0.12,
    craneo,
    cap((0, 2.9, 0), (0, 3.8, 0), 0.5),
    espejo(elip((1.74, 4.75, 0), (0.26, 0.42, 0.27))),
    elip((0, 4.6, 1.6), (0.19, 0.17, 0.17)),
)
brazos = uni(
    0.15,
    cap((-1.5, 1.95, 0.55), (-0.75, 1.3, 1.5), 0.33, 0.28),
    elip((-0.62, 1.24, 1.62), (0.4, 0.34, 0.36)),
    cap((1.65, 2.05, 0.3), (2.35, 1.75, 0.55), 0.33, 0.28),
    elip((2.55, 1.72, 0.62), (0.36, 0.38, 0.34)),
)
remera = uni(
    0.3,
    cap((0, 1.15, 0), (0, 2.7, 0), 1.2, 0.92),
    cap((-0.85, 2.85, 0), (-1.5, 1.98, 0.5), 0.5, 0.46),
    cap((0.85, 2.85, 0), (1.62, 2.08, 0.28), 0.5, 0.46),
)
pantalon = uni(
    0.3,
    elip((0, 0.78, -0.05), (1.4, 0.78, 1.1)),
    espejo(cap((0.6, 0.72, 0.2), (2.0, 0.66, 1.15), 0.66, 0.56)),
    cap((2.0, 0.62, 1.15), (-0.2, 0.46, 2.0), 0.54, 0.38),
    cap((-2.0, 0.62, 1.15), (0.2, 0.46, 1.75), 0.54, 0.38),
)
zapatillas = uni(0.08, elip((-0.85, 0.42, 2.22), (0.78, 0.42, 0.46), -0.05), elip((0.9, 0.42, 2.1), (0.78, 0.42, 0.46), 0.05))
ojos = espejo(elip((0.68, 4.88, 1.5), (0.25, 0.31, 0.14)))
brillo = espejo(elip((0.76, 5.0, 1.62), (0.08, 0.095, 0.045)))
boca = uni(0.05, espejo(cap((0, 4.12, 1.545), (0.3, 4.2, 1.5), 0.05)))
cejas = espejo(uni(0.08, cap((0.42, 5.42, 1.52), (0.75, 5.5, 1.45), 0.09), cap((0.75, 5.5, 1.45), (1.05, 5.4, 1.3), 0.09, 0.06)))

cara = elip((0, 4.45, 1.55), (1.5, 1.22, 1.35))
mechones = lambda f: lambda p: f(p) - 0.055 * np.sin(5.5 * p[..., 0] + 2.2 * p[..., 1] + 1.4 * np.sin(2 * p[..., 2]))
casquete = resta(elip((0, 5.25, -0.12), (1.9, 1.62, 1.75)), cara, 0.18)
corto = inter(mechones(casquete), lambda p: 4.35 - p[..., 1] - np.minimum(p[..., 2], 0) * 0.35, 0.15)
flequillo = mechones(uni(0.2, elip((-0.55, 6.05, 1.2), (0.95, 0.42, 0.5), 0.25), elip((0.65, 6.1, 1.15), (0.85, 0.4, 0.48), -0.3)))
pelo_corto = uni(0.2, corto, flequillo)
pelo_rulos = uni(0.2, corto, bolitas((0, 5.3, -0.12), (1.8, 1.55, 1.62), 80, 0.46, lambda q: q[1] > 5.75 or (q[2] < 0.1 and q[1] > 4.5)))
pelo_largo = uni(
    0.3,
    corto,
    flequillo,
    mechones(resta(uni(0.4, elip((0, 4.0, -0.95), (1.75, 2.3, 0.85)), espejo(elip((1.62, 4.0, 0.0), (0.42, 1.75, 0.68)))), craneo, 0.05)),
)
pelo_rodete = uni(0.2, corto, flequillo, mechones(elip((0, 7.15, -0.35), (0.82, 0.72, 0.8))))


def zona_barba(p):
    x, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    t = np.clip((x - 0.75) / 0.8, 0, 1)
    return np.maximum(y - (3.92 + 0.95 * t * t * (3 - 2 * t)), -z - 0.05)


bigote = espejo(uni(0.1, cap((0.08, 4.36, 1.56), (0.5, 4.27, 1.46), 0.13, 0.11), cap((0.5, 4.27, 1.46), (0.78, 3.95, 1.3), 0.11, 0.14)))
barba = uni(0.1, inter(infla(craneo, 0.12), zona_barba, 0.14), bigote)

PARTES = {
    # nombre: (forma, desde, hasta, paso de la grilla)
    "perro": (perro, (-2, -0.1, -2.7), (2, 5.8, 2.2), 0.12),
    "perro-rulos": (uni(0.2, perro_rulos, pompon), (-2.1, -0.1, -2.9), (2.1, 6.6, 2.2), 0.12),
    "oreja-caida": (oreja_caida, (-2.2, 2.7, -0.6), (2.2, 5.5, 1.3), 0.1),
    "oreja-larga": (oreja_larga, (-2.2, 2.1, -0.6), (2.2, 5.5, 1.3), 0.1),
    "oreja-parada": (oreja_parada, (-2.0, 4.2, -0.4), (2.0, 6.8, 0.8), 0.09),
    "oreja-rulos": (oreja_rulos, (-2.4, 2.5, -0.7), (2.4, 5.4, 1.4), 0.1),
    "pecho": (pecho(uni(0.35, tronco, patas, cabeza)), (-0.9, 0.6, 0), (0.9, 3.3, 2.2), 0.06),
    "hocico": (hocico, (-0.9, 3.1, 0.7), (0.9, 4.6, 2.3), 0.09),
    "hocico-largo": (hocico_largo, (-0.9, 3.1, 0.7), (0.9, 4.6, 2.9), 0.09),
    "cejas-perro": (cejas_perro, (-0.9, 4.6, 1.1), (0.9, 5.2, 1.7), 0.05),
    "nariz": (uni(0.02, nariz, ojos_perro), (-1, 3.8, 1.2), (1, 4.9, 2.4), 0.05),
    "nariz-larga": (uni(0.02, nariz_larga, ojos_perro), (-1, 3.7, 1.2), (1, 4.9, 2.9), 0.05),
    "brillo-perro": (brillo_perro, (-0.9, 4.4, 1.5), (0.9, 4.7, 1.7), 0.022),
    "collar": (anillo, (-1.4, 2.4, -1), (1.4, 3.6, 1.8), 0.055),
    "bandana": (bandana, (-1.5, 1.5, -1), (1.5, 3.6, 2), 0.06),
    "mono": (uni(0.03, anillo, mono), (-1.4, 2.4, -1), (1.4, 3.6, 2), 0.06),
    "chapita": (chapita, (-0.4, 2.2, 1.2), (0.4, 2.9, 1.6), 0.045),
    "piel": (uni(0.02, piel, brazos), (-2.4, 0.7, -1.9), (3.1, 6.8, 2.2), 0.12),
    "remera": (remera, (-2.3, -0.2, -1.5), (2.3, 3.9, 1.5), 0.12),
    "pantalon": (pantalon, (-2.9, -0.1, -1.4), (2.9, 1.8, 2.6), 0.12),
    "zapatillas": (zapatillas, (-1.9, -0.1, 1.5), (1.9, 1, 2.9), 0.09),
    "cara": (uni(0.01, ojos, boca), (-1.1, 3.9, 1.2), (1.1, 5.4, 1.8), 0.04),
    "brillo": (brillo, (-1, 4.8, 1.5), (1, 5.2, 1.75), 0.026),
    "cejas": (cejas, (-1.3, 5.2, 1.1), (1.3, 5.8, 1.8), 0.045),
    "pelo-corto": (pelo_corto, (-2.2, 3.6, -2.2), (2.2, 7.2, 1.9), 0.1),
    "pelo-rulos": (pelo_rulos, (-2.6, 3.6, -2.6), (2.6, 7.6, 2.1), 0.1),
    "pelo-largo": (pelo_largo, (-2.4, 1.4, -2.3), (2.4, 7.2, 1.9), 0.1),
    "pelo-rodete": (pelo_rodete, (-2.2, 3.6, -2.2), (2.2, 8.2, 1.9), 0.1),
    "barba": (barba, (-1.9, 2.9, -0.4), (1.9, 5.1, 1.9), 0.07),
}


def main():
    info, datos = {}, b""
    for nombre, (f, a, b, paso) in PARTES.items():
        a, b = V(*a) - paso, V(*b) + paso
        ejes = [np.arange(a[i], b[i] + paso, paso, dtype=np.float32) for i in range(3)]
        grilla = f(np.stack(np.meshgrid(*ejes, indexing="ij"), -1))
        v, caras, _, _ = marching_cubes(grilla, 0, spacing=(paso,) * 3)
        v = v.astype(np.float32) + a
        # Un ajuste hacia la superficie exacta y la normal de verdad: se ve liso con poca malla.
        e = 0.01
        grad = lambda p: np.stack([f(p + V(*d)) - f(p - V(*d)) for d in ((e, 0, 0), (0, e, 0), (0, 0, e))], -1) / (2 * e)
        for _ in range(3):
            n = grad(v)
            largo = np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 0.3)
            v = v - np.clip(f(v)[:, None] / largo, -paso / 2, paso / 2) * n / largo
        n = grad(v)
        n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-6)
        assert len(v) < 65536, nombre
        # El sentido de las caras tiene que mirar para afuera.
        cruz = np.cross(v[caras[:, 1]] - v[caras[:, 0]], v[caras[:, 2]] - v[caras[:, 0]])
        if (cruz * n[caras[:, 0]]).sum() < 0:
            caras = caras[:, ::-1]
        mn, escala = v.min(0), float((v.max(0) - v.min(0)).max()) / 65535
        pos = np.round((v - mn) / escala).astype("<u2").tobytes()
        nor = np.concatenate([np.round(n * 127), np.zeros((len(n), 1))], -1).astype("i1").tobytes()
        ind = caras.astype("<u2").tobytes()
        bloque = pos + b"\0" * (-len(pos) % 4) + nor + ind
        bloque += b"\0" * (-len(bloque) % 4)
        info[nombre] = {"desde": len(datos), "v": len(v), "i": int(caras.size), "min": [round(float(x), 5) for x in mn], "escala": escala}
        datos += bloque
        print(f"{nombre:14} {len(v):6} vértices")
    cab = json.dumps(info, separators=(",", ":")).encode()
    cab += b" " * (-len(cab) % 4)
    SALIDA.write_bytes(struct.pack("<I", len(cab)) + cab + datos)
    print(f"{SALIDA} · {SALIDA.stat().st_size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
