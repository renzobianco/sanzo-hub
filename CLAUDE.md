# Seguridad del búnker: reglas al agregar cosas

El ingreso (mail + contraseña + Google Authenticator, `sanzo-hub/src/components/Ingreso.jsx`) envuelve toda la app: las
pantallas y componentes nuevos quedan protegidos solos y se publican como siempre. La base se cierra con
`sanzo-hub/supabase/migrations/008_cerrar_base.sql` (`008_deshacer.sql` la vuelve a abrir).

Solo hay que hacer algo más en estos casos:

- **Tabla nueva:** activar RLS y crear la política `socios` (`to authenticated using (public.es_socio()) with check (public.es_socio())`). Nunca `anon`.
- **Bucket de fotos nuevo:** sumarlo a la política `socios fotos`.
- **Función de base nueva:** `security invoker` y `revoke execute ... from public, anon`.
- **Función nueva de servidor que lea la base:** usar `SUPABASE_SECRET_KEY` (nunca con `VITE_` ni en el navegador).
- **Ruta nueva de la web que solo use el Hub:** validar con `sinSesion` (`sanzo-web/lib/sesionHub.ts`).
- **Ruta nueva del Hub que llame un servicio externo sin sesión** (webhook, tarea programada): exceptuarla en `sanzo-hub/middleware.js`, comprobando su firma.

Vercel solo publica el proyecto cuya carpeta cambió **en el último commit**: si un push trae cambios de la web y del Hub
en commits distintos, verificar que se hayan publicado los dos.
