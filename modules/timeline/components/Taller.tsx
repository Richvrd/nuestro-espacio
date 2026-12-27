'use client';

import { type CSSProperties, type FormEvent, useEffect, useRef, useState } from 'react';
import { useToast } from '@/hooks/useToast';
import { guardarBorrador, guardarMomento, leerBorrador } from '../datos';
import { hoy } from '../fechas';
import { mando } from '../mando';
import { type Borrador, CATEGORIAS, INTENSIDADES, type Momento, SIMBOLOS, categoriaDe } from '../types';
import { Figura } from './Figura';

interface TallerProps {
  /** Si no hay momento, se crea uno nuevo. */
  momento?: Momento;
  saliendo: boolean;
  alCerrar: () => void;
  alGuardar: (momento: Momento) => void;
}

const original = (m?: Momento): Borrador => ({
  titulo: m?.title ?? '', fecha: m?.date ?? hoy(), texto: m?.description ?? '', nota: m?.private_note ?? '',
  categoria: m?.category ?? 'cotidiano', intensidad: m?.intensity ?? 'normal', simbolo: m?.emoji ?? SIMBOLOS[0],
});
/** La fecha sola no cuenta: la de un momento nuevo viene puesta. */
const cambio = (a: Borrador, b: Borrador, nuevo: boolean) => (Object.keys(b) as (keyof Borrador)[]).some(k => !(nuevo && k === 'fecha') && a[k] !== b[k]);

/** Donde nace una estrella: lo que se elige se ve enseguida en el cielo. Cada cambio queda como borrador. */
export function Taller({ momento, saliendo, alCerrar, alGuardar }: TallerProps) {
  const id = momento?.id;
  const [recuperado] = useState(() => leerBorrador(id));
  const [datos, setDatos] = useState<Borrador>({ ...original(momento), ...recuperado });
  const [guardado, setGuardado] = useState(!!recuperado);
  const [ocupado, setOcupado] = useState(false);
  const tituloRef = useRef<HTMLInputElement>(null);
  const textoRef = useRef<HTMLTextAreaElement>(null);
  const toast = useToast();

  useEffect(() => { tituloRef.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    const campo = textoRef.current!, rollo = campo.closest('.lt-rollo')!;
    const { scrollTop } = rollo;
    campo.style.height = 'auto';
    campo.style.height = `${campo.scrollHeight}px`;
    rollo.scrollTop = scrollTop;
  }, [datos.texto]);
  useEffect(() => {
    if (saliendo) return;
    mando.taller = { id, categoria: datos.categoria, intensidad: datos.intensidad, crece: Math.min(1, (datos.titulo.length * 3 + datos.texto.length) / 240) };
  }, [id, datos, saliendo]);

  function cambiar(cambios: Partial<Borrador>) {
    const nuevos = { ...datos, ...cambios };
    setDatos(nuevos);
    const vale = cambio(nuevos, original(momento), !momento);
    setGuardado(guardarBorrador(id, vale ? nuevos : null) && vale);
  }
  function descartar() {
    guardarBorrador(id, null);
    setDatos(original(momento));
    setGuardado(false);
  }

  // Un momento ya vivido: no admite fechas futuras, salvo la que ya tuviera.
  const tope = momento && momento.date > hoy() ? momento.date : hoy();
  const futura = datos.fecha > tope;
  const listo = !!datos.titulo.trim() && !!datos.fecha && !futura;
  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!listo || ocupado) return;
    setOcupado(true);
    try {
      const resultado = await guardarMomento(datos, id);
      guardarBorrador(id, null);
      alGuardar(resultado);
    } catch {
      toast.error(guardado ? 'No se pudo guardar. Tu borrador sigue aquí, inténtalo de nuevo.' : 'No se pudo guardar. Inténtalo de nuevo.');
      setOcupado(false);
    }
  }

  const simbolos = SIMBOLOS.includes(datos.simbolo) ? SIMBOLOS : [datos.simbolo, ...SIMBOLOS];
  return (
    <section className={`lt-taller${saliendo ? ' sale' : ''}`} role="dialog" aria-label={momento ? 'Editar el momento' : 'Agregar un momento'} inert={saliendo} data-libre>
      <form className="lt-rollo gal-formulario" onSubmit={guardar}>
        <fieldset disabled={ocupado}>
          <h2>{momento ? 'Editar' : 'Una estrella'} {!momento && <em>nueva</em>}{momento && <em>el momento</em>}</h2>
          <label>¿Qué pasó?
            <input ref={tituloRef} className="lt-campo-titulo" value={datos.titulo} maxLength={120} autoComplete="off" onChange={e => cambiar({ titulo: e.target.value })} />
          </label>
          <label>¿Cuándo?
            <input type="date" value={datos.fecha} max={tope} required onChange={e => cambiar({ fecha: e.target.value })} />
            {futura && <small role="alert">Esa fecha todavía no llega. Para guardar algo a futuro están las cápsulas.</small>}
          </label>
          <div className="lt-opciones" role="group" aria-label="Categoría">
            <p>¿Qué fue? Dibujará <span>{categoriaDe(datos.categoria).figura}</span> en el cielo.</p>
            <div>{CATEGORIAS.map(c => (
              <button key={c.valor} type="button" className="lt-categoria" aria-pressed={datos.categoria === c.valor} style={{ '--tono': c.color } as CSSProperties}
                onClick={() => cambiar({ categoria: c.valor })}><Figura categoria={c.valor} />{c.nombre}</button>
            ))}</div>
          </div>
          <div className="lt-opciones" role="group" aria-label="Brillo">
            <p>¿Cuánto brilla?</p>
            <div>{INTENSIDADES.map(i => (
              <button key={i.valor} type="button" className={`lt-brillo ${i.valor}`} aria-pressed={datos.intensidad === i.valor} onClick={() => cambiar({ intensidad: i.valor })}><i aria-hidden="true" />{i.nombre}</button>
            ))}</div>
          </div>
          <label>Cuéntalo como lo recuerdas
            <textarea ref={textoRef} rows={3} value={datos.texto} onChange={e => cambiar({ texto: e.target.value })} />
          </label>
          <label>Un detalle solo de ustedes (opcional)
            <input value={datos.nota} autoComplete="off" onChange={e => cambiar({ nota: e.target.value })} />
          </label>
          <div className="lt-opciones lt-simbolos" role="group" aria-label="Símbolo">
            <p>Un símbolo</p>
            <div>{simbolos.map(s => <button key={s} type="button" aria-label={`Símbolo ${s}`} aria-pressed={datos.simbolo === s} onClick={() => cambiar({ simbolo: s })}>{s}</button>)}</div>
          </div>
          <div className="lt-guardar">
            <button type="submit" className="gal-boton" disabled={!listo || ocupado}>{ocupado ? 'Guardando…' : momento ? 'Guardar cambios' : 'Encender la estrella'}</button>
            {guardado && !ocupado && <p>Borrador guardado en este dispositivo. <button type="button" onClick={descartar}>Descartar</button></p>}
          </div>
        </fieldset>
      </form>
      <button type="button" className="gal-cerrar" aria-label="Cerrar" onClick={alCerrar}>×</button>
    </section>
  );
}
