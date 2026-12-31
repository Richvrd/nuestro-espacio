# Música: guía para quien siga

Leer antes de tocar `modules/musica/` o los estilos `.musica-*` y `.disco*`.

## Decisiones de ricardo
- No quiere canciones en el repositorio. Vio una propuesta con YouTube y la descartó: sus reglas obligan a mostrar siempre el video.
- Cerrar la vista no detiene la música: queda un disco pequeño en la barra.
- No hay control de volumen propio; se usa el del dispositivo.

## Cómo funciona
- `useReproductor` maneja un solo `<audio>` que vive en la barra superior, dentro del layout, así que no se corta al cambiar de página. No descarga nada hasta que se abre Música.
- **Datos:** fila en `public.canciones` y archivo en el depósito privado `canciones` (50 MB por archivo, solo audio). Solo las dos cuentas de la pareja pueden ver, agregar o quitar. La vista previa y el sitio publicado usan los mismos datos: quitar una canción la quita en ambos.
- **Direcciones temporales:** duran una semana y se guardan en el equipo para que el navegador reutilice lo ya descargado (el plan gratuito incluye 5 GB de descargas al mes). Si una vence, `alFallar` la renueva una vez. Se borran al cerrar sesión.
- **Subir:** empieza al elegir el archivo, mientras se revisan título y artista. Se propone «Título - Artista» a partir del nombre del archivo, porque las etiquetas de los MP3 suelen venir sucias. Si se cancela, el archivo se borra.
- **Compresión** (`comprimir.ts`): a los MP3 se les quita la carátula incrustada, sin tocar el sonido. Si superan 160 kbps, se vuelven a codificar a 128 kbps con lamejs en un Web Worker. Las ligeras no se comprimen porque perderían calidad. Si algo falla o la canción dura más de 15 minutos, se sube la original.
- **Disco:** imágenes ya dibujadas en `public/musica/` y CSS, sin WebGL. El planeta depende del lugar en la lista. `.musica-vista` está en `SELECTOR_VENTANA` de `modules/cielo/escena.ts`: el cielo se detiene mientras la vista está abierta.
- **Reproducciones** (`escucha.ts`): cada vez que se escuchan 30 segundos de verdad se agrega una fila en `public.reproducciones`, para la canción del año (`docs/aniversario.md`). Mover el arco no cuenta. Si no se puede anotar, la música sigue igual. Al quitar una canción se van sus reproducciones.
- **Cumple mes:** `components/layout/musica.ts` permite callar la música y devolverla.
- La vista se dibuja dentro de `#app` para quedar debajo de la barra en computadora. En celular la tapa.

## Qué comprobar
- Pantallas de 320×568, 412×707, 768×1024, 800×360, 1024×640 y 1440×810, con pocas canciones y con muchas.
- Subir una pesada y una ligera, cancelar, un archivo que no es audio, dirección vencida, siguiente al terminar y cumple mes con música sonando.
