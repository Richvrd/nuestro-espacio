'use client';

import { useEffect, useMemo, useState } from 'react';
import { borrar, subir } from '@/modules/aniversario/datos';
import { type Aniversario, LIMITES, MAX_FRASES, MAX_MOMENTOS, MAX_VOZ } from '@/modules/aniversario/types';
import { Grabadora } from '@/modules/capsula/components/Grabadora';
import type { Grabacion } from '@/modules/capsula/types';
import { traerCartas } from '@/modules/cartas/datos';
import type { Carta } from '@/modules/cartas/types';
import { Dialogo } from '@/modules/galeria/components/Dialogo';
import { diaYMes } from '@/modules/galeria/fechas';
import { traerMomentos } from '@/modules/timeline/datos';
import type { Momento } from '@/modules/timeline/types';
import type { Cambiar, CambiarYa } from '../useAniversario';
import { useSubida } from '../useSubida';
import { Avance, Caja, Campo, useDireccion } from './Piezas';

export function Mensajes({ a, cambiar }: { a: Aniversario; cambiar: Cambiar }) {
  const campo = (clave: 'apertura' | 'antes' | 'principal' | 'firma' | 'despedida', nombre: string, ayuda: string, filas?: number) =>
    <Campo nombre={nombre} ayuda={ayuda} valor={a[clave]} maximo={LIMITES[clave]} filas={filas} alCambiar={valor => cambiar({ [clave]: valor })} />;
  return (
    <Caja titulo="Mensajes" ancha>
      {campo('principal', 'Junto a «Feliz aniversario»', 'El mensaje principal. Es el único obligatorio', 4)}
      {campo('firma', 'Firma', 'Tu nombre')}
      {campo('apertura', 'Al entrar en el corazón', 'La primera frase del viaje')}
      {campo('antes', 'Justo antes de la explosión', 'Mientras el corazón late cada vez más fuerte')}
      {campo('despedida', 'Despedida', 'Lo último que se lee')}
      <p className="pan-nota">Los que dejes vacíos no aparecen.</p>
    </Caja>
  );
}

/** Oraciones que caben en una estrella, en el orden en que se escribieron. */
const oraciones = (texto: string) => (texto.match(/[^.!?…\n]+[.!?…]*/g) ?? []).map(o => o.trim()).filter(o => o.length >= 12 && o.length <= LIMITES.frase);

function BuscarEnCartas({ usadas, alCerrar, alElegir }: { usadas: string[]; alCerrar: () => void; alElegir: (frase: string) => void }) {
  const [cartas, setCartas] = useState<Carta[] | null>(null);
  const [fallo, setFallo] = useState(false);
  useEffect(() => { traerCartas().then(setCartas, () => setFallo(true)); }, []);
  return (
    <Dialogo titulo="Frases de sus cartas" alCerrar={alCerrar}>
      <p>Toca una frase para agregarla. {usadas.length} de {MAX_FRASES}.</p>
      <div className="pan-cartas">
        {cartas?.map(c => {
          const frases = oraciones(c.body);
          return frases.length > 0 && (
            <section key={c.id}>
              <h4>{c.subject || 'Sin asunto'}, de {c.from_name}</h4>
              {frases.map((f, i) => <button key={i} type="button" disabled={usadas.includes(f) || usadas.length >= MAX_FRASES} onClick={() => alElegir(f)}>{f}{usadas.includes(f) && ' ✓'}</button>)}
            </section>
          );
        })}
        {fallo ? <p className="pan-aviso" role="alert">No se pudieron traer las cartas.</p> : !cartas ? <p role="status">Trayendo las cartas…</p> : !cartas.length && <p>Todavía no hay cartas.</p>}
      </div>
      <div className="gal-botones"><button type="button" className="gal-boton" onClick={alCerrar}>Listo</button></div>
    </Dialogo>
  );
}

const SIN_DATOS = new Blob();

/** Lluvia de estrellas: frases que se encienden al pasar y una nota de voz. */
export function Lluvia({ a, cambiar, cambiarYa }: { a: Aniversario; cambiar: Cambiar; cambiarYa: CambiarYa }) {
  const [buscando, setBuscando] = useState(false);
  const { avance, aviso, correr, cancelar } = useSubida();
  const { url } = useDireccion(a.voz);
  const voz = useMemo<Grabacion | null>(() => (url && a.voz_segundos ? { datos: SIN_DATOS, segundos: a.voz_segundos, url } : null), [url, a.voz_segundos]);
  const llenas = a.frases.filter(f => f.trim());
  const frase = (i: number, valor: string) => cambiar({ frases: a.frases.map((f, j) => (j === i ? valor : f)) });
  async function ponerVoz(nueva: Grabacion | null) {
    const antes = a.voz;
    if (!nueva) { if (await cambiarYa({ voz: null, voz_segundos: null })) await borrar(antes); return; }
    await correr(async (senal, avanzar) => {
      const mp3 = nueva.datos.type === 'audio/mpeg';
      const archivo = await subir(a.numero, nueva.datos, mp3 ? 'mp3' : 'webm', nueva.datos.type || 'audio/mpeg', senal, avanzar);
      if (await cambiarYa({ voz: archivo, voz_segundos: Math.round(nueva.segundos * 10) / 10 })) await borrar(antes);
      URL.revokeObjectURL(nueva.url);
    }, 'No se pudo guardar tu voz. Grábala de nuevo.');
  }
  return (
    <Caja titulo="Lluvia de estrellas" nota="Opcional" ancha>
      <p className="pan-nota">Frases que se encienden durante el viaje, con tu voz de fondo.</p>
      {a.frases.map((f, i) => (
        <div key={i} className="pan-frase">
          <Campo nombre={`Frase ${i + 1}`} valor={f} maximo={LIMITES.frase} filas={2} alCambiar={v => frase(i, v)} />
          <button type="button" className="pan-enlace" aria-label={`Quitar la frase ${i + 1}`} onClick={() => cambiar({ frases: a.frases.filter((_, j) => j !== i) })}>Quitar</button>
        </div>
      ))}
      {a.frases.length < MAX_FRASES && (
        <div className="pan-fila">
          <button type="button" className="pan-boton" onClick={() => setBuscando(true)}>Buscar en las cartas</button>
          <button type="button" className="pan-boton" onClick={() => cambiar({ frases: [...a.frases, ''] })}>Escribir una</button>
        </div>
      )}
      {avance !== null ? <Avance parte={avance} texto="Guardando tu voz…" alCancelar={cancelar} />
        : a.voz && !voz ? <p role="status">Trayendo tu voz…</p>
          : <Grabadora voz={voz} maximo={MAX_VOZ} alCambiar={v => void ponerVoz(v)} alOcupar={() => {}} />}
      {aviso && <p className="pan-aviso" role="alert">{aviso}</p>}
      {buscando && <BuscarEnCartas usadas={llenas} alCerrar={() => setBuscando(false)} alElegir={f => cambiar({ frases: [...llenas, f] })} />}
    </Caja>
  );
}

/** Momentos de la línea de tiempo que se atraviesan como planetas. */
export function Hitos({ a, desde, hasta, cambiar }: { a: Aniversario; desde: string; hasta: string; cambiar: Cambiar }) {
  const [momentos, setMomentos] = useState<Momento[] | null>(null);
  const [fallo, setFallo] = useState(false);
  useEffect(() => { traerMomentos().then(setMomentos, () => setFallo(true)); }, []);
  const delAnio = (momentos ?? []).filter(m => (m.date >= desde && m.date < hasta) || a.momentos.includes(m.id)).sort((x, y) => x.date.localeCompare(y.date));
  // Uno que se eliminó de la línea de tiempo no debe ocupar lugar.
  const elegidos = momentos ? a.momentos.filter(id => momentos.some(m => m.id === id)) : a.momentos;
  return (
    <Caja titulo="Momentos importantes" nota={`${elegidos.length} de ${MAX_MOMENTOS}`}>
      <p className="pan-nota">Aparecen como planetas que atraviesan juntos. Es opcional.</p>
      {fallo ? <p className="pan-aviso" role="alert">No se pudieron traer.</p> : !momentos ? <p role="status">Trayendo la línea de tiempo…</p>
        : !delAnio.length ? <p>No hay momentos con fecha dentro de este año.</p> : (
          <ul className="pan-momentos">
            {delAnio.map(m => {
              const puesto = elegidos.includes(m.id);
              return (
                <li key={m.id}>
                  <button type="button" aria-pressed={puesto} disabled={!puesto && elegidos.length >= MAX_MOMENTOS}
                    onClick={() => cambiar({ momentos: puesto ? elegidos.filter(x => x !== m.id) : [...elegidos, m.id] })}>
                    <span>{m.title}<small>{diaYMes(m.date)}</small></span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
    </Caja>
  );
}
