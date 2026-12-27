from trazo import *
TODO = {}   # id -> (edicion, nombre, función)
def dis(ed, id, nombre):
    def f(fn): TODO[id] = (ed, nombre, fn); return fn
    return f

def separador(tipo, y, ancho=420):
    if tipo == "*": return une(linea([(300 - ancho / 2, y), (300 - 34, y)], 6), linea([(334, y), (300 + ancho / 2, y)], 6), estrella(300, y, 20))
    if tipo == "~": return linea([(300 - ancho / 2 + i * ancho / 80, y + 9 * sen(i / 80 * 2 * pi * 7)) for i in range(81)], 7)
    if tipo == "o": return une(linea([(300 - ancho / 2, y), (270, y)], 6), linea([(330, y), (300 + ancho / 2, y)], 6), circ(300, y, 9), circ(278, y, 4), circ(322, y, 4))
    if tipo == "=": return une(linea([(300 - ancho / 2, y - 6), (300 + ancho / 2, y - 6)], 7), linea([(300 - ancho / 2, y + 8), (300 + ancho / 2, y + 8)], 3))
    if tipo == "v": return une(corazon(300, y, 17), linea([(300 - ancho / 2, y), (262, y)], 5), linea([(338, y), (300 + ancho / 2, y)], 5))
def cartel(*filas, ancho=540, alto=700, aire=26):
    """Letras apiladas, cada renglón al ancho entero. Fila = (texto, fuente[, alto máximo[, ancho]]) o un separador."""
    hechas, y = [], 0
    for f in filas:
        if isinstance(f, str):
            hechas.append(mov(separador(f, 0), 0, y + 20)); y += 40 + aire; continue
        s, fu, mx, an = (*f, 210, ancho)[:4] if len(f) == 2 else (*f, ancho)[:4]
        g, h = encaja(s, fu, an, mx, 300, y)
        hechas.append(g); y += h + aire
    g = une(hechas); b = g.bounds
    k = min(1, alto / (b[3] - b[1]))
    return A.translate(A.scale(g, k, k, origin=(300, b[1])), 0, 400 - b[1] - (b[3] - b[1]) * k / 2)
def letras(ed, id, nombre, *filas, **k): TODO[id] = (ed, nombre, lambda: cartel(*filas, **k))
def ondas_rad(x, y, r0, r1, n, w=5, a0=0, a1=360, desfase=0):
    return une([linea([(x + r0 * cos(t), y + r0 * sen(t)), (x + r1 * cos(t), y + r1 * sen(t))], w) for i in range(n) for t in [math.radians(a0 + desfase + (a1 - a0) * i / n)]])
