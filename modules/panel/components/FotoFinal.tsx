'use client';

import { type CSSProperties, type PointerEvent, useEffect, useRef, useState } from 'react';
import { borrar, subir } from '@/modules/aniversario/datos';
import type { Aniversario, Encuadre } from '@/modules/aniversario/types';
import { ElegirFotos } from '@/modules/capsula/components/ElegirFotos';
import { traerUno } from '@/modules/galeria/datos';
import { preparar } from '@/modules/galeria/preparar';
import type { Cambiar, CambiarYa } from '../useAniversario';
import { useSubida } from '../useSubida';
import { Avance, BotonArchivo, Caja, useDireccion } from './Piezas';

const entre = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** La foto como se verá en una pantalla. Se arrastra para moverla. El evento la coloca con estos mismos estilos. */
function Marco({ url, nombre, clase, encuadre, alCambiar }: { url: string; nombre: string; clase: string; encuadre: Encuadre; alCambiar: (e: Encuadre) => void }) {
  const ref = useRef<HTMLImageElement>(null);
  const dedoRef = useRef<{ x: number; y: number; de: Encuadre } | null>(null);
  const { x, y, zoom } = encuadre;
  /** Cuánto sobra de la foto a cada lado, en píxeles de la pantalla. */
  function sobra() {
    const i = ref.current!, escala = Math.max(i.clientWidth / i.naturalWidth, i.clientHeight / i.naturalHeight) * zoom;
    return [i.naturalWidth * escala - i.clientWidth, i.naturalHeight * escala - i.clientHeight];
  }
  function mover(e: PointerEvent) {
    const dedo = dedoRef.current;
    if (!dedo || !ref.current?.naturalWidth) return;
    const [sx, sy] = sobra();
    alCambiar({
      ...encuadre,
      x: sx > 1 ? entre(dedo.de.x - ((e.clientX - dedo.x) / sx) * 100, 0, 100) : dedo.de.x,
      y: sy > 1 ? entre(dedo.de.y - ((e.clientY - dedo.y) / sy) * 100, 0, 100) : dedo.de.y,
    });
  }
  return (
    <div className="pan-marco">
      <p>{nombre}</p>
      <div className={clase} tabIndex={0} role="group" aria-label={`Encuadre para ${nombre.toLowerCase()}. Muévelo con las flechas`}
        onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); dedoRef.current = { x: e.clientX, y: e.clientY, de: encuadre }; }}
        onPointerMove={mover} onPointerUp={() => { dedoRef.current = null; }} onPointerCancel={() => { dedoRef.current = null; }}
        onKeyDown={e => {
          const paso = ({ ArrowLeft: [-4, 0], ArrowRight: [4, 0], ArrowUp: [0, -4], ArrowDown: [0, 4] } as Record<string, number[]>)[e.key];
          if (!paso) return;
          e.preventDefault();
          alCambiar({ ...encuadre, x: entre(x + paso[0], 0, 100), y: entre(y + paso[1], 0, 100) });
        }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img ref={ref} src={url} alt="" draggable={false} style={{ objectPosition: `${x}% ${y}%`, transformOrigin: `${x}% ${y}%`, scale: zoom } as CSSProperties} />
      </div>
      <label>Acercar <input type="range" min={1} max={2.5} step={0.05} value={zoom} onChange={e => alCambiar({ ...encuadre, zoom: Number(e.target.value) })} /></label>
    </div>
  );
}

const CENTRO: Encuadre = { x: 50, y: 50, zoom: 1 };

/** La foto de «Feliz aniversario», con un encuadre para cada pantalla. */
export function FotoFinal({ a, cambiar, cambiarYa }: { a: Aniversario; cambiar: Cambiar; cambiarYa: CambiarYa }) {
  const { avance, aviso, correr, cancelar } = useSubida();
  const propia = useDireccion(a.final_archivo);
  const [deGaleria, setDeGaleria] = useState({ id: '', url: '' });
  const [eligiendo, setEligiendo] = useState(false);
  const [fallo, setFallo] = useState('');
  const id = a.final_foto;
  useEffect(() => {
    if (!id) return;
    let vigente = true;
    traerUno('foto', id).then(f => { if (vigente) { if (f) setDeGaleria({ id, url: f.url }); else setFallo(id); } }, () => { if (vigente) setFallo(id); });
    return () => { vigente = false; };
  }, [id]);
  const url = id ? (deGaleria.id === id ? deGaleria.url : '') : propia.url;

  async function poner(cambios: Partial<Aniversario>) {
    const antes = a.final_archivo;
    if (await cambiarYa({ final_foto: null, final_archivo: null, encuadre_pc: CENTRO, encuadre_celular: CENTRO, ...cambios })) await borrar(antes);
  }
  const elegir = (archivo: File) => correr(async (senal, avanzar) => {
    const { grande } = await preparar(archivo);
    await poner({ final_archivo: await subir(a.numero, grande, grande.type === 'image/webp' ? 'webp' : 'jpg', grande.type, senal, avanzar) });
  }, 'No se pudo usar esa foto. Prueba con otra.');

  return (
    <Caja titulo="Foto final" ancha>
      {avance !== null ? <Avance parte={avance} texto="Subiendo la foto…" alCancelar={cancelar} /> : (
        <>
          {!id && !a.final_archivo ? <p>Llena la pantalla junto a «Feliz aniversario». Conviene una de buena calidad y con aire alrededor de ustedes.</p>
            : url ? (
              <>
                <p className="pan-nota">Arrástrala para elegir qué se ve en cada pantalla.</p>
                <div className="pan-marcos">
                  <Marco url={url} nombre="Computadora" clase="pc" encuadre={a.encuadre_pc} alCambiar={encuadre_pc => cambiar({ encuadre_pc })} />
                  <Marco url={url} nombre="Celular" clase="celular" encuadre={a.encuadre_celular} alCambiar={encuadre_celular => cambiar({ encuadre_celular })} />
                </div>
              </>
            ) : (propia.fallo || (id && fallo === id)) ? <p className="pan-aviso" role="alert">No se pudo traer la foto. Vuelve a abrir el panel o elige otra.</p> : <p role="status">Trayendo la foto…</p>}
          <div className="pan-fila">
            <button type="button" className="pan-boton" onClick={() => setEligiendo(true)}>Elegir de la galería</button>
            <BotonArchivo acepta="image/*" alElegir={f => void elegir(f)}>Subir una nueva</BotonArchivo>
          </div>
          <p className="pan-nota">Si la subes aquí, no aparece en la galería.</p>
          {aviso && <p className="pan-aviso" role="alert">{aviso}</p>}
        </>
      )}
      {eligiendo && <ElegirFotos elegidas={[]} caben={1} alCerrar={() => setEligiendo(false)} alElegir={([foto]) => { setEligiendo(false); setDeGaleria({ id: foto.id, url: foto.url }); void poner({ final_foto: foto.id }); }} />}
    </Caja>
  );
}
