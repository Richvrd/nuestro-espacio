import type { CSSProperties } from 'react';
import { Miniatura } from '@/modules/galeria/components/Miniatura';
import type { CumpleMes, FotoMes } from '../types';

/** Sin animación: para equipos sin WebGL y para quien pidió menos movimiento. */
export function CumpleMesQuieto({ datos, fotos }: { datos: CumpleMes; fotos: FotoMes[] }) {
  return (
    <div className="cumple-album">
      <div className="cumple-album-fotos">
        {fotos.slice(0, 12).map((f, i) => (
          <figure key={f.id} style={{ '--n': i } as CSSProperties}>
            <Miniatura src={f.url} reducida={f.miniatura} alt={f.texto || `Foto del ${f.fecha}`} sizes="(max-width: 768px) 32vw, 220px" />
          </figure>
        ))}
      </div>
      <div className="cumple-album-texto">
        <h2>Feliz cumple mes</h2>
        <p>{datos.frase}</p>
        <p><small>{datos.fecha}</small></p>
      </div>
    </div>
  );
}
