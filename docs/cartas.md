# Cartas: guía para quien siga

Leer antes de tocar `modules/cartas/` o las cartas que muestra Inicio. Lo común del cielo 3D está en `docs/cielo-e-inicio.md`; varias piezas y estilos (`.gal-*`, `Dialogo`, `useVentanas`) son los de la galería (`docs/galeria.md`).

## Estado
- Construida en la rama `claude/project-thread-fdwkg7`, sobre la de la galería (PR 6). **No fusionar hasta que ricardo lo pida.**
- ricardo pidió hacerla directamente, sin imágenes de propuesta (2026-12-27).

## Qué hace
- **Rosa:** la de la escena Cartas de Inicio. Cada pétalo de la corona es una carta: rosado si la escribió Sarai, dorado si la escribió Ricardo, con la luz del ánimo adentro. Se gira arrastrando, con la rueda o con las flechas. Los pétalos sin carta se ven apenas.
- **Sin leer:** para quien la recibe es un capullo que late; al abrirla florece y se vuelve hoja.
- **Ver todas:** lista por mes con filtros y búsqueda, sin distinguir tildes. El navegador recuerda la vista usada.
- **Escribir:** un pétalo crece con el texto y, al enviar, la hoja se pliega y vuela a su lugar. Cada cambio queda como borrador en el dispositivo, también al editar.
- Solo quien escribió una carta puede editarla o eliminarla. Al eliminarla, el pétalo se deshace en polvo.

## Datos
- Tabla `letters`, sin cambios. `unread` lo apaga solo la persona que recibe la carta (antes también lo apagaba quien la escribió al abrirla). El sitio publicado conserva ese error hasta que se fusione.
- Se lee y escribe desde el navegador (`datos.ts`), no con acciones del servidor: estas vuelven a dibujar la página y pierden la entrada del historial que permite cerrar con «atrás».
- **Correo (en pruebas, solo a ricardo):** al enviar una carta nueva, `enviarCarta` pide el aviso (`modules/cartas/correo.ts`). Lleva el asunto, nunca el texto. Editar una carta no avisa. Ver `docs/correos.md`.

## Cómo funciona
- `escena.ts` se entrega al cielo por `celebracion.crear`; `mando.ts` es lo que comparten HTML, gestos y escena.
- La corona tiene 11 lugares (`PETALOS`). Con menos cartas hay principio y fin; con 11 o más da la vuelta y las de atrás se relevan.
- El lugar -1 es el pétalo que se está escribiendo. Al enviar, la lista corre un lugar y ese pétalo pasa a ser la primera carta.
- Las medidas de `disponer` en `escena.ts` y las de `app/globals.css` deben coincidir. La duración con que la hoja espera al pétalo es `--espera`.
- `Frente.tsx` resume la carta del frente hasta que cabe entre el título y los filtros; no fijar alturas a mano, porque el asunto puede ocupar varias líneas.
- Los asuntos con mayúsculas seguidas usan la letra de los títulos (`titulo.ts`): con la manuscrita no se leían.
- Sin WebGL o con movimiento reducido solo existe la lista.

## Qué comprobar
- `npx tsc --noEmit`, `npm run build` y `npx eslint modules/cartas modules/cielo modules/galeria`.
- Abrir una sin leer, pasar a la siguiente, editar, eliminar, enviar con y sin red, recuperar un borrador, y «atrás» en el celular.
- Falta un celular real, Safari y iPhone: se probó con un navegador simulado y cartas inventadas.
