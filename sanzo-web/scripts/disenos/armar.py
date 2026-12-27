"""Arma los SVG de los diseños pregrabados (public/grabados/disenos) y su lista (data/disenos.json).
Necesita: pip install fonttools brotli shapely, y las letras y el mapa en FUENTES (npm i @fontsource/... world-atlas).
Uso: python3 armar.py [id...]   HOJA=salida.png dibuja además una hoja para revisarlos (cairosvg, pillow)."""
import sys, os, json
import base
for m in ("uno", "dos", "tres"):
    if os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), m + ".py")): __import__(m)
RAIZ = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..")
SAL = os.path.join(RAIZ, "public", "grabados", "disenos"); os.makedirs(SAL, exist_ok=True)
pide = sys.argv[1:]; hechos = []
def uno(id):
    """Cada SVG va recortado a su dibujo."""
    g = base.TODO[id][2](); b = g.bounds
    x, y = int(b[0]) - 3, int(b[1]) - 3; w, h = int(b[2]) + 4 - x, int(b[3]) + 4 - y
    open(f"{SAL}/{id}.svg", "w").write(base.a_svg(g, w, h, x, y))
    return id
if __name__ == "__main__":
    from multiprocessing import Pool
    from marcos import armar_marcos
    ids = [i for i, (e, _, _) in base.TODO.items() if not pide or i in pide or e in pide]
    with Pool() as p: hechos = p.map(uno, ids, chunksize=2)
    cajas = armar_marcos(SAL)
    if not pide:
        ed = {}
        for i, (e, n, _) in base.TODO.items(): ed.setdefault(e, []).append([i, n])
        json.dump({"ediciones": ed, "marcos": cajas}, open(os.path.join(RAIZ, "data", "disenos.json"), "w"), ensure_ascii=False, separators=(",", ":"))
    print(len(hechos), "diseños")
    if os.environ.get("HOJA"):
        import cairosvg, io
        from PIL import Image, ImageDraw
        n = int(os.environ.get("COL", 7)); w, h = 270, 360; f = -(-len(hechos) // n)
        hoja = Image.new("RGB", (n * (w + 14), f * (h + 34)), "#e9e2d6"); dr = ImageDraw.Draw(hoja)
        for i, id in enumerate(hechos):
            im = Image.open(io.BytesIO(cairosvg.svg2png(url=f"{SAL}/{id}.svg", scale=1.2))).convert("RGBA"); im.thumbnail((w - 16, h - 16)); x, y = (i % n) * (w + 14) + 7, (i // n) * (h + 34) + 7
            hoja.paste("#2c3a2a", (x, y, x + w, y + h)); hoja.paste(Image.new("RGB", im.size, "#d5d3ce"), (x + (w - im.width) // 2, y + (h - im.height) // 2), im.split()[3]); dr.text((x, y + h + 4), id, fill="#222")
        hoja.save(os.environ["HOJA"])
