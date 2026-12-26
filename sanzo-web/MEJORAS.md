# sanzo-web — mejoras

Hoja de ruta de la web de clientes. La lee `/web` antes de tocar nada. Anotar acá cada idea nueva, cada decisión y cada cosa que Santi corrija.

**Norte (de los apuntes de Santi): FÁCIL y RÁPIDA desde el celu.**

## Datos fijos del producto

- El arnés es **color camel, uno solo**. No hay otras telas/colores de arnés.
- Nunca dibujar el producto: siempre fotos reales.

## Hecho

- 2026-12-26 · **Armado de la chapita en el celu, en su propia pantalla** (Renzo: "un sector más independiente, que se hagan todos los pasos y no se pueda scrollear para abajo"): "Armar el mío" abre el personalizador a pantalla completa (`useGuiado.ts`), con la página trabada atrás. Un paso por vez (Forma, Adelante, Atrás, Letra), la chapita en 3D siempre a la vista y un solo botón abajo con el precio. Con las tres se pasa sola a la siguiente. Al salir (cruz o "atrás" del celu) no se pierde lo armado. En la compu y en las demás piezas queda como estaba. Con el teclado abierto Safari deslizaba la pantalla (Renzo, en su iPhone): ahora la página queda fija, la pantalla se achica antes de que suba el teclado y el dedo solo mueve el recuadro de las opciones.
- 2026-12-26 · **El teléfono, siempre en Jost** (Renzo), en todas las piezas y adelante también: no cambia con la letra elegida (`lib/telefono.ts`; las fechas no cuentan). En el pedido viaja como "Letra Clásica, teléfono en Moderna" (`TEL_MODERNA` en lib/chapita.ts) y el búnker muestra "Teléfono Jost"; sin eso es un pedido de antes, con el teléfono en la letra elegida. Publicar web y búnker juntos.
- 2026-12-26 · **La letra de la chapita es solo la de adelante** (Renzo): el paso Letra muestra siempre el frente y atrás va en Jost. En el pedido viaja como "Letra Clásica adelante" (`SOLO_ADELANTE` en lib/chapita.ts); sin "adelante" es un pedido de antes, con la misma letra en los dos lados. El búnker lo lee así (`leerChapita`): publicar los dos juntos. "+ Texto" pasa a "+ Teléfono" en la chapita, salvo que ese lado no tenga ningún texto o ya tenga el teléfono.
- 2026-12-24 · **Mails al cliente** (Santi: "hacelos más lindos" y una cuenta para Grabados): foto, en qué paso está el pedido, la foto de cada cosa y botones. Textos en `data/mails.ts`, diseño en `lib/mailDiseno.ts`. Los pedidos que son solo de Grabados salen con su estilo y desde su Gmail (`GRABADOS_GMAIL_*` en Vercel; mientras no esté, desde el de Pets).
- 2026-12-26 · **Inicio de Grabados con fotos** (Renzo): "Grabados" bien grande como título (sin "Sanzo" ni "¿Qué querés grabar?"), "Combos" del mismo tamaño y sin "Armados para combinar" y, en lugar de la demo animada, todas las piezas de a dos, con una foto apaisada chica y el botón "Personalizar" (`fotoInicio` en data/grabados.ts, `public/grabados/inicio/`; el orden es el de `piezasGrabables`). Justo después van los combos: se sacaron de ahí la tarjeta grande de la chapita y "También grabamos", que queda solo adentro de cada pieza, como "Seguí viendo".
- 2026-12-26 · **"Personalizar": primero el video y después el armado, en todas las piezas** (Renzo): se ve "Así se arma" con esa pieza y "Armar el mío" abre, en el celu, la pantalla propia paso a paso que ya tenía la chapita (`useGuiado.ts`), ahora también para las demás y los combos ("Combo Ruta · 1 de 2"; la segunda pieza va derecho a armar). Al volver a las fotos quedan donde estaban.
- 2026-12-24 · **Instagram de cada marca** (Santi creó las cuentas): @sanzo_pets en Pets, @sanzo_grabados en Grabados y @sanzo_arg en el inicio y el resto (`lib/instagram.ts`). Los mails siguen con la de Pets, que es la que contesta.
- 2026-12-24 · **Chapita con QR** (Santi: "una opción que diga poner QR, ponen los datos y ya va grabado con eso"), publicado el 24:
  - En el personalizador, atrás se elige entre texto o imagen y un QR. El cliente deja su nombre, celular, dónde llevarlo y una nota; al agregar al carrito se guardan y la línea lleva el código (`Atrás: QR ABC2345`).
  - El QR lleva solo un link corto (`BASE_QR` en data/qr.ts, no cambiarlo nunca: queda grabado). Se abre `/Q/<código>`, una página suelta y liviana para llamar, escribir o mandar la ubicación. El dueño cambia los datos con un link que ve en /gracias y le llega por mail.
  - El búnker (v250) muestra el QR en el pedido y lo baja a escala para el láser.
  - La opción aparece sola cuando se corre `sanzo-hub/supabase/migrations/010_qr_chapitas.sql` (GET /api/qr pregunta si la tabla está). Antes, probar una grabada con un celu.
- 2026-12-24 · **Grabados desde el carrito, Mayorista y correcciones** (Santi), publicado el 24:
  - Todas las piezas de Grabados se compran desde el carrito (`lib/grabado.ts`): la línea guarda color o forma, qué va en cada lado y la letra; el servidor vuelve a calcular el precio. Viaja la imagen "Así queda" y las que subió el cliente. Una pieza sin precio sigue yendo por WhatsApp.
  - Sanzo Mayorista en el inicio, con su logo (cajas en la o). Abre WhatsApp; la página propia se hace después.
  - Opiniones de Grabados de a una, en letra grande y con la cara de quien escribió (`OpinionesGrandes.tsx`); la grilla de tarjetas no gustó.
  - La o del logo cambia siempre al pasar de una sección a otra, y la entrada aparece solo en la primera página de la visita. Los links internos van con `Link`, nunca `<a>`: recargan la página y cortan la animación.
  - El logo es siempre la imagen (`Logo.tsx`): en Vercel, preguntar si el archivo existe daba que no y salía escrito.
  - Chapitas a escala: el huesito mide 4,5 × 2 cm (Santi) y las demás se calcularon con las fotos reales, que tienen todas la misma argolla (`medida` en data/grabados.ts). La medida se ve en cada forma.
  - Reflejo en todas las chapitas del 3D, que corre al girarlas; grabado gris acero en las piezas claras; el botón de WhatsApp no tapa el personalizador; en el carrito cada chapita se ve con su grabado.
  - Facebook en el pie de página.
  - Tablet: menú de tres rayas hasta 1024px (el texto chocaba con el logo).
- 2026-12-23 · **Repaso general de la web** (Santi: "seguí con todo lo que falta"), publicado el 24:
  - Página de error propia en español (`app/not-found.tsx`, texto en `noEncontrada` de data/inicio.ts); antes salía la de fábrica, en inglés.
  - Título, descripción y foto al compartir de cada página (`lib/metadatos.ts`, fotos en `public/compartir/`), más `sitemap` y `robots`. Una página nueva para clientes usa `metadatos()` y se suma a `app/sitemap.ts`.
  - Combos en la compu: tres enteros a la vez, nítidos y con el botón activo (antes uno solo, corrido a la derecha y los demás borrosos). En el celu queda igual.
  - Personalizador de Grabados: al tocar Adelante o Atrás la vista se acerca a lo que se graba (`acercar` en lib/escena3d.ts); sobre lo pintado, el grabado es más claro y con más trazo. El vaso arranca con dos textos, como en la foto (`abajo` en el ejemplo).
  - Las páginas ya no saltan al cargar: el cartel de arriba (transferencia) viene puesto desde el servidor y los títulos cortos van en un renglón. `/grabados?pieza=…` abre directo en la pieza.
  - Huesito con imagen y texto: la imagen a la izquierda y el texto a la derecha (`alLado` en lib/piezas3d.ts).
  - Personalizador de Pets: debajo de la vista dice en cuántas piezas va de las que tildó (antes decía 4 siempre) y el grabado en cuerina negra tiene el filo más marcado para que se lea.
  - Una imagen sin nada para grabar (en blanco) avisa en vez de sumar un elemento vacío. Con un combo ya en 10 unidades, las piezas que se suman quedan sueltas.
  - Checkout, pueblo sin sucursal del Correo: si tampoco aparecía la dirección en el mapa, no se veía ninguna sucursal y no se podía comprar. Ahora muestra las del código postal más parecido, sin decir la distancia (`centroPorCpCercano`).
  - Checkout con mala señal: si no cargan las sucursales, lo dice y deja probar de nuevo (antes quedaba en "Buscando sucursales…"), y los errores de conexión salen en español (`lib/errores.ts`).
  - Fotos nuevas del Combo Identidad (el collar real y una sola placa, sin Juan) y de las tres chapitas en la sábana, con acero cepillado, sombra corta y la placa del mismo largo que el huesito.
  - Portada: foto de Grabados pensada para cada formato (`public/inicio/grabados-puerta*.jpg`), sin texto encima de las chapitas.
  - El cliente ya no ve "Tamaño 120 %" (`opcionParaVer`); en el pedido del Hub sigue estando.
  - Textos secundarios un poco más oscuros, para que se lean al sol.
- 2026-12-22 · **Inicio nuevo, más parecido a miradaselementales.com** (Renzo, en la rama sin publicar): "Nuestros productos" con título más grande, sectores Mascotas (foto del kit) · Grabados · Gorras en recuadros apaisados (la foto entera al medio con la misma desenfocada de fondo, porque las fotos son verticales), título, una línea y botón "Ver más" relleno marrón. Abajo de todo "¡No te lo pierdas!" (todavía no guarda mails, avisa "muy pronto"). Arriba a la derecha "Registrate" → `/registrate`, que avisa que las cuentas llegan pronto. La foto corrediza del arnés (perro con la cabeza cortada) pasó a ser la del kit. Fotos del principio: recuadro horizontal grande con la foto entera y costados desenfocados, flechitas para pasar (sin puntitos); en la compu el texto va en un recuadro sobre el costado izquierdo, en el celu debajo.
- 2026-12-21 · **Nuevo inicio de Sanzo general, en rama sin publicar** (Renzo, ref. miradaselementales.com): menú Inicio · Mascotas · Grabados · Promos · Nosotros (`data/inicio.ts`). El inicio es fotos corredizas (grabados, gorra, arnés), "Nuestros productos" por sector (Arneses, Grabados, Gorras) con su "Ver más"; las fotos se ven enteras, y Clientes abajo (en vez del "Seguinos en Instagram" de la referencia). Lo que era el inicio pasó entero a `/mascotas`; `/kit` y `/combos` (anuncios) ahora llevan ahí. `/grabados`: chapita + Combo Manada. `/promos`: promos activas + combos. `/nosotros`: texto BORRADOR, revisar con Santi. Las vistas previas de Vercel no se pausan (`data/pausa.ts`). Pendiente: entrar/registrate y buscador.
- 2026-11-29 · **Transferencia en la barra de arriba** (Santi): el cartel corredizo suma "3% de descuento pagando por transferencia" (`transferencia.cartel`) junto al Black Friday; cuando termina el Black Friday queda solo ese.
- 2026-11-29 · **"Kit Completo"** (Santi): el kit pasa a llamarse "Kit Completo" en vez de "Kit Paseo Sanzo" (`kit.nombre`). Los pedidos viejos guardan el nombre de entonces; el búnker los reconoce por el id, no por el nombre.
- 2026-11-29 · **Cotizador de envío más claro** (Santi, refs Tiendanube y Shopify): en el carrito, "¿Cómo lo querés recibir?" con código postal + **Calcular** (la provincia quedó detrás de "No sé mi código postal"); ya calculado se resume en "Envío a CP 1425 · AMBA — Cambiar". Debajo, una sola lista con circulitos: a domicilio, sucursal del Correo y retiro gratis en CABA (elegible sin CP; al elegirlo aparecen los dos puntos y los horarios). Textos en `envioInfo.opciones` / `retiro.bajada`.
- 2026-11-29 · **Medio de pago primero** en el checkout (Santi): "Elegí tu medio de pago" va arriba de "Tus datos"; el resto en el mismo orden. Los montos aparecen cuando el envío ya está calculado.
- 2026-11-29 · **Combo Sol en el carrito** (Santi): gorra + piluso sueltos se juntan en una línea "Combo Sol" con ~~$23.998~~ $21.999 también si van en talles distintos (opción "Gorra Océano talle M · Piluso Granate talle S"). La miniatura es una foto de las dos piezas en los colores elegidos (`fotosColores`, 4 fotos hechas con Nano Banana desde `pana-cuatro.jpg`). Gorra/piluso sueltos muestran la foto de su color (antes salía siempre la beige/granate).
- 2026-11-29 · **"¿Qué talle le va?"** (nota roja "Upgrade WEB" del hub): en la guía de talles del kit y en la ficha del arnés, razas comunes agrupadas por talle (S chiquitos / M medianos) con un perrito dibujado, barra de contorno de pecho con la zona donde entran los dos, y quiénes todavía no tienen talle. Datos en `guiaTalles.porRaza`. Orientativo.
- 2026-11-23 · **Pedidos sin pagar** (Santi): el checkout guarda los datos del cliente en su navegador (`sanzo-datos-checkout`, sin las notas) y los completa solos si vuelve. Si vuelve de Mercado Pago sin pagar (carrito vacío), ve "Tu pedido SZ-… quedó guardado" + **Terminar de pagar** con el mismo link de MP (hasta 7 días; se apaga al volver aprobado). El link de pago se guarda en el pedido del Hub (`linkPago`) y el búnker muestra en "Esperando pago" / "Pago rechazado" un recuadro verde de WhatsApp con el mensaje ya escrito con su nombre y el link.
- 2026-10-16 · **Adelanto "Ponele su etiqueta"** (`SeccionEtiqueta`, datos en `etiqueta` de `data/products.ts`): boceto "muy pronto", sin compra, para acordarnos de hacerlo.
- 2026-10-16 · **"¿Por qué nuestro arnés?"** con lugar para video vertical + 3 razones (`porQue`).
- 2026-10-16 · **Reseñas / videos de clientes** (`resenas`): la sección aparece sola cuando se carga la primera. Solo reseñas reales.
- 2026-10-16 · **Franja de confianza** editable (`confianza`): cambio de talle, envío gratis desde $X, cuotas sin interés (aparece solo si se carga el número).
- 2026-10-16 · **Envío gratis desde un monto** (`data/envios.ts` → `envioInfo.gratisDesde`), con aviso "te faltan $X" en el carrito.
- 2026-10-16 · Sacadas de la página las tarjetas de zonas de envío (Santi: "sacalo"). El carrito sigue calculando por zona.
- 2026-10-16 · Sacado el sello giratorio de "envío gratis" (a Santi no le gustó). Los precios vacíos ya no muestran "Precio próximamente".
- 2026-10-16 · **Promos del carrito "llevá más, pagá menos"** (`promos` en `data/products.ts`, lógica en `lib/promos.ts`): el carrito sugiere la pieza que falta ("Sumalo y ahorrás $X" / "te lo regalamos") y aplica el ahorro solo; aparece en carrito, checkout y mail. Promos de ejemplo: correa + moño, collar + bandana (ahorro) y arnés + correa → poo bag de regalo. Se prenden cuando tengan precio.
- 2026-10-16 · **Look premium**: fotos reales de IG en hero, kit (galería deslizable con puntitos), combos y productos; cinta que corre bajo el hero; galería oscura "Salen con sanzo"; zoom lento en el hero; foto en "¿Por qué nuestro arnés?" (el video de fábrica se sacó por no ser premium).
- 2026-10-16 · **Seguridad**: "+150 clientes satisfechos" con contador animado (`clientes`), garantía por un año (franja, cinta y FAQ). La franja de confianza subió justo después del kit.

- 2026-10-16 · **Movimiento tipo iPhone**: aparición con desenfoque, títulos que suben palabra por palabra (`Palabras`), fotos que se destapan como telón, portada con parallax al scrollear, galería tipo cover-flow (`CarruselVivo`), botones que se hunden al tocarlos, fotos que aparecen con fundido al cargar (y placeholder si fallan). Todo se apaga con "reducir movimiento".
- 2026-10-16 · "+150 clientes satisfechos · y sumando" con puntito que late.
- 2026-10-16 · Sacados "primera tanda limitada" y el contador de kits (Santi: nada de tanda limitada ni contadores).
- 2026-10-16 · **Botón flotante de WhatsApp** (`BotonWhatsapp`, datos en `sitio.whatsapp`): aparece al pasar la portada, abre una tarjeta con preguntas rápidas que llegan escritas al chat. **Falta el número** → `sitio.whatsapp.numero`; vacío no se muestra.

## Falta confirmar

- [x] Que +150 clientes y la garantía de un año sean reales (Santi, 2026-10-19: son reales).
- [x] Número de WhatsApp de Sanzo: +54 9 11 5969-4816 (cargado).
- [x] Redes: @sanzo_pets en Instagram, TikTok y X (cargadas).
- [ ] Precios: subir los individuales y cargar los combos y los montos de cada promo.

## Próximo grande: personalizador de etiqueta (cuando llegue el arnés)

Lo que definió Santi (2026-10-16):
- Es una **etiqueta** que se agrega al producto. Por ahora de cuerina (no decirlo en la web: regla de no hablar de material), pegada o cosida; más adelante quizás bordado.
- Se puede poner en **cualquier producto menos el moño**.
- **Dos modos:**
  - a. **Prediseñado**: lugares prefijados (para que no sobrepiense) y 3 formas, ej. rectángulo, huesito… (confirmar la tercera).
  - b. **Libertad total**: sube la imagen que quiera (ej. la cara de Messi), elige tamaño y lugar. A más grande, más caro.
- **Vista previa** de cómo queda, fácil desde el celu, sobre **fotos reales** del producto.
- Falta: precios de cada modo/tamaño, lugares prefijados por producto, cómo nos manda la imagen en buena calidad.

## Arnés 360° (real)

- 2026-10-16 · Sección "Miralo de todos lados" (`Seccion360`, datos en `vista360`): frente/espalda en 3D que se gira con el dedo, botones Frente/Espalda/Girar, balanceo suave. Fotos: `public/productos/360/` (de items-sin-logo). Cuando estén las fotos de la vuelta completa, cargarlas en `vista360.cuadros` y pasa a 360° real cuadro por cuadro.

- Con fotos del arnés real: base giratoria + celu en trípode, misma luz y distancia, 24-36 fotos dando la vuelta (o un video lento de una vuelta y se sacan los cuadros).
- En la web: visor que cambia de foto al deslizar el dedo. Falta: las fotos (el arnés todavía no llegó).

## Falta cargar (datos, no código)

- [ ] Video lindo del arnés (no el de fábrica) → `public/videos/` y `porQue.video`.
- [ ] Monto de envío gratis → `envioInfo.gratisDesde`.
- [ ] Cuotas sin interés: activarlas en la configuración de Mercado Pago (opción de ofrecer cuotas sin interés; el costo lo absorbemos nosotros, revisar cuánto cobra) y después poner `confianza.cuotasSinInteres`.
- [ ] Links de Instagram/TikTok y mail → `sitio.redes`, `sitio.email`.

## Ideas pendientes / a decidir

- [ ] **Chapitas personalizadas** (producto nuevo): meterlas en algún combo, ej. con el collar.
- [ ] **Combos "más ítems, más barato"**: choca con la regla de no mostrar descuentos. Se puede resolver con precios de combo ya bajos sin mostrar el "ahorro". Decidir con Renzo.
- [ ] **Certificaciones / garantías**: no hay certificaciones reales todavía. No inventar.
- [ ] Santi dijo que "la letra se nota IA" — falta aclarar si son los textos o la tipografía.
- [ ] Mercado Pago Checkout Pro para cobrar cualquier carrito (ver `TODO` en `app/api/pedido/route.ts`).

## 2026-10-16 (tarde) · Correcciones de Santi

- Footer: redes solo con el logo; WhatsApp con logo y número.
- Talles del arnés (y kit / Combo Aventura): solo S y M (`TALLES_ARNES`).
- **Precios PROVISORIOS** (puestos por Claude para que funcione "Agregar"; Santi dijo "después los ajustamos"):
  kit $67.000 (Renzo) · arnés $29.000 · correa $16.000 · collar $14.000 · moño $8.000 · bandana $9.000 · poo bag $8.000 · gorra/piluso $15.000 ·
  Combo Paseo $33.000 · Combo Estilo $27.000 · Combo Aventura $39.000 · promos: correa+moño −$2.000, collar+bandana −$2.000, arnés+collar → poo bag de regalo.
  Los sueltos suman $84.000 a propósito: el kit ($67.000) y los combos convienen más.
- Clientes: "+150 y sumando" + carrusel vertical tipo reels para **videos de clientes usándolos** (`clientes.videos`). Hoy muestra fotos de IG; cuando haya videos, se cargan ahí y se reproducen solos.
- Fotos que van cambiando solas (portada, combos y productos), con fundido y solo a fotos ya cargadas.
- Productos: **solo fotos del producto, sin perros** (`public/productos/solo/`). Correa: recortes de la foto real del kit (falta una foto linda de la correa sola).
- PC: portada partida (texto a la izquierda, foto a la derecha), clientes en fila de 6, combos más angostos, tarjetas que se levantan al pasar el mouse.
- Más vida: header que se esconde al bajar y vuelve al subir, bolsa que salta al agregar, subrayado animado en el menú, tira de fotos "Salen con sanzo" que se mueve sola, piezas del kit que aparecen una por una.

### Falta
- [x] Precios reales (regla de combos, terminados en 999).
- [x] Legales: botón de arrepentimiento (/arrepentimiento, con código de trámite y mail) y link a Defensa del Consumidor en el footer (2026-10-16).
- [ ] Videos de clientes → `clientes.videos[].video`.
- [ ] Foto linda de la correa sola (estilo "artículo").

## 2026-10-16 · Precios con la regla de combos (Santi)

- Base = precios de venta del Sanzo Hub (Productos): arnés 15.000, correa 10.000, collar 8.500, moño 7.500, bandana 8.500, portabolsa 8.500, gorra/piluso 11.000.
- **Combos = suma de la base**: Paseo 27.000 · Estilo 24.500 · Aventura 25.000.
- **Sueltos = base +25%** (redondeado a $500): arnés 19.000 · correa 12.500 · collar 10.500 · moño 9.500 · bandana 10.500 · poo bag 10.500. Gorra y piluso quedan a 11.000 (no entran en combos).
- Promos del carrito = lo que se ahorra frente a la base: correa+moño −4.500 · collar+bandana −4.000 · arnés+collar+poo bag −8.000.
- [x] Kit $59.999 (Santi). Todos los precios terminan en 999: kit 59.999 · combos 26.999 / 24.499 / 24.999 · sueltos 18.999 / 12.499 / 10.499 / 9.499 / 10.499 / 10.499 · gorra y piluso 10.999. Promos: −4.499 / −3.999 / −7.998 (dejan el par en la base del Hub −1).
- [ ] Actualizar en el Hub el precio de los sueltos si se publican estos (hoy el Hub tiene la base).

## 2026-10-16 · Colores y talles
- Arreglado: el botón flotante de WhatsApp tapaba los clics abajo a la derecha (por eso no andaba "Jade" ni otros botones de esa zona).
- Botones de color con muestra del color (`opcion.colores`) y la foto de la tarjeta pasa al color elegido (`opcion.fotos`). Gorra: beige/celeste. Piluso: granate/jade.
- Todo lo que tiene talle (arnés, collar, kit, combos) solo en S y M. Guía de talles con S y M (faltan las medidas).

## 2026-10-17 · Reformulación de la home (pedido de Santi: "parece de baja calidad")

- **Orden nuevo**: portada → cinta → **kit completo → combos → individuales** → clientes → ¿por qué sanzo? → reseñas → preguntas.
- **Chips fijos "Kit completo · Combos · Individuales"** (`NavTienda`, datos en `sitio.secciones`): quedan arriba mientras recorrés la tienda, marcan dónde estás con una píldora que se desliza y llevan a cada sección con un toque. "Productos" pasó a llamarse **Individuales** (también en el menú).
- **"Incluye 6 piezas"**: sacadas las fotos con logo; ahora muestra el artículo solo (`miniatura` de cada individual, fotos de `items-sin-logo` en `public/productos/piezas/`). **Son provisorias**: reemplazar por las fotos definitivas en `miniatura`.
- **360° adentro de Personalizar**: ya no es sección aparte. En el editor hay un control "Su diseño | 360°" (`Visor360`, datos en `vista360`). Se borró `Seccion360`.
- **Clientes**: tira de 15 fotos (clientes + las de la galería y la portada) que corre sola de izquierda a derecha, sin fin; se frena al tocarla. La galería oscura "Salen con sanzo" se sacó (sus fotos pasaron acá).
- **"¿Por qué nuestro arnés?" → "¿Por qué sanzo?"** en grilla tipo bento (`porQue`): foto grande con frase, "Todo combina" destacada en oscuro y tarjetas de garantía, cambio de talle, envíos, "se pone en segundos". Envío gratis y cuotas se suman solas cuando se carguen. Absorbe la franja de confianza (se borró `FranjaValor`). Se sacó "Cuatro talles" (era falso: solo S y M).
- **Bug arreglado**: el carrusel de combos ensanchaba toda la página en el celu (se veía achicada/desprolija). Ahora mide 390 px justos.
- Ideas de namethatui usadas: chips con scrollspy, control segmentado, marquee, bento grid.

### Falta
- [ ] Fotos definitivas de cada pieza → `miniatura` en `data/products.ts`.
- [ ] Videos de clientes → `clientes.videos[].video`.
- [ ] Ideas para seguir subiendo calidad (a decidir): título de la portada con palabra que rota, ficha de producto en hoja deslizable (sheet) al tocar una tarjeta, tipografía de títulos menos "IA".

## 2026-10-17 (tarde) · Kit, personalización para todo y zoom

- **Kit: ahorro en una línea discreta** debajo del precio: "Por separado ~~$72.494~~ · ahorrás $12.495". Se calcula solo con los precios reales de las piezas sueltas (Santi pidió "100 mil y pico", pero la suma real es $72.494; poner un precio de referencia inventado es publicidad engañosa). Primero hice una etiqueta marrón "Ahorrás" y a Santi no le gustó: muy llamativa.
- **Kit "Más vendido"**: cartelito sobre la foto (`kit.etiqueta`; sirve para cualquier producto).
- **Ícono de "Se pone en segundos"**: huellas → cronómetro (`IconoReloj`).
- **Personalizar todo menos el moño**: el botón aparece en cada producto con alguna pieza personalizable (arnés, correa, collar, bandana, poo bag, gorra, piluso, kit y combos). En kits/combos el parche va en todas sus piezas y en la vista hay pestañas por pieza (+ 360° si está el arnés).
  - Vista previa de cada pieza: foto del artículo sin logo con el parche elegido encima y el nombre (`personalizacion.piezas`: posición, tamaño y giro del parche). El arnés sigue con sus fotos reales. **Gorra, piluso y poo bag: posición estimada, revisar.**
  - **Material del parche** (`personalizacion.materiales`): Cuerina (elegible) y Bordado ("Muy pronto"). Cada uno puede sumar precio.
  - **Precio**: `precioExtra` se cobra por cada pieza personalizada (un kit con 5 piezas suma 5 veces) + el extra del material. **PENDIENTE: poner los montos** (hoy 0, no se muestra).
  - El material va en el carrito, checkout, mail y Mercado Pago (texto de la personalización).
- **Zoom en las fotos** (`ConZoom`): ícono de lupa en kit, combos e individuales; al tocar se abre a pantalla completa con todas las fotos; tocás y se acerca donde tocaste, movés el dedo para recorrerla, otro toque la aleja.

### Falta
- [ ] Montos de personalización (`precioExtra`, y por material).
- [ ] Revisar/ajustar la posición del parche en gorra, piluso y poo bag (`personalizacion.piezas`).
- [ ] **Pros de cada ítem** (pedido de Santi): 2-3 líneas simples por producto (calidad, material, detalle útil). Cargarlas en `data/products.ts` y mostrarlas en la tarjeta. Solo cosas reales del producto.
- [ ] Confirmar que "Más vendido" sea real.
- 2026-10-17 · Editor de Personalizar más grande en PC: dos columnas (vista grande a la izquierda, formulario a la derecha). Las fotos de las piezas llenan todo el recuadro (sin rectángulo gris).
- [ ] Santi va a pasar las fotos buenas para la vista previa de cada pieza: cargarlas en `personalizacion.piezas` y ajustar posición/tamaño del parche. Por ahora la función queda andando con fotos provisorias.

## 2026-10-17 (noche) · Tamaño del parche e imagen propia con grabado láser

- **Bug del scroll arreglado** (Santi confirmó): el servidor local se caía generando fotos de 3840 px (sobre todo las del zoom). Ahora `deviceSizes` llega a 1920, las fotos del zoom se cargan recién al abrirlo, los chips fijos no usan desenfoque y la tira de clientes se pausa fuera de pantalla.
- **Editor de Personalizar en dos columnas desde 640 px** (antes desde 768 y en pantallas medianas se veía chico).
- **Tamaño del parche** (`personalizacion.tamanos`): Chico / Mediano / Grande. Grande = el espacio máximo de cada pieza (`piezas[x].parche`). Cada tamaño puede sumar precio (PENDIENTE: montos, a más grande más caro).
- **"¿Qué grabamos?" → Su nombre | Tu imagen**: sube cualquier imagen y la vista previa la muestra como quedaría grabada con láser (escala de grises con niveles automáticos, lo oscuro quemado en marrón y lo claro transparente; `lib/laser.ts`). Aviso: "Después del pedido nos mandás la imagen original por WhatsApp" (`avisoImagen`). La vista previa queda en el carrito del navegador; al pedido llega "Imagen propia" (sin la imagen). PENDIENTE: `precioImagen`.
- Todas las piezas (también el arnés) usan ahora el mismo sistema de vista previa (`Vista.tsx`). Se borró `VistaArnes` y los datos de las fotos del arnés con cada parche (las fotos siguen en `public/productos/arnes/` por si se vuelven a usar).

### Falta
- [ ] Precios: `precioImagen` y `tamanos[].precioExtra`.
- [ ] Cuando entre un pedido con "Imagen propia", pedirle la imagen por WhatsApp. Más adelante: subirla directo en el checkout (necesita guardar archivos, ej. Supabase Storage).
- [ ] Fotos buenas de cada pieza para la vista previa (Santi las pasa).

## 2026-10-18 · Portada con la frase sobre la foto y Combo Sol

- **Portada**: "Sacalo — como se merece" pasó arriba de la foto, en crema, abajo a la izquierda, con una sombra suave para que se lea; "Ver el kit" debajo de la frase. La página arranca directo con la foto. En PC la foto es apaisada (16/7) para que la frase entre en la primera pantalla. Santi eligió este formato después de ver 4 opciones sobre la web real (centrada, en una fila, sobre la foto, grande).
- **Combo Sol** (`combo-sol`): gorra + piluso a $21.999 (regla de combos: base del Hub 11.000 + 11.000, terminado en 999). Se elige la combinación de colores (Beige/Océano + Granate/Jade).

### Falta
- [ ] Fotos propias del Combo Sol (hoy usa las de la gorra y el piluso sueltos).
- 2026-10-18 · Gorra y piluso sueltos subieron a $11.999 (Santi).
- 2026-10-18 · **Combos: fotos pieza por pieza y un color por pieza** (Santi: no le gustaban las 4 opciones "Beige + Granate…" escalonadas).
  - La foto de cada combo ahora se desliza con el dedo, una pieza por foto, con el nombre abajo ("Gorra · Océano") y "1 / 3" arriba (`GaleriaPiezas`). Al entrar en pantalla hace un amague corto para que se note que se desliza.
  - Si una pieza del combo tiene colores (gorra, piluso), aparece un renglón por pieza para elegirlo. Al elegir, la foto se desliza sola a esa pieza y cambia al color con un fundido.
  - Al carrito, checkout, mail y Mercado Pago llega "Gorra Océano · Piluso Jade" (`lib/combos.ts`).
  - **Fotos de cada combo**: hoy usa las fotos de las piezas sueltas. Para poner las correctas: `fotosPiezas` en el combo, con clave "pieza" o "pieza:Color" (ej. `"gorra:Beige": "/productos/combo-sol/gorra-beige.jpg"`).
  - Las fotos propias de los combos (`imagenes`, las de perros) ya no se ven en la tarjeta; siguen en el carrito.

### Falta
- [ ] Fotos correctas de cada pieza en cada combo → `fotosPiezas`.

## 2026-10-19 · Repaso en el celu

- [x] Santi confirmó que son reales: "+150 clientes", "Garantía por un año" y "Más vendido".
- [x] **Combos sin hueco**: el recuadro toma el alto del combo que se ve (antes todos medían como el Combo Sol, con sus renglones de color) y cambia de alto con una transición suave.
- Barra fija del kit abajo (foto, precio, talle y "Comprar"): se hizo y **se sacó** (Santi: "no me gusta"). No volver a proponer una barra fija de compra.
- [x] **Ficha en hoja que sube** (`FichaProducto`): tocando la foto o el nombre de un individual sube una hoja con fotos grandes que se deslizan (tocás una → zoom), descripción, pros y para agregar. Se cierra con la X, tocando afuera o arrastrándola para abajo. Al agregar, se va y se abre el carrito. El ícono de la tarjeta pasó de lupa a "+".
- [x] **WhatsApp**: se esconde sobre el footer, ya no tapa los legales (`lib/flotantes.ts`).
- [ ] **Pros de cada ítem** → `pros: ["...", "..."]` en cada individual de `data/products.ts`. Ya se ven en la ficha apenas se cargan. Solo cosas reales.
- [ ] Individuales: fondos de foto mezclados (arnés estudio blanco, correa foto real). Falta foto "artículo" de cada uno.

## 2026-10-19 · Carrito: combos que se arman solos y personalizar cada ítem

- **Las promos sueltas viejas se sacaron** (correa + moño, collar + bandana, arnés + collar + poo bag). Ahora el carrito trabaja con los **combos reales y el kit** (`lib/promos.ts`, textos en `carritoCombos` de `data/products.ts`).
- **Recomienda**: si agregás un individual, aparece "Armá el Combo X · Ahorrás $Y" con las piezas (las que tenés marcadas, las que faltan apagadas), "1 / 3", una barrita que se llena y "Sumar" en cada pieza que falta (elige talle o color ahí mismo). Hasta 2 combos, primero los que menos piezas les faltan. El kit solo se sugiere si le faltan 1 o 2.
- **Arma el combo**: con todas las piezas, aparece "✓ Armaste el Combo X · Ahorrás $Y", cada pieza lleva la etiqueta del combo y en los totales se descuenta. Ahorro = suma de las piezas sueltas − precio del combo (sale solo de los precios: Paseo $6.498, Estilo $5.998, Aventura $6.499, Sol $1.999, kit $12.495). Pagás lo mismo que comprando el combo.
- **Kit armado con piezas sueltas = envío gratis**, igual que el kit.
- El mail del pedido dice "Armó el Combo X: − $Y".
- **Personalizar en cada ítem del carrito**: "+ Personalizar" en cada línea personalizable (abre el mismo editor). Ya personalizado muestra el detalle con Editar / Quitar. Si queda igual a otra línea, se juntan.
- [ ] Ojo: con sugerencias, la parte de los ítems del carrito queda chica en el celu (el selector de envío y los totales ocupan mucho abajo). Se podría compactar.

## 2026-10-19 (tarde) · El combo reemplaza a las piezas (corrección de Santi)

- Santi: "si ponés las piezas y armás el combo, que en el carrito solo esté el combo". Antes quedaban las piezas sueltas con un descuento; **ahora se reemplazan por una sola línea del combo** (`armarCombos` en `lib/carrito.ts`, corre en `CarritoProvider` cada vez que cambia el carrito). Arriba aparece unos segundos "✓ Armaste el Combo X · Ahorrás $Y".
- **Combo → combo más grande**: si tenés un combo y sumás lo que le falta para uno más grande, pasa a ese (ej. Combo Aventura + collar, moño, bandana y poo bag → Kit completo; Aventura + Estilo + poo bag → Kit). El carrito lo sugiere: "Pasá tu Combo Aventura al Kit completo" / "Pasá tus combos al Kit completo", con las piezas que faltan.
- Talle y colores salen de lo que se junta. Si los talles no coinciden (ej. arnés M y collar S) o las personalizaciones son distintas, no fuerza ese combo: arma el que se pueda, y si no queda ninguno, quedan sueltas con el descuento igual.
- Las fotitos de las piezas en la sugerencia se achican para que entren las 6 del kit.

## 2026-10-20 · Oferta de chapita personalizada (Renzo)

- Al tocar "Comprar el kit" o "Agregar" aparece un cartel (`OfertaChapita`, datos en `ofertaChapita` y `chapita` de `data/products.ts`): "¿Le sumamos su chapita?" con la imagen de las 3 chapitas, **$6.000** y "$8.000" tachado, "Solo sumándola a tu compra".
- Tipos: **Huesito** (nombre), **Circular** (su cara: nos manda la foto por WhatsApp después del pedido; nombre opcional) y **Rectangular** (nombre + teléfono).
- El grabado viaja como la opción de la línea ("Huesito · KALA") y llega así al carrito, checkout, mail y Mercado Pago. El carrito la cobra $6.000 si va con otro producto; sola, $8.000 (`lib/carrito.ts`, `lib/chapita.ts`).
- Si ya tiene una chapita o dijo "No, gracias", no se vuelve a ofrecer en esa visita.
- La imagen (`public/productos/chapitas/oferta.jpg`) es un render armado por Claude (las chapitas todavía no tienen foto). La cara está hecha con una foto nuestra pasada a tramado tipo grabado láser.

### Falta
- [ ] Foto real de las chapitas cuando estén → reemplazar `oferta.jpg` (misma proporción 1200×620).

## 2026-10-23 · Medidas y guía de talles (oficiales del proveedor)

- Campos nuevos en cada producto: `medidas` (una fila por talle o una sola) y `guiaTalle` (data/products.ts). Se ven en la ficha que sube al tocar un individual, bajo "Medidas"; cada medida no se corta entre renglones.
- Cargadas: arnés S y M (cuello, pecho, tira de 2 cm, regulable) + guía para elegir talle; collar M; correa; bandana; moño; poo bag (portabolsas).
- Guía de talles del kit (`guiaTalles`): tabla con pecho y cuello del arnés S/M y la misma explicación. Columna "Contorno de pecho" → "Pecho".
- [ ] **Pendientes de medidas** (no inventar): gorra y piluso. (Collar S ya no se vende.)
- [ ] Revisar la descripción del arnés: dice "liviano" (no está en las medidas del proveedor).
- [ ] Combos y kit: la ficha no muestra las medidas de sus piezas (solo la guía de talles del kit).

## 2026-10-23 · Talles agotados

- **Talle L agotado** en todo lo que lleva talle (arnés, collar, kit y combos con talle): se ve apagado y tachado, no se puede tocar (`TALLES_AGOTADOS` y `opcion.agotados` en data/products.ts).
- **Collar S agotado** (Santi: "ya no quedan más"): el collar se compra solo en M; S y L apagados. Carritos viejos con collar S lo pierden solo.
- [ ] **Decidir**: kit, Combo Paseo y Combo Estilo en talle S llevan collar. ¿Qué collar va? (el M regula 33 a 51 cm, entra en el cuello del arnés S: 35 a 44 cm). Hoy se siguen vendiendo en S.
- [ ] Para volver a habilitar un talle: pasarlo de `agotados` a `valores`.

## 2026-10-23 · Combos en carrusel y poo bag con rollito

- **Combos en carrusel circular** (idea de Santi, con dibujo; después de Sol viene Paseo, nunca termina — 3 vueltas seguidas y salto invisible a la del medio): la tarjeta del medio enfocada y las de los costados asomando, más chicas, apagadas y desenfocadas, para que se note que hay más. Se desliza con el dedo, tocando una de los costados o con las solapas de Renzo (quedaron arriba, sincronizadas). Al entrar en pantalla hace un amague corto. Puntitos abajo. Las fotos de cada combo cambian solas (no se deslizan, para no pelear con el carrusel). Si no convence, se vuelve atrás.
- **Poo bag trae un rollito de bolsitas**: en la descripción del individual y, chiquito, "con rollito" debajo del poo bag en combos, ficha y en la lista de piezas del kit (`incluyeExtra` en data/products.ts).

## 2026-10-23 · Zoom más suave

- Santi: "el zoom está re trabado". Causa: con cada movimiento del dedo se re-dibujaba todo el visor y la foto perseguía al dedo con una animación de 0,5 s. Ahora (`FotoZoom` en ConZoom.tsx) el movimiento va directo al estilo: arrastre 1 a 1, **pellizco para acercar/alejar** (hasta 4x, centrado entre los dedos), tocar acerca donde tocaste (2,5x) y otro toque aleja, con animación suave solo en esos toques. El tope es la foto (no se ven las franjas vacías). Si el pellizco la deja casi en su tamaño, vuelve sola.
- Ojo: algunas fotos son chicas (ej. `arnes/1.jpg` mide 421 px de ancho): acercadas se ven blandas. Para un zoom nítido hacen falta fotos de 1500 px o más.
- Combo Estilo ya no dice "Más vendido" (Santi). Queda solo en el kit.

## 2026-10-23 · Detalles señalados en la foto (idea de Santi, referencia tipo ficha técnica)

- Al abrir la ficha de un individual, la primera foto muestra puntitos con líneas negras que se dibujan solas y una etiqueta corta (`Detalles.tsx`, datos en `detalles` de cada producto). No tapan el zoom.
- Cargado: **arnés** (tiras regulables, personalizable, hebillas de traba rápida), **collar** (hebilla, regula de 33 a 51 cm, argolla para la correa), **correa** (manija, 152 cm de largo · 2 cm de ancho), **poo bag** (rollito de bolsitas, mosquetón, cierre para recargar).
- Santi propuso frases como "anilla de alta durabilidad" y "material de neoprene": **no se pusieron** porque chocan con las reglas (material sin confirmar, nada de durabilidad). Si se confirma el material, se cambia el texto en `detalles`.
- [ ] Moño, bandana, gorra y piluso: falta ver bien en fotos cómo se enganchan antes de señalar algo.
- [ ] **360° "bien chupetón"** del arnés: sigue pendiente hasta tener las fotos reales dando la vuelta (24-36 fotos o un video lento).
- Decidido (Santi): **el kit talle S lleva collar S** (quedan para kits aunque el collar S suelto esté agotado). Falta confirmar si Combo Paseo y Combo Estilo en S también.

## 2026-10-23 · Carrito: cada combo debajo de su producto

- Santi: con gorra + poo bag las sugerencias quedaban todas al final. Ahora cada producto del carrito lleva debajo su combo a medio armar (gorra → "Armá el Combo Sol, te falta piluso"; poo bag → "Armá el Combo Paseo, te faltan correa y collar"). Una sugerencia por producto, sin repetir; ya no se cortan en 2.
- Las fotitos de las piezas en la sugerencia quedan (todavía faltan las fotos definitivas de los individuales).

## 2026-10-23 · Ahorro en cada combo y opciones pendientes

- **Cada combo muestra cuánto ahorrás** (Santi): "Ahorrás $Y" en recuadro fino marrón junto al precio y "Por separado ~~$X~~" debajo, igual que el kit, con los precios reales de las piezas (Paseo $6.498, Estilo $5.998, Aventura $6.499, Sol $1.999). Regla de CLAUDE.md actualizada.
- [ ] **Elegir** (Santi vio 3 opciones de cada una en el chat):
  - Cartel "Más vendido": A píldora clara / B texto sobre la foto / C arriba del nombre. (Hoy: píldora negra con estrella; no le gusta.)
  - Talle agotado: A raya en diagonal / B la palabra "agotado" adentro / C "L agotado" al lado. (Hoy: tachado; "no se entiende".)
  - Solapas de combos: A nombres con rayita que se desliza / B nombres abajo en lugar de los puntitos / C contador "1 / 4" al lado del título. (Hoy: píldoras; "no termina de quedar integrado".)
- [x] Combo Sol con talle (2026-10-23): gorra S ancho 16 cm / M 18 cm; piluso S 21 cm / M 23 cm; L agotado.
- 2026-10-23 · **Poo bag: "+ rollito" como etiqueta** (Santi: el texto "con rollito" debajo quedaba mal). Ahora es una etiquetita oscura sobre el círculo del poo bag, en combos, ficha y en la fila de piezas del kit; se sacó de la línea de texto del kit. La descripción del poo bag suelto sigue diciendo "con un rollito adentro".
- 2026-10-23 · **Hecho con las opciones recomendadas** (Santi: "no cambiaste nada"): "Más vendido" del kit pasó a la línea de arriba del nombre ("Más vendido · 6 piezas · envío gratis"), sin cartel sobre la foto; en tarjetas/combos, si llevan etiqueta, es una píldora clara sin estrella. Talle agotado: letra apagada, borde punteado y "agotado" chiquito adentro (sin tachado). Solapas de combos: texto con una rayita fina que crece debajo del elegido.
- 2026-10-23 · **Talle agotado como texto** (Santi: el cuadrito con "agotado" quedaba horrible): ahora solo están los talles que se pueden elegir y al lado un texto chico "L agotado" (o "S y L agotados" en el collar).
- 2026-10-23 · **Gorra y piluso con talle además del color** (`opcionTalle`): se elige color y talle, al carrito va "Beige · M" (se lee "Color Beige · Talle M"). Medidas: gorra S ancho 16 cm / M 18 cm; piluso S 21 cm / M 23 cm (Santi). L agotado.
- **Combo Sol con talle** (uno para las dos piezas) + color de cada una. Gorra + piluso del mismo talle sueltos en el carrito se juntan en el Combo Sol. El "Sumar" de la sugerencia pide color y después talle.
- Ojo: carritos viejos con gorra o piluso sin talle pierden esa línea (ya no es una opción válida).
- 2026-10-23 · **Talle agotado definitivo (opción 1 de Santi, de 6 diseños)**: el mismo cuadrito que S y M, más clarito (borde y letra apagados), sin poder tocarlo. Nada de tachado, palabra adentro ni texto al lado. También en el "Sumar" del carrito.
- 2026-10-23 · **"Más vendido" del kit: opción 4 de Santi** (de 6): píldora marrón llena con letra crema, sobre la foto abajo a la izquierda (`etiqueta` en `KitGaleria`). Sale de la línea de arriba del nombre.
- 2026-10-23 · **"Más vendido" holográfico** (opción B de Santi, arcoíris suave): degradé pastel que se mueve y un brillo que cruza cada pocos segundos (clase `.holografico` en globals.css). Quieto con "reducir movimiento". Es la única excepción a la paleta (anotado en CLAUDE.md).

## 2026-10-23 · Chapita: cartel + 4 formas con vista en vivo (Renzo)

- Reemplaza la oferta del 2026-10-20. Al tocar "Comprar el kit" o "Agregar" aparece primero **la pieza de la chapita** (`public/productos/chapitas/cartel.jpg`, ya trae título y $6.000) con un botón **Agregar** y "No, gracias". Recién al tocar Agregar se abre la personalización.
- **4 formas** con foto real: Huesito, Corazón, Circular y Placa (`ofertaChapita.tipos`, fotos en `public/productos/chapitas/`). Se graba **su nombre, tu teléfono o los dos** (al menos uno). Se sacó "con su cara".
- **Vista en vivo**: la foto de la forma elegida con el texto grabado encima (gris claro, como láser sobre acero), fija arriba mientras escribe; el texto se achica solo si es largo. Dónde va el texto en cada foto: `zona` de cada tipo (píxeles de la foto 541×722).
- La opción viaja como "Corazón · Coco · Tel. 11 2345 6789" (el teléfono marcado con "Tel."). Carrito y checkout muestran la foto de la forma elegida.
- Ojo: carritos viejos con la chapita del formato anterior pierden esa línea.
- 2026-10-24 · **Opción "Grabar la foto de tu perro"** (Renzo): casilla en la personalización de la chapita. Se puede sola o con nombre y/o teléfono. En la vista en vivo se ve una carita de ejemplo grabada (`public/productos/chapitas/perro-grabado.png`, sacada de la pieza del cartel). La opción viaja como "Circular · Con su foto · Coco". En `/gracias`, si el pedido la lleva, aparece "Falta un paso" con un botón que abre WhatsApp con el número de pedido ya escrito (`ofertaChapita.foto.mensajeWhatsapp`). Mismo precio que sin foto.

## 2026-10-24 · Combo Identidad: collar + chapita (Renzo)

- Combo nuevo `combo-identidad` (`data/products.ts`): collar + chapita personalizada, **$14.499** (regla de combos: collar base 8.500 + chapita 6.000, la de la oferta). Talles como el collar (hoy solo M). Foto: `public/productos/combo-identidad/1.jpg`.
- Al tocar Agregar (con el talle elegido) se abre **directo la personalización de la chapita** (sin el cartel; botón "Agregar al carrito" y "Cancelar"). El grabado va en la opción del combo: "M · Corazón · Coco · Tel. 11 2345 6789" (`normalizarOpcionComboChapita` en `lib/chapita.ts`). Si lleva foto, también aparece el botón de WhatsApp en `/gracias`.
- "Por separado" usa la chapita a $6.000 (lo que sale sumada a una compra): $16.499 → Ahorrás $2.000.
- No se arma solo en el carrito con collar + chapita sueltos (ya salen lo mismo) y, si el carrito ya lo tiene, no se ofrece otra chapita.
- La chapita tiene foto nueva para miniaturas: `public/productos/piezas/chapita.jpg` (las 4 formas, recorte de la foto del combo).
- En el Hub se carga como 2 ventas: collar y chapita.

## 2026-10-24 · Fotos de los individuales y rollito

- **Individuales (arnés, correa, collar, moño, bandana, poo bag)**: 1ª foto = la del artículo con el logo real (`solo/<pieza>/1.jpg`); se sacó la foto vieja sin logo. 2ª y 3ª = piezas de IG aprobadas ("sin texto"), más cerca o con perro: arnés salchicha + doodle; correa vereda + montaña; collar peludo (hebilla y etiqueta de cerca) + nieve; moño dachshund + café; bandana de cerca (p11) + perrito; poo bag madera (con el rollito asomando) + corgi. Gorra y piluso sin tocar.
- **Arnés**: el logo de la etiqueta se veía muy negro → pasado a marrón (solo esa zona de la foto).
- **Moño**: el color durazno pasado a camel/marrón como el moño real (solo el moño, sin tocar el fondo).
- **"+ rollito" con forma de rollito** (`components/Rollito.tsx`): una punta enrollada en espiral (gira lento; se apaga con "reducir movimiento") y el texto sobre la tira. Ahora sale también en la tarjeta del poo bag suelto y en su ficha (antes solo en kit y combos).
- [ ] Santi: confirmar si el marrón del moño y del logo quedó bien, y si la forma del rollito es lo que imaginaba.
- 2026-10-24 · **Moño rehecho** en ChatGPT (Sanzo Plus) desde cero, con la tela mate y el color del moño real (Santi: la corrección de color a mano quedaba fea). Reemplaza `solo/mono/1.jpg`.

## 2026-10-24 · Detalles de la ficha: más premium y editables a mano

- **Nuevo diseño** (`components/Detalles.tsx`): puntito con aro crema, línea fina diagonal + tramo recto que entra a la etiqueta, y tarjetita con **título + para qué sirve** (ej. "Traba rápida · Se pone en un segundo"). La etiqueta sale siempre del lado contrario al puntito: la línea nunca la cruza.
- **Puntos corregidos** sobre las fotos con logo real: arnés (Personalizable, Traba rápida), correa (Manija, 152 cm, Mosquetón), collar (Traba rápida, Regulable, Argolla — antes estaban sobre la tela), poo bag (Rollito en el dispensador, Mosquetón en el gancho, Cierre).
- **Editor a mano** (Santi lo pidió): con `npm run dev` abrir `localhost:3010/?editar`, abrir la ficha y: arrastrar el puntito o la etiqueta, "Texto" (o doble toque en la etiqueta) para cambiar título y línea, "+ Punto", "Borrar", "Barra ↓/↑" para mover la barra, "Guardar". Se escribe en `data/detalles.json` (`/api/detalles`, solo funciona en local). Después hay que commitear y pushear para que salga en la web.
- Los detalles se sacaron de `data/products.ts` (ahora viven en `data/detalles.json`).
- [ ] Moño, bandana, gorra y piluso siguen sin detalles (falta confirmar cómo se enganchan). Se pueden agregar con el editor.

## 2026-10-24 · Personalizador del parche, versión completa

Parche de cuerina recortado y grabado con láser, pegado (liso). Todo editable en `personalizacion` de `data/products.ts`.
- **Forma libre**: rectángulo, redondeado, cápsula, óvalo, círculo, hueso, corazón, escudo, banderín, **Su silueta** (recorta siguiendo el contorno de su imagen) y **Otra** (la describe con sus palabras). Dibujos en `lib/formas.ts`.
- **Colores de cuerina** (`colores`): tabaco envejecido (la referencia que pasó Santi), marrón chocolate, camel, blanco, negro. Cada uno con color del grabado y del canto quemado: **aproximados, ajustar con fotos de muestras reales**. Se suman más agregando una línea.
- **Medida libre en cm** (barras de ancho y alto; las formas fijas mantienen su proporción). Máximo por pieza en `piezas[x].cm` (**provisorio: medir cada pieza real**). En kits, si no entra en una pieza chica, ahí se achica solo y la vista lo avisa.
- **9 letras a elección** (`fuentes`, cargadas en `lib/fuentes.ts`): se muestra el nombre escrito con cada una.
- **Vista previa realista**: grano de la cuerina, veteado, brillo suave, canto quemado por el láser, sombra corta de pegado y el grabado apenas hundido. Resumen con el parche dibujado en el carrito.
- **Imagen del cliente**: al elegirla se ve grabada al instante y la original se sube en alta calidad a Supabase Storage (`/api/imagen`, bucket `sanzo-pedidos`). El link va con el pedido: mail ("Ver imagen para grabar") y **Hub → Pedidos web** (miniatura + descargar). Si no se pudo subir, el pedido dice "Falta la imagen: la manda por WhatsApp".
- **Precios provisorios de $100** (base, imagen propia y cada tramo de tamaño Chico/Mediano/Grande por cm²). Cambiarlos en `precioExtra`, `precioImagen` y `tamanos`.

### Falta
- [ ] **Correr `sanzo-hub/supabase/migrations/006_imagenes_pedidos.sql` en Supabase** (SQL Editor). Sin esto, la imagen no se sube y cae al aviso de WhatsApp.
- [ ] Precios reales (hoy $100).
- [ ] Medidas reales máximas de cada pieza (`piezas[x].cm`).
- [ ] Fotos de muestras grabadas para ajustar `grabado` y `borde` de cada color.
- [ ] Fotos de cada pieza sin la etiqueta clara de ejemplo (en el arnés se asoma detrás de parches chicos).

## 2026-10-24 (tarde) · Personalizador sobre las piezas reales, parche que se arrastra

- **Fotos reales sin fondo** como base de la vista (`public/productos/personalizar/*.webp`): arnés, correa, collar, poo bag y bandana, recortadas de las fotos con logo real (`solo/<pieza>/1.jpg`) y limpias de sombra. Se ven sobre lino con una sombra suave.
- **El parche se arrastra con el dedo** dentro de la tela de cada pieza: en el arnés, toda la pechera menos el logo y el ribete; en correa, collar y poo bag, a lo largo de la tela y sin herrajes ni logo. Las zonas están en `personalizar/zonas.json` (se arman solas a partir de la foto recortada). Mientras arrastra se ve suave por dónde puede ir; si no entra, se achica solo.
- **Vista cuadrada y más cerca** de cada pieza (en la correa, la manija; antes se veía chiquito y "re recortado").
- **Pasos nuevos**: 1 · ¿Qué grabamos? (Su nombre / **Tu imagen**, con la subida ahí mismo) → 2 · Forma → 3 · Color → 4 · Medida. "Material" se oculta mientras haya uno solo para elegir.
- **Ubicación en el Hub**: cada ítem personalizado muestra la foto de cada pieza con un punto rojo donde lo dejó el cliente.

### Falta
- [ ] Medir las piezas reales y ajustar `pxCm` y `cm` de cada una (hoy estimados).
- [ ] Gorra y piluso siguen con su foto vieja y sin zona (no están en ningún producto con arnés, así que hoy no se personalizan).
- [ ] La traba negra del collar quedó un poco comida en el recorte.
- 2026-10-24 · **Corrección de Santi: las piezas se personalizan estiradas.**
  - **Collar**: foto real estirada que pasó Santi (sin fondo, sin la mano, horizontal y derecho). El parche va solo en el tramo entre el logo y el pasador. La vista se adapta a piezas apaisadas (ocupa todo el ancho).
  - **Poo bag**: el parche va **solo en la cara opuesta al logo**. PROVISORIO: el dorso se armó espejando el frente y borrando el logo con la misma tela; cambiar por una foto real del dorso (`personalizar/poo-bag.webp`).
  - [ ] **Correa estirada**: falta la foto (estirada, sobre fondo liso, de arriba). Hoy sigue la enrollada.
  - Cómo se arman las fotos y zonas: fondo con `@imgly/background-removal-node` (modelo medium) + limpieza de sombra; zonas con el script de la sesión (tela sin ribete claro, logo ni herrajes, achicada 10 px, grilla de 6 px) → `personalizar/zonas.json`.
- 2026-10-24 (noche) · **Fotos nuevas de Santi** (cada pieza estirada y de frente sobre la manta rayada) → base del personalizador.
  - Arnés, correa entera, collar estirado, **dorso real** del poo bag y bandana colgando (punta abajo), sin fondo, sin halo en los bordes y con el logo derecho.
  - **Zona = todo lo marrón de frente** (sin ribete claro, logo ni herrajes negros), grilla de 3 px. Mientras arrastran se ve suave (imagen `<pieza>-zona.webp`, sin pixelado).
  - **Pieza entera, sin difuminado** que tape partes. El ancho de la vista sale de la proporción de cada pieza.
  - **Correa y collar: lupa "De cerca"** debajo de la pieza entera para mover el parche fino (también se arrastra ahí).
  - Escalas estimadas: correa 17,5 px/cm (tira de 2 cm), collar 25 px/cm (2,5 cm), arnés 32, poo bag 38, bandana 29. Ajustar con medidas reales.

## 2026-10-24 (noche) · Personalizador HD, fluido y por pasos (estilo Away)

- **Fotos de estudio HD** de las 5 piezas, hechas con el ChatGPT de Sanzo a partir de las fotos reales de Santi (aprobadas por Santi). Etiquetas: siempre el **parche real** (`sanzo\herramientas\colocar-parches\parche.png`) pegado encima, nunca el logo que dibuja la IA. Bandana: parche abajo, cerca de la punta. Poo bag: dorso (sin logo), cierre a la izquierda. Copias en `sanzo\salidas\personalizador\`.
- **Arrastre fluido**: el parche se dibuja una sola vez y se mueve como capa con transform (placa de video); React no redibuja nada mientras se arrastra. Fotos en HTML (no SVG) y precargadas al abrir el editor.
- **Pasos** (uno por pantalla, con barra de progreso): 1 Lugar → 2 Qué grabamos → 3 Forma y color → 4 Medida. "Atrás" / "Siguiente" y "Listo" al final. No deja pasar del 2 sin nombre o imagen.
- **Lugares fijos** por pieza (`piezas[x].lugares`), con un toque el parche viaja suave; "A mano" si lo arrastran:
  - Arnés: Bajo el logo · Abajo. Correa: Cerca de la manija · Al medio · Cerca del mosquetón. Collar: Junto al logo · Antes de la hebilla. Poo bag: Centro · Arriba. Bandana: Centro · Arriba.
- Escalas (`pxCm`) medidas con el ancho de las tiras (correa 2 cm, collar 2,5 cm) y la etiqueta del arnés: confirmar con medidas reales.
- 2026-10-25 · **Correcciones de Santi**:
  - **Kit/combos: diseño distinto por pieza** ("Mismo en todas" / "Uno por pieza"). Con "uno por pieza" cada pestaña tiene su propio parche y se puede dejar alguna **sin personalizar**. El precio suma solo las piezas personalizadas, cada una con su tamaño. En el pedido, el mail y el Hub sale el detalle por pieza ("Arnés: … / Collar: sin personalizar") y todas las imágenes a grabar con su pieza (`Personalizacion.piezas`).
  - **Pasos** (orden final de Santi): 1 Qué grabamos → 2 Forma y color → 3 Medida → 4 Lugar.
  - **A más grande, más caro**: tramos Chico +$100 · Mediano +$200 · Grande +$300 (PROVISORIOS), a la vista en el paso Medida con el actual marcado.
  - Zona en verde al arrastrar: probada y descartada por Santi (volvió al blanco suave).
  - **Correa y collar**: la vista de cerca va grande arriba (2:1) y se arrastra ahí; la pieza entera queda chica abajo para ubicarse.
  - Arnés: el lugar "Abajo" centrado a ojo en la parte ancha de abajo (608, 915; con 968 quedaba pegado al ribete).
- 2026-10-25 (tarde) · **Más correcciones de Santi**:
  - Formas nuevas: **Huellita** y **Estrella**.
  - Letra **"Tu letra"**: escriben el nombre con el dedo en un recuadro (`PadEscritura`) y se graba tal cual (viaja como imagen: vista previa + subida en alta calidad; en el pedido "Escrito a mano por el cliente" y la imagen con "letra a mano").
  - **"Su silueta"** ya no borra lo escrito: con nombre queda deshabilitada y avisa que es para "Tu imagen".
  - **Kit sin perder nada**: un diseño común + por pieza "Lleva parche" e "Igual al resto / Diseño propio". Pasar a "igual" no borra el diseño propio (queda guardado). Se sacó "Mismo en todas / Uno por pieza".
  - Paso **Lugar**: botones de cada pieza (ir una por una sin volver atrás) y **flechas** para mover fino además del dedo.
  - **Poo bag acostado**, con el cierre arriba (lugares Centro / Izquierda / Derecha).
  - "Tu imagen" con **ideas** (foto con tu perro, su carita, el escudo de tu club, su huellita, un dibujo de tus hijos, tu logo) → `personalizacion.ideasImagen`.
  - Pestaña **360° sacada** (`vista360.activo = false`): después va un 360° por cada ítem.
- 2026-10-25 (noche) · **Correcciones de Santi (probando en local)**:
  - "Tu letra": sin emoji (se ve el nombre en letra manuscrita) y con **"Escribirla acá" / "Mandarla por WhatsApp"** (en papel; la vista previa la muestra con letra a mano; el pedido dice "Letra a mano: la manda por WhatsApp").
  - **"Tu imagen" = siempre su silueta**: el paso Forma con imagen solo muestra su silueta + "¿Querés otra forma o ayuda con el diseño? Escribinos por WhatsApp" (`mensajeAyuda`). Al volver a nombre, vuelve la forma que tenía. "Otra" también ofrece ayuda.
  - **Grabado sobre negro**: el láser no blanquea; se ve apenas más oscuro y mate (`grabado: #0c0b0a`).
  - **Mover mejor**: en formas redondeadas y la silueta se revisa la elipse de adentro (no las puntas de la caja) → llega más cerca de los bordes.
  - **Pasos tocables** (1 · Qué grabamos, 2 · Forma, 3 · Medida, 4 · Lugar) y, al terminar una pieza del kit, **"Seguir con <próxima pieza>"** (con diseño propio arranca del paso 1; si va igual, directo a Lugar) + "Terminar ya".
  - **Resumen por pieza** en la ficha y el carrito: el parche dibujado de cada pieza con un renglón corto y **"Quitar" de a una** ("Sin parche: …"); quitar la última saca toda la personalización.
- 2026-10-25 (noche, 2) · **Correcciones de Santi**:
  - **Segunda línea libre**: "¿Sumamos otra línea abajo?" Solo nombre / Teléfono / **Otro texto** (hasta 28: barrio, Instagram…) → `linea2`.
  - **Símbolos**: el nombre (y la segunda línea) aceptan @, #, ♥, ★, !, ? y demás; solo se frenan caracteres invisibles o raros.
  - **"Su silueta" sacada** de la grilla de formas (con "Tu imagen" ya es automática).
  - **Letras**: en PC se pisaban; ahora cada muestra queda adentro de su recuadro.
  - **Bug imagen por pieza**: "Diseño propio" arrancaba vacío (de nombre) en vez de copiar el actual, y por eso no se veía/no dejaba la imagen en otra pieza. Ahora arranca como copia y cada pieza conserva su imagen. El campo de imagen también acepta volver a elegir el mismo archivo.
  - Paso Lugar: se sacaron los botones "Piezas"; "Seguir con…" vuelve al paso 1. Arnés "Abajo" subido a (608, 915).

## 2026-10-29 · Pendientes de Santi (flechitas, clientes, colores, chapita)

- **Flechitas en las galerías que se deslizan** (`FlechasGaleria`): kit y ficha de cada individual. La de la derecha se mueve apenas mientras estás en la primera foto (para que se note que hay más); la de la izquierda aparece desde la segunda. Se tocan para pasar de foto.
- **Clientes: ícono de video** (▶ arriba a la derecha) en las tarjetas marcadas con `esVideo: true` en `clientes.videos` (lugar guardado para los videos que se cargan después). Con `video` cargado sale solo.
- **Color de la cuerina del parche**: solo **Negro** y **Natural** (antes "Blanco") se pueden elegir; tabaco, chocolate y camel quedan apagados con "No disponible" (`disponible: false` en `personalizacion.colores`). Negro queda elegido de entrada. Carritos viejos con un color no disponible pasan a negro.
- **Chapita en Individuales** (`vitrinaIndividuales`): tarjeta propia a $8.000. "Agregar" abre directo el grabado.
- **Grabado de la chapita por pasos**, como el de los parches: 1 · Forma → 2 · Qué grabamos → 3 · Letra (las mismas letras de los parches, menos "Tu letra"). La letra va en la opción: "Huesito · Coco · Letra Cursiva" (la Moderna no se escribe, así los pedidos viejos siguen valiendo).
- **Editor de la chapita con el mismo formato que el de los parches** (Santi: "sigue horrible"): pantalla completa, título y X arriba, la chapita **sin fondo sobre lino** con el grabado en vivo (gris oscuro mate, como láser sobre acero), pasos tocables, Atrás / Siguiente abajo. Las 4 formas son las de la foto del Combo Identidad, recortadas sin fondo: `public/productos/chapitas/recortes/*.webp` (`recorte` y `zonaRecorte` en cada `ofertaChapita.tipos`). El cartel del principio (oferta) queda igual. En el carrito y el checkout la chapita se ve con su recorte entero.
- **Grabado como el real** (fotos de Santi): gris casi negro, mate y nítido sobre acero claro. Recortes aclarados a acero. "¿Lleva imagen?": Sin imagen / **Su carita** / **Otra imagen**; puede subir una foto para ver cómo queda (se pasa a grabado en el navegador, `lib/laser.ts`) y la original la manda por WhatsApp después del pedido (botón en `/gracias`, también para "Con tu imagen"). Letra a elección, nombre y teléfono.
- [ ] Las fotos de las chapitas salen de una foto chica (~150 px cada una, agrandadas): para que se vean nítidas, sacar una foto de las 4 sobre fondo liso y de cerca.

### Falta
- [ ] Elegir el fondo de los círculos de las piezas (hoy gris plateado; opciones beige pasadas a Santi).
- [ ] Videos de clientes → `clientes.videos[].video`.
- [ ] Precios de personalización ("p de precios", Santi lo ve después).
- [ ] Fotos de la parte de atrás de cada pieza (Santi las pasa).

## 2026-10-30 · Chapita con fotos nítidas y portada "para mascotas"
- Recortes de las 4 chapitas rehechos desde las fotos grandes (`chapitas/huesito.jpg`, etc.), pasadas a acero claro: más nítidos y bien recortados. Zonas del grabado recalculadas (el nombre queda centrado en el huesito).
- Foto de la chapita en Individuales (`piezas/chapita.jpg`, 1080×1350) con el mismo fondo de lino y sombra de palmera que el resto de los ítems (el fondo sale de la foto del moño, sin el moño).
- Portada y título de la página: "Accesorios para mascotas" (antes "para perros").
- [ ] Moño: la foto de la web la hizo una IA y no se parece al real. Falta foto real del moño (Santi la pasa).

## 2026-10-30 · Círculos de piezas: crema liso (Santi)
- Santi eligió entre 6 opciones: **crema liso, sin sombra ni borde**, en todos los círculos (las 6 piezas, gorra, piluso y chapita). Fondo #F8F3EC: solo se recoloreó el fondo de cada foto. El de la chapita se armó con los recortes nuevos en acero.
- "Kala" del huesito subido (estaba bajo).

## 2026-10-30 — Moño real y 3x2 en chapitas
- Moño: la foto de Individuales y el círculo salen del moño real (IMG_9746 de "articulos reales" en el Drive), recortado y puesto sobre el fondo sábana de las otras piezas, con el tono del collar. Las fotos viejas del moño (IA) quedan fuera.
- Moño (después): Santino eligió el moño de IMG_9407 (sarga satinada) pero sin el fondo desenfocado. La foto de Individuales se rehízo con ChatGPT a partir de ese moño, sobre fondo sábana nítido; el círculo es ese mismo moño recortado sobre crema liso.
- Chapita: "80% más barata que en otros lados" (`ofertaChapita.comparacion`, en el cartel y la descripción). Base: en otros lados una chapita grabada sale en promedio $40.000 (dato de Santino, 30/10); la nuestra sale $8.000 sola y $6.000 con otra compra.
- Poo bag: el círculo se rehízo desde la foto de Individuales (recorte nítido sobre crema, 600x600).
- Página trabada: la ficha, el zoom, el cartel de la chapita, el personalizador y el carrito trababan el scroll cada uno por su cuenta; al cruzarse (ficha → Agregar → carrito) la página quedaba sin poder deslizarse hasta refrescar. Ahora todos usan `lib/scroll.ts`, que lleva la cuenta y libera al cerrar el último.
- Combo Manada (`combo-manada`, `chapitas: 3`): 3 chapitas por $16.000. No entra al carrito como combo: al agregarlo se graba una por una ("Chapita 1 de 3"…) y entran sueltas; el 3x2 hace el descuento.
- Personalizador: el tamaño de letra va justo debajo del nombre y llega hasta 200 % (la vista lo frena en los bordes). En kit y combos arranca solo la primera pieza y las otras se suman tocándolas ("¿Qué piezas personalizás?"). Botón Personalizar también en los sueltos que se pueden (arnés, correa, collar, bandana); gorra, piluso y moño no se personalizan.
- Foto a grabado: al subir una foto se le saca el fondo en el celular (modelo ISNet de 8 bits en `public/modelos/isnet-640.onnx`, motor en `public/ort`, versión de onnxruntime-web fija) y queda en líneas y relleno. Si el modelo no carga, se graba la imagen entera. El dibujo a mano ("Tu letra") no pasa por ahí.
- Ficha de los individuales sin "Calculá el envío" (se ve en el carrito).
- Collar: el puntito de "Personalizable" va sobre la tira, no sobre el logo.
- 3x2 en chapitas (`ofertaChapita.tresPorDos`): cada 3 chapitas en el carrito, la más barata va de regalo. Se ve como descuento en el carrito y el checkout, en el cartel ("Llevando 2, la tercera te la regalamos") y, con 2 en el carrito, debajo de la chapita ("Sumá una más y te la regalamos").

## 2026-10-30 — Precios claros en chapitas y combos

- Chapitas: el 3x2 y el precio con otra compra ya no se suman. 3 chapitas = $16.000 siempre (Combo Manada); las que no completan un trío, con otra compra, salen $6.000. En la línea va el precio de lista y el ahorro se resta aparte (`ahorroChapitas` en `lib/carrito.ts`).
- Carrito y checkout: con 3 chapitas o más se juntan bajo "Combo Manada" con la foto del combo y un solo precio tachado (~~$24.000~~ $16.000, "Ahorrás $8.000 con el Combo Manada"); las chapitas van debajo sin precio. Una chapita con otra compra muestra ~~$8.000~~ $6.000.
- Foto de la chapita en el carrito: la forma elegida sobre el lino (`productos/chapitas/linea/`, recortes de la foto de Individuales), no el recorte sin fondo.
- Combos y kit: arriba, chico y tachado, el precio por separado; abajo, grande, "Pagás $X".
- Combo Manada: cada chapita arranca eligiendo su forma ("pueden ser las tres iguales").
- Aviso "a modo ilustrativo" al subir su carita u otra imagen (chapita y personalizador).
- Círculos de las piezas: se abren con un toque (antes había que mantener apretado).
- Sin sombra de palmera de fondo (no quedó bien).

- Carrito y checkout (después): con 3 chapitas queda una sola línea "Combo Manada" con el grabado de cada una (sin las individuales; las que sobran del trío van aparte). Todas las líneas con descuento (combos, kit, chapitas) muestran el precio por separado tachado y lo que se paga, sin "Ahorrás" en la línea. El resumen dice Subtotal (lo que se paga) y "Ahorrás con combos y promos" (todo junto). Sin el cartel negro "Armaste el combo…". Combo Sol en el carrito: gorra arriba y piluso abajo, en los colores elegidos.
- Tarjetas de combos: flechitas para pasar las fotos (deslizar sigue moviendo el carrusel de combos).

## 2026-11-01 — Sin envío gratis en el kit

- El kit completo ya no tiene envío gratis (`kit.envioGratis: false`); armarlo con piezas sueltas tampoco. El envío se cobra por zona como en todo lo demás.
- Fuera los textos que lo prometían: barra superior (vacía = no se muestra), FAQ, descripción del sitio y README.
- Personalizador con "Tu imagen": el parche ahora es un círculo que sigue el del "Tu imagen" (antes quedaba con la forma y medida que tenía con nombre). Proporción 1:1, solo se elige el ancho. Al volver a "Su nombre" vuelve la forma de antes.
- Gorra y piluso: al tocar el círculo, en grande se ve la foto sin fondo (antes salía la de la sábana), con sus puntitos (`gorra-circulo`, `piluso-circulo` en `data/detalles.json`).
- Moño: el círculo tiene la sombrita suave de las demás piezas.

## 2026-11-02 — Web para PC (sin tocar el celu)

- Portada en PC: la frase y el botón a la izquierda, la foto cuadrada a la derecha a su tamaño real (estirada a todo el ancho se veía borrosa). En el celu sigue igual.
- Combos en PC: el carrusel ocupa todo el ancho y la tarjeta tiene ancho fijo, centrada; las de los costados se ven enteras (antes salían cortadas por la caja angosta). Se pasa tocando una de los costados o las solapas, como en el celu.
- Comparadas las capturas del celu (390px) antes y después: iguales.

## 2026-11-01 — Fotos de clientes y Combo Paseo (Renzo)

- Clientes: la foto del gato (`clientes/6.jpg`) se cambió por el perro negro con la gorra en la plaza.
- Combo Paseo: dos fotos nuevas adelante, primero la porta bolsitas colgada de la correa con el mate (`combo-paseo/mate.jpg`) y después el perro con collar y correa en el empedrado (`combo-paseo/empedrado.jpg`).
- Combo Manada: dos fotos nuevas adelante (chapitas Juan, kala y lila sobre la sábana; después tres collares con lila, kala y la cara de un perro). Las dos de antes quedan detrás.
- Combo Paseo: la foto del artículo vuelve a ir primera (después mate y empedrado). Fuera las otras tres (`combo-paseo/1-3.jpg`).
- Combo Aventura: fuera la tercera foto (`combo-aventura/2.jpg`).
- Clientes: queda solo la foto del perro con la gorra (`clientes/6.jpg`, sin ícono de video). Fuera las demás (`clientes/1-5`, `galeria/1-5`, `hero/1-4`). Con menos de 3 tarjetas no corre la tira: quedan quietas y centradas.
- Combo Manada: fuera las dos fotos viejas (`combo-manada/1.jpg` y `2.jpg`); quedan sábana y collares.
- Clientes: 5 fotos nuevas que eligió Renzo (gato con bandana, maltés en el pasto, porta bolsitas con mate, caniche con gorra, caniche con arnés), recortadas a 9:16. Con 6 tarjetas la tira vuelve a correr sola.
- Combo Paseo: foto nueva segunda (perro negro cruzando la vereda, con la porta bolsitas en la correa, `combo-paseo/vereda.jpg`).
- Clientes: 3 fotos más (perro en el banco con moño y porta bolsitas, cachorro con collar y correa, gato con moño), recortadas a 9:16.
- Portada: debajo de "Ver el kit", 5 estrellas y "+150 clientes satisfechos" (`sitio.hero.estrellas`, 0 = no aparece; el número sale de `clientes`). Lo pidió Renzo. Botón y título subieron para hacerle lugar.
- Portada: estrellas en 4,5 (Renzo). Ahora acepta medias.
- Piluso (Granate y Jade): fuera la etiqueta blanca del ala en las fotos de atrás (`solo/piluso/atras.jpg`, `atras-jade.jpg`), tapada con la misma pana de al lado.
- Portada en PC con las estrellas y "+150 clientes satisfechos" debajo de "Ver el kit", en la columna de la frase.
- Kit completo: 3 fotos nuevas al final (polaroids con flechas: arnés y correa, moño y bandana, porta bolsitas y collar).
- Kit completo: fuera las fotos 2, 3 y 4 (`kit/2-4.jpg`); queda la principal y las tres polaroids.
- Kit completo: la galería pasó de cuadrada a 4:5 (como las fotos), así las polaroids con flechas se ven enteras (Renzo: "no se ven completas").
- Combo Sol: foto nueva primera (dos gorras y dos pilusos de pana sobre lino, `combo-sol/pana-cuatro.jpg`).
- Personalizador: al deslizar de costado en el paso 1 se corría todo el panel (los radios ocultos de las letras lo estiraban a 1024 px). Panel con `overflow-x-hidden` y la fila de letras `relative`.
- Subir imagen fallaba en producción: el bucket `sanzo-pedidos` no existe en Supabase ("Bucket not found"). Falta correr `sanzo-hub/supabase/migrations/006_imagenes_pedidos.sql` en el SQL Editor.
- Personalizar: la bandana ya no se personaliza (sale de `personalizacion.piezas`; la vista quedó anotada en un comentario). En kits/combos el parche va en todas menos moño y bandana.
- Personalizar: $5.000 fijo por pieza (`precioExtra`), sin extra por tamaño ni por imagen propia (Renzo). Los tramos ya no muestran "+ $0".
- Avisos al celular (2026-11-03, Renzo): con cada pedido nuevo y cada pago aprobado de Mercado Pago llega una notificación con la app ntfy (`lib/aviso.ts`). Se activa con `NTFY_TOPIC` en Vercel; Renzo y Santi se suscriben a ese tema en la app.
- Retiro gratis en persona (2026-11-05, Renzo): tercera opción de entrega en el carrito y el checkout, en Av. Scalabrini Ortiz 2083 (Renzo) o Moldes 1375 (Santi), mié a vie 11-16 y sáb 12-15 (`retiro` en `data/envios.ts`). Sin dirección del cliente; en /gracias, botón de WhatsApp con el pedido y el lugar para coordinar el día. En el Hub figura "Retira en persona" y no se genera envío por Correo. FAQ de envíos actualizada.
- Videos de cómo llega (2026-11-09, Renzo): al final de la galería del kit y de los combos Estilo, Aventura, Identidad y Sol va el video del unboxing (`video` en `data/products.ts`, archivos en `public/productos/videos/`, comprimidos a 720p). Arranca solo y sin sonido al llegar; tocándolo se abre grande con sonido. Paseo y Manada todavía no tienen video.
- Combos en la compu (2026-11-09, Renzo): el carrusel ya no da la vuelta en pantallas anchas (se veían Sol y Manada a la izquierda de Estilo). Arranca en Estilo y siguen a la derecha en el mismo orden que en el celu.
- Meta Ads (2026-11-24, Renzo): Pixel + API de Conversiones (`lib/meta/`, `/api/meta`, `middleware.ts`). PageView, ViewContent, AddToCart, InitiateCheckout, AddPaymentInfo y Contact salen por el navegador y por el servidor con el mismo event_id (Meta los junta). La compra la manda el servidor cuando MP aprueba el pago, con el valor sin envío y los datos del checkout hasheados; en /gracias el Pixel manda la misma con el mismo event_id. Catálogo para anuncios dinámicos en `/catalogo-meta`. Verificación del dominio en el `<head>`. Nada visible cambió (capturas a 390px iguales). Prueba de normalización: `npx tsx scripts/probar-meta.ts`.
- Meta sin repetidos (2026-11-24, Renzo): el Pixel ya no manda su PageView automático en cambios de ruta (`disablePushState`) ni SubscribedButtonClick (`autoConfig` apagado); con `allowDuplicatePageViews` el PageView con id de cada ruta ya no se descarta. La copia del servidor sale después de la del navegador (1,5 s; si el Pixel está bloqueado, a los 3 s; al salir de la página, enseguida), nunca dos veces el mismo id.
- Envíos con tarifas de Fácil Uno (2026-11-24, Renzo): Correo Argentino vía Fácil Uno desde CABA, vigentes desde noviembre 2026, paquete de hasta 1 kg. Tres zonas como Fácil Uno: AMBA (CABA + GBA) $7.830 domicilio / $5.510 sucursal; Interior (resto del país, incluido el interior de la provincia de Buenos Aires) $10.226 / $7.526; Patagonia $10.301 / $7.862. La provincia de Buenos Aires se separa por código postal (GBA 1600–1899 → AMBA; La Plata y el resto → Interior); si eligen la provincia sin CP, sale Interior con un aviso para que pongan el CP. Escalones de 3 y 5 kg cargados en `porPeso` (solo domicilio), sin usar hasta tener el peso de cada producto.
- Dos botones para pagar (2026-11-26, Renzo): debajo de "Pago seguro", "Pagar con Mercado Pago" (va a su página, como antes) y "Pagar con tarjeta", que abre el formulario de tarjeta de Mercado Pago dentro de la web (Card Payment Brick, sin salir a otra página; `components/checkout/PagoTarjeta.tsx` y `/api/pago-tarjeta`). El cobro usa el total guardado del pedido y lo demás sigue por el webhook. Se activa con `MP_PUBLIC_KEY` en Vercel; sin eso queda un solo botón que ahora dice "Pago seguro" (antes "Ir a pagar").

## 2026-11-29 — Pago por transferencia con 3% de descuento (Santino)

- En el checkout, "Elegí tu medio de pago": Transferencia bancaria (3% de descuento exclusivo, sobre el total con envío) o Mercado Pago, con el precio de cada uno. Solo aparece con el envío ya calculado.
- Con transferencia: un solo botón "Confirmar pedido", la línea "Descuento por transferencia" en el resumen y en /gracias los datos de la cuenta (monto, alias y CBU con botón Copiar) y "Mandar el comprobante" por WhatsApp.
- El pedido entra al búnker como "Esperando transferencia", con el descuento y el total a transferir; se confirma a mano con "Confirmar venta" (las ventas quedan con el descuento repartido y pago "Transferencia").
- Datos de la cuenta en `data/products.ts` → `transferencia.cuenta`. Cuenta: alias sanzopets, CVU de Mercado Pago (Santino, 29 nov). Sin alias ni CBU la opción no se muestra.
- Excepción a "nada de % off": el 3% lo pidió Santino.
- Envíos recotizados en Fácil Uno (2026-12-01, Santino vio que Fácil Uno cobraba más que la web): Fácil Uno usa 4 zonas, no 3. Paquete de 600 g (franja 501–1000 g) desde CABA, domicilio / sucursal: Zona 1 AMBA $8.398 / $5.910; Zona 2 Centro (interior de Buenos Aires, Córdoba, Santa Fe, Entre Ríos, La Pampa) $10.069 / $7.337; Zona 3 Interior (NEA, Cuyo, Tucumán, Santiago, Catamarca, La Rioja, Neuquén, Río Negro) $10.968 / $8.072; Zona 4 Norte y sur (Salta, Jujuy, Chubut, Santa Cruz, Tierra del Fuego) $11.047 / $8.432. Sin provincia, la zona sale del CP (letra del CPA o rangos de los 4 números).
- 2026-12-01: comprobante de transferencia. En /gracias el cliente sube foto/captura/PDF (api/comprobante, con clave del pedido); queda en sanzo-content-media/comprobantes/ y en Pedidos web del Hub (estado "Comprobante recibido"). Pedido de Santino.

## 2026-12-04 — Pago en efectivo, solo retirando en persona (Renzo)

- En "Elegí tu medio de pago" aparece una tercera opción, **Efectivo al retirar**, solo cuando eligió "Retiro en persona" en Entrega (no hay forma de cobrarlo si se manda por Correo). Sin descuento, sin Mercado Pago: un solo botón "Confirmar pedido", igual que transferencia.
- En /gracias: mismo mensaje de "Ya lo tenemos" + el cartel de "Coordiná el retiro" con WhatsApp que ya existía para cualquier retiro en persona (ahí se avisa que paga en efectivo al entregarlo).
- El pedido entra al búnker como "A coordinar" (como cualquier pedido sin pago online) con `medioPago: "efectivo"`; el Hub lo confirma a mano cuando lo entrega y cobra. Las ventas quedan con pago "Efectivo".
- Texto en `data/products.ts` → `efectivo` (`activo: false` lo saca). FAQ "¿Cómo pago?" actualizada.

## 2026-12-05 — Personalizar más visible al elegir talle (Renzo)

- El chip "¿Con su nombre? Personalizalo" del kit pasó de texto chico suelto a un chip con borde punteado, fondo tenue y ancho completo (mismo trato que el "+ Personalizar" del carrito), para que no quede perdido debajo de "Comprar el kit".
- Al elegir el talle del kit, el personalizador se abre solo (antes dependía de que vieran ese link). Si no quieren personalizar nada, "Continuar sin personalizar" bien visible al lado de la X (y como primera línea completa en el celu). No se vuelve a abrir solo si lo cierran y cambian de talle de nuevo.
- Ninguna pieza viene tildada de entrada (antes el arnés arrancaba elegido solo): las eligen ellos tocando el chip de cada una. Si no tocan ninguna, el botón de abajo pasa a decir "Continuar sin personalizar" en vez de "Siguiente" (que antes quedaba dando vueltas sin avanzar a nada).
- Probado a 390px y con build (`npm run build`) limpio; el resto del flujo (chapita al comprar, carrito, checkout) sin cambios.

## 2026-12-06 — Efectivo siempre a la vista, también para chapitas (Santino)

- "Efectivo al retirar" aparece en "Elegí tu medio de pago" desde el principio (antes solo después de elegir "Retiro en persona", más abajo, y no se veía). Se ofrece si se puede retirar (zona AMBA o todavía sin zona).
- Al tocarlo, la entrega pasa sola a "Retiro gratis en CABA"; si después elige envío por Correo, vuelve a Mercado Pago. El monto de la opción va sin envío.
- Sigue sin ofrecerse si hay algo con parche personalizado (kits, combos). Las chapitas grabadas sí se pueden pagar en efectivo, con su 3x2 (Santino: "en chapitas nos lo podemos permitir").
- Ficha y cartel de la chapita: recuadro "También en efectivo" debajo de la garantía (`efectivo.chapita` en data/products.ts).

## 2026-12-09 — Anuncios de chapitas caen en Combo Manada (Renzo)

- `/combos?combo=<id>` hace que el carrusel de combos arranque en ese combo (sin el parámetro sigue arrancando en Estilo).
- Los anuncios de chapitas ya apuntan a `/combos` y no se editan (se perdería el aprendizaje en Meta): si el `utm_content` es de chapitas (`d-3x2`, `e-cu`, `chapitas-3x2`…), `/combos` agrega solo `combo=combo-manada`. Los demás (`carta`, `carrusel-bf`) siguen igual.

## 2026-12-12 — Chapita grabada adelante y atrás, con la argolla a la vista (Santino)

- El grabado de la chapita ahora tiene 4 pasos: Forma, Adelante, Atrás y Letra. Atrás es opcional: un teléfono y/o un texto corto (hasta 20, ej. "Si me perdí, llamá"). En la vista se da vuelta la chapita con "Adelante / Atrás" (la de atrás es la foto espejada) y en el paso Atrás se ve sola esa cara.
- Con imagen adelante (su carita u otra), el teléfono va sí o sí atrás porque no entra bien: adelante queda imagen + nombre. Si ya había puesto el teléfono adelante y después elige imagen, se pasa solo atrás. Carritos viejos con imagen y teléfono adelante: el teléfono pasa atrás.
- En el pedido va como "… · Atrás: Si me perdí, llamá · Atrás: Tel. 11 2345 6789" (antes de la letra). En el hub (Ventas) la chapita se ve con sus dos caras, "Adelante" y "Atrás", y lo de atrás aparte.
- La vista dibuja la argolla doble (split ring) pasada por el pasador, del tamaño de la real (`argolla` en cada forma de `ofertaChapita.tipos`), y abajo dice "viene con argolla doble".

## 2026-12-12 — Chapita: arreglo de pedidos con adelante y atrás, imagen en cualquier cara (Santino)

- Arreglo: el servidor cortaba la opción del pedido en 80 caracteres. Con nombre y teléfono adelante y atrás pasa ese largo, la chapita quedaba inválida y el pedido no salía. Ahora el corte es en 300.
- Atrás tiene lo mismo que adelante: imagen (su carita u otra), nombre o texto y teléfono. Regla: en la cara que lleva imagen no va el teléfono; va en la otra (si escribió el teléfono y después elige imagen, se pasa solo a la otra cara). Con imagen de los dos lados no entra el teléfono.
- La imagen de atrás viaja aparte (`imagenAtras` en la línea) y llega al hub como "Chapita atrás"; la de adelante como "Chapita adelante".
- Vista: "Adelante / Atrás / Las dos". En el paso Letra se ven las dos caras juntas. La de atrás se ve más mate.

## 2026-12-13 — Chapita: se saca el grabado de atrás (Renzo)

- El grabado de la chapita vuelve a 3 pasos: Forma, Adelante, Letra. Ya no se puede grabar la parte de atrás (se sacó el paso "Atrás" y el flip "Adelante/Atrás/Las dos").
- Sigue como antes: nombre + teléfono juntos (sin imagen), o imagen + nombre. Con imagen, el teléfono ya no se mueve a ningún lado: directamente se borra (no hay atrás donde ponerlo).
- `caras.atras`, `grabado().atrasFoto/atrasTexto/atrasTelefono` y la normalización de pedidos viejos con "Atrás: …" quedan en el código tal cual (compatibilidad con pedidos/hub existentes), pero ya no hay forma de cargarlos desde la web.

## 2026-12-13 — Chapita: segundo texto libre, sin pedir que "parezca" teléfono (Renzo)

- Los dos campos del grabado (adelante) son texto libre: nombre, teléfono o lo que sea, sin validar que el segundo "parezca" un número. Antes el segundo campo exigía 8 a 13 dígitos y formato de teléfono.
- En el pedido ya no va marcado "Tel. " adelante del segundo texto (antes: "Coco · Tel. 11 2345 6789", ahora: "Coco · 11 2345 6789"). Un pedido viejo con esa marca se sigue leyendo bien (se le saca la marca al reconstruirlo).
- Con imagen, sigue sin entrar el segundo texto (se oculta y se borra si ya estaba escrito): mismo motivo de siempre, no hay dónde ponerlo.
- 2026-12-14: Chapita extra a mitad de precio (Santino): la 7ma chapita (2 Combos Manada + 1 suelta) sale 50% menos; con 4 no aplica. 7 chapitas = 2 × $16.000 + $4.000 = $36.000. Se ve tachada en carrito y checkout, y el total va igual a Mercado Pago y al Hub (`ofertaChapita.extraManada`, lib/carrito.ts).

## 2026-12-18 — Checkout: "Retiro en sucursal" no cargaba si solo habían puesto el CP (bug reportado por Lorena, clienta de Córdoba)

- Bug: el cotizador rápido del carrito (poner solo el código postal, sin elegir provincia) guarda `ubicacion.provincia` vacía a propósito (alcanza para cotizar por CP). Pero el selector de sucursal del checkout (`ElegirSucursal`) necesita `provincia` para cargar la lista/mapa, y se quedaba mostrando "Poné tu dirección arriba" para siempre: no había forma de elegir sucursal, aunque el envío a domicilio sí calculaba bien el precio.
- Arreglo: nueva `provinciaPorCP` en `data/envios.ts` (misma lógica de rangos que ya usa `zonaPorCP`, pero devuelve el nombre de provincia). Se usa en tres puntos: 1) `SelectorZona.tsx` la completa sola al cotizar por CP (arregla el problema para pedidos nuevos), 2) `FormularioCheckout.tsx` la completa al cargar el checkout y al tocar el CP o elegir "Retiro en sucursal" si todavía está vacía (arregla los carritos/pedidos que ya habían quedado con `provincia: ""` guardada).
- Reproducido en producción con Córdoba capital (CP 5000): antes de esto, "Retiro en sucursal" quedaba roto para cualquier cliente que cotizara solo con el CP (la mayoría, es el primer campo del cotizador).

## 2026-12-18 — Chapita corazón agotada hasta nuevo aviso (Renzo)

- En el paso "Forma" el corazón se ve apagado con "Agotado" y no se puede elegir; de entrada queda elegida la primera forma disponible.
- `validarGrabado` rechaza una forma agotada: si quedó un corazón en un carrito de antes, no se vende.
- Descripción del Combo Manada: ya no dice "pueden ser tres corazones".
- Para volver a venderlo: sacar `agotado: true` del tipo "Corazón" en `data/products.ts`.

## 2026-12-21 — Tienda en pausa (Renzo)

- Renzo y Santino están de viaje y no pueden gestionar ventas: toda la web muestra "Estamos de actualización" y no se toman pedidos ni pagos con tarjeta. El catálogo de Meta sale todo como no disponible.
- Siguen andando /gracias (subir comprobante), /arrepentimiento, /privacidad, los avisos de Mercado Pago y todo lo que usa el búnker.
- **Para volver a abrir:** `activa: false` en `data/pausa.ts` y publicar.
- En local (`npm run dev`) la tienda se ve completa, para seguir trabajando. La pantalla de pausa se mira en `/pausa`.
- 2026-12-21, más tarde: **reabierta** (Renzo, había alguien por comprar). Para volver a pausar: `activa: true`. Lo avisa él.
- 2026-12-25: **en pausa de nuevo** (Renzo). Tapa también la web nueva (Pets, Grabados, 3D, Promos). Las chapitas con QR siguen abriendo.

## 2026-12-22 — Inicio general: arreglos sobre la rama de Renzo (Santi)

- Logo: en toda la web va "sanzo" solo (`logo-sanzo-general.png`, el de la marca madre que aprobó Santi); el de Pets queda en /mascotas.
- Fotos del inicio y de "Nuestros productos" sin costados desenfocados: llenan el recuadro. En la compu la foto ocupa media pantalla y el texto la otra mitad. Las corredizas de Gorras y Mascotas ahora muestran a los perros con lo puesto.
- /grabados: las chapitas, la sección "Grabala de los dos lados" y las reseñas. Lo demás para grabar se consulta por WhatsApp (el personalizador de termos, mates, etc. de `marca-sanzo` no le gustó a Santi: sacado).
- "¡No te lo pierdas!" guarda los mails (`/api/suscribir`). Antes de publicar: correr `sanzo-hub/supabase/migrations/009_suscriptores.sql` en Supabase. Si falta la tabla, cada mail nos llega al correo de los pedidos.
- Confianza (Santi): cuadro "lo nuestro y lo de siempre" (`data/comparaciones.ts`): arnés o solo collar en /mascotas, chapitas en /grabados. Valoraciones por producto (tarjeta y ficha) con las reseñas reales de Google que lo nombran: chapita 5, kit 2, collar 1, gorra 1. Los demás no muestran nada hasta tener una.
- **Chapita: vuelve el grabado de atrás (Santi)**. Pasos: Forma, Adelante, Atrás, Letra, con la vista "Adelante / Atrás / Las dos". Renzo lo había sacado el 13/12: **hablarlo entre los dos antes de publicar**. Se mantiene el segundo texto libre de adelante; atrás ese campo es el teléfono.
- Apartado "Encontrá su talle" en /mascotas, debajo del kit: con pecho y cuello, o tocando una raza, dice S o M (`guiaTalles.buscador`).
- "Comprando hoy, te llega entre el … y el …" en el kit, las fichas, /grabados y el cotizador (`llegada` en `data/envios.ts`, `lib/llegada.ts`). Mientras están de viaje se cuenta desde `despachamosDesde` (15/01/2027). A confirmar: 1 día hábil de preparación.

## 2026-12-22 — Portada por marca y personalizadores en 3D (Santi)

- **Inicio** = la entrada a Sanzo Pets, Sanzo Grabados y Sanzo 3D (`puertas` en `data/inicio.ts`, `components/Puertas.tsx`), sin productos sueltos ("que te aparezca gorra, no"). Se sacaron las fotos corredizas y "Nuestros productos". El menú también va por marca; Promos aparece solo en Pets.
- **/grabados → "Personalizá tu grabado"**: llavero, termo, vaso, pulsera, tabla y bombilla en 3D, se giran con el dedo, con pasos Pieza, Adelante, Atrás y Letra. Las fotos pasan por el mismo grabado láser de las chapitas. Las chapitas siguen con su personalizador y su carrito. Piezas, colores y precios **a confirmar** en `data/grabados.ts`: mientras `precio` sea null se pide por WhatsApp.
- **/3d (prototipo)**: figura del perro solo o con su dueño y nombre en 3D, con colores de filamento (`data/tresd.ts`, lista a confirmar). "Cómo te quedaría": sube la foto, toca una parte y se busca el filamento más parecido; la foto no sale del celular. No se vende: el botón pide aviso por WhatsApp. Las fotos de la portada (grabados y 3D) se hicieron con Nano Banana a partir de las nuestras. La de 3D es una simulación: cambiarla por una figura impresa de verdad.
- 3D con `three` (se baja recién al llegar a la sección). Las formas salen de `scripts/figuras3d.py` y las letras de `scripts/letras3d.py`.
- Portada: manda el nombre de cada marca (Pets, Grabados, 3D) y el logo va chico arriba, porque de lejos no se distinguían (Santi).
- Vista previa de Vercel prendida para la rama `claude/project-thread-m5mpln` (para que la vea Renzo): **sacarla de `vercel.json` antes de pasar a main**. En las vistas previas nunca se toman pedidos ni pagos.
- **Figura 3D más parecida a la de verdad** (Santi): estilo muñeco cabezón de vinilo (cabeza cuadradita, ojos negros redondos, cuerpo chico; así lo pidió Santi, no nombrar marcas en la web), con el cartel "A modo ilustrativo" siempre a la vista. Rulos, mechones, barba, pliegues en la ropa y pelaje modelados; seis perros con sus manchas; rincones oscurecidos y capas de impresión; de fondo, una mesa de living. Las piezas (`public/3d/figura/`, generadas por `scripts/figuras3d.py`) se bajan solo a medida que se eligen.
- Publicado el 2026-12-22 (Santi). Los links viejos a la portada (`/#kit`, `/?combo=`) van solos a `/mascotas` (`EnlacesViejos.tsx`).
- **Repaso general** (2026-12-23, a la noche, en la rama): Promos con foto, precio y botón en cada promo (antes, texto solo); en el celu las solapas de combos ya no cortan "Estilo" y anda el amague que muestra que se deslizan; sin migas en el celu (repetían la barra de arriba); el personalizador entra entero en pantallas bajas; el pedido de un grabado por WhatsApp espera como mucho 8 segundos la imagen, con un cartel mientras tanto; `/gracias` sin pedido ya no dice "Recibimos tu pago" ni vacía el carrito.
  - Carrito: cada chapita tiene "Cambiar" (forma y textos; la imagen queda) también en el checkout, y al quitar algo aparece "Deshacer" 8 segundos.
  - **Sin reseñas entre los individuales** (Santi, 2026-12-23: "horrible, no sé qué hace ahí"): tres productos por fila en la compu. Las reseñas siguen en la ficha de cada producto y en Grabados.
  - **Huesito, Corazón y Placa espejados** como el Circular (Santi, 2026-12-23): `recortes/*-frente-2.webp`, mismo acero con el reflejo oscuro a la izquierda.
  - **Aviso de chapita gratis del kit**: vuelve el huesito grabado.
  - **Ideas de otras webs** (Santi, 2026-12-23; Monolith, Rimowa y Daylight): entrada con el logo que se abre y deja ver la tienda misma, no la sábana ("no tiene conexión", Santi) (`components/Carga.tsx`, unos 2 s, una vez por visita, nunca con link de anuncio ni a un producto); la foto de la tarjeta viaja hasta la ficha (`lib/transicion.ts`); ficha ancha en la compu, con la foto fija; "Seguí viendo" con las demás piezas al final de la ficha y del personalizador de Grabados; "Cómo sigue" de Grabados se cuenta al bajar, con el láser grabando una chapita y los pasos numerados (`GrabadoEnVivo`). Animación al bajar solo ahí: en todos los productos cansa.
  - **Cierre ilustrado** (Santi, 2026-12-23): plaza dibujada con Nano Banana, "Nos vemos en la plaza", suscripción y redes, en la portada y en Pets (`CierreIlustrado`).
  - **Comparación de la chapita** en tres frases y solo en su personalizador; sale de la galería de Grabados (Santi, 2026-12-23).
  - **Collar S disponible otra vez** (Santi, 2026-12-23): collar suelto y Combo Identidad en S y M; Estilo, Paseo y el kit ya lo tenían. La medida del S (28 a 44 cm) es aproximada, a pedido de Santi: corregirla cuando lo midan.
- **Sanzo Pets, segunda vuelta** (Santi, 2026-12-23, en la rama): el talle va abajo de los individuales; "arnés o solo collar" va adentro de cada producto con arnés (y en el collar); las estrellas de los productos son las de sanzo en Google (antes "1 reseña" parecía un solo comprador) y la chapita dice cuántas se pidieron (número del búnker, `clientes.pedidos`); frases de clientes intercaladas en Individuales. Nunca inventar reseñas.
  - Fotos de termo, vaso, tabla, cuchillo, bombilla y pulsera con aspecto real (Nano Banana), en lugar de las capturas del 3D (`public/grabados/*-foto.jpg`). Las de chapitas están en línea fina, como las que se graban, y son **provisorias**: faltan las referencias de tamaño de Santi (la placa mide como el huesito y el corazón es un poco más chico).
  - **El personalizador tiene el mismo fondo que la foto de cada pieza** (Santi, 2026-12-23): termo, vaso y tabla contra la pared (`public/inicio/pared.jpg`, sin canto de piedra); cuchillo, bombilla y pulsera sobre la piedra (`apoyo` en data/grabados.ts). Arrancan con la cursiva de la foto (`letra`). Si se cambia una foto, que siga coincidiendo.
  - Letras del grabado: en celulares sin Times o Arial se dibujaba con otra letra hasta tocar algo; ahora espera a la elegida.
  - Foto de las chapitas nueva, con tres: sobre la sábana en Pets y sobre otro fondo en Grabados. No volver a usar la de "Juan".
  - Adentro de cada marca se ve solo su logo; en el inicio, cada puerta lleva el suyo.
- **Tamaño y lugar del grabado, en todas menos la chapita** (Santi, 2026-12-23, en la rama): cada texto e imagen tiene su tamaño (barra o A chica / A grande) y se mueve arrastrándolo sobre la pieza o con flechas; nunca se sale de la zona que se graba (`acomodar` en lib/piezas3d.ts). La chapita se acomoda sola, como siempre ("estaba perfecto").
  - El mensaje de WhatsApp termina con el link a la imagen **"Así queda"**: los dos lados en negro sobre blanco, con el tamaño y el lugar elegidos.
  - Pieza nueva: **cuchillo** (se graba la hoja; el color es el del mango).
  - Mientras carga el 3D, o si el celu no puede, se ve la foto de la pieza. El 3D baja la calidad también en equipos muy lentos. A 320 px ya no se corta de costado.
  - Vista previa de la rama prendida en vercel.json: SACARLA antes de main.
- **Grabados, cuarta vuelta** (Santi, 2026-12-22; lo que contradiga a la tercera, vale esto):
  - La chapita va primera y grande (es la más vendida), con reseñas, cuándo llega y dos caminos: una ($8.000) o el combo de tres ($16.000), que se arman ahí mismo y van juntas al carrito. Se sacaron las tarjetas "Chapita personalizada" / "Combo Manada" y el llavero.
  - Fondos: la chapita sobre la **sábana** (`public/inicio/sabana.jpg`); las demás, sobre una **repisa de piedra** (`public/inicio/repisa.jpg`, Nano Banana), porque la sábana "queda feo en 3D" con piezas paradas. Nada de mesa de madera.
  - En el combo se ven **las tres chapitas juntas** en el 3D, cada una con su forma y su grabado; tocando una se elige cuál armar.
  - La chapita del personalizador nuevo va al carrito: hasta 1 imagen y 2 textos por lado; desde el tercer elemento suma `extraGrabado.precio` también en carrito y pedido (`extraPorElementos` en lib/chapita.ts, **vale también para el personalizador de Pets**). La Circular XXL y las demás piezas siguen por WhatsApp hasta tener precio.
  - Opiniones: las de la chapita en la chapita; en las piezas sin reseñas propias, las de la tienda, dicho así.
  - Sanzo 3D queda guardado pero cerrado: `cerrada: true` en `marcas` (data/inicio.ts). Para abrirlo, sacar esa línea.
- **Grabados y 3D, tercera vuelta** (Santi, 2026-12-22):
  - Grabados arranca con el personalizador; después cómo sigue, las chapitas para comprar directo, la comparación y las reseñas. Se sacó la sección "Grabala de los dos lados": la chapita ahora es una pieza más, en 3D, con todas las formas (Corazón vuelve a estar disponible y se suma Circular XXL, precio a confirmar). El frente es brilloso y la parte de atrás, opaca (cepillada), como las de verdad.
  - Cada lado lleva los textos e imágenes que quieran, en cualquier orden (hasta 4). Incluye 2 elementos por pieza; desde el tercero suma `extraGrabado.precio` (data/grabados.ts, **monto provisorio**). Se pide por WhatsApp.
  - Barra finita arriba en todas las páginas menos el inicio: el logo madre vuelve a Sanzo y al lado Pets / Grabados / 3D. Cada marca con su logo (`marcas` en data/inicio.ts): Grabados con un buril en la o, 3D con la persona y el perro.
  - 3D para celulares flojos (`lib/equipo.ts`, se prueba con `?equipo=bajo`): figura liviana de unos 460 KB (`public/3d/figura/liviana/`), foto con botón "Ver en 3D", sin sombras, y si anda lento baja la calidad sola.
  - Grabados más visual (Santi: "no una lista con texto"): galería con la foto de cada pieza (`public/grabados/`, capturas del 3D) y al tocar una se abre su personalizador (`?pieza=termo`), con las formas de chapita y los colores en imágenes.
- **Entrada, demo por pieza y buscador** (Santi, 2026-12-23):
  - Entrada: "sanzo" aparece en el medio, ahí la o se transforma en la de Pets o Grabados, el logo sube al centro del menú (ahora también centrado en la compu) y queda mientras aparece el resto (`lib/carga.ts`). También al pasar de una marca a otra. El logo ahora son dos imágenes (`public/logo/`), recortadas de los logos reales.
  - Grabados: arriba del personalizador, "Así se arma" muestra el proceso con la pieza elegida (`components/tresd/DemoGrabado.tsx`; la foto sin grabar está en `public/grabados/lisas/`). También va primero en la galería, pasando por chapita, termo y tabla; reemplaza a la animación larga de "Cómo sigue". El láser es azul, con chispas, y sobre lo pintado queda color acero (antes, casi blanco).
  - El número grabado ya no se corta al girar la chapita (el plano de la sombra lo tapaba).
  - En vez del 5,0 de Google, la chapita dice cuántas se pidieron (número real del búnker). "Cuándo llega" en todas las piezas.
  - Lugares listos para cargar en data/products.ts: `resenasWhatsapp` (comentarios reales del chat) y `videosReales`. Sin videos, el símbolo se ve solo en la versión de prueba. No se inventan opiniones.
  - Buscador en el menú (`data/buscador.ts`: sumar ahí las palabras con las que buscan cada cosa).
  - Fotos que se cargaban sin comprimir (fondos del personalizador y el aviso de la chapita gratis): ahora en WebP. El resto ya pasa por el optimizador (AVIF o WebP, del tamaño de cada pantalla, y las de abajo recién al llegar).
  - Cierre animado: la plaza se dibuja al llegar y después se mueve (colas, cabezas, parpadeos, palmeras, el pajarito y hojas que caen; `lib/plazaViva.ts`). También en Grabados.
  - Grabados: mates en cuatro formas y combo "Mate y bombilla" (se graban los dos). Precios INVENTADOS en todas las piezas (`prueba()` en `data/grabados.ts`): se ven solo en la versión de prueba, nunca en la web publicada. Sale el texto "antes de grabar te mandamos cómo queda".
  - Buscador: lleva a talles, promos y cambios; perdona letras cruzadas; botón "Borrar".
  - Repaso general: la entrada ya no parpadea, el mate se lee, los productos sueltos no repiten "5,0 en Google", el menú no se encima en tablet, el WhatsApp flotante no tapa el precio y la Circular XXL muestra su precio (se pide por WhatsApp).
  - Segundo repaso: cada bloque entra entero en la entrada (`data-entra`) y en el inicio las fotos ya están; la o ya no desaparece al subir el logo. El láser no sale de la pieza. Alguien pasea al salchicha por la plaza del cierre (`components/PaseoPlaza.tsx`). En el combo se ven juntos los nombres del mate y de la bombilla; el Mate arranca como en su foto (imperial de madera). El carrito cerrado ya no deja una sombra en el borde.
  - Mates (Santi): los de calabaza (Imperial, Camionero, Torpedo) se graban en el aro de metal de arriba, siguiendo la curva y vistos desde arriba; los de metal no tienen aro y se graban en el cuerpo. El combo con bombilla sirve para los dos. Fotos nuevas con Nano Banana. Los precios siguen siendo inventados.
  - Tercer repaso: "Armar mi grabado" lleva al campo para escribir, "Piezas" en el menú de Grabados, el encabezado no tapa la pieza al subir, el WhatsApp no tapa "Confirmar pedido", la foto de la demo llena la tarjeta en la compu y la frase de la portada de Pets se lee.
  - Logo (Santi, 24 dic): en Grabados y 3D, ya publicada, salía "sanzo" en texto en vez del logo real, porque esas páginas buscaban el archivo en el servidor y ahí no está. Ahora el logo es siempre la imagen.
  - Foto en el grabado (Santi, 24 dic: "no me gusta cómo queda"): ahora se marca la cara con un círculo (`components/tresd/EncuadrarCara.tsx`), se recorta de la foto original y se dibuja en trazos finos que siguen el pelo (`trazos` en `lib/laser.ts`). Sirve con fotos de lejos o de cuerpo entero. En celus flojos no se saca el fondo y se avisa que lo sacamos nosotros.
  - Demo del mate (Santi): al pasar a "Atrás" el aro gira y el nombre se sigue viendo del otro lado.
  - Carrito (Santi): con un mate recomienda la bombilla, y al revés; juntos se cobran como el combo "Mate y bombilla" (`mateYBombilla` en `lib/grabado.ts`). La bombilla se puede sumar con el mismo grabado en un toque.
  - Garantía de la chapita: 6 meses (Santi; antes decía 1 año).
  - Nada se pide por WhatsApp (Santi): todas las piezas de Grabados van al carrito. Sin precio cargado, la pieza dice "Muy pronto". Por WhatsApp queda solo Mayorista.
  - Foto en el grabado, más pareja (Santi: "tienen que salir bien todas"): la misma cantidad de trazos para cualquier foto, los perros negros ya no quedan hechos una mancha y, si la foto está borrosa o quemada, la silueta se busca en la foto entera (`silueta` y `trazos` en `lib/laser.ts`). Probado con 16 fotos. Debajo dice que es ilustrativo.
  - Foto en el grabado: el mismo dibujo (el que eligió Santi), unas tres veces más rápido (`isnet-640.onnx`, mismos pesos con entrada de 640). Si la foto no da, muestra "Tu imagen" y sugiere probar con otra. Si se corta la señal, prueba una vez más.
  - Combos en Grabados (Santi: "lo de los combos no me lo hiciste"): sección con Manada, Matero, Ruta y Asador, lo que sale por separado y lo que se paga (`combosGrabados`). "Armar el combo" lleva pieza por pieza, el descuento se aplica en el carrito y, si falta una pieza, el carrito la ofrece con el precio de combo. Sin precios reales dicen "Muy pronto". Nombres y ahorros de Ruta y Asador a confirmar.
