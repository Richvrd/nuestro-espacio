# Correos

Leer antes de tocar `modules/correo/` o de enviar correos desde otra sección.

## Regla
**No se envía ningún correo a Sarai hasta que ricardo lo pida.** `destinoDePruebas()` en `modules/correo/enviar.ts` lo asegura:
- Todos los correos van a `CORREO_PRUEBAS`, sin importar para quién sean.
- El sitio publicado (`VERCEL_ENV` = `production`) no envía ninguno.
- Si `CORREO_PRUEBAS` fuera la dirección de Sarai, no se envía nada.

Además, mientras no se verifique un dominio, Resend solo permite escribir al correo de la propia cuenta.

## Variables (solo en el entorno Preview de Vercel)
- `RESEND_API_KEY`: clave de Resend, de tipo Secret. Nunca en el repositorio.
- `CORREO_PRUEBAS`: el mismo correo con el que ricardo creó su cuenta de Resend.

Si falta alguna, la página funciona igual y no se envían correos.

## Cómo funciona
- `plantilla.ts`: el diseño, con tablas y estilos en línea.
- `enviar.ts`: `enviarCorreo(clave, asunto, contenido)`. No lanza errores; los fallos quedan en los registros de Vercel. La clave evita correos repetidos durante 24 horas.
- Las imágenes viajan dentro del correo (`cid:`), así no dependen de que la página sea pública. El nombre en caligrafía es parte de la imagen, porque Gmail no muestra fuentes propias.

## Qué se envía
| Cuándo | Correo | Notas |
|---|---|---|
| Se envía una señal | Mensaje de la señal | Desde la acción `enviarSenal`, con `after()` |
| Se envía una carta | Quién la escribió y el asunto | Nunca el texto: la carta se lee en la página |
| Se sella una cápsula para la otra persona o los dos | Título o momento, qué lleva y cuándo se abre | |
| Llega la fecha de una cápsula | Ya se puede abrir | Se programa en Resend al sellarla |

- De una cápsula «Para mí» solo se avisa a su dueño cuando llega la fecha. **Mientras todo llegue a ricardo, de las de Sarai no se envía nada:** son privadas (`RECIBE_PRUEBAS`).
- El correo de la fecha tiene dos límites de esta etapa: Resend guarda un correo 30 días como máximo, así que las cápsulas con fecha más lejana solo envían el primero; y si se elimina la cápsula, el correo programado llega igual (la clave solo permite enviar, no cancelar).

## Usarlo en otra sección
Crear un `correo.ts` en el módulo.
- Si los datos se guardan con una acción del servidor, llamarlo dentro de `after()`, como en `modules/senal/`.
- Si se guardan desde el navegador, agregar el tipo a `modules/correo/avisar.ts` y a `app/api/avisos/route.ts`, y llamar a `avisar(tipo, id)` después de guardar. El servidor solo recibe el identificador: lee los datos con la sesión de la persona y comprueba que sean suyos y recientes.

Si se envía desde otra ruta, agregarla a `outputFileTracingIncludes` en `next.config.ts`, para que Vercel incluya las imágenes. Las fuentes de las imágenes están en los archivos del proyecto, `correos/fuente/`.

## Para activarlos
1. Verificar `nuestro-espacio.space` en Resend y cambiar el remitente.
2. Reemplazar `destinoDePruebas()` por la dirección de quien recibe y quitar «[Prueba]» del asunto.
3. Agregar la clave al entorno Production de Vercel.
4. Reemplazar el correo programado de las cápsulas por una revisión periódica (por ejemplo, la tarea programada de Vercel, que solo funciona en el sitio publicado).
5. En las cápsulas «Para mí», quitar la condición de `RECIBE_PRUEBAS` y enviar el aviso a su dueño.
6. Cambiar el texto «En pruebas: los correos solo le llegan a Ricardo» de Señal.
