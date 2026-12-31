'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { marcarFoto, traerFotosDelAnio, traerMarcas } from '@/modules/aniversario/datos';
import { crearGuion } from '@/modules/aniversario/guion';
import { type Marca, completo, obligatorio } from '@/modules/aniversario/types';
import { diaEnChile } from '@/modules/cumplemes/fechas';
import type { Elemento } from '@/modules/galeria/types';
import { fechaLarga } from '@/modules/galeria/fechas';
import { obtenerResumen, periodoDe } from '@/modules/resumen/datos';
import { paraElEvento } from '@/modules/resumen/elegir';
import { type Guardado, useAniversario } from '../useAniversario';
import { CancionDelEvento } from './CancionDelEvento';
import { FotoFinal } from './FotoFinal';
import { FotosDelViaje } from './FotosDelViaje';
import { Hitos, Lluvia, Mensajes } from './Mensajes';
import { Caja } from './Piezas';
import { Sonido, VideoFinal } from './VideoYSonido';

const DIA = 86_400_000;
export const faltan = (fecha: string, hoy: string) => Math.round((Date.parse(fecha) - Date.parse(hoy)) / DIA);
export const enCuanto = (dias: number) => (dias === 0 ? 'Es hoy' : dias === 1 ? 'Falta 1 día' : dias > 1 ? `Faltan ${dias} días` : dias === -1 ? 'Fue ayer' : `Fue hace ${-dias} días`);

const AVISOS: Record<Guardado, string> = { guardado: 'Todo guardado', guardando: 'Guardando…', fallo: 'No se pudo guardar.' };
const titulo = (n: number) => (n === 1 ? 'Un año de nosotros' : `${['', '', 'Dos', 'Tres', 'Cuatro', 'Cinco', 'Seis', 'Siete', 'Ocho', 'Nueve', 'Diez'][n] ?? n} años de nosotros`);

/** Todo lo de un aniversario, en una sola página que se guarda sola. */
export function Preparar({ numero }: { numero: number }) {
  const { a, error, guardado, cambiar, cambiarYa, guardar, reintentar } = useAniversario(numero);
  const [fotos, setFotos] = useState<Elemento[] | null>(null);
  const [marcas, setMarcas] = useState<Map<string, Marca>>(new Map());
  const [datos, setDatos] = useState(0);
  const [falloFotos, setFalloFotos] = useState(false);
  const { desde, hasta } = periodoDe(numero);

  const traer = useCallback(() => Promise.all([traerFotosDelAnio(numero), traerMarcas(numero)]).then(([f, m]) => {
    setMarcas(new Map(m.map(x => [x.foto_id, x])));
    setFotos(f);
  }, () => setFalloFotos(true)), [numero]);
  useEffect(() => { void traer(); }, [traer]);
  // Si las estadísticas no llegan, el cálculo sigue sin ellas.
  useEffect(() => { obtenerResumen(numero).then(r => setDatos(paraElEvento(r, periodoDe(numero).desde).length), () => {}); }, [numero]);

  const marcar = useCallback(async (m: Marca) => {
    try { await marcarFoto(numero, m); } catch { return false; }
    setMarcas(antes => {
      const nuevas = new Map(antes);
      if (m.papel || m.texto.trim()) nuevas.set(m.foto_id, m); else nuevas.delete(m.foto_id);
      return nuevas;
    });
    return true;
  }, [numero]);

  const usables = useMemo(() => (fotos ?? []).filter(f => marcas.get(f.id)?.papel !== 'oculta').length, [fotos, marcas]);
  const guion = useMemo(() => a && crearGuion(a, datos, usables), [a, datos, usables]);

  // Si se quita algo obligatorio, deja de estar listo.
  const incompleto = !!a?.listo && !completo(a);
  useEffect(() => { if (incompleto) cambiar({ listo: false }); }, [incompleto, cambiar]);

  if (error) return <div className="pan-espera"><p role="alert">No se pudo traer la preparación.</p><button type="button" className="pan-boton" onClick={reintentar}>Volver a intentar</button></div>;
  if (!a) return <p className="pan-espera" role="status">Trayendo la preparación…</p>;

  const dias = faltan(hasta, diaEnChile(new Date()));
  const tiene = obligatorio(a), puede = completo(a);
  const escritas = a.frases.filter(f => f.trim()).length;
  const lista: [string, boolean, string, boolean?][] = [
    ['Canción', tiene.cancion, tiene.cancion ? (a.explota === null ? 'La explosión está en automático' : 'Con la explosión marcada') : 'Es obligatoria'],
    ['Fotos del viaje', !!guion && usables >= guion.minimo, guion ? (usables >= guion.ideal ? `${usables} para elegir, suficientes` : `${usables} de ${guion.ideal} ideales`) : `${usables} del año hasta ahora`],
    ['Foto final', tiene.foto, tiene.foto ? 'Revisa los dos encuadres' : 'Es obligatoria'],
    ['Mensaje principal', tiene.mensaje, tiene.mensaje ? 'Escrito' : 'Es obligatorio'],
    ['Lluvia de estrellas', !!(escritas || a.voz), escritas || a.voz ? [escritas && `${escritas} ${escritas === 1 ? 'frase' : 'frases'}`, a.voz && 'tu voz'].filter(Boolean).join(' y ') : 'Frases y tu voz, si quieres', true],
    ['Momentos importantes', a.momentos.length > 0, a.momentos.length ? `${a.momentos.length} elegidos`.replace('1 elegidos', '1 elegido') : 'Hasta tres, si quieres', true],
    ['Video', !!a.video, a.video ? 'Va al final' : 'Sin él, termina en «Feliz aniversario»', true],
  ];

  return (
    <>
      <header className="pan-cabeza">
        <div>
          <h1>{titulo(numero)}</h1>
          <p>{fechaLarga(hasta)}. {enCuanto(dias)}. <strong className={a.listo ? 'bien' : ''}>{a.listo ? 'Listo' : 'En preparación'}</strong></p>
        </div>
        <div className="pan-fila">
          <span role="status" className={guardado === 'fallo' ? 'pan-aviso' : 'pan-nota'}>{AVISOS[guardado]}{guardado === 'fallo' && <button type="button" className="pan-enlace" onClick={() => void guardar()}>Reintentar</button>}</span>
          {a.listo ? <button type="button" className="pan-boton" onClick={() => void cambiarYa({ listo: false })}>Volver a preparación</button>
            : <button type="button" className="pan-boton lleno" disabled={!puede} title={puede ? undefined : 'Faltan la canción, la foto final o el mensaje principal'} onClick={() => void cambiarYa({ listo: true })}>Marcar como listo</button>}
        </div>
      </header>
      <div className="pan-cajas">
        <CancionDelEvento a={a} guion={guion} fotos={usables} cambiar={cambiar} cambiarYa={cambiarYa} />
        <Caja titulo="Preparación">
          <ul className="pan-lista">
            {lista.map(([nombre, hecho, detalle, opcional]) => (
              <li key={nombre} className={hecho ? 'hecho' : opcional ? 'opcional' : 'falta'}><b aria-hidden="true">{hecho ? '✓' : '○'}</b><div>{nombre}<span>{hecho || !opcional ? detalle : `Opcional. ${detalle}`}</span></div></li>
            ))}
          </ul>
          <p className="pan-nota">Puedes seguir cambiando todo después de marcarlo como listo. Sarai no ve nada hasta ese día.</p>
        </Caja>
        {fotos ? <FotosDelViaje fotos={fotos} marcas={marcas} guion={guion} alMarcar={marcar} />
          : <Caja titulo="Fotos del viaje" ancha>{falloFotos ? <><p className="pan-aviso" role="alert">No se pudieron traer las fotos.</p><button type="button" className="pan-boton" onClick={() => { setFalloFotos(false); void traer(); }}>Volver a intentar</button></> : <p role="status">Trayendo las fotos…</p>}</Caja>}
        <Hitos a={a} desde={desde} hasta={hasta} cambiar={cambiar} />
        <FotoFinal a={a} cambiar={cambiar} cambiarYa={cambiarYa} />
        <VideoFinal a={a} cambiarYa={cambiarYa} />
        <Mensajes a={a} cambiar={cambiar} />
        <Sonido a={a} cambiar={cambiar} />
        <Lluvia a={a} cambiar={cambiar} cambiarYa={cambiarYa} />
      </div>
    </>
  );
}
