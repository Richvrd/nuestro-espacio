# Películas y series: guía para quien siga

Leer antes de tocar `modules/peliculas/`. Lo común del cielo 3D está en `docs/cielo-e-inicio.md`; varias piezas y estilos (`.gal-*`, `.car-*`, `.lt-*`, `Dialogo`, `useVentanas`, `useResumen`) son de la galería, las cartas y la línea de tiempo.

## Estado
- Construida en la rama `claude/project-thread-8pywmq`, sobre el PR 3 (que incluye las cápsulas). **No fusionar hasta que ricardo lo pida.**
- ricardo aprobó el plan el 2026-12-27 **sin** la «noche de película»: no programar fechas ni poner cuenta regresiva. Quedaron para después los correos y las recomendaciones automáticas.

## Qué hace
- **Cometas:** cada título es un cometa con su afiche. El color de la cola sale del afiche y brilla más mientras mejores notas tiene. Se recorre con la rueda, arrastrando o con las flechas.
- **Por ver, viendo y vistas:** cada quien marca lo que quiere ver. Se dice quién la propuso.
- **¿Qué vemos hoy?:** se elige tiempo, género y tipo, y los cometas van y vienen hasta que uno queda al frente. Las que quieren los dos tienen más posibilidades.
- **Ficha:** sinopsis, tráiler y dónde verla en Chile.
- **Opiniones:** cada uno deja nota (SSS a F) y comentario. La del otro no se ve hasta dejar la propia; después se revelan juntas, con la afinidad. También hay frase favorita, nuevas fechas y «Pasar a la línea de tiempo».
- **Series:** temporada y capítulo por el que van.
- **Ver todas:** cartelera con filtros, género, orden y búsqueda sin distinguir tildes.
- **Su historia:** horas juntos, géneros, afinidad y favoritas de los dos.

## Datos
- Migración `20261227035345_cine_para_dos.sql`: tablas `cine` (títulos) y `cine_opiniones`. Solo las dos cuentas.
- **El secreto de la opinión lo cuida la base**, no la página: la regla de lectura solo entrega la ajena si ya existe la propia. `cine.opinaron` dice quién opinó y la mantiene un disparador; no se escribe a mano.
- «La quiero ver» usa la función `querer_ver`, para que cada quien cambie solo lo suyo.
- Cualquiera de los dos puede editar o eliminar un título. Al eliminarlo se van sus opiniones.
- La tabla vieja `movies` sigue: la usa el sitio publicado. `traer_de_movies()` copia lo que falte, con la nota como opinión de quien agregó la película; se puede repetir.
- No se guardan imágenes: los afiches vienen de `image.tmdb.org`.

## TMDB
- `tmdb.ts` corre solo en el servidor. Rutas `app/api/cine/buscar` y `app/api/cine/ficha`, que exigen ser de la pareja. Necesita `TMDB_API_KEY` en Vercel, también en Preview. `TMDB_IMAGE_URL` ya no se usa. `TMDB_BASE_URL` es opcional y sirve para probar sin TMDB.
- Plataformas y tráiler se piden cada vez que se abre la ficha, porque cambian. Hay que mostrar el crédito a TMDB y a JustWatch.

## Cómo funciona
- `escena.ts` se entrega al cielo por `celebracion.crear`; `mando.ts` es lo que comparten HTML, gestos y escena. Los componentes no modifican `mando` directamente, usan sus funciones.
- El sorteo hace un vaivén (`vaiven`): en círculo, el cielo saltaba de una punta a la otra.
- Sin WebGL o con movimiento reducido solo existe la cartelera.
- `Dialogo` devuelve el foco cuando lo recibe un video: si no, Escape no cierra.

## Errores del módulo anterior, ya resueltos
- Se eliminaba sin confirmar.
- Una búsqueda que fallaba se veía igual que una sin resultados.
- Cualquier cuenta con sesión podía leer y cambiar `movies`.

## Al fusionar
1. Ejecutar `select public.traer_de_movies();` para traer lo que se haya agregado en el sitio publicado.
2. Preguntar a ricardo si se borra `movies`.

## Qué comprobar
- `npx tsc --noEmit`, `npm run build` y `npx eslint modules/peliculas modules/cielo modules/galeria app`.
- Buscar con y sin red, agregar, sortear, opinar con las dos cuentas, avanzar una serie, eliminar y «atrás» en el celular.
- Falta un celular real, Safari y iPhone: se probó con un navegador simulado, respuestas de TMDB inventadas y otra base.
