# Experiencia 3D de `inicio`

La experiencia es una capa visual decorativa detras del contenido HTML de `/inicio`. `page.tsx` continua siendo Server Component: consulta Supabase, conserva `Suspense`, el contador, aniversario, botones y enlaces. El unico componente dinamico es `ExperienceClient`, cargado desde `InicioSections` con `next/dynamic` y `ssr: false`.

## Arquitectura

- `ExperienceClient.tsx`: frontera cliente y entrada dinamica.
- `SpaceExperience.tsx`: un Canvas R3F, fallback OrbitCanvas, controles, debug y manejo de context loss.
- `StoryScrollProvider.tsx`: un solo ScrollTrigger sobre `.inicio-scroll-wrap`; el progreso vive en una ref y no causa renders por frame.
- `StoryRig.tsx`: interpola posicion, target y FOV de camara desde `config/story.ts`.
- `ExperienceScene.tsx`: compone luces, Environment local, nebulosa, estrellas, capitulos y PerformanceMonitor.
- `scenes/`: una composicion por capitulo.
- `objects/`: puntos, corazon, constelacion, luna, marcos, papel y capsula.
- `shaders/`: strings TypeScript compatibles con el bundler de Next; no se usa loader GLSL.
- `hooks/`: calidad, reduced motion, visibilidad y parallax.

## Scroll y progreso

Los limites son `0`, `0.18`, `0.38`, `0.60`, `0.80` y `1.0`. `localProgress` hace clamp seguro y `smootherstep` se aplica a propiedades sensibles de camara. En reduced motion no se crea ScrollTrigger: el progreso se lee del scroll nativo y la camara salta al inicio de cada capitulo, sin parallax ni latido continuo.

El DOM sigue siendo el dueño de la interaccion. Los enlaces emiten eventos `experience:focus` para resaltar la escena equivalente; WebGL no contiene informacion unica.

## Calidad y tuning

| Perfil | DPR max | Estrellas | Bloom | DOF | Sombras | HDRI |
| --- | ---: | ---: | --- | --- | --- | --- |
| high | 1.75 | 2500 | si | si | si | 1K local |
| medium | 1.50 | 1500 | si | no | no | 1K local |
| low | 1.15 | 800 | no | no | no | no |
| reduced | 1.00 | 700 | no | no | no | no |

`PerformanceMonitor` baja de high a medium y de medium a low tras frames lentos. No sube de perfil automaticamente, evitando oscilaciones. `saveData`, pantallas pequenas, touch y poca memoria seleccionan low de forma conservadora.

## Fallbacks

- WebGL no disponible, error de Canvas o `webglcontextlost`: se muestra `OrbitCanvas` 2D local.
- Si la textura de luna falla: se usa una esfera mineral lisa.
- Si el HDRI falla durante la carga: `Suspense` deja la escena con luces locales.
- `prefers-reduced-motion` y el boton de preferencia desactivan scrub, parallax, latido y movimiento de particulas.
- Los controles y la navegacion por puntos permanecen en HTML y son utilizables con teclado.

## Assets

Los assets locales y sus licencias estan en `public/three/ATTRIBUTIONS.md`. El HDRI no se muestra como fondo: solo alimenta el entorno de los materiales protagonistas. La textura lunar es 2K y se carga solo desde `/inicio`; no se precarga desde `app/layout.tsx`.

## Como anadir una escena

1. Define su rango en `config/story.ts` y agrega el keyframe de camara si hace falta.
2. Crea un componente en `scenes/` y objetos pequenos en `objects/`.
3. Lee `progressRef` desde `useStoryScroll`; no uses `setState` por frame.
4. Desactiva la escena fuera de su rango y limita geometrias, materiales y draw calls.
5. Incluyela en `ExperienceScene.tsx` y anade el nombre al dot nav HTML si corresponde.
6. Si agregas un archivo externo, anota autor, URL, licencia, modificaciones y fecha en `ATTRIBUTIONS.md`.

## Decisiones descartadas

- `ScrollControls`: habria creado un segundo modelo de scroll y competido con el unico scroller HTML existente.
- `Lenis`: se reserva para una fase aparte; snap, touch, teclado y reduced motion tienen prioridad.
- GPGPU: el presupuesto actual cabe en `Points` e `InstancedMesh`; no hay 10.000+ particulas que lo justifiquen.
- Multiples Canvas: incumple el presupuesto de un contexto WebGL en `/inicio`.
- Hotlink de assets: los archivos usados son locales y versionables.

## Verificacion local

```bash
npm ci
npm run lint
npx tsc --noEmit
npm run build
npm ls three @types/three @react-three/fiber @react-three/drei @react-three/postprocessing postprocessing gsap @gsap/react
```

## Registro de verificacion

Fecha: 2026-09-07. El entorno de trabajo no tiene Chromium, Playwright ni Lighthouse, por lo que no se inventan capturas, FPS o draw calls de hardware real.

| Metrica | Antes | Rama 3D | Nota |
| --- | --- | --- | --- |
| Lint | 29 errores preexistentes | 0 errores, 32 warnings | `npm run lint` |
| TypeScript | pasa | pasa | `npx tsc --noEmit` |
| Build | pasa | pasa | `npm run build` |
| Assets locales | 0 | 2.2 MB | HDRI 1.7 MB + luna 448 KB |
| Chunks compilados | no capturado en baseline | 2.4 MB agregado | no equivale al chunk exclusivo de `/inicio` |
| FPS/draw calls/triangulos | no medido | debug runtime incluido | requiere navegador WebGL |
| Lighthouse/capturas | no capturado | pendiente de CI visual | requiere navegador |

Smoke test de produccion ejecutado con `curl`: `/login` responde `200`, `/inicio` y `/galeria` redirigen a `/login` sin sesion, y ambos assets 3D locales responden `200`. La rama se valido en Linux con Node 24.15.0 y npm 11.12.1.
