"""
Pasa las letras del nombre en 3D (Google Fonts, licencia OFL) al JSON que usa three.js (public/3d/letra-*.json), solo con las letras
que se usan en castellano.  python3 scripts/letras3d.py fredoka.ttf:600:redonda jost.ttf:600:moderna pacifico.ttf::cursiva
"""
import json
import sys
from pathlib import Path

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

LETRAS = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZabcdefghijklmnñopqrstuvwxyzÁÉÍÓÚÜáéíóúü0123456789 .-'&!"


class Lapiz(BasePen):
    def __init__(self, gs):
        super().__init__(gs)
        self.o = []

    def _moveTo(self, p):
        self.o += ["m", *map(round, p)]

    def _lineTo(self, p):
        self.o += ["l", *map(round, p)]

    # three.js: primero el punto final y después los de control.
    def _qCurveToOne(self, c, p):
        self.o += ["q", *map(round, p), *map(round, c)]

    def _curveToOne(self, a, b, p):
        self.o += ["b", *map(round, p), *map(round, a), *map(round, b)]


for arg in sys.argv[1:]:
    archivo, peso, nombre = arg.split(":")
    f = TTFont(archivo)
    if peso:
        ejes = {a.axisTag: a.defaultValue for a in f["fvar"].axes}
        f = instantiateVariableFont(f, {**ejes, "wght": float(peso)}, overlap=3)
    gs, cmap = f.getGlyphSet(), f.getBestCmap()
    glifos = {}
    for c in LETRAS:
        if ord(c) not in cmap:
            print("falta", c)
            continue
        pen = Lapiz(gs)
        gs[cmap[ord(c)]].draw(pen)
        glifos[c] = {"ha": gs[cmap[ord(c)]].width, "o": " ".join(map(str, pen.o))}
    h = f["head"]
    salida = {
        "glyphs": glifos, "familyName": nombre, "resolution": h.unitsPerEm, "underlineThickness": 0,
        "ascender": f["hhea"].ascent, "descender": f["hhea"].descent,
        "boundingBox": {"xMin": h.xMin, "xMax": h.xMax, "yMin": h.yMin, "yMax": h.yMax},
    }
    destino = Path(__file__).resolve().parent.parent / "public" / "3d" / f"letra-{nombre}.json"
    destino.write_text(json.dumps(salida, ensure_ascii=False, separators=(",", ":")))
    print(destino.name, destino.stat().st_size // 1024, "KB")
