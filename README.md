# Calendario de Adviento 2026

Calendario de adviento para mi novia.

Aplicación React + Vite para un calendario personal con dos rutas públicas:

- Invitada: `/invite` (la raíz `/` también muestra esta vista).
- Administración: `/admin`.

El navegador consulta Supabase directamente. No se usan Edge Functions ni tokens. Cualquier persona que conozca el proyecto puede leer y cambiar el calendario, además de subir o borrar archivos. No uses este modo para datos privados.

## Configuración local

`.env.local` debe contener la URL y publishable key del proyecto:

```text
VITE_SUPABASE_URL=https://<project-ref>.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
```

```powershell
npm.cmd install
npm.cmd run dev
```

## Configuración de Supabase

La migración inicial bloquea el acceso del navegador. Para este modo público, aplica desde el SQL Editor las migraciones `202612020002_public_access.sql`, `202612020003_coupon_surprises.sql` y `202612020004_coupon_publish_constraint.sql`, en ese orden. No vuelvas a ejecutar la migración inicial en una base ya creada.

La primera migración permite lectura y escritura públicas y hace público el bucket `advent-media`. Todas las sorpresas y sus archivos quedan accesibles directamente; la interfaz solo muestra los días publicados hasta hoy y deja bloqueados los futuros.

La migración de cupones añade campos para código opcional, fecha de vigencia y condiciones, además del nuevo tipo de sorpresa `coupon`.

## Despliegue en Vercel

Configura `VITE_SUPABASE_URL` y `VITE_SUPABASE_PUBLISHABLE_KEY` en Vercel y usa esta carpeta como `Root Directory`. El `vercel.json` incluido resuelve las rutas de la SPA.

## Comprobación

```powershell
npm.cmd run build
```

Prueba `/invite` y `/admin`, incluidos los tipos de contenido, la carga de medios y los cupones. No hay Edge Functions que desplegar.
