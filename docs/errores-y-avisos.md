# Errores y avisos: guía para quien siga

Leer antes de tocar `modules/tropiezo/`, los `error.tsx`, `public/sw.js` o los avisos (`useToast`).

## Página de error
- Los dos planetas de Inicio, separados, con el hilo de luz cortado. Al volver a intentar, el hilo se une. Plan aprobado por ricardo el 2026-12-27.
- `Tropiezo`: algo falló. `Separados`: solo el dibujo, para la página que no existe. `ModuloFallido`: no llegaron los datos de un módulo, con su cielo a la vista. `SeccionFallida`: una escena de Inicio.
- El 3D (`escena.ts`) se dibuja en el lienzo del cielo con `celebracion.crear`, como los módulos. `PlanetasQuietos` es la versión en CSS: sin WebGL, con movimiento reducido o en `app/global-error.tsx`, que reemplaza al layout raíz.
- Las posiciones de los planetas están en `disponer` (`escena.ts`) y se repiten en `app/globals.css`, `PlanetasQuietos.tsx` y `public/sin-conexion/pagina.html`.
- `useReintento` pregunta primero si el sitio responde: sin red, Next recargaría la página entera. Lo intenta solo cuando vuelve la conexión.
- Después de fallar otra vez, Next vuelve a crear la página de error. `separados` guarda cuánto se unió el hilo para que no salte.

## Sin internet
- `public/sw.js` muestra `public/sin-conexion/pagina.html` si una página no se puede abrir. No guarda páginas, fotos ni datos. Si cambia un archivo de su lista, subir el número de `GUARDADO`.
- Solo se registra en producción (también en las vistas previas).
- `sin-conexion/` y `manifest.webmanifest` no pasan por el inicio de sesión: ver `matcher` en `middleware.ts`.

## Inicio
- Cada consulta lanza su error y `conAviso` (`app/(app)/inicio/page.tsx`) lo muestra en su escena. No volver a usar `data || []`: un fallo se veía como «Todavía no hay cartas para ti».

## Avisos
- `useToast()` con `success`, `error` y `warning`. El tiempo depende del largo del texto; los errores duran más y se detiene al pasar el puntero.
- Van en un `popover` para verse sobre los `<dialog>`. Mientras hay una ventana abierta se ven, pero no se pueden cerrar con el botón: se van solos.
- En vertical salen al centro, sobre los botones de abajo.

## Ícono
- `app/favicon.ico`, `app/icon.png`, `app/apple-icon.png` y `public/icono-*.png` usan los planetas de `public/musica`.
