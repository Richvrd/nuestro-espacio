# Línea de tiempo: guía para quien siga

Leer antes de tocar `modules/timeline/`. Lo común del cielo 3D está en `docs/cielo-e-inicio.md`; varias piezas y estilos (`.gal-*`, `.car-*`, `Dialogo`, `useVentanas`, `useResumen`) son de la galería y de las cartas.

## Estado
- Construida en la rama `claude/project-thread-tab7p0`, sobre la de las cartas (PR 7). **No fusionar hasta que ricardo lo pida.**
- ricardo pidió hacerla directamente, sin imágenes de propuesta (2026-12-27).

## Qué hace
- **Viaje:** un hilo de estrellas que se aleja. Cuanto más lejos, más atrás en el tiempo. Se recorre con la rueda, arrastrando, con las flechas o con la línea de abajo. Al cambiar de año se cruza un aro de luz.
- **Constelaciones:** el momento del frente despliega el dibujo de su categoría (`figuras.ts`): brote, velero, corona, casa o corazón. La intensidad es el tamaño de la estrella; los muy especiales llevan un aro.
- **Revivir desde el principio:** va al primer momento y vuelve solo hasta el más reciente. Cualquier gesto lo detiene.
- **Momento abierto:** texto, nota de los dos, cuánto llevaban juntos ese día y las fotos de la galería tomadas en esa fecha.
- **Crear y editar:** lo que se elige se ve al momento en el cielo. Queda como borrador en el dispositivo. No admite fechas futuras.
- **Ver todos:** lista por año con filtros y búsqueda, sin distinguir tildes.

## Datos
- Tabla `moments`, sin cambios. Las dos personas pueden editar y eliminar cualquier momento, como antes.
- `private_note` la ven las dos personas; por eso dice «Solo de ustedes».
- «Llevaban … juntos» se calcula con `COUPLE.startDate`.
- Se lee y escribe desde el navegador (`datos.ts`), no con acciones del servidor: estas vuelven a dibujar la página y pierden la entrada del historial que permite cerrar con «atrás».

## Cómo funciona
- `escena.ts` se entrega al cielo por `celebracion.crear`; `mando.ts` es lo que comparten HTML, gestos y escena. Desde la escena Momentos de Inicio, el corazón de estrellas se vuelve hilo.
- La lista va del más reciente (0) al más antiguo. En el hilo, el más antiguo está en 0 y los demás son negativos: así, agregar uno reciente no mueve los anteriores.
- La distancia entre estrellas crece con el tiempo que pasó, pero cada vez menos (`repartir`).
- `curva` en `escena.ts` y `CURVA` en `sombreadores.ts` deben coincidir, igual que las medidas de `disponer` y las de `app/globals.css`.
- Estrellas, trazos y aros van en dos mallas que se rehacen en cada cuadro: una detrás del velo y otra delante, para el momento que se lee o se crea.
- El hilo se apaga donde hay texto (`despejado`).
- Sin WebGL o con movimiento reducido solo existe la lista.

## Errores del módulo anterior, ya resueltos
- Si fallaba al guardar, el botón quedaba bloqueado y no se avisaba. Si fallaba al eliminar, el momento desaparecía de la pantalla aunque seguía guardado.
- El resumen contaba como «hitos» los de intensidad muy especial, no los de la categoría Hito.
- Categorías, símbolos y años no se podían usar con el teclado.
- Dos momentos del mismo día podían cambiar de orden.

## Qué comprobar
- `npx tsc --noEmit`, `npm run build` y `npx eslint modules/timeline modules/cartas modules/cielo modules/galeria`.
- Crear con y sin red, recuperar un borrador, editar la fecha, eliminar, revivir y «atrás» en el celular.
- Falta un celular real, Safari y iPhone: se probó con un navegador simulado y momentos inventados.
