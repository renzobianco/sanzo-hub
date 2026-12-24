/**
 * La plaza del cierre, en movimiento (Santi, 2026-12-23): una sola ilustración que se deforma apenas en algunos puntos, como un títere.
 * Colas, cabezas, palmeras y pelo giran alrededor de su base; los ojos parpadean. Al aparecer, primero se dibuja la línea y después entra el color.
 * Las medidas están en píxeles de plaza.webp (2400 x 655); en el celu la foto es un recorte y se pasan con `recorte`.
 */

/** [centro x, y, radio, base x, y, ángulo máximo (radianes), vueltas por segundo, momento] */
type Punto = [number, number, number, number, number, number, number, number];
const PUNTOS: Punto[] = [
  [390, 396, 40, 420, 416, 0.42, 2.6, 0], // cola del salchicha
  [553, 390, 52, 520, 408, 0.05, 0.45, 1], // su cabeza
  [712, 600, 62, 664, 556, 0.2, 1.1, 0], // cola del perro grande
  [934, 412, 92, 930, 478, 0.045, 0.22, 0.4], // su cabeza
  [1757, 384, 86, 1752, 440, 0.055, 0.17, 2], // cabeza del gato
  [1866, 372, 112, 1905, 452, 0.05, 0.2, 3.4], // cabeza del frenchie
  [1952, 372, 34, 1936, 384, 0.24, 0.8, 0], // nudo del pañuelo
  [918, 288, 62, 934, 214, 0.05, 0.3, 0], // pelo
  [1848, 116, 100, 1846, 186, 0.06, 0.19, 0], // palmeras
  [1744, 196, 82, 1744, 250, 0.06, 0.21, 1.2],
  [768, 190, 62, 768, 236, 0.07, 0.2, 2.1],
  [836, 242, 44, 838, 280, 0.07, 0.24, 0.6],
  [2160, 150, 190, 2215, 340, 0.016, 0.13, 0.9], // árboles
  [240, 140, 170, 165, 330, 0.016, 0.12, 2],
  [488, 220, 140, 492, 340, 0.018, 0.14, 0.3],
  [1540, 476, 46, 1541, 512, 0.3, 0, 0], // el pajarito picotea (aparte, cada tanto)
];
/** [x, y, radio, a quién pertenece] */
const OJOS: [number, number, number, 0 | 1 | 2][] = [
  [933.5, 409, 11, 0],
  [964.5, 406, 9, 0],
  [1744, 389, 11, 1],
  [1771, 388, 10, 1],
  [1824, 383, 11, 2],
  [1863, 386, 14, 2],
];
/** Cada cuántos segundos parpadea cada uno. */
const PARPADEO = [3.7, 5.3, 4.4];
const PAJARITO = PUNTOS.length - 1;

const VERTICE = `#version 300 es
in vec2 a; out vec2 v;
void main(){ v = vec2(a.x * .5 + .5, .5 - a.y * .5); gl_Position = vec4(a, 0., 1.); }`;
const FRAGMENTO = `#version 300 es
precision highp float;
in vec2 v; out vec4 color;
uniform sampler2D foto; uniform vec2 tam; uniform float dibujo;
uniform vec4 punto[${PUNTOS.length}]; uniform vec2 base[${PUNTOS.length}]; uniform vec4 ojo[${OJOS.length}];
float ruido(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
void main(){
  vec2 p = v * tam, q = p;
  for (int i = 0; i < ${PUNTOS.length}; i++) {
    float w = 1. - smoothstep(.3, 1., distance(p, punto[i].xy) / punto[i].z);
    if (w <= 0.) continue;
    float a = -punto[i].w * w, c = cos(a), s = sin(a);
    vec2 d = p - base[i];
    q += vec2(c * d.x - s * d.y, s * d.x + c * d.y) - d;
  }
  for (int i = 0; i < ${OJOS.length}; i++) {
    float w = 1. - smoothstep(.55, 1.15, distance(q, ojo[i].xy) / ojo[i].z);
    q.y += (q.y - ojo[i].y) * w * ojo[i].w * 7.;
  }
  vec3 c = texture(foto, q / tam).rgb;
  if (dibujo < 1.) {
    vec3 fondo = texture(foto, vec2(.5, .01)).rgb;
    float n = ruido(p / 46.) * .16 + ruido(p / 9.) * .04;
    float x = abs(v.x - .42) * .9 + n;
    float linea = smoothstep(0., .1, dibujo * 1.9 - x);
    float pinta = smoothstep(0., .35, dibujo * 1.9 - .75 - x);
    float tinta = smoothstep(.3, .62, 1. - dot(c, vec3(.3, .59, .11)));
    c = mix(fondo, mix(mix(fondo, vec3(.3, .25, .21), tinta), c, pinta), linea);
  }
  // El papel de la ilustración es un tono más oscuro que el fondo de la web: sin esto se notaba el recuadro.
  color = vec4(c + vec3(0., .0039, 0.), 1.);
}`;

/** `recorte`: de los píxeles de plaza.webp a los de esta foto (x menos `dx`, por `escala`, más `dy` de alto). Devuelve cómo frenarla, o null si el navegador no puede. */
export function moverPlaza(lienzo: HTMLCanvasElement, foto: HTMLImageElement, recorte = { dx: 0, escala: 1, dy: 0 }) {
  const gl = lienzo.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return null;
  const programa = gl.createProgram();
  for (const [tipo, codigo] of [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, FRAGMENTO]] as const) {
    const s = gl.createShader(tipo)!;
    gl.shaderSource(s, codigo);
    gl.compileShader(s);
    gl.attachShader(programa, s);
  }
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) return null;
  gl.useProgram(programa);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const a = gl.getAttribLocation(programa, "a");
  gl.enableVertexAttribArray(a);
  gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, foto);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

  const { dx, escala: k, dy } = recorte;
  const donde = (n: string) => gl.getUniformLocation(programa, n);
  const [uPunto, uOjo, uDibujo] = ["punto", "ojo", "dibujo"].map(donde);
  gl.uniform2f(donde("tam"), foto.naturalWidth, foto.naturalHeight);
  gl.uniform2fv(donde("base"), PUNTOS.flatMap((p) => [(p[3] - dx) * k, p[4] * k + dy]));

  const cuadro = (t: number, dibujo: number) => {
    const ancho = Math.min(foto.naturalWidth, Math.round(lienzo.clientWidth * Math.min(2, devicePixelRatio)));
    const alto = Math.round((ancho * foto.naturalHeight) / foto.naturalWidth);
    if (lienzo.width !== ancho || lienzo.height !== alto) {
      lienzo.width = ancho;
      lienzo.height = alto;
    }
    gl.viewport(0, 0, ancho, alto);
    const viento = 0.75 + 0.25 * Math.sin(t * 0.37);
    gl.uniform4fv(
      uPunto,
      PUNTOS.flatMap(([x, y, r, , , angulo, vueltas, momento], i) => {
        let giro = Math.sin((t * vueltas + momento) * Math.PI * 2) * angulo * viento;
        // Dos picotazos cada seis segundos.
        if (i === PAJARITO) giro = -angulo * Math.max(0, Math.sin(Math.min(1, ((t + 2) % 6) / 1.1) * Math.PI * 4 - Math.PI / 2) * 0.5 + 0.5);
        // Los perros mueven la cola de a ratos.
        if (i === 0 || i === 2) giro *= 0.35 + 0.65 * Math.max(0, Math.sin(t * 0.9 + i));
        return [(x - dx) * k, y * k + dy, r * k, giro];
      }),
    );
    gl.uniform4fv(
      uOjo,
      OJOS.flatMap(([x, y, r, quien]) => {
        const f = (t + quien * 1.3) % PARPADEO[quien];
        return [(x - dx) * k, y * k + dy, r * k, f < 0.22 ? Math.sin((f / 0.22) * Math.PI) : 0];
      }),
    );
    gl.uniform1f(uDibujo, dibujo);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  let pedido = 0;
  let ultimo = 0;
  let corrido = 0;
  const paso = (ahora: number) => {
    pedido = requestAnimationFrame(paso);
    // 30 por segundo alcanzan.
    if (ahora - ultimo < 30) return;
    corrido += Math.min(100, ahora - (ultimo || ahora));
    ultimo = ahora;
    cuadro(corrido / 1000, Math.min(1, corrido / 2600));
  };
  cuadro(0, 0);
  return {
    seguir() {
      if (pedido) return;
      ultimo = 0;
      pedido = requestAnimationFrame(paso);
    },
    parar() {
      cancelAnimationFrame(pedido);
      pedido = 0;
    },
    destruir() {
      cancelAnimationFrame(pedido);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
  };
}
