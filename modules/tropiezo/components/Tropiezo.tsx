'use client';

import { type ReactNode, useEffect } from 'react';
import { useEstadoCielo } from '@/modules/cielo/estado';
import { useReintento } from '../conexion';
import { CieloSeparado } from './CieloSeparado';
import { PlanetasQuietos } from './PlanetasQuietos';

interface TropiezoProps {
  error: Error;
  reintentar: () => void;
  /** El enlace para volver a Inicio, si hace falta. */
  volver?: ReactNode;
  /** Sin el cielo 3D: falló la página entera. */
  suelto?: boolean;
}

/** Algo falló: los dos planetas se separaron y el hilo que los une está cortado. Al reintentar, se vuelve a unir. */
export function Tropiezo({ error, reintentar, volver, suelto }: TropiezoProps) {
  const { sinConexion, probando, fallos, intentar } = useReintento(error, reintentar);
  useEffect(() => { console.error(error); }, [error]);

  return (
    <Separados suelto={suelto} uniendo={probando}>
      {sinConexion
        ? <h1>Se cortó <em>la señal</em></h1>
        : <h1>Nos perdimos <em>un momento</em></h1>}
      <p role="status">
        {probando ? 'Buscando el camino de vuelta…'
          : sinConexion ? 'No hay internet. Cuando vuelva, lo intentaremos sin que hagan nada.'
            : fallos ? 'Todavía no se pudo. Todo lo de ustedes sigue guardado; prueben otra vez en un rato.'
              : 'Algo falló, pero todo lo de ustedes sigue guardado.'}
      </p>
      <div className="tropiezo-acciones">
        <button type="button" className="gal-boton" disabled={probando} onClick={() => void intentar()}>Volver a intentar</button>
        {!sinConexion && volver}
      </div>
    </Separados>
  );
}

/** Los dos planetas separados y, debajo, lo que se quiera decir. */
export function Separados({ children, suelto, uniendo }: { children: ReactNode; suelto?: boolean; uniendo?: boolean }) {
  const estado = useEstadoCielo();
  const quieto = suelto || estado === 'respaldo';
  return (
    <main className={`tropiezo${quieto ? ' sin-cielo' : ''}${uniendo ? ' uniendo' : ''}`}>
      {!suelto && <CieloSeparado />}
      <PlanetasQuietos />
      <div className="tropiezo-texto">{children}</div>
    </main>
  );
}
