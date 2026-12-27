# Cápsulas del tiempo: guía para quien siga

Leer antes de tocar `modules/capsula/`. Lo común del cielo 3D está en `docs/cielo-e-inicio.md`; varias piezas y estilos (`.gal-*`, `.car-*`, `.lt-*`, `Dialogo`, `useVentanas`, `useResumen`) son de la galería, las cartas y la línea de tiempo.

## Estado
- Construida en la rama `claude/project-thread-0auxgi`, sobre la de la línea de tiempo (PR 8). **No fusionar hasta que ricardo lo pida.**
- ricardo eligió dejar el módulo completo directamente, sin imágenes de propuesta (2026-12-27).

## Qué hace
- **Dos clases de cápsula:** con fecha, o «Ábrela cuando…» (me extrañes, tengas un mal día…), que espera un momento y no una fecha.
- **Adentro caben** una carta, hasta 12 fotos (de la galería o nuevas), una nota de voz de hasta 3 minutos y una canción de la música del sitio que suena al abrirla. Sin video: ocupa demasiado para el plan gratuito.
- **Para quién:** la otra persona, los dos o uno mismo. Las propias no las ve la otra persona.
- **Órbita:** cada cápsula es un eclipse. Asoma más luz cuanto menos falta; las de un momento son anulares. El color dice de quién es: rosado Sarai, dorado Ricardo, malva para los dos, crema para uno mismo.
- **Abrir:** se mantiene presionado el botón o el eclipse 1,6 segundos, para que nadie la abra sin querer. Con el teclado basta una pulsación. Se abre una sola vez; después se puede volver a ver.
- **Preparar:** cada cosa que se guarda suma luz. El texto queda como borrador en el dispositivo; las fotos nuevas y la voz solo mientras la página siga abierta.
- **Sellada no se puede cambiar ni leer**, ni siquiera por quien la escribió. Solo esa persona puede eliminarla.
- **Ver todas:** lista por lo que falta para abrirse. Es la única vista sin WebGL o con movimiento reducido.
- **Inicio** muestra si hay una lista para abrir, los días para la próxima o cuántas esperan un momento.

## Datos
- `capsulas`: lo que se ve desde que se sella (título, fecha o momento, qué lleva). `capsulas_contenido`: lo de adentro. Depósito privado `capsulas` para fotos nuevas y voz.
- **El sello lo cuida la base de datos** (`supabase/migrations/20261227021907_capsulas_completas.sql`): nadie lee el contenido ni los archivos antes de abrirla, solo la abre quien la recibe, nunca antes de la fecha, y no se puede volver a sellar. Quien administra Supabase sí puede ver las tablas.
- Se crea con la función `sellar_capsula`, que guarda las dos partes a la vez.
- La tabla anterior, `capsules`, sigue existiendo porque la usa el sitio publicado. El módulo nuevo no la lee. Al fusionar, preguntar a ricardo si se borra.
- Las fotos de la galería se guardan como referencia: no ocupan espacio, y si se eliminan de la galería la cápsula avisa que ya no están.
- Una nota de voz de un minuto pesa cerca de 0,5 MB (MP3 a 64 kbps, `voz.ts`).
- Se lee y escribe desde el navegador (`datos.ts`), no con acciones del servidor: estas pierden la entrada del historial que permite cerrar con «atrás».
- Las fechas se eligen y se muestran en hora de Chile (`fechas.ts`).
- **Correos (en pruebas, solo a ricardo):** uno al sellarla y otro cuando llega su fecha (`modules/capsula/correo.ts`). De las cápsulas «Para mí» de Sarai no se envía ninguno mientras los correos lleguen a ricardo. Ver `docs/correos.md`.

## Cómo funciona
- `escena.ts` se entrega al cielo por `celebracion.crear`; `mando.ts` es lo que comparten HTML, gestos y escena. Desde la escena Cápsulas de Inicio, su eclipse se vuelve el primero de la órbita.
- El eclipse (`sombreadores.ts`) es un astro con un disco oscuro delante. `uLuz` corre un poco el disco, `uAnular` reparte la luz alrededor, `uCarga` es el sello a punto de romperse y `uAbre` retira el disco.
- La cápsula del taller usa la clave `nueva`; al sellarse toma el identificador real sin volver a crearse.
- Las medidas de `disponer` y las de `app/globals.css` deben coincidir.
- Al abrir una, no cambia de lugar hasta la próxima visita (`recien`), aunque ya no cumpla el filtro.
- Si trae canción o voz, la música del sitio se calla y vuelve al cerrarla. La canción espera mientras suena la nota de voz.

## Qué comprobar
- `npx tsc --noEmit`, `npm run build` y `npx eslint modules/capsula modules/cielo modules/musica`.
- Abrir manteniendo presionado y con el teclado, soltar antes de tiempo, sellar con y sin red, recuperar un borrador, eliminar, «atrás» en el celular y que las dos cuentas vean lo que les toca.
- Falta un celular real, Safari y iPhone: se probó con un navegador simulado, un micrófono simulado y cápsulas inventadas.
