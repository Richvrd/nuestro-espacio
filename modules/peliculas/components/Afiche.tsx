'use client';

import { useState } from 'react';
import { imagenTmdb } from '../afiche';

/** El afiche de un título, o su nombre si no tiene o no llega. */
export function Afiche({ ruta, titulo, ancho = 342 }: { ruta: string | null; titulo: string; ancho?: 154 | 342 | 500 }) {
  const [fallo, setFallo] = useState('');
  return (
    <span className="cin-afiche" aria-hidden="true">
      {ruta && fallo !== ruta
        // eslint-disable-next-line @next/next/no-img-element -- ya viene reducida desde TMDB
        ? <img src={imagenTmdb(ruta, ancho)} alt="" loading="lazy" decoding="async" draggable={false} crossOrigin="anonymous" onError={() => setFallo(ruta)} />
        : <span>{titulo}</span>}
    </span>
  );
}
