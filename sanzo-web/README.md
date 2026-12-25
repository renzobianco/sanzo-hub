# sanzo — tienda

Landing de venta de un solo scroll con checkout propio. Next.js + TypeScript + Tailwind, lista para Vercel.

## 1. Correrlo en local

```bash
npm install
npm run dev
```

Abrí http://localhost:3000. Sin variables de entorno, los pedidos se imprimen en la terminal en vez de mandarse por mail.

## 2. Fotos

- Subí las fotos a `public/productos/` (podés armar carpetas: `public/productos/kit/1.jpg`).
- En `data/products.ts`, en el producto que corresponda, poné las rutas **sin** `public`:

```ts
imagenes: ["/productos/kit/1.jpg", "/productos/kit/2.jpg"],
```

- La primera foto es la principal; si hay varias, van cambiando solas. En productos individuales, solo fotos del producto (sin perros).
- Proporción recomendada: 4:5 vertical (ej. 1080×1350). Combos: 5:4.
- Fotos del hero (van rotando): `sitio.hero.imagenes` en `data/products.ts`.
- Logo: subí `public/logo-sanzo.png` y aparece solo (hasta entonces se muestra el texto "sanzo").
- Imagen para compartir en redes (Open Graph): para usar una foto, borrá `app/opengraph-image.tsx` y poné `app/opengraph-image.jpg` (1200×630).

## 3. Precios, links de pago, envíos y contador

Todo en `data/`:

| Qué | Dónde |
|---|---|
| Precio de cada producto | `data/products.ts` → `precio: 45000` (`null` = "Precio próximamente" y botón deshabilitado) |
| Link de Mercado Pago | `data/products.ts` → `linkPago: "https://mpago.la/..."` |
| Contador "Quedan X de 50 kits" | `data/products.ts` → `contadorKits.restantes` (`null` lo oculta) |
| Guía de talles | `data/products.ts` → `guiaTalles` |
| Textos (barra superior, hero, FAQ, redes, mail) | `data/products.ts` → `sitio` y `preguntas` |
| Producto disponible o no | `data/products.ts` → `disponible: false` |
| Precio de envío por zona | `data/envios.ts` → `zonas[].precio` (`null` = "A cotizar") |

Envío gratis por producto: `envioGratis: true` en `data/products.ts` (si el carrito lo tiene, el envío es gratis para todo el pedido). Hoy ninguno lo tiene.

**Cobro con Mercado Pago (Checkout Pro):** con `MP_ACCESS_TOKEN` cargado en Vercel, al confirmar el pedido el cliente va a la página de pago de Mercado Pago con el total exacto del carrito (productos, personalización y envío). Ahí paga con tarjeta de crédito, débito (sin cuenta) o con su cuenta de MP, y vuelve a `/gracias`. El número de pedido llega a MP como referencia externa. Si el envío está "a cotizar", no hay total cerrado: el pedido se registra y le escribís con el link.

**Pagar con tarjeta dentro de la web (Checkout API):** con `MP_PUBLIC_KEY` cargado además del token, el checkout muestra dos botones: "Pagar con Mercado Pago" (lo de arriba) y "Pagar con tarjeta". Con tarjeta, el pedido se registra igual y aparece el formulario de tarjeta de Mercado Pago (Card Payment Brick, `components/checkout/PagoTarjeta.tsx`) sin salir de la web. Los datos de la tarjeta los toma el formulario de MP (nunca pasan por nuestro servidor); `/api/pago-tarjeta` cobra con el token y el total guardado del pedido. Lo demás (ventas en el Hub, avisos, mail, Meta) lo hace `/api/mp-webhook`, como con Checkout Pro. Sin `MP_PUBLIC_KEY`, queda un solo botón ("Pago seguro") que lleva a Mercado Pago.

**Pedidos en Sanzo Hub:** con `SUPABASE_URL` y `SUPABASE_ANON_KEY` cargados, cada pedido se guarda también en "Pedidos web" del Hub (`lib/hub.ts`), con las ventas ya traducidas a los productos del Hub (los combos se parten en piezas, con el precio repartido según lo que vale cada una suelta). Cuando Mercado Pago avisa que el pago se aprobó (`/api/mp-webhook`, se consulta el pago a MP antes de creerle), se pasan solas a Ventas: descuentan stock y suman a la ganancia. Los "a coordinar" se confirman a mano en el Hub. La parte de la base está en `sanzo-hub/supabase/migrations/005_web_orders.sql`.

Sin `MP_ACCESS_TOKEN`, solo redirige al `linkPago` fijo del producto cuando el pedido es un único producto, 1 unidad, sin envío a cobrar; en cualquier otro caso muestra "Pedido recibido".

## 4. Variables de entorno en Vercel

Settings → Environment Variables:

| Variable | Para qué |
|---|---|
| `RESEND_API_KEY` | API key de [Resend](https://resend.com) para mandar el mail de cada pedido |
| `PEDIDOS_EMAIL` | Mail donde llegan los pedidos (podés poner varios separados por coma) |
| `NTFY_TOPIC` | Opcional. Nombre del tema de la app ntfy para recibir en el celular un aviso por cada pedido y cada pago aprobado (cada socio se suscribe a ese tema en la app). Sin esto no se manda nada |
| `PEDIDOS_FROM` | Opcional. Remitente, ej. `sanzo <pedidos@tudominio.com>`. Tiene que ser de un dominio verificado en Resend. Si no lo ponés, se usa `onboarding@resend.dev`, que **solo** manda al mail de tu cuenta de Resend |
| `MP_ACCESS_TOKEN` | Access Token de **producción** de Mercado Pago (Tus integraciones → tu aplicación → Credenciales de producción). Activa el pago online. Después de cargarlo, hacé Redeploy |
| `MP_PUBLIC_KEY` | Public Key de **producción** de la misma aplicación de Mercado Pago (al lado del Access Token). Activa "Pagar con tarjeta" dentro de la web. Después de cargarlo, hacé Redeploy |
| `SUPABASE_URL` | Misma base que Sanzo Hub: el valor de `VITE_SUPABASE_URL` del proyecto sanzo-hub. Manda los pedidos a "Pedidos web" del Hub |
| `SUPABASE_ANON_KEY` | El valor de `VITE_SUPABASE_ANON_KEY` del proyecto sanzo-hub (la llave pública, nunca la secret) |
| `NEXT_PUBLIC_SITE_URL` | Opcional. URL final del sitio (ej. `https://sanzo.com.ar`) para las previews en redes |
| `GMAIL_USUARIO` | Gmail desde el que le llega al cliente el mail "Recibimos tu pago" cuando Mercado Pago aprueba el pago: `sanzopets@gmail.com` |
| `GMAIL_CLAVE_APP` | Contraseña de aplicación de ese Gmail (Cuenta de Google → Seguridad → Verificación en 2 pasos activada → [Contraseñas de aplicaciones](https://myaccount.google.com/apppasswords)). Son 16 letras; no es la clave del mail. Sin esto no se manda la confirmación |
| `GRABADOS_GMAIL_USUARIO` | Gmail de Sanzo Grabados: de acá le llegan al cliente los mails de los pedidos que son solo de Grabados. Sin esto salen de `GMAIL_USUARIO` |
| `GRABADOS_GMAIL_CLAVE_APP` | Contraseña de aplicación de ese Gmail (se saca igual que la de arriba) |
| `NEXT_PUBLIC_META_PIXEL_ID` | Pixel de Meta: `27096330653398044`. Sin esto no se carga el Pixel ni se manda nada a Meta. Después de cargarlo, Redeploy (es pública: se mete en el código al compilar) |
| `META_CAPI_TOKEN` | Token de la API de Conversiones (Administrador de eventos → el conjunto de datos → Configuración → Generar token de acceso). Secreto |
| `META_TEST_EVENT_CODE` | Opcional, solo para probar: el código de "Probar eventos". Con esto, los eventos del servidor salen como prueba. Sacarlo al terminar |
| `ML_CLIENT_ID` | App ID de la app de Mercado Libre (developers.mercadolibre.com.ar → Mis aplicaciones). Con esto y la siguiente, las ventas de ML entran solas al Hub |
| `ML_CLIENT_SECRET` | Clave secreta de esa misma app. Secreta. Después de cargar las dos: Redeploy y abrir `/api/ml/conectar` una vez para conectar la cuenta |

**Meta (Pixel + API de Conversiones):** `lib/meta/`. Cada evento del embudo (PageView, ViewContent, AddToCart, InitiateCheckout, AddPaymentInfo, Contact) sale por el Pixel y por el servidor (`/api/meta`) con el mismo `event_id`, y Meta los junta. La compra (Purchase) la manda el servidor cuando Mercado Pago aprueba el pago (`/api/mp-webhook`), con el valor real y los datos del checkout hasheados; en `/gracias` el Pixel manda la misma con el mismo `event_id`. `middleware.ts` pone las cookies `sz_uid`, `_fbp`, `_fbc` (si llega con `fbclid`) y `sz_utm`. Catálogo para anuncios dinámicos: `/catalogo-meta` (CSV).

**Mercado Libre:** `lib/mercadolibre.ts`. La app de ML tiene como URL de redirección `https://sanzo-web.vercel.app/api/ml/conectar` y como URL de notificaciones `https://sanzo-web.vercel.app/api/ml/aviso`, con los temas Orders (orders_v2) y Questions. Cada venta pagada se carga en "Pedidos web" con id `ML-…` y canal `mercadolibre`, y pasa sola a Ventas (canal Mercado Libre) con lo que se queda ML en `comisionML`. `/api/ml/sincronizar` trae lo de los últimos 30 días (Vercel lo corre todos los días, `vercel.json`). Las preguntas avisan al celu (ntfy) y se responden desde la pestaña Mercado Libre del Hub.

Si el mail falla, el pedido igual queda en los logs de Vercel (Runtime Logs).
