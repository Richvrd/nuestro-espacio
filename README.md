# Nuestro Espacio

Aplicación web privada de pareja: fotos, cartas, línea de tiempo, cápsulas del tiempo y películas, con temática del espacio.

Hecha con Next.js 16, React 19, Supabase y three.js. Se publica en Vercel: `main` es el sitio en producción y cada rama subida tiene su vista previa.

## Empezar

```bash
npm install
npm run dev     # http://localhost:3000
npm run lint
npm run build
```

Requiere `.env.local` con `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Los correos de prueba usan además `RESEND_API_KEY` y `CORREO_PRUEBAS` (ver `docs/correos.md`).

## Documentación

- `AGENTS.md`: reglas y arquitectura. Es lo primero que debe leer un agente.
- `pendientes_implementar.md`: tareas y su estado.
- `docs/cielo-e-inicio.md`: cielo 3D, Inicio y Señal, con decisiones de diseño y errores ya resueltos.
- `pendientes.md`: mantenimiento del grafo de graphify.
- `estructura.txt`, `inicio.txt` y `nuestro-espacio.txt`: históricos, no describen el estado actual.
