'use client';

import './globals.css';
import { Tropiezo } from '@/modules/tropiezo/components/Tropiezo';
import { fuentes } from './fuentes';

/** Falló hasta el layout raíz: aquí no hay cielo 3D ni avisos, y se vuelve cargando todo de nuevo. */
export default function ErrorGeneral({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="es" className={fuentes}>
      <body>
        <title>Nuestro Espacio ✦</title>
        <Tropiezo suelto error={error} reintentar={() => window.location.reload()}
          volver={<a href="/inicio" className="enlace-inicio">Volver a Inicio</a>} />
      </body>
    </html>
  );
}
