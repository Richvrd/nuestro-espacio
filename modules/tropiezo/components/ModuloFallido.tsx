'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useReintento } from '../conexion';

interface ModuloFallidoProps {
  /** Identificador de la página y clases de su escenario, para que use sus mismas medidas. */
  id: string;
  clases: string;
  frase: string;
  error: Error;
  reintentar: () => void;
}

/** No llegaron los datos de un módulo: su cielo sigue a la vista y debajo se puede volver a intentar. */
export function ModuloFallido({ id, clases, frase, error, reintentar }: ModuloFallidoProps) {
  const { sinConexion, probando, fallos, intentar } = useReintento(error, reintentar);
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div id={id} className="page active">
      <div className={`escenario galeria ${clases}`}>
        <div className="gal-vacia modulo-fallido">
          <p role="status">
            {probando ? 'Volviendo a intentar…'
              : sinConexion ? 'No hay internet. Cuando vuelva, lo intentaremos sin que hagan nada.'
                : fallos ? 'Todavía no se pudo. Todo sigue guardado.' : frase}
          </p>
          <button type="button" className="gal-boton" disabled={probando} onClick={() => void intentar()}>Volver a intentar</button>
          {!sinConexion && <Link href="/inicio" className="enlace-inicio">Volver a Inicio</Link>}
        </div>
      </div>
    </div>
  );
}
