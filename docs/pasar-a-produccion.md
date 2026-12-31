# Pasar a producción

Guía completa para publicar en nuestro-espacio.space todo lo nuevo. Escrita el 2026-12-27.
**Publicar solo cuando ricardo lo pida.** Tener esta guía no es la autorización.

- 👤 lo hace ricardo · 🤖 lo puede hacer Claude cuando ricardo lo pida

## Resumen

1. Probar la vista previa y revisar una clave en Vercel (👤).
2. Quitar lo de prueba del cumple mes (🤖).
3. Cambiar el destino del PR 13 a `main` y fusionarlo (👤 o 🤖).
4. Vercel publica solo. Revisar el sitio (👤).
5. Traer las películas y cerrar los demás PR (🤖).

Conviene hacerlo **antes del 7 de enero de 2027**, para que se vea el nuevo cumple mes (número 11). Si no, ese día aparece el evento anterior.

## Cómo está todo hoy

| Qué | Estado comprobado el 2026-12-27 |
|---|---|
| Código | El [PR 13](https://github.com/Richvrd/nuestro-espacio/pull/13) (rama `claude/project-thread-gc40kc`) contiene los PR 1 a 12 y todo `main`. Sin conflictos. El panel privado y el registro de canciones están en un pull request aparte, apoyado en este: fusionarlo en el 13 antes de publicar, si se quieren incluir |
| Sitio publicado | `main`, commit `8af117f`, del 2026-08-29. Es la versión antigua |
| Base de datos | Todas las migraciones de `supabase/migrations/` ya están aplicadas. **No hay que crear nada** |
| Datos | El sitio publicado y la vista previa usan la misma base: fotos, cartas y momentos ya están |
| Vista previa | https://nuestro-espacio-git-claude-project-thr-97f97a-richvrds-projects.vercel.app |

Si después se crearon más ramas, comprobar que el PR 13 siga conteniendo todo:

```bash
git fetch origin
git log --oneline origin/claude/project-thread-gc40kc..origin/main   # debe salir vacío
```

Las ramas `diseño` y `feat/experiencia-3d` son intentos antiguos y no se publican.

## Antes de publicar

### 1. Probar en dispositivos reales 👤
Hasta ahora casi todo se probó en navegadores simulados. En un celular Android y, si se puede, en un iPhone con Safari:
- [ ] Entrar, cerrar sesión y volver a entrar.
- [ ] Inicio: recorrer todas las secciones y girar el teléfono.
- [ ] Galería: subir una foto, editarla y eliminarla.
- [ ] Cartas, línea de tiempo y cápsulas: crear y abrir una de cada una.
- [ ] Películas: buscar un título y agregarlo.
- [ ] Música: escuchar una canción, cambiar de página y bloquear la pantalla.
- [ ] Una dirección que no existe y una página en modo avión.

Lo que se crea o elimina en la vista previa es **real**.

### 2. Revisar las variables de Vercel 👤
Proyecto → Settings → Environment Variables. Para el entorno **Production**:

| Variable | ¿Hace falta? | Nota |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Sí | Ya la usa el sitio publicado |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sí | Ya la usa el sitio publicado |
| `TMDB_API_KEY` | Sí | Ya la usa el sitio publicado. Sin ella no se pueden buscar películas |
| `TMDB_BASE_URL` | Opcional | Si no está, se usa la dirección oficial |
| `CAPSULE_SECRET_KEY` | Ya no la usa el código nuevo | **No borrarla todavía:** descifra la cápsula antigua |
| `TMDB_IMAGE_URL` | Ya no la usa el código nuevo | Conservarla mientras se pueda necesitar volver atrás |
| `RESEND_API_KEY`, `CORREO_PRUEBAS` | No | Solo en Preview. Los correos siguen apagados en el sitio publicado |

Nunca escribir los valores en el repositorio, que es público.

### 3. Quitar lo de prueba del cumple mes 🤖
En el sitio publicado el botón no aparece aunque no se quite, pero ricardo pidió eliminarlo.
- [ ] `modules/cumplemes/components/CumpleMesEvento.tsx`: el bloque `cumple-prueba`, y `repetir` si queda sin uso.
- [ ] `modules/cumplemes/actions.ts`: `EN_PRUEBAS` y el campo `prueba`.
- [ ] `modules/cumplemes/types.ts`: el campo `prueba`.
- [ ] `modules/cumplemes/entorno.ts`: borrar el archivo.
- [ ] `app/globals.css`: las reglas `.cumple-prueba`.
- [ ] `docs/cielo-e-inicio.md` y `AGENTS.md`: actualizar lo que hablan del modo de prueba.

Desde ese momento la vista previa tampoco muestra el evento fuera de los días 7 a 11, y verlo ahí lo marca como visto.

### 4. Decisiones pendientes 👤
- [ ] **La cápsula antigua.** Hay una en la tabla `capsules`. El módulo nuevo no la muestra. Se puede pasar al nuevo, o dejarla guardada. No se borra al publicar.
- [ ] **La tabla `wishes`.** Es de una función antigua, tiene un registro y ningún código la usa, pero cualquiera con la clave pública del sitio puede leerla y cambiarla. Recomendado: cerrarla. No depende de la publicación.
- [ ] **Las direcciones de las fotos.** Quien tenga la dirección exacta de una foto puede verla sin iniciar sesión, igual que hoy. Cerrarlo es un trabajo aparte.
- [ ] **El repositorio es público** y muestra los correos de los dos. Se puede hacer privado en GitHub → Settings → General → Danger Zone. Antes, comprobar que Vercel siga publicando con el plan actual.

### 5. Última comprobación 🤖
```bash
npx tsc --noEmit
npm run build
```
Las dos sin errores, y el último despliegue del PR 13 en «Ready».

## Publicar

Hacerlo en un momento tranquilo y desde una computadora.

1. Abrir el [PR 13](https://github.com/Richvrd/nuestro-espacio/pull/13).
2. Junto al título, tocar **Edit**. En el menú de la rama base, elegir **`main`** y confirmar con **Change base**.
   **Es el paso clave:** hoy apunta a otra rama y, si se fusiona así, no se publica nada.
3. Comprobar que diga que se puede fusionar sin conflictos.
4. Tocar **Merge pull request** (con «Create a merge commit») y confirmar.
5. En Vercel → Deployments, esperar a que el despliegue de `main` diga **Ready**.

No fusionar los PR 1 a 12 uno por uno: cada uno apunta a la rama del anterior y es fácil equivocarse.

## Después de publicar

### 1. Revisar nuestro-espacio.space 👤
- [ ] Iniciar sesión con las dos cuentas.
- [ ] Inicio carga con los planetas, y las secciones muestran sus datos.
- [ ] Se ven las fotos, las cartas y los momentos de siempre.
- [ ] Buscar una película (confirma `TMDB_API_KEY`).
- [ ] Suena la música.
- [ ] Si se ve algo antiguo, cerrar la pestaña y volver a abrirla.

### 2. Traer las películas del sitio anterior 🤖
En Supabase → SQL Editor. Copia solo lo que falte y se puede repetir:
```sql
select public.traer_de_movies();
```
El 2026-12-27 no faltaba ninguna.

### 3. Ordenar GitHub 🤖
- [ ] Cerrar los PR que queden abiertos (1 a 12). Su contenido ya está publicado.
- [ ] Marcar las tareas como publicadas en `pendientes_implementar.md` y quitar de las guías los avisos de «no fusionar».

### 4. Unas semanas después 🤖 con permiso de ricardo
Cuando ya no haga falta volver al sitio anterior:
- [ ] Borrar las tablas `movies` y `capsules` (antes, resolver la cápsula antigua) y las variables que ya no se usan.
- [ ] Borrar las ramas antiguas.

## Si algo sale mal

**Volver al sitio anterior, en segundos:** en Vercel, abrir el proyecto y tocar **Instant Rollback** en el recuadro «Production Deployment». Elegir el despliegue anterior, **Continue** y **Confirm Rollback**. No borra datos.

- **Con el plan gratuito (Hobby) solo se puede volver al despliegue inmediatamente anterior.** Por eso, después de publicar, no subir otro cambio a `main` hasta estar seguros: con el segundo, el sitio antiguo ya no queda a un toque. En ese caso, revertir la fusión desde el PR con **Revert**.
- Después de volver atrás, Vercel **deja de publicar solo** lo que llega a `main`. Para reactivarlo: **Manage** en el mismo recuadro, elegir el despliegue y confirmar.
- Lo creado en los módulos nuevos de cápsulas, películas, música y Señal sigue guardado, pero el sitio anterior no lo muestra.
- Por lo mismo, no borrar `movies`, `capsules` ni sus variables el mismo día.

Fuente: [Instant Rollback, documentación de Vercel](https://vercel.com/docs/instant-rollback).

## Aparte: activar los correos para Sarai

No es parte de la publicación. Se hace solo si ricardo lo pide:
1. 👤 Verificar `nuestro-espacio.space` en Resend. Pide agregar unos registros en el DNS del dominio.
2. 👤 Reemplazar la clave de Resend por una nueva, porque la primera se compartió por chat, y guardarla en Vercel para Production.
3. 🤖 Cambiar el código: remitente, destinatario y correos programados de las cápsulas. Lista exacta en `docs/correos.md`, «Para activarlos».
4. 👤 Probar primero con un correo a ricardo desde el sitio publicado.
