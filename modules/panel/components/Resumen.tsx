'use client';

import { type CSSProperties, useCallback, useEffect, useState } from 'react';
import { traerAniversario, traerFotosDelAnio } from '@/modules/aniversario/datos';
import type { Aniversario } from '@/modules/aniversario/types';
import { traerCapsulas } from '@/modules/capsula/datos';
import type { Capsula } from '@/modules/capsula/types';
import { cumpleMesDe, diaEnChile } from '@/modules/cumplemes/fechas';
import { diaYMes, nombreMes } from '@/modules/galeria/fechas';
import { obtenerResumen, periodoDe } from '@/modules/resumen/datos';
import { datosDe, paraElEvento } from '@/modules/resumen/elegir';
import type { Resumen as Cifras } from '@/modules/resumen/types';
import { LIMITE_ARCHIVOS, LIMITE_BASE, type ResumenPanel, tamaño, traerResumen } from '../datos';
import { Caja } from './Piezas';
import { faltan } from './Preparar';

/* Un color fijo por depósito. Comprobados sobre el fondo de las cajas, también para daltonismo. */
const DEPOSITOS = [['photos', 'Fotos', '#d9667b'], ['canciones', 'Canciones', '#b98a2e'], ['capsulas', 'Cápsulas', '#0f9d9d'], ['aniversarios', 'Aniversarios', '#a56bd8']] as const;
const CONTENIDO = [['fotos', 'Fotos'], ['cartas', 'Cartas'], ['momentos', 'Momentos'], ['capsulas', 'Cápsulas'], ['titulos', 'Películas y series'], ['canciones', 'Canciones']] as const;
const USO = 'https://supabase.com/dashboard/project/xcrzztzqbatblxwxsqpn/settings/billing/usage';

interface Todo { panel: ResumenPanel; cifras: Cifras; dias: string[]; ahora: number; capsulas: Capsula[]; aniversario: Aniversario }

/** Los meses del año que se celebra hasta hoy, como 2026-12, con sus fotos. */
function porMes(dias: string[], desde: string, hoy: string) {
  const meses: { mes: string; fotos: number }[] = [];
  let [año, mes] = desde.split('-').map(Number);
  for (let i = 0; i < 13; i++) {
    const clave = `${año}-${String(mes).padStart(2, '0')}`;
    // El último mes entra solo cuando llega: tiene apenas los días antes del aniversario.
    if (clave > hoy.slice(0, 7)) break;
    meses.push({ mes: clave, fotos: dias.filter(d => d.startsWith(clave)).length });
    if (++mes > 12) { mes = 1; año++; }
  }
  return meses;
}

export function Resumen({ numero }: { numero: number }) {
  const [todo, setTodo] = useState<Todo | null>(null);
  const [fallo, setFallo] = useState(false);
  const traer = useCallback(() => Promise.all([traerResumen(), obtenerResumen(numero), traerFotosDelAnio(numero), traerCapsulas(), traerAniversario(numero)])
    .then(([panel, cifras, fotos, capsulas, aniversario]) => setTodo({ panel, cifras, dias: fotos.map(f => f.fecha), ahora: Date.now(), capsulas, aniversario }), () => setFallo(true)), [numero]);
  useEffect(() => { void traer(); }, [traer]);
  if (fallo && !todo) return <div className="pan-espera"><p role="alert">No se pudo traer el resumen.</p><button type="button" className="pan-boton" onClick={() => { setFallo(false); void traer(); }}>Volver a intentar</button></div>;
  if (!todo) return <p className="pan-espera" role="status">Trayendo el resumen…</p>;

  const { panel, cifras, dias, ahora, capsulas, aniversario } = todo;
  const { desde, hasta } = periodoDe(numero);
  const hoy = diaEnChile(new Date());
  const usado = Object.values(panel.archivos).reduce((s, b) => s + b, 0), parte = usado / LIMITE_ARCHIVOS;
  const meses = porMes(dias, desde, hoy), mayor = Math.max(1, ...meses.map(m => m.fotos));
  const vacios = meses.filter(m => !m.fotos).map(m => nombreMes(m.mes).toLowerCase());
  const datos = datosDe(cifras, desde, false), enEvento = paraElEvento(cifras, desde);
  const mensual = cumpleMesDe(new Date()), diaMensual = mensual.fecha.toISOString().slice(0, 10);
  const proxima = capsulas.filter(c => !c.abierta_en && c.abre_en && Date.parse(c.abre_en) > ahora).sort((x, y) => Date.parse(x.abre_en!) - Date.parse(y.abre_en!))[0];
  const cuanto = (dia: string) => { const n = faltan(dia, hoy); return n <= 0 ? 'Es ahora' : n === 1 ? 'Mañana' : `En ${n} días`; };

  return (
    <>
      <header className="pan-cabeza"><div><h1>Resumen</h1><p>Cómo está la página hoy</p></div></header>
      <ul className="pan-cifras">{CONTENIDO.map(([clave, nombre]) => <li key={clave}><b>{panel.contenido[clave]}</b>{nombre}</li>)}</ul>
      <div className="pan-cajas dos">
        <Caja titulo="Fotos por mes de este año" nota={`${dias.length} en total`}>
          <ol className="pan-barras">
            {meses.map(m => <li key={m.mes} className={m.fotos ? '' : 'sin'} style={{ '--alto': m.fotos / mayor } as CSSProperties} title={`${nombreMes(m.mes)}: ${m.fotos}`}><b>{m.fotos}</b><i /><span aria-label={nombreMes(m.mes)}>{nombreMes(m.mes).slice(0, 3).toLowerCase()}</span></li>)}
          </ol>
          {vacios.length > 0 && <p className="pan-falta">Sin fotos: {vacios.join(', ').replace(/, ([^,]*)$/, ' y $1')}. Conviene agregar algunas antes del aniversario, con su fecha real.</p>}
        </Caja>
        <Caja titulo="Almacenamiento" nota={`${tamaño(usado)} de 1 GB`}>
          <div className="pan-medida" role="img" aria-label={`${Math.round(parte * 100)} % usado`}>
            {DEPOSITOS.map(([id, nombre, color]) => (panel.archivos[id] ?? 0) > 0 && <i key={id} title={`${nombre}: ${tamaño(panel.archivos[id])}`} style={{ width: `max(3px, ${(panel.archivos[id] / LIMITE_ARCHIVOS) * 100}%)`, background: color }} />)}
          </div>
          <ul className="pan-leyenda">{DEPOSITOS.map(([id, nombre, color]) => <li key={id}><i style={{ background: color }} />{nombre}, {tamaño(panel.archivos[id] ?? 0)}</li>)}</ul>
          <p className={parte >= 0.7 ? 'pan-falta' : ''}>{parte >= 0.9 ? 'Queda muy poco espacio. ' : parte >= 0.7 ? 'Conviene planear más espacio. ' : ''}Queda el {Math.floor((1 - parte) * 100)} % libre.</p>
          <h3>Base de datos <small>{tamaño(panel.base)} de 500 MB</small></h3>
          <div className="pan-medida" role="img" aria-label={`${Math.round((panel.base / LIMITE_BASE) * 100)} % usado`}><i style={{ width: `${(panel.base / LIMITE_BASE) * 100}%`, background: '#c9a96e' }} /></div>
          <p className="pan-nota">Las descargas del mes solo se ven <a href={USO} target="_blank" rel="noreferrer">en Supabase</a>.</p>
        </Caja>
        <Caja titulo="El año en datos" nota="Hasta hoy">
          {datos.length ? <ul className="pan-datos">{datos.map(d => <li key={d.clase}><b>{d.destacado}</b><span>{d.frase}<small>{d.detalle}</small></span></li>)}</ul> : <p>Todavía no hay datos de este año.</p>}
          <p className="pan-nota">{enEvento.length ? `En el viaje se verían ${enEvento.length}. Los que tienen muy poco se dejan fuera.` : 'Todavía hay muy poco para mostrarlo dentro del evento.'}{!cifras.canciones.desde && ' Las canciones se empiezan a contar cuando se escuchan en la página nueva.'}</p>
        </Caja>
        <Caja titulo="Próximas fechas">
          <ul className="pan-filas">
            {mensual.numero % 12 !== 0 && <li><div>Cumple mes {mensual.numero}<span>{diaYMes(diaMensual)}</span></div><p>{cuanto(diaMensual)}</p></li>}
            <li><div>Aniversario<span>{diaYMes(hasta)}, {aniversario.listo ? 'listo' : 'en preparación'}</span></div><p>{cuanto(hasta)}</p></li>
            {proxima && <li><div>Una cápsula se puede abrir<span>{diaYMes(diaEnChile(new Date(proxima.abre_en!)))}</span></div><p>{cuanto(diaEnChile(new Date(proxima.abre_en!)))}</p></li>}
          </ul>
        </Caja>
      </div>
    </>
  );
}
