# Pendientes a Implementar

Seguimiento de implementaciones. **Este archivo es PRIORITARIO: revisarlo
antes de ejecutar cualquier cambio en el proyecto.** Al completar una tarea,
marcarla como ✅ Completada.

## Implementaciones

### 1. Crear tabla `accesos` en Supabase
- Estado: ✅ Completada
- Crear `public.accesos` (id, created_at, ip, email, exito, user_agent, pais, ciudad, ruta)
  con RLS: insert para anon+authenticated, select solo authenticated.
- Verificar: Tabla existe con RLS activo.

### 2. Habilitar RLS en `public.movies`
- Estado: ✅ Completada
- `alter table ... enable row level security` + política `authenticated access movies`.
- Verificar: Desaparece el error del advisor de seguridad.

### 3. Crear `lib/accesoInfo.ts`
- Estado: ✅ Completada
- Helper que lee headers (IP, país/ciudad via x-vercel-ip-*, user-agent) con mapa país→español.
- Verificar: `npm run lint`.

### 4. Crear server action `app/(auth)/login/actions.ts`
- Estado: ✅ Completada
- `logAcceso(email, exito, ruta)` inserta en `accesos` con fallo silencioso.
- Verificar: `npm run lint` + insert funciona.

### 5. Registrar visita en `app/(auth)/login/page.tsx`
- Estado: ✅ Completada
- Llamar `logAcceso(null, null, '/login')` en el server component.
- Verificar: Abrir `/login` crea fila (IP local en dev, geo null).

### 6. Registrar intento en `app/(auth)/login/LoginForm.tsx`
- Estado: ✅ Completada
- Llamar `logAcceso(email, exito, '/login')` tras signInWithPassword (éxito, error y catch).
- Verificar: Enviar credenciales crea fila con email y exito true/false.

### 7. Actualizar `AGENTS.md`
- Estado: ✅ Completada
- Agregar instrucción: revisar `pendientes_implementar.md` como prioritario
  antes de cualquier cambio en el proyecto (junto a `pendientes.md`).
- Agregar mapa de MCP: `supabase_espacio` es este proyecto; `supabase_falabella` ignorar.
- Verificar: Lectura visual.

### 8. Verificación final
- Estado: ✅ Completada
- `npm run lint`, `npm run build`, advisors sin error, prueba en prod tras deploy.

### 9. Fix: error al hacer login y registro de `exito: true`
- Estado: ✅ Completada
- **Problema**: tras login correcto aparecía un error (había que recargar para ver la sesión activa) y nunca se registraban `exito: true` en `accesos`. Causa: `LoginForm.tsx` hacía `signInWithPassword` en el navegador y luego llamaba a la server action `logAcceso(email, true, '/login')`; ese roundtrip con la sesión recién creada se rechazaba a nivel de transporte → caía al `catch` (error visible) y el insert de `exito: true` nunca se ejecutaba.
- **Solución**: mover el login a una server action `loginAction(email, password)` en `app/(auth)/login/actions.ts` que hace `signInWithPassword`, registra `logAcceso` (true/false) y redirige con `redirect('/inicio')` (patrón oficial de Supabase). `LoginForm.tsx` ya no toca Supabase: solo llama a `loginAction` y muestra el mensaje de error si lo hay.
- Verificar: `npm run lint`, `npm run build`, prueba manual (login correcto → redirect directo + fila `exito: true`; credenciales incorrectas → mensaje + `exito: false`).

### 10. Correcciones de Inicio y galería
- Estado: ✅ Completada
- Paneles de Inicio con el alto del contenedor (en celular la barra inferior dejaba 70 px fuera de vista).
- «Registrar un momento» apunta a `/linea-de-tiempo` (antes `/momentos`, 404).
- `Miniatura.tsx`: fotos de galería e Inicio reducidas con `next/image` y carga diferida.
- Verificar: `npm run build`, revisión visual en celular y computadora.

### 11. Cielo 3D con three.js e Inicio interactivo
- Estado: ♻️ El cielo sigue vigente; el Inicio de los dos soles lo reemplazó la tarea 14
- Módulo `modules/cielo/`: un solo lienzo en `app/(app)/layout.tsx`, cargado después del contenido.
- Respaldo (`StarField` y planetas en CSS) si no hay WebGL; imagen fija con movimiento reducido.

### 12. Constelación en la línea de tiempo
- Estado: 🔎 Construida en la tarea 23

### 13. Cápsulas en órbita
- Estado: 🔎 Construida en la tarea 24

### 14. Inicio de los dos planetas
- Estado: 🔎 En revisión en el PR 2 (rama `inicio-dos-planetas`); no fusionar hasta que ricardo lo pida
- Reemplaza el Inicio de la tarea 11 y el concepto «reloj orbital», que no se aprobó.
- Dos planetas en una órbita de infinito que se vuelve corazón, nombres interactivos en caligrafía, entrada animada, contador de años, meses, días y hora, desplazamiento infinito y barra superior.
- Fuentes en `app/fuentes/` (Mea Culpa, Cormorant Garamond, Lora) y paleta original en `app/globals.css`.
- Ajustes pedidos tras probarlo en celular: lectura con fondo oscuro al tocar una estrella, más separación en Momentos, sin recuadro azul al tocar y «Escrito para ti» solo con cartas dedicadas a la sesión.
- También: nebulosa sin cortes en celulares, «X» para cerrar el menú y «Volver a la Tierra» para cerrar sesión. Detalle y causas en `docs/cielo-e-inicio.md`.
- Pendiente: probar en Safari y que ricardo confirme la nebulosa en su celular.

### 15. Señal entre planetas («¿Estás pensando en mí?»)
- Estado: ✅ Aprobada por ricardo (2026-12-27), sin nada de prueba a la vista; los correos son la tarea 25
- Mantener presionado el planeta propio envía una estrella con un mensaje propio o al azar. Recarga de 6 horas que se ve como una luna. Si las dos señales salen con menos de 30 minutos de diferencia, los planetas se funden en un corazón que late, con el mensaje de cada quien a un lado (reemplaza al eclipse, a pedido de ricardo).
- Mensaje propio de hasta 400 caracteres, con el límite a la vista en el campo. Los largos se leen con «Leer completo».
- Tabla `public.senales` creada en Supabase el 2026-12-26: recarga de 6 horas validada en la base de datos y acceso solo para las dos cuentas.
- **Correos: todavía solo a Ricardo.** Los de Sarai se activan cuando la página completa pase a producción.

### 16. Datos solo para las dos cuentas
- Estado: ✅ Completada (2026-12-26, en la base de datos real)
- Cartas, fotos, álbumes, momentos, cápsulas y el depósito de fotos exigen una de las dos cuentas.
- Verificado: sin sesión no se ve ninguna fila; con cada cuenta se ven todas.

### 17. Evento de cumple mes
- Estado: 🔎 Construido en las ramas `claude/project-thread-66yta9` (PR 4) y `claude/cumple-mes-fotos-galeria` (PR 11, la más completa); falta que ricardo pruebe el sonido, el inicio con la estrella y las fotos reales
- Reemplaza a `AnniversaryEvent`: las estrellas se juntan, estallan en una galaxia con las fotos de la galería, se vuela entre ellas, aparece «Feliz cumple mes» y termina con faroles sobre los dos planetas.
- Se empieza tocando la estrella central, rodeada por la órbita convertida en anillo (2026-12-26).
- Con música y efectos propios en una sola pista (2026-12-26), a pedido de ricardo tras aprobar la animación.
- Usa todas las fotos de la galería en la galaxia y en los faroles, y elige al azar las tres que se acercan (2026-12-27). Ya no hay fotos de ejemplo.
- Texto de las tres fotos: letra más legible, completo en celulares y más tiempo en pantalla (2026-12-27).
- **Antes de pasar a `main`:** quitar el botón «Repetir cumple mes» (lista exacta en `docs/cielo-e-inicio.md`).
- Pendiente: fluidez en celulares reales y Safari.

### 18. Evento de aniversario
- Estado: 🔄 En curso, fase 1 de 5 completada (primer aniversario: 7 de febrero de 2027)
- Será distinto al cumple mes y más desarrollado. Primero, imágenes de propuesta para que ricardo apruebe.
- Plan completo del evento y del panel privado: `docs/aniversario.md` (2026-12-31).
- [x] Fase 1: registro de canciones, estadísticas del año y panel privado `/panel` (2026-12-31)
- [ ] Fase 2: evento de principio a fin en versión sencilla y «Ver ensayo»
- [ ] Fase 3: constelación, lluvia de estrellas, momentos importantes y datos del año
- [ ] Fase 4: efectos de sonido, video y datos del año completos
- [ ] Fase 5: ensayo final en ambos celulares

### 19. Música en Supabase
- Estado: 🔎 Construida en la rama `claude/project-thread-2twlna`; falta que ricardo la pruebe
- Reemplaza el reproductor que leía `public/audio`. Diseño aprobado por ricardo el 2026-12-26: disco de vinilo con un planeta por canción y un arco de luz que marca el avance.
- Las canciones se agregan y se quitan desde la página. Las de más de 160 kbps se comprimen a 128 kbps antes de subirlas.
- Detalle en `docs/musica.md`. Pendiente: probar en Safari y iPhone, y con la pantalla bloqueada en celulares reales.

### 20. Galería de los anillos
- Estado: 🔎 Construida en la rama `claude/project-thread-94jcng`; falta que ricardo la pruebe
- Cada mes es un anillo con sus fotos, los álbumes son lunas y hay una segunda vista, «Ver todo», con filtros y búsqueda. Reemplaza la galería anterior.
- Datos corregidos en Supabase el 2026-12-27: día real de cada foto, autor, miniaturas y portada de álbum. El cumple mes e Inicio usan el día real.
- Detalle en `docs/galeria.md`. Pendiente: celular real, Safari y iPhone.

### 21. Películas y series: los cometas
- Estado: 🔎 Construida en la rama `claude/project-thread-8pywmq`; falta que ricardo la pruebe
- Cada título es un cometa con su afiche. Con lista por ver, «¿Qué vemos hoy?», tráiler y plataformas de Chile, opinión de cada uno revelada a la vez, series, cartelera e historia. Sin «noche de película», por decisión de ricardo.
- Al fusionar: ejecutar `select public.traer_de_movies();` y decidir con ricardo si se borra `movies`.
- Detalle en `docs/peliculas.md`. Pendiente: celular real, Safari y iPhone.

### 22. Cartas: la rosa nebular
- Estado: 🔎 Construida en la rama `claude/project-thread-fdwkg7`; falta que ricardo la pruebe
- Cada pétalo es una carta que se abre como una hoja. Con lista, búsqueda, borradores y acuse de lectura correcto.
- Detalle en `docs/cartas.md`. Pendiente: celular real, Safari y iPhone.

### 23. Línea de tiempo: el hilo de estrellas
- Estado: 🔎 Construida en la rama `claude/project-thread-tab7p0`; falta que ricardo la pruebe
- Un hilo de estrellas se aleja hacia el pasado y cada momento dibuja la constelación de su categoría. Con «revivir desde el principio», lista con filtros y búsqueda, borradores y fotos del mismo día.
- También: «Volver a intentar» ahora vuelve a pedir los datos en todas las páginas.
- Detalle en `docs/linea-de-tiempo.md`. Pendiente: celular real, Safari y iPhone.

### 24. Cápsulas: la órbita de eclipses
- Estado: 🔎 Construida en la rama `claude/project-thread-0auxgi`; falta que ricardo la pruebe
- Cada cápsula es un eclipse que guarda carta, fotos, nota de voz y canción. Se abre en una fecha o en un momento («Ábrela cuando…»), una sola vez.
- Tablas `capsulas` y `capsulas_contenido` y depósito `capsulas` ya creados en Supabase. La tabla anterior, `capsules`, se conserva mientras la use el sitio publicado.
- Detalle en `docs/capsulas.md`. Pendiente: celular real, Safari y iPhone; decidir con ricardo si se borra `capsules` al fusionar.

### 25. Correos
- Estado: 🔎 Señal aprobada por ricardo (2026-12-26); Cartas y Cápsulas construidas el 2026-12-27, falta que las pruebe. Activarlo para Sarai, cuando él lo pida
- Diseño aprobado por ricardo el 2026-12-26. Una función de envío y una plantilla para todas las secciones: `docs/correos.md`.
- **Solo se envía a ricardo, y el sitio publicado no envía ninguno.** El envío a Sarai se activa cuando él lo pida, después de verificar el dominio.
- **Al activarlos en el sitio publicado:** reemplazar los correos programados de las cápsulas por una revisión periódica (`docs/correos.md`), que cubre las fechas a más de 30 días y las cápsulas eliminadas.

### 26. Inicio de sesión: el despegue
- Estado: 🔎 Construido en la rama `claude/project-thread-u22ai6`; falta que ricardo lo pruebe
- El cielo se mira desde la Tierra. Al entrar se despega y se viaja entre las estrellas hasta los dos planetas de Inicio. Reemplaza la pantalla de carga anterior (`LoadingOverlay`).
- El cielo 3D pasó al layout raíz, así que no se reinicia al iniciar ni al cerrar sesión.
- Detalle en `docs/cielo-e-inicio.md`. Pendiente: celular real, Safari y iPhone.

### 27. Errores, avisos y restos del diseño anterior
- Estado: 🔎 Construido en la rama `claude/project-thread-gc40kc`; falta que ricardo lo pruebe
- Página de error con los dos planetas separados, avisos como estrella fugaz, página sin internet, ícono propio y línea de carga nueva. En Inicio, si falla una sección, las demás siguen.
- Se quitaron `/musica`, `/juegos` y los componentes, imágenes y estilos sin uso.
- Detalle en `docs/errores-y-avisos.md`. Pendiente: celular real, Safari y iPhone.

### 28. Pasar todo a producción
- Estado: ⏳ Documentado (2026-12-27); falta que ricardo lo pida
- Pasos, comprobaciones, decisiones pendientes y cómo volver atrás: `docs/pasar-a-produccion.md`.
