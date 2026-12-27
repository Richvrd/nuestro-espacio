# Galería: guía para quien siga

Leer antes de tocar `modules/galeria/`, los álbumes, la subida de fotos o las fotos que usan Inicio y el cumple mes. Lo común del cielo 3D está en `docs/cielo-e-inicio.md`.

## Estado
- Construida en la rama `claude/project-thread-94jcng`, sobre la de la música (PR 5). **No fusionar hasta que ricardo lo pida.**
- ricardo aprobó el plan y las imágenes el 2026-12-27. Si le gusta el resultado, la misma idea se lleva a cartas, línea de tiempo, cápsulas y películas; no empezar esos módulos antes.

## Qué hace
- **Anillos:** el planeta de Inicio visto de cerca. Cada mes es un anillo y sus fotos viajan en él. Se gira arrastrando a los lados, se cambia de mes con la rueda, arrastrando arriba o abajo, o con las lunas de los meses. Los álbumes son lunas que se abren en una constelación.
- **Ver todo:** filas ajustadas al ancho, por mes, con filtros y búsqueda. El navegador recuerda la última vista usada.
- **Foto abierta:** título, descripción, fecha y autor; marcar como especial, editar, cambiar de álbum, usar como portada, ver completa y eliminar (la foto se deshace en polvo de sus propios colores).
- **Agregar recuerdos:** varias fotos a la vez, con un álbum existente o nuevo. Si alguna falla, las demás quedan guardadas y se reintenta solo la que faltó.

## Datos
- `photos.tomada_en` es el día de la foto y con él se ordena todo. `date` (texto) y `uploaded_by` siguen existiendo para el sitio publicado, pero no se deben usar: guardaban el mes de subida y siempre `user`. El autor real es `subida_por`.
- `miniatura` (640 px), `muestra` (24 px en texto, para el polvo y el fondo mientras carga), `ancho` y `alto` se crean en el dispositivo al subir. Las fotos anteriores se completan solas la primera vez que se ven en la galería.
- `albums.portada_id` no tiene clave foránea **a propósito**: una segunda relación entre `albums` y `photos` rompe la consulta `albums(photos)` del sitio publicado.
- La galería lee de la vista `galeria` y de las funciones `galeria_meses` y `galeria_elementos` (24 elementos por vez). Todas respetan los permisos de la pareja.
- Al eliminar un álbum, sus fotos se conservan.
- La vista previa y el sitio publicado comparten la base: lo que se sube o elimina en uno cambia en el otro.

## Cómo funciona
- El día de la foto sale de los datos de la cámara; si no los hay, del nombre del archivo (`IMG-20261115-…`) y, al final, de la fecha del archivo (`preparar.ts`). Se puede corregir antes y después de subirla.
- `escena.ts` se entrega al cielo por `celebracion.crear`, igual que el cumple mes, así que no hay un segundo lienzo. `app/(app)/galeria/layout.tsx` la conecta.
- El HTML, los gestos (`gestos.ts`) y la escena comparten el objeto `mando` y las listas de `lista.ts`, que se leen en cada cuadro sin pasar por React. Las posiciones salen de `disposicion.ts`.
- `imagenes.ts` carga primero lo visible y suelta lo que ya no se ve.
- Sin WebGL o con movimiento reducido se usa «Ver todo», y los álbumes se abren como cuadrícula.
- El botón atrás del teléfono cierra lo que esté abierto (`useVentanas.ts`).

## Errores ya resueltos que no hay que repetir
- **Polvo y anillos invisibles.** El material `luz()` suma colores según su transparencia: el sombreador debe devolver `vec4(color, alfa)`, sin multiplicar. `cuerpo()` sí espera el color ya multiplicado.
- **«Ver todo» llegaba al mes equivocado.** El alto de los meses cambia al cargar; se mantiene el mes elegido como objetivo hasta que la persona se desplaza.
- **Álbum repetido al reintentar una subida.** El álbum recién creado se recuerda entre intentos.

## Qué comprobar
- `npx tsc --noEmit`, `npm run build` y `npx eslint modules/galeria modules/cielo modules/cumplemes` sin errores.
- Subir varias fotos (una de WhatsApp y una de la cámara), cortar la red a mitad, editar la fecha, mover de álbum, elegir portada, eliminar, y el botón atrás en el celular.
- Teléfono vertical y acostado (820×380), y movimiento reducido.
- Hecho solo con navegadores simulados y una base local: falta un celular real, Safari y iPhone.
