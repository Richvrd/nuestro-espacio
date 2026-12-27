# Cielo 3D, Inicio, Señal y cumple mes: guía para quien siga

Leer antes de tocar `modules/cielo/`, `modules/inicio/`, `modules/senal/`, `modules/cumplemes/`, la barra superior o los estilos de Inicio. El estado de cada tarea está en `pendientes_implementar.md` (11, 14, 15 y 17).

## Estado
- Todo vive en la rama `inicio-dos-planetas` ([PR 2](https://github.com/Richvrd/nuestro-espacio/pull/2), incluye lo del PR 1). **No fusionar hasta que ricardo lo pida**: `main` se publica solo en nuestro-espacio.space.
- Cada subida a la rama genera una vista previa en Vercel, y ahí ricardo prueba en su celular (Android, Chrome).

## Decisiones de diseño de ricardo
- Romántico, no tecnológico. El concepto «reloj orbital» se descartó por parecer una estación espacial.
- Paleta original: `#0c0b10 #c9a96e #b8756a #5a9ba5 #f0ece0`. Letras: Mea Culpa (firma), Cormorant Garamond (textos de Inicio) y Lora.
- El contador muestra años, meses, días y hora, no un total de días.
- Para un concepto visual nuevo quiere ver imágenes de propuesta antes de que se cambie la página.
- En celular, poca densidad: textos separados y sin recuadro azul al tocar.
- Cerrar sesión se llama **«Volver a la Tierra»**. El menú desplegable se cierra con una «X».
- «Escrito para ti» muestra solo cartas dedicadas a quien tiene la sesión abierta.
- **Correos: no enviar ninguno a Sarai mientras sean pruebas.** Si hace falta probar, solo a Ricardo.

## Cómo funciona
- Un solo lienzo de three.js, sin React Three Fiber, en `app/layout.tsx`. Se carga después del contenido. Sin WebGL se usa un respaldo en CSS (`.cielo-respaldo`); con movimiento reducido, la imagen queda casi fija.
- El HTML y el 3D comparten posiciones: `componer(ancho, alto)` en `modules/cielo/composicion.ts`. El CSS recibe `--u`, `--ox` y `--oy`. Si se mueve algo en un lado, hay que moverlo en el otro.
- «Vertical» es ancho/alto menor que 0,95: `esVertical` en TypeScript y `max-aspect-ratio: 19/20` en CSS deben coincidir.
- Comunicación del HTML al 3D: objetos `recorrido`, `pareja` y `senal` de `modules/cielo/`, que la escena lee en cada cuadro, sin pasar por React.
- Inicio tiene 6 escenas en bucle: Nosotros, Momentos, Galería, Cartas, Señal y Cápsulas. El total está en `ESCENAS` (`recorrido.ts`). Al agregar una, actualizar también `FASES` en `InicioInfinito.tsx`, las posiciones en `astros.ts` y la página.
- La escena Galería de Inicio lleva a `/galeria`: su planeta se acerca y pasa a ser el de los anillos (`desdeInicio` en `celebracion.ts`). Ver `docs/galeria.md`. Lo mismo ocurre con la rosa de la escena Cartas y `/cartas` (`docs/cartas.md`).

## Inicio de sesión
- El cielo se ve desde la Tierra: «Volver a la Tierra» trae hasta aquí y entrar es despegar. El horizonte, las estelas y las nubes del viaje están en `modules/cielo/viaje.ts`; el formulario, en `app/(auth)/login/LoginForm.tsx`.
- El formulario cambia `viaje.activo` (`modules/cielo/despegue.ts`, aparte para que la página no descargue three.js antes de tiempo) y la escena lo lee en cada cuadro. El viaje dura lo que tarde en abrirse Inicio y frena mientras aparecen los planetas.
- Despega con calma a propósito: si la contraseña no es correcta, apenas se elevó y vuelve a bajar.
- `loginAction` redirige desde el servidor. No cambiarlo para alargar el viaje: ver el punto 9 de `pendientes_implementar.md`.
- Con movimiento reducido o sin WebGL no hay viaje, solo el mensaje.

## Señal
- Mantener presionado el planeta propio envía un mensaje, escrito o al azar (`modules/senal/mensajes.ts`). Máximo `LARGO` = 400 caracteres, con el contador arriba del campo para que no lo tape el teclado.
- Un mensaje que no cabe se corta y aparece «Leer completo» (`Mensaje.tsx`). Las líneas visibles se definen con `--lineas` en `app/globals.css`.
- Recarga de 6 horas. Si las dos señales salen con menos de 30 minutos de diferencia, los planetas se funden en un corazón que late y cada latido lanza una onda. Sarai a la izquierda, Ricardo a la derecha.
- La fusión dura según el largo de los mensajes, con un mínimo de 26 segundos, y se detiene mientras se lee uno completo. Entretanto se ocultan los menús y `recorrido.bloqueado` impide cambiar de escena.
- **Datos:** tabla `public.senales` en Supabase (`supabase/migrations/`). La base de datos pone la fecha, exige las 6 horas, limita a 400 caracteres y solo admite a las dos cuentas de la pareja. Si cambia una cuenta, hay que actualizar los identificadores de sus políticas.
- `actions.ts` envía y marca como leída; `useSenal.ts` consulta cada 15 segundos con Inicio a la vista. La luna de Señal brilla si hay un mensaje sin leer.
- La fusión no se guarda aparte: se deduce de dos señales con menos de 30 minutos de diferencia. Cada persona la ve al entrar a Señal, aunque haya ocurrido antes, y una sola vez.
- **Sin modo de prueba** (ricardo, 2026-12-27): la sección es igual en la vista previa y en el sitio publicado, que comparten la base de datos. Lo que se envía desde la vista previa es real y se verá al publicar. Las señales antiguas con `prueba = true` no se muestran.
- **Correos:** al guardar una señal, `enviarSenal` avisa con `modules/senal/correo.ts`. Ver `docs/correos.md`.

## Cumple mes
- Elegido por ricardo: galaxia hecha con las fotos de la galería y final con faroles. El aniversario será **otro** evento, más desarrollado; por ahora el día 7 de febrero muestra este mismo con «Un año de nosotros».
- **Antes de pasar a `main`, quitar lo de prueba:** el bloque `cumple-prueba` de `CumpleMesEvento.tsx` y sus estilos, el campo `prueba` en `actions.ts` y `types.ts`, y `entorno.ts`. Las fotos ya son las reales de la galería, también en las vistas previas.
- **Cómo empieza** (pedido de ricardo): del día 7 al 11 de cada mes según la hora de Chile (`fechas.ts`), al terminar la entrada de Inicio, la órbita se recoge en un anillo que late alrededor de la estrella central. Al tocar la estrella, el anillo se abre en una sola onda y empieza el evento. No empieza solo porque los navegadores exigen un toque para permitir sonido.
  - El HTML avisa con `llamado` (`celebracion.ts`) y `astros.ts` mueve la línea y el polvo (`uRonda` en `sombreadores.ts`). La onda es la misma del latido de Señal (`leerOnda` en `fondo.ts`).
  - El tamaño del anillo es `anillo` en `composicion.ts`. En vertical, «Sarai» se corre un poco para dejarle lugar.
- Cada persona lo ve una vez. Se guarda en `anniversary_events` (`seen_by`) al llegar al mensaje o al salir antes.
- **Pruebas:** fuera de producción la estrella invita en cada carga, sin importar la fecha, y no se escribe en la base de datos. Después de verlo, «Repetir cumple mes» vuelve a formar el anillo. Así no se gasta el evento real.
- **Fotos** (pedido de ricardo, 2026-12-27): en la galaxia y en los faroles aparecen **todas** las de la galería. Las tres que se acercan salen al azar entre las del mes (`tomada_en`, no la fecha de subida) y, si no alcanzan, entre las de otras fechas (`sortear` en `reparto.ts`); cambian cada vez que empieza el evento. `obtenerFotosCumpleMes` las pide cuando la estrella invita, no al abrir Inicio.
  - Hasta 44 (30 en celular) llevan marco propio. Las demás van en `pequenas.ts`: un solo mosaico de textura y dos mallas instanciadas, para que la cantidad de fotos casi no cambie el costo. Empiezan con la `muestra` guardada en la tabla y las primeras 320 (160 en celular) se cambian por una versión de 128 px.
  - En el final, los faroles pequeños suben como un río: si las fotos no caben a la vez, van pasando.
  - Con pocas fotos, las que hay se repiten para llenar la galaxia. Con la galería vacía, el evento sigue sin fotos.
  - **Texto de las tres fotos** (pedido de ricardo, 2026-12-27: se cortaba en el celular y no se alcanzaba a leer): va en Lora, no en la manuscrita, con fondo propio, unos 6 segundos. Es la descripción o, si no hay, el título. `lugarDestacada` en `escena.ts` mide el alto del texto y achica la foto para que quepan los dos. Se muestra completo hasta 240 caracteres (`LEIBLE`); más que eso no alcanza a leerse y se corta con «…».
  - Si `/_next/image` falla o agota su cupo, las fotos con marco usan el archivo guardado.
- **Cómo se dibuja:** `celebracion.crear` (`modules/cielo/celebracion.ts`) le entrega al cielo la función que crea el evento; mientras existe, el cielo la dibuja en el mismo lienzo. `escena.ts` calcula cada cuadro solo a partir del tiempo, y los tiempos están en `guion.ts`. El reparto usa azar con semilla: girar el teléfono o bajar la resolución no mueve las fotos.
- Los textos de cada foto y del mensaje son HTML, con su posición en `app/globals.css`; «Feliz cumple mes» y «Y todos los que vienen» son partículas.
- **Sonido** (`sonido.ts`): una sola pista, `public/cumple-mes/evento.mp3` (unos 930 KB), con música y efectos ya mezclados. Se descarga cuando la estrella invita. Los primeros 1,6 segundos (`PREVIA`) son la onda.
  - Está ajustada a los tiempos de `guion.ts` con tres fotos destacadas. **Si cambian esos tiempos, hay que volver a crearla** con `componer.py`, guardado en los archivos del proyecto (`cumple-mes/sonido/`), fuera del repositorio. Con menos fotos salta de a 8,4 segundos, que son tres compases exactos.
  - La animación sigue a la pista, no al revés; así el sonido no se corta en equipos lentos.
  - La música del sitio se calla durante el evento y vuelve al terminar (`components/layout/musica.ts`; ver `docs/musica.md`).
- Con movimiento reducido, sin WebGL o si se pierde el lienzo a mitad de camino se muestra `CumpleMesQuieto`, sin animación.

## Errores ya resueltos que no hay que repetir
- **El cumple mes se adelantaba a la noche del 6.** Se comparaba con el día UTC; usar siempre `diaEnChile`.
- **Nebulosa cortada en bloques rectos en celulares.** La causaba `mod()` con enteros exactos: en algunas GPU `mod(3.0, 3.0)` da 3.0. No usar `mod()` así en los sombreadores; los navegadores de computadora no muestran el error.
- **La lectura saltaba a la izquierda al cerrarse.** El centrado debe estar en `.lectura`, no en `.lectura[open]`, porque la animación de salida ocurre sin `open`.
- **Fotos de Galería quietas tras una vuelta completa.** Usar siempre `ESCENAS` como total en `distancia()`.
- **Escena corrida hacia arriba.** `.escenario` usa `overflow: clip`; con `hidden`, el navegador puede desplazarlo al enfocar algo.
- **La «X» quedaba bajo el menú.** `.barra-acciones` necesita `z-index` mayor que el menú.
- **Error de React #418 al abrir Inicio.** Un componente de cliente dentro de `Suspense` puede hidratarse cuando `ComposicionContext` ya tiene valor. La primera vez debe dibujar lo mismo que el servidor (ver `montado` en `SenalPlanetas.tsx`).

## Qué comprobar
- `npx tsc --noEmit`, `npm run build` y `npx eslint modules/cielo modules/inicio modules/senal modules/cumplemes` sin errores. `npm run lint` completo ya marca errores anteriores en otros módulos.
- Pantallas de 320×568, 412×638, 412×707, 768×1024, 800×360, 1024×640 y 1440×810.
- Señal con las dos cuentas a la vez: envío, llegada, lectura, fusión en ambas pantallas, fallo de red y recarga de la página.
- Falta probar en Safari y iPhone.
