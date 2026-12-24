import * as THREE from "three";
import type { Nivel } from "./equipo";

/**
 * Escena 3D de los personalizadores (grabados y Sanzo 3D): luz de estudio, sombra en el piso y la pieza que se gira con el dedo.
 * Dibuja solo cuando algo cambia, así no gasta batería. Se importa recién al llegar a la sección (import dinámico).
 */
export interface Escena {
  /** Lo que gira. */
  grupo: THREE.Group;
  renderer: THREE.WebGLRenderer;
  nivel: Nivel;
  /** Pide un cuadro (después de cambiar un color, un texto…). */
  pedir: () => void;
  /** Gira hasta ese ángulo (radianes) por el camino más corto. */
  girarA: (angulo: number) => void;
  /** Acomoda la cámara para que entre algo de ese ancho y alto, apoyado en el piso (y = 0). `alto` se puede ver un poco desde arriba. */
  encuadrar: (ancho: number, alto: number, picado?: number, apoyo?: number) => void;
  /** Acerca la cámara a una parte de la pieza (centro, ancho y alto). Con null, vuelve a verse entera. */
  acercar: (zona: { x: number; y: number; ancho: number; alto: number } | null) => void;
  /** Se llama antes de cada cuadro (el combo de tres: cada chapita gira sobre sí misma). */
  /** Una fotito de la pieza entera, de frente (o de atrás), para el carrito. Sin fondo. */
  foto: (deAtras?: boolean) => HTMLCanvasElement;
  antes?: () => void;
  /** Tocaron la pieza sin arrastrar: dónde, de -1 a 1. */
  alElegir?: (x: number, y: number, camara: THREE.Camera) => void;
  /** ¿Hay algo para mover en ese punto (-1 a 1)? Si sí, el dedo lo arrastra en vez de girar la pieza o mover la página. */
  alAgarrar?: (x: number, y: number, camara: THREE.Camera) => boolean;
  alArrastrar?: (x: number, y: number, camara: THREE.Camera) => void;
  alSoltar?: () => void;
  destruir: () => void;
}

/** `tela` = apoyada sobre la sábana, vista desde arriba: la sombra cae atrás. `casa` = luz de living (ventana de un lado, lámpara del otro), para verla sobre una mesa. Si no, luz de estudio. */

/** Lo que se refleja en el acero: un estudio claro, con paneles de luz y algo oscuro para que haya contraste. */
function estudio() {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x8f857a);
  const panel = (w: number, h: number, x: number, y: number, z: number, fuerza: number, color = 0xffffff) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(fuerza), side: THREE.DoubleSide }));
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  panel(30, 30, 0, 16, 0, 1.5, 0xfff6ea);
  panel(10, 16, -14, 4, 8, 4.5, 0xfff2e0);
  panel(5, 18, 15, 3, 5, 3);
  panel(16, 6, 2, 9, 16, 2.4);
  panel(6, 20, -5, 2, -17, 2.5);
  panel(26, 16, 0, 3, 20, 1.25, 0xfff8ef);
  panel(4, 24, 13, 0, 13, 0.1, 0x9a8a78);
  panel(4, 24, -17, 0, -3, 0.12, 0x9a8a78);
  panel(40, 40, 0, -14, 0, 0.95, 0xd8c3a5);
  return s;
}

const quieto = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function crearEscena(caja: HTMLElement, { nivel = "alto", luz = 1, casa = false, tela = false, alTocar, alPerder }: { nivel?: Nivel; luz?: number; casa?: boolean; tela?: boolean; alTocar?: () => void; alPerder?: () => void } = {}): Escena {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  let definicion = Math.min(window.devicePixelRatio, { alto: 2, medio: 1.75, bajo: 1.25 }[nivel]);
  renderer.setPixelRatio(definicion);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = luz;
  renderer.shadowMap.enabled = nivel !== "bajo";
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const lienzo = renderer.domElement;
  // pan-y: el dedo para arriba y abajo sigue moviendo la página.
  lienzo.style.cssText = "display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab";
  caja.appendChild(lienzo);

  const escena = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const entorno = pmrem.fromScene(estudio(), 0.02).texture;
  pmrem.dispose();
  escena.environment = entorno;
  escena.environmentIntensity = 0.62;

  const sol = new THREE.DirectionalLight(0xfff1de, 1.7);
  sol.castShadow = true;
  sol.shadow.mapSize.setScalar(nivel === "alto" ? 2048 : 1024);
  sol.shadow.radius = 7;
  sol.shadow.bias = -0.0006;
  sol.shadow.normalBias = 0.09;
  escena.add(sol, sol.target);

  if (!casa && !tela) {
    // Repisa de piedra: el sol entra de arriba a la izquierda.
    sol.color.set(0xfff0d8);
    sol.intensity = 2.1;
  }
  if (casa) {
    escena.environmentIntensity = 0.5;
    sol.color.set(0xfff6ec);
    sol.intensity = 2.1;
    const lampara = new THREE.DirectionalLight(0xffc690, 0.9);
    lampara.position.set(9, 7, -9);
    escena.add(lampara);
  }

  const piso = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.ShadowMaterial({ opacity: casa || !tela ? 0.3 : 0.2, color: 0x3a2616, depthWrite: false }));
  if (!tela) piso.rotation.x = -Math.PI / 2;
  piso.receiveShadow = true;
  escena.add(piso);

  // Sombra suave de contacto, debajo de la pieza.
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(50,32,18,.5)");
  g.addColorStop(0.55, "rgba(50,32,18,.22)");
  g.addColorStop(1, "rgba(50,32,18,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  const contacto = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  if (!tela) contacto.rotation.x = -Math.PI / 2;
  contacto.position.y = 0.002;
  escena.add(contacto);

  const grupo = new THREE.Group();
  escena.add(grupo);
  const camara = new THREE.PerspectiveCamera(26, 1, 0.1, 400);

  let cuadro = 0;
  let meta: number | null = null;
  let inercia = 0;
  let arrastra = false;
  let medida: [number, number, number, number] = [4, 4, 0.16, 0.5];

  // Si los cuadros tardan mucho, baja la calidad de a un escalón: primero la definición, después las sombras y al final otra vez la definición.
  let anterior = 0;
  let lentos = 0;
  let escalon = 0;
  let seguido = false;
  const vigilar = (t: number) => {
    const dt = t - anterior;
    anterior = t;
    // Si el cuadro anterior no pidió otro, la espera no es lentitud: es que no había nada para dibujar.
    if (!seguido || dt > 4000 || escalon > 2) return;
    lentos = dt > 42 ? lentos + (dt > 200 ? 3 : 1) : Math.max(0, lentos - 1);
    if (lentos < 8) return;
    lentos = 0;
    escalon++;
    if (escalon === 2) {
      if (!renderer.shadowMap.enabled) return;
      renderer.shadowMap.enabled = false;
      sol.castShadow = false;
      escena.traverse((o) => {
        if (o instanceof THREE.Mesh) for (const m of Array.isArray(o.material) ? o.material : [o.material]) m.needsUpdate = true;
      });
    } else {
      definicion = Math.min(definicion, escalon === 1 ? 1.25 : 0.85);
      renderer.setPixelRatio(definicion);
    }
  };

  // El acercamiento: `cerca` va de 0 (entera) a 1 (la zona que se graba).
  let zona: { x: number; y: number; ancho: number; alto: number } | null = null;
  let cerca = 0;
  let metaCerca = 0;
  const lejos = { posicion: new THREE.Vector3(), mira: new THREE.Vector3() };
  const ponerCamara = () => {
    const k = zona ? cerca : 0;
    const [ancho, alto] = medida;
    // Lo que se ve de alto a la distancia de la pieza.
    const visto = 2 * Math.tan((camara.fov * Math.PI) / 360) * lejos.posicion.distanceTo(lejos.mira);
    const aumento = zona ? THREE.MathUtils.clamp(Math.min(visto / (zona.alto * 1.5), (visto * camara.aspect) / (zona.ancho * 1.25)), 1, 2.4) : 1;
    const dx = zona ? (zona.x * k * (aumento - 1)) / aumento : 0;
    // Apenas por debajo del medio, para que los botones no tapen el grabado.
    const dy = zona ? (zona.y - lejos.mira.y - alto * 0.02) * k * Math.min(1, (aumento - 1) * 2) : 0;
    camara.zoom = 1 + (aumento - 1) * k;
    camara.position.copy(lejos.posicion).add(new THREE.Vector3(ancho ? dx : 0, dy, 0));
    camara.lookAt(lejos.mira.x + dx, lejos.mira.y + dy, 0);
    camara.updateProjectionMatrix();
  };

  const dibujar = (t: number) => {
    cuadro = 0;
    vigilar(t);
    let sigue = false;
    if (!arrastra) {
      if (meta !== null) {
        const falta = meta - grupo.rotation.y;
        if (Math.abs(falta) < 0.002 || quieto()) {
          grupo.rotation.y = meta;
          meta = null;
        } else {
          grupo.rotation.y += falta * 0.11;
          sigue = true;
        }
      } else if (Math.abs(inercia) > 0.0008) {
        grupo.rotation.y += inercia;
        inercia *= 0.94;
        sigue = true;
      }
    }
    if (cerca !== metaCerca) {
      const falta = metaCerca - cerca;
      cerca = Math.abs(falta) < 0.004 || quieto() ? metaCerca : cerca + falta * 0.11;
      ponerCamara();
      if (cerca !== metaCerca) sigue = true;
      else if (!cerca) zona = null;
    }
    // Al girar, media chapita quedaba detrás del apoyo y se oscurecía: el apoyo se corre lo que haga falta.
    if (tela) {
      const mitad = esta.antes ? 1.9 : Math.min(medida[0] * 0.46, 4);
      piso.position.z = -Math.max(medida[3], mitad * Math.abs(Math.sin(grupo.rotation.y)) + 0.1);
      contacto.position.z = piso.position.z - 0.01;
    }
    esta.antes?.();
    renderer.render(escena, camara);
    seguido = sigue || arrastra;
    if (sigue) pedir();
  };
  const pedir = () => {
    if (!cuadro) cuadro = requestAnimationFrame(dibujar);
  };

  const encuadrar = (ancho: number, alto: number, picado = 0.16, apoyo = 0.5) => {
    medida = [ancho, alto, picado, apoyo];
    const aspecto = camara.aspect;
    const t = Math.tan((camara.fov * Math.PI) / 360);
    const d = Math.max((alto * 1.34) / (2 * t), (ancho * 1.16) / (2 * t * aspecto)) + ancho * 0.3;
    camara.position.set(0, alto * 0.5 + Math.sin(picado) * d, Math.cos(picado) * d);
    camara.lookAt(0, alto * 0.45, 0);
    const r = Math.max(ancho, alto);
    sol.position.set(-r * 0.8, r * 1.7, r * 1.25);
    sol.target.position.set(0, alto * 0.4, 0);
    const s = sol.shadow.camera;
    s.left = s.bottom = -r * 1.1;
    s.right = s.top = r * 1.1;
    s.far = r * 6;
    s.updateProjectionMatrix();
    if (tela) {
      camara.position.set(0, alto * 0.5 + Math.sin(picado) * d, Math.cos(picado) * d);
      camara.lookAt(0, alto * 0.48, 0);
      // En las fotos de la sábana la luz entra de arriba a la derecha.
      sol.position.set(r * 0.95, alto * 0.5 + r * 1.35, r * 2.1);
      sol.target.position.set(0, alto * 0.5, 0);
      piso.position.z = -apoyo;
      contacto.position.set(-ancho * 0.05, alto * 0.46, -apoyo - 0.01);
      contacto.scale.set(ancho * 1.15, alto * 1.3, 1);
    } else contacto.scale.set(ancho * 1.35, ancho * 1.35, 1);
    lejos.posicion.copy(camara.position);
    lejos.mira.set(0, alto * (tela ? 0.48 : 0.45), 0);
    ponerCamara();
    pedir();
  };

  const medir = () => {
    const { clientWidth: w, clientHeight: h } = caja;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camara.aspect = w / h;
    camara.updateProjectionMatrix();
    encuadrar(...medida);
  };
  const ro = new ResizeObserver(medir);
  ro.observe(caja);
  medir();

  let ultimo = 0;
  let recorrido = 0;
  let lleva = false;
  const punto = (e: { clientX: number; clientY: number }): [number, number, THREE.Camera] => {
    const r = lienzo.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2, camara];
  };
  const baja = (e: PointerEvent) => {
    if (esta.alAgarrar?.(...punto(e))) {
      lleva = true;
      meta = null;
      inercia = 0;
      lienzo.setPointerCapture(e.pointerId);
      alTocar?.();
      return;
    }
    arrastra = true;
    meta = null;
    inercia = 0;
    ultimo = e.clientX;
    recorrido = 0;
    lienzo.setPointerCapture(e.pointerId);
    lienzo.style.cursor = "grabbing";
    alTocar?.();
  };
  const mueve = (e: PointerEvent) => {
    if (lleva) return esta.alArrastrar?.(...punto(e));
    if (!arrastra) return;
    recorrido += Math.abs(e.clientX - ultimo);
    inercia = (e.clientX - ultimo) * 0.0085;
    ultimo = e.clientX;
    grupo.rotation.y += inercia;
    pedir();
  };
  const suelta = (e: PointerEvent) => {
    if (lleva) {
      lleva = false;
      return esta.alSoltar?.();
    }
    arrastra = false;
    lienzo.style.cursor = "grab";
    if (e.type === "pointerup" && recorrido < 5) {
      esta.alElegir?.(...punto(e));
    }
    pedir();
  };
  // Si el dedo cae sobre un texto, la página no se tiene que mover con él.
  const tantea = (e: TouchEvent) => {
    if (e.cancelable && e.touches.length === 1 && esta.alAgarrar?.(...punto(e.touches[0]))) e.preventDefault();
  };
  lienzo.addEventListener("touchstart", tantea, { passive: false });
  lienzo.addEventListener("pointerdown", baja);
  lienzo.addEventListener("pointermove", mueve);
  lienzo.addEventListener("pointerup", suelta);
  lienzo.addEventListener("pointercancel", suelta);

  const seFue = (e: Event) => {
    e.preventDefault();
    alPerder?.();
  };
  lienzo.addEventListener("webglcontextlost", seFue);

  const esta: Escena = {
    grupo,
    renderer,
    nivel,
    pedir,
    encuadrar,
    acercar(z) {
      if (z) zona = z;
      metaCerca = z ? 1 : 0;
      ponerCamara();
      pedir();
    },
    foto(deAtras) {
      const antes = { giro: grupo.rotation.y, cerca };
      grupo.rotation.y = deAtras ? Math.PI : 0;
      cerca = 0;
      ponerCamara();
      renderer.render(escena, camara);
      const c = document.createElement("canvas");
      c.width = lienzo.width;
      c.height = lienzo.height;
      // En el mismo momento: después, el navegador borra lo dibujado.
      c.getContext("2d")!.drawImage(lienzo, 0, 0);
      grupo.rotation.y = antes.giro;
      cerca = antes.cerca;
      ponerCamara();
      pedir();
      return c;
    },
    girarA(angulo) {
      const vuelta = Math.PI * 2;
      const actual = grupo.rotation.y;
      let d = (angulo - actual) % vuelta;
      if (d > Math.PI) d -= vuelta;
      if (d < -Math.PI) d += vuelta;
      inercia = 0;
      meta = actual + d;
      pedir();
    },
    destruir() {
      cancelAnimationFrame(cuadro);
      lienzo.removeEventListener("webglcontextlost", seFue);
      ro.disconnect();
      vaciar(grupo);
      entorno.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      lienzo.remove();
    },
  };
  return esta;
}

/** Saca y libera todo lo que tiene un grupo. */
export function vaciar(g: THREE.Object3D) {
  g.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    if (!o.userData.compartida) o.geometry.dispose();
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      (m as THREE.MeshStandardMaterial).map?.dispose();
      m.dispose();
    }
  });
  g.clear();
}
