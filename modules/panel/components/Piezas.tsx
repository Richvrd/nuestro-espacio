'use client';

import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { firmar } from '@/modules/aniversario/datos';

export function Caja({ titulo, nota, ancha, children }: { titulo: string; nota?: ReactNode; ancha?: boolean; children: ReactNode }) {
  return (
    <section className={`pan-caja${ancha ? ' ancha' : ''}`}>
      <h2>{titulo}{nota && <small>{nota}</small>}</h2>
      {children}
    </section>
  );
}

interface CampoProps { nombre: string; ayuda?: string; valor: string; maximo: number; filas?: number; alCambiar: (valor: string) => void }

/** Un texto con su límite siempre a la vista. */
export function Campo({ nombre, ayuda, valor, maximo, filas, alCambiar }: CampoProps) {
  const id = useId();
  const comunes = { id, value: valor, maxLength: maximo, placeholder: ayuda, 'aria-describedby': `${id}-l` };
  return (
    <div className="pan-campo">
      <label htmlFor={id}>{nombre} <i id={`${id}-l`}>{valor.length} de {maximo}</i></label>
      {filas ? <textarea {...comunes} rows={filas} onChange={e => alCambiar(e.target.value)} /> : <input {...comunes} type="text" onChange={e => alCambiar(e.target.value)} />}
    </div>
  );
}

/** Botón que abre los archivos del equipo. */
export function BotonArchivo({ acepta, disabled, children, alElegir }: { acepta: string; disabled?: boolean; children: ReactNode; alElegir: (archivo: File) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="pan-boton" disabled={disabled} onClick={() => ref.current?.click()}>{children}</button>
      <input ref={ref} type="file" accept={acepta} hidden onChange={e => { const archivo = e.target.files?.[0]; e.target.value = ''; if (archivo) alElegir(archivo); }} />
    </>
  );
}

export function Avance({ parte, texto, alCancelar }: { parte: number; texto: string; alCancelar: () => void }) {
  return (
    <div className="pan-avance">
      <p role="status">{texto} {Math.round(parte * 100)} %</p>
      <progress value={parte} max={1} aria-label={texto} />
      <button type="button" className="pan-enlace" onClick={alCancelar}>Cancelar</button>
    </div>
  );
}

/** La dirección temporal de un archivo privado. Vacía mientras llega. */
export function useDireccion(archivo: string | null) {
  const [direccion, setDireccion] = useState({ archivo: '', url: '' });
  const [fallo, setFallo] = useState('');
  useEffect(() => {
    if (!archivo) return;
    let vigente = true;
    firmar(archivo).then(url => { if (vigente) setDireccion({ archivo, url }); }, () => { if (vigente) setFallo(archivo); });
    return () => { vigente = false; };
  }, [archivo]);
  return { url: archivo && direccion.archivo === archivo ? direccion.url : '', fallo: !!archivo && fallo === archivo };
}
