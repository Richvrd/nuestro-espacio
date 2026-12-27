'use client';

import { useCallback, useEffect, useState } from 'react';
import { Dialogo } from '@/modules/galeria/components/Dialogo';
import { Imagen } from '@/modules/galeria/components/Imagen';
import { PAGINA } from '@/modules/galeria/consulta';
import { direccionChica } from '@/modules/galeria/direccion';
import { nombreDe } from '@/modules/galeria/fechas';
import type { Elemento } from '@/modules/galeria/types';
import { traerFotos } from '../datos';

/** Fotos que ya están en la galería: guardarlas en una cápsula no ocupa espacio. */
export function ElegirFotos({ elegidas, caben, alCerrar, alElegir }: { elegidas: Elemento[]; caben: number; alCerrar: () => void; alElegir: (fotos: Elemento[]) => void }) {
  const [fotos, setFotos] = useState<Elemento[]>([]);
  const [marcadas, setMarcadas] = useState(elegidas);
  const [estado, setEstado] = useState<'trayendo' | 'mas' | 'fin' | 'fallo'>('trayendo');
  const traer = useCallback((desde: number) => traerFotos(desde).then(nuevas => {
    setFotos(antes => [...antes, ...nuevas.filter(n => !antes.some(a => a.id === n.id))]);
    setEstado(nuevas.length < PAGINA ? 'fin' : 'mas');
  }, () => setEstado('fallo')), []);
  useEffect(() => { void traer(0); }, [traer]);
  const marcada = (f: Elemento) => marcadas.some(m => m.id === f.id);

  return (
    <Dialogo titulo="Fotos de la galería" alCerrar={alCerrar}>
      <div className="cap-elegir">
        {fotos.map(f => (
          <button key={f.id} type="button" aria-pressed={marcada(f)} aria-label={nombreDe(f)} disabled={!marcada(f) && marcadas.length >= caben}
            onClick={() => setMarcadas(m => (marcada(f) ? m.filter(x => x.id !== f.id) : [...m, f]))}>
            <Imagen src={direccionChica(f)} muestra={f.muestra} alt="" />
          </button>
        ))}
      </div>
      {estado === 'trayendo' && <p role="status">Trayendo las fotos…</p>}
      {estado === 'fin' && !fotos.length && <p>La galería todavía no tiene fotos.</p>}
      {(estado === 'mas' || estado === 'fallo') && <button type="button" className="enlace-inicio" onClick={() => { setEstado('trayendo'); void traer(fotos.length); }}>{estado === 'mas' ? 'Ver más' : 'No se pudieron traer. Volver a intentar'}</button>}
      <div className="gal-botones">
        <button type="button" className="gal-boton" onClick={() => alElegir(marcadas)}>{marcadas.length ? `Guardar ${marcadas.length === 1 ? 'una foto' : `${marcadas.length} fotos`}` : 'Listo'}</button>
        <button type="button" className="enlace-inicio" onClick={alCerrar}>Cancelar</button>
      </div>
    </Dialogo>
  );
}
