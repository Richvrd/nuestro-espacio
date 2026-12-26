# Cielo 3D, Inicio y Señal: guía para quien siga

Leer antes de tocar `modules/cielo/`, `modules/inicio/`, `modules/senal/`, la barra superior o los estilos de Inicio. El estado de cada tarea está en `pendientes_implementar.md` (11, 14 y 15).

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
- Un solo lienzo de three.js, sin React Three Fiber, en `app/(app)/layout.tsx`. Se carga después del contenido. Sin WebGL se usa un respaldo en CSS (`.cielo-respaldo`); con movimiento reducido, la imagen queda casi fija.
- El HTML y el 3D comparten posiciones: `componer(ancho, alto)` en `modules/cielo/composicion.ts`. El CSS recibe `--u`, `--ox` y `--oy`. Si se mueve algo en un lado, hay que moverlo en el otro.
- «Vertical» es ancho/alto menor que 0,95: `esVertical` en TypeScript y `max-aspect-ratio: 19/20` en CSS deben coincidir.
- Comunicación del HTML al 3D: objetos `recorrido`, `pareja` y `senal` de `modules/cielo/`, que la escena lee en cada cuadro, sin pasar por React.
- Inicio tiene 6 escenas en bucle: Nosotros, Momentos, Galería, Cartas, Señal y Cápsulas. El total está en `ESCENAS` (`recorrido.ts`). Al agregar una, actualizar también `FASES` en `InicioInfinito.tsx`, las posiciones en `astros.ts` y la página.

## Señal
- Mantener presionado el planeta propio envía un mensaje, escrito o al azar (`modules/senal/mensajes.ts`). Máximo `LARGO` = 400 caracteres, con el contador arriba del campo para que no lo tape el teclado.
- Un mensaje que no cabe se corta y aparece «Leer completo» (`Mensaje.tsx`). Las líneas visibles se definen con `--lineas` en `app/globals.css`.
- Recarga de 6 horas. Si las dos señales salen con menos de 10 minutos de diferencia, los planetas se funden en un corazón que late y cada latido lanza una onda. Sarai a la izquierda, Ricardo a la derecha.
- La fusión dura según el largo de los mensajes, con un mínimo de 26 segundos, y se detiene mientras se lee uno completo. Entretanto se ocultan los menús y `recorrido.bloqueado` impide cambiar de escena.
- Todavía no se guarda ni se envía nada: el estado está en memoria (`useSenal.ts`) y se pierde al recargar. `EN_PRUEBAS` en `SenalPlanetas.tsx` muestra los controles de prueba; quitarlo antes de fusionar.

## Errores ya resueltos que no hay que repetir
- **Nebulosa cortada en bloques rectos en celulares.** La causaba `mod()` con enteros exactos: en algunas GPU `mod(3.0, 3.0)` da 3.0. No usar `mod()` así en los sombreadores; los navegadores de computadora no muestran el error.
- **La lectura saltaba a la izquierda al cerrarse.** El centrado debe estar en `.lectura`, no en `.lectura[open]`, porque la animación de salida ocurre sin `open`.
- **Fotos de Galería quietas tras una vuelta completa.** Usar siempre `ESCENAS` como total en `distancia()`.
- **Escena corrida hacia arriba.** `.escenario` usa `overflow: clip`; con `hidden`, el navegador puede desplazarlo al enfocar algo.
- **La «X» quedaba bajo el menú.** `.barra-acciones` necesita `z-index` mayor que el menú.

## Qué comprobar
- `npx tsc --noEmit`, `npm run build` y `npx eslint modules/cielo modules/inicio modules/senal` sin errores. `npm run lint` completo ya marca errores anteriores en otros módulos.
- Pantallas de 320×568, 412×638, 412×707, 768×1024, 800×360, 1024×640 y 1440×810.
- Falta probar en Safari y iPhone.
