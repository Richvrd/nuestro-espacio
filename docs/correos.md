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

## Usarlo en otra sección
Crear un `correo.ts` en el módulo, como `modules/senal/correo.ts`, y llamarlo dentro de `after()` en la acción que guarda los datos. Si la acción se usa en otra ruta, agregar esa ruta a `outputFileTracingIncludes` en `next.config.ts`, para que Vercel incluya las imágenes.

## Para activarlos
1. Verificar `nuestro-espacio.space` en Resend y cambiar el remitente.
2. Reemplazar `destinoDePruebas()` por la dirección de quien recibe y quitar «[Prueba]» del asunto.
3. Agregar la clave al entorno Production de Vercel.
