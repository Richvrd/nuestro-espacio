'use client';

import { useMemo, useState } from 'react';
import { type Guion, escoger } from '@/modules/aniversario/guion';
import { LIMITES, type Marca, type Papel } from '@/modules/aniversario/types';
import { Dialogo } from '@/modules/galeria/components/Dialogo';
import { Imagen } from '@/modules/galeria/components/Imagen';
import { direccionChica } from '@/modules/galeria/direccion';
import { diaYMes, nombreDe } from '@/modules/galeria/fechas';
import type { Elemento } from '@/modules/galeria/types';
import { Caja, Campo } from './Piezas';

const PRIMERAS = 24;
const PAPELES: [Papel, string, string][] = [
  [null, 'Automática', 'Aparece si le toca en el reparto entre los meses'],
  ['imprescindible', 'Imprescindible', 'Siempre aparece, y se ve de cerca'],
  ['oculta', 'No mostrar', 'Nunca aparece en el evento'],
];

function Ajustes({ foto, marca, alCerrar, alGuardar }: { foto: Elemento; marca: Marca; alCerrar: () => void; alGuardar: (m: Marca) => Promise<boolean> }) {
  const [papel, setPapel] = useState(marca.papel);
  const [texto, setTexto] = useState(marca.texto);
  const [estado, setEstado] = useState<'' | 'guardando' | 'fallo'>('');
  return (
    <Dialogo titulo={nombreDe(foto)} alCerrar={alCerrar}>
      <div className="pan-ajustes">
        <Imagen src={direccionChica(foto)} muestra={foto.muestra} alt="" />
        <div role="radiogroup" aria-label="Cómo se usa">
          {PAPELES.map(([valor, nombre, detalle]) => (
            <label key={nombre}><input type="radio" name="papel" checked={papel === valor} onChange={() => setPapel(valor)} /><span>{nombre}<small>{detalle}</small></span></label>
          ))}
        </div>
        {papel !== 'oculta' && <Campo nombre="Texto junto a la foto, si se ve de cerca" valor={texto} maximo={LIMITES.texto} filas={2} alCambiar={setTexto} />}
        {estado === 'fallo' && <p className="pan-aviso" role="alert">No se pudo guardar. Inténtalo de nuevo.</p>}
      </div>
      <div className="gal-botones">
        <button type="button" className="gal-boton" disabled={estado === 'guardando'} onClick={async () => { setEstado('guardando'); if (await alGuardar({ foto_id: foto.id, papel, texto })) alCerrar(); else setEstado('fallo'); }}>{estado === 'guardando' ? 'Guardando…' : 'Guardar'}</button>
        <button type="button" className="enlace-inicio" onClick={alCerrar}>Cancelar</button>
      </div>
    </Dialogo>
  );
}

interface Props { fotos: Elemento[]; marcas: Map<string, Marca>; guion: Guion | null; alMarcar: (m: Marca) => Promise<boolean> }

/** La selección automática, a la vista, con lo que se quiera cambiar de ella. */
export function FotosDelViaje({ fotos, marcas, guion, alMarcar }: Props) {
  const [abierta, setAbierta] = useState<Elemento | null>(null);
  const [todas, setTodas] = useState(false);
  const elegidas = useMemo(() => new Map(guion ? escoger(fotos, marcas, guion).map(e => [e.foto.id, e.protagonista]) : []), [fotos, marcas, guion]);
  const estado = (f: Elemento) => {
    const papel = marcas.get(f.id)?.papel;
    if (papel === 'oculta') return 'no se muestra';
    if (papel === 'imprescindible') return 'imprescindible';
    return !guion ? '' : elegidas.get(f.id) ? 'se ve de cerca' : elegidas.has(f.id) ? 'pasa a un lado' : 'no entra en esta canción';
  };
  const visibles = todas ? fotos : fotos.slice(0, PRIMERAS);
  return (
    <Caja titulo="Fotos del viaje" nota={guion ? `${elegidas.size} de ${fotos.length}` : `${fotos.length}`} ancha>
      {!fotos.length ? <p>Todavía no hay fotos con fecha dentro de este año. Súbelas en la galería, con su fecha real.</p> : (
        <>
          <p className="pan-nota">{guion ? 'Las apagadas no entran. ' : 'Con la canción se elegirán solas. '}Toca una para hacerla imprescindible, ocultarla o escribirle un texto.</p>
          <div className="pan-fotos">
            {visibles.map(f => {
              const e = estado(f), papel = marcas.get(f.id)?.papel;
              return (
                <button key={f.id} type="button" aria-label={`${nombreDe(f)}${e && `, ${e}`}`} title={`${diaYMes(f.fecha)}${e && `, ${e}`}`} onClick={() => setAbierta(f)}
                  className={`${papel === 'oculta' || (guion && !elegidas.has(f.id)) ? 'apagada' : ''} ${papel === 'imprescindible' ? 'fija' : ''}`}>
                  <Imagen src={direccionChica(f)} muestra={f.muestra} alt="" />
                  {(papel || marcas.get(f.id)?.texto) && <i aria-hidden="true">{papel === 'imprescindible' ? '★' : papel === 'oculta' ? '×' : '“'}</i>}
                </button>
              );
            })}
          </div>
          {fotos.length > PRIMERAS && <button type="button" className="pan-enlace" onClick={() => setTodas(t => !t)}>{todas ? 'Ver menos' : `Ver las ${fotos.length}`}</button>}
        </>
      )}
      {abierta && <Ajustes foto={abierta} marca={marcas.get(abierta.id) ?? { foto_id: abierta.id, papel: null, texto: '' }} alCerrar={() => setAbierta(null)} alGuardar={alMarcar} />}
    </Caja>
  );
}
