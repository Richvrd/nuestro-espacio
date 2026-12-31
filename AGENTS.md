# Nuestro Espacio — AGENTS.md

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know
This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

## Before making changes — check pendientes.md and pendientes_implementar.md first
Before creating, modifying, or adding anything to the system (features, modules, config, tooling, infra), **read `pendientes.md` and `pendientes_implementar.md` at the project root first** and resolve or advance every pending item relevant to the change. Never skip this: pending items exist because they affect the correctness or quality of future work (e.g. a stale graphify graph, an unresolved `.opencode/` decision). A change made on top of unaddressed pendientes is likely to reintroduce the same issues.

**`pendientes_implementar.md` is the PRIORITY list of pending implementations and their status** — it must be reviewed before executing any change to the whole project, and its completed tasks marked as done after each implementation.

## Leer según lo que se vaya a tocar
- Cielo 3D, Inicio, Señal, cumple mes o barra superior: `docs/cielo-e-inicio.md` (decisiones de diseño de ricardo, cómo se conecta el 3D con el HTML y errores que no hay que repetir).
- Galería, álbumes, subida de fotos o los datos de las fotos: `docs/galeria.md`.
- Cápsulas del tiempo: `docs/capsulas.md`.
- Películas y series: `docs/peliculas.md`.
- Evento de aniversario, panel privado o estadísticas del año: `docs/aniversario.md`.
- Errores, avisos (`useToast`) o página sin internet: `docs/errores-y-avisos.md`.
- Publicar en `main`: `docs/pasar-a-produccion.md`.
- Al terminar un cambio, actualizar esa guía, este archivo y `pendientes_implementar.md` en el mismo pull request.
- `main` se publica solo en Vercel. No fusionar un pull request sin que ricardo lo pida.

## Project
Private couple's web app (Sarai ♥ Ricardo). All UI text is in Spanish. Features: photo gallery/albums, love letters, memory game, time capsule, and a "time together" counter.

## Commands
- `npm run dev` — dev server on port 3000
- `npm run build` — production build
- `npm run lint` — ESLint flat config (`eslint.config.mjs`) with `next/core-web-vitals` + TypeScript presets
- No typecheck, test, or format scripts configured

## Architecture
- **Next.js 16.2.6 + React 19.2.4 + Tailwind CSS v4** (via `@tailwindcss/postcss`)
- **App Router** with route groups: `(app)/` = protected (BarraSuperior + CieloEspacial layout), `auth/` = public
- **Supabase**: `@supabase/ssr` for cookie-based auth; clients at `lib/supabase/client.ts` (browser) and `lib/supabase/server.ts` (server). Auth: login page + OAuth callback. Route protection in `(app)/` layout.
- **Env**: `NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` in `.env.local`
- **Supabase MCP**: this project uses `supabase_espacio` (project `xcrzztzqbatblxwxsqpn`, same as `NEXT_PUBLIC_SUPABASE_URL`); `supabase_falabella` belongs to another project — ignore it. `vercel_mcp` is also available.
- **Permisos de datos**: cartas, fotos, álbumes, momentos, cápsulas, películas, señales, canciones y los depósitos `photos`, `canciones` y `capsulas` solo admiten a las dos cuentas de la pareja (`supabase/migrations/`). Toda tabla nueva debe seguir la misma regla; nunca una política `true` para `public`. Guardar cada migración en esa carpeta con el mismo nombre que en Supabase.
- **Panel privado** (`/panel`): solo la cuenta de ricardo, comprobado en la página y en la base. Sarai no debe saber que existe ni leer nada de `aniversarios` antes de la fecha. Los mensajes reales del evento nunca van en el código: el repositorio es público.
- **Path alias**: `@/*` maps to project root
- **Dev LAN access**: `allowedDevOrigins: ['192.168.0.12', '*']` in `next.config.ts`
- **Server action limit**: `bodySizeLimit: '10mb'` (for image uploads)
- **Imágenes**: `modules/galeria/preparar.ts` crea en el dispositivo la foto (WebP, máximo 1920 px), la miniatura (640 px) y la muestra (24 px). Ordenar y filtrar fotos por `tomada_en`, nunca por `date` ni `created_at`.
- **Styling**: Custom CSS in `app/globals.css` (CSS custom properties — `--gold`, `--rose`, `--surface`, etc.; `--firma` Mea Culpa, `--serif` Cormorant Garamond, `--body`/`--mono` Lora, all local in `app/fuentes/`). Tailwind is installed but unused in templates.

## Module architecture (target from `estructura.txt`)
Each feature lives in `modules/<name>/` with `components/`, `hooks/`, `actions.ts` (`'use server'`), `types.ts`, and barrel `index.ts`.

| Module | Status | Key files |
|--------|--------|-----------|
| `galeria` | Complete | escena.ts/disposicion.ts/sombreadores.ts (anillos en three.js), mando.ts y gestos.ts, muro.ts, lista.ts, imagenes.ts, preparar.ts (fecha real y tamaños), consulta.ts + datos.ts (Supabase desde el navegador), useColeccion/useVentanas, Galeria/CieloGaleria/Muro/Meses/FotoAbierta/AlbumAbierto/Agregar. Vista `public.galeria` y funciones `galeria_*` |
| `inicio` | Has components | InicioInfinito (recorrido + escenas), Pareja (nombres y planetas), Contador, ConstelacionMomentos, AnilloFotos, Escena/Fila, Luna (used in `app/(app)/inicio/page.tsx`) |
| `cielo` | Complete | escena.ts (three.js, un solo lienzo en el layout), fondo.ts (nebulosa, estrellas, destellos, fugaces), astros.ts (planetas, órbita, rosa, eclipse, polvo), composicion.ts (posiciones compartidas entre 3D y HTML), pareja.ts (nombre encendido, arrastre, encuentro), letras.ts, recorrido.ts (desplazamiento infinito y giro), sombreadores.ts (GLSL), CieloEspacial |
| `correo` | En pruebas | plantilla.ts (diseño base), enviar.ts (`enviarCorreo`, vía Resend), avisar.ts (pedido desde el navegador a `app/api/avisos`), textos.ts, imagenes/. Lo usan Señal, Cartas y Cápsulas (`correo.ts` de cada módulo). **Solo envía a `CORREO_PRUEBAS`; nunca a Sarai.** Ver `docs/correos.md` |
| `senal` | Complete | types.ts, actions.ts, consulta.ts, useSenal.ts, mensajes.ts, SenalPlanetas (mantener presionado, recarga), CampoMensaje (máximo 400 caracteres), Mensaje («Leer completo»), FusionPlanetas (corazón si ambos envían casi a la vez). Tabla `public.senales` |
| `cumplemes` | Complete (con botón de prueba por quitar antes de `main`) | types.ts, actions.ts, fechas.ts (día 7 en hora de Chile), guion.ts (tiempos), sonido.ts (una pista ajustada a esos tiempos), escena.ts/reparto.ts/materiales.ts/sombreadores.ts (three.js), pequenas.ts (todas las fotos de la galería en un mosaico), CumpleMesEvento, CumpleMesQuieto (sin animación). Tabla `anniversary_events` |
| `capsula` | Rebuilt: read `docs/capsulas.md` | datos.ts (Supabase desde el navegador), estado.ts, mando.ts, gestos.ts, escena.ts, voz.ts (nota de voz en MP3), Capsulas/Frente/BotonAbrir/Lectura/Taller/Grabadora/ListaCapsulas. Tablas `capsulas` y `capsulas_contenido`, depósito privado `capsulas` |
| `cartas` | Complete | Rosa nebular en el cielo 3D: types.ts, datos.ts, mando.ts, escena.ts, Cartas/Lectura/Escribir/ListaCartas (ver `docs/cartas.md`) |
| `timeline` | Rebuilt: read `docs/linea-de-tiempo.md` | datos.ts, mando.ts, gestos.ts, escena.ts, figuras.ts, LineaDeTiempo/Frente/Regla/Lectura/Taller/ListaMomentos |
| `musica` | Complete | types.ts, datos.ts (Supabase desde el navegador: lista, direcciones temporales, subida con avance, borrado), comprimir.ts + comprimir.worker.ts (MP3 a 128 kbps en el dispositivo, solo las pesadas), useReproductor.ts, Reproductor (botón de la barra y vista), Disco, AgregarCancion. Tabla `public.canciones` y depósito privado `canciones`. |
| `peliculas` | Rebuilt: read `docs/peliculas.md` | datos.ts (Supabase desde el navegador), tmdb.ts (solo servidor), estado.ts, mando.ts, gestos.ts, escena.ts, afiches.ts, sombreadores.ts, Peliculas/Frente/Ficha/Opiniones/Buscar/Sorteo/Historia/Cartelera. Tablas `cine` y `cine_opiniones`; rutas `app/api/cine/` |
| `aniversario` | Fase 1 de 5 | guion.ts (tiempos y elección de fotos, puro), types.ts, datos.ts, onda.ts. Tablas `aniversarios` y `aniversario_fotos`, depósito privado `aniversarios`. El evento aún no existe |
| `panel` | Complete | Panel/Preparar/CancionDelEvento/FotosDelViaje/FotoFinal/Mensajes/VideoYSonido/Resumen/Mantenimiento, useAniversario.ts (guardado automático), datos.ts. Estilos en `app/(app)/panel/panel.css` |
| `resumen` | Complete | Estadísticas del año: datos.ts, elegir.ts, types.ts. Función `resumen_del_anio`, tabla `reproducciones` |
| `tropiezo` | Complete | Errores, reintento y aviso sin internet: conexion.ts, escena.ts, Tropiezo, ModuloFallido, SeccionFallida, Conexion. Ver `docs/errores-y-avisos.md` |

## Gotchas
- `estructura.txt` describes the **target** architecture — some listed files (`lib/utils.ts`, `styles/animations.css`, `types/database.types.ts`, `hooks/useTheme.ts`) don't exist yet and need to be built.
- No module has a barrel `index.ts` — import directly from subpaths.
- `middleware.ts` refreshes the Supabase session. No CI, no pre-commit hooks, no tests.
- **Every visual modification must also be made responsive.** Check and adapt layouts for <768px screens (top bar collapses to a full-screen menu, grids collapse to single column, modals use 96vw width). Add/update CSS in `@media (max-width: 768px)` block in `app/globals.css`.
