# sanzo-marca — web madre de Sanzo

Portada de la marca Sanzo: desde acá se elige a qué Sanzo entrar (Pets, Grabados y los que vengan).
Next.js + TypeScript + Tailwind, misma paleta y letra que la tienda (`sanzo-web`).

- Correr en local: `npm install` y `npm run dev` → http://localhost:3020
- Todo lo editable (marcas, textos, fotos, links) está en `data/marcas.ts`.
- Sumar una marca nueva: agregar un objeto a `marcas` en `data/marcas.ts`. Mientras no esté lista, `proximamente: true`.
- La tarjeta de Pets lleva a la tienda que ya está online (`NEXT_PUBLIC_URL_PETS`, por defecto https://sanzo-web.vercel.app).

## Estado (20/12/2026)

Solo en local, en la rama `marca-sanzo`. Nada publicado ni commiteado.

## Pendiente para publicar

1. Elegir y comprar el dominio (NIC Argentina para `.com.ar`).
2. Crear el proyecto en Vercel con root directory `sanzo-marca` y conectar el dominio.
3. Decidir cómo queda Pets: `pets.<dominio>` apuntando a `sanzo-web`, o `<dominio>/pets`.
4. Definir qué vende Sanzo Grabados además de chapitas (hoy la página manda las chapitas a la tienda y lo demás a WhatsApp).
5. Fotos propias de Grabados (hoy usa la pieza de IG de las chapitas).
