'use client';

import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/hooks/useToast';
import { useSalida } from '@/modules/cartas/hooks/useSalida';
import { componer } from '@/modules/cielo/composicion';
import { useEstadoCielo } from '@/modules/cielo/estado';
import { Dialogo } from '@/modules/galeria/components/Dialogo';
import { useVentanas } from '@/modules/galeria/hooks/useVentanas';
import { abrirCapsula, borrarCapsula, traerCapsulas } from '../datos';
import { esPara, llego, nombreDe, ordenar, otraPersona } from '../estado';
import { iniciarGestos } from '../gestos';
import { alPrincipio, estallar, irA, mando, pasar } from '../mando';
import type { Capsula, Filtro, Persona } from '../types';
import { Detalle } from './Detalle';
import { Frente } from './Frente';
import { Lectura } from './Lectura';
import { ListaCapsulas } from './ListaCapsulas';
import { type Adjuntos, Taller } from './Taller';

type Ventana = { tipo: 'leer'; capsula: Capsula; estrena: boolean } | { tipo: 'taller' };

const RECUERDA = 'capsulas-vista';
const ROTULOS = 5;
/** Lo más que admite setTimeout. */
const TOPE = 2 ** 31 - 1;
const FILTROS: [Filtro, string, (c: Capsula) => boolean][] = [
  ['todas', 'Todas', () => true],
  ['fecha', 'Con fecha', c => !c.abierta_en && !!c.abre_en],
  ['momento', 'Ábrela cuando', c => !c.abierta_en && !c.abre_en],
  ['abiertas', 'Abiertas', c => !!c.abierta_en],
];

/** Las cápsulas: una órbita de eclipses que guardan su luz, o todas en una lista. */
export function Capsulas({ inicial, yo, ahora: alCargar }: { inicial: Capsula[]; yo: Persona; ahora: number }) {
  const [ahora, setAhora] = useState(alCargar);
  const [todas, setTodas] = useState(() => ordenar(inicial, yo.id, alCargar));
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [vista, setVista] = useState<'orbita' | 'lista'>('orbita');
  const [reducido, setReducido] = useState(false);
  const [lugarFrente, setLugarFrente] = useState(0);
  /** Se acaba de abrir: sigue en su lugar aunque ya no cumpla el filtro. */
  const [recien, setRecien] = useState('');
  /** La sellada que se consulta desde la lista. */
  const [sellada, setSellada] = useState<Capsula | null>(null);
  const [porBorrar, setPorBorrar] = useState<Capsula | null>(null);
  const [borrando, setBorrando] = useState(false);
  const [medidas, setMedidas] = useState<CSSProperties>();
  const { ventanas, abrir, cerrar } = useVentanas<Ventana>();
  const estado = useEstadoCielo();
  const toast = useToast();
  const escenarioRef = useRef<HTMLDivElement>(null);
  const rotulosRef = useRef<HTMLDivElement>(null);
  const [adjuntos, setAdjuntos] = useState<Adjuntos>({ fotos: [], voz: null });

  const ultima = ventanas.at(-1);
  const leyendo = ultima?.tipo === 'leer' ? ultima : null;
  const tapado = ventanas.length > 0;
  const [lectura, lecturaSale] = useSalida(leyendo, 480);
  const [taller, tallerSale] = useSalida(ultima?.tipo === 'taller' ? ultima : null, 480);

  /* Sin WebGL o con movimiento reducido no hay órbita: queda la lista. */
  const con3d = estado !== 'respaldo' && !reducido;
  const vistaReal = con3d ? vista : 'lista';
  const visibles = useMemo(() => {
    const cumple = FILTROS.find(f => f[0] === filtro)![2];
    return todas.filter(c => cumple(c) || c.id === recien);
  }, [todas, filtro, recien]);
  const frente = Math.max(0, Math.min(visibles.length - 1, lugarFrente));

  /* ── Lo que ve el cielo ── */
  useLayoutEffect(() => {
    mando.yo = yo;
    if (mando.capsulas !== visibles) {
      const antes = mando.capsulas?.[Math.round(mando.destino)]?.id;
      mando.capsulas = visibles;
      // La del frente sigue al frente aunque cambie de lugar.
      const i = visibles.findIndex(c => c.id === antes);
      if (i >= 0 && i !== Math.round(mando.destino)) irA(i, true);
      else if (i < 0) irA(Math.round(mando.destino), true);
    }
    mando.vista = vistaReal;
    mando.abierta = leyendo?.capsula.id ?? '';
    if (ultima?.tipo !== 'taller') mando.taller = null;
  });
  useEffect(() => { mando.rotulos = [...rotulosRef.current!.children] as HTMLElement[]; }, []);

  const actualizar = useCallback(() => traerCapsulas().then(lista => {
    const t = Date.now();
    setAhora(t);
    setTodas(ordenar(lista, yo.id, t));
  }, () => {}), [yo.id]);
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- solo se conocen en el navegador */
    setReducido(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    try { if (localStorage.getItem(RECUERDA) === 'lista') setVista('lista'); } catch {}
    /* eslint-enable react-hooks/set-state-in-effect */
    // Al volver a la página puede haber una nueva, o haber llegado el día de alguna.
    const alVolver = () => { if (!document.hidden) void actualizar(); };
    alVolver();
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [actualizar]);

  /* Si llega el día de una con la página abierta, se enciende en ese momento. */
  useEffect(() => {
    const proxima = todas.filter(c => !c.abierta_en && c.abre_en && !llego(c, ahora)).sort((a, b) => Date.parse(a.abre_en!) - Date.parse(b.abre_en!))[0];
    if (!proxima) return;
    const id = window.setTimeout(() => {
      const t = Date.now();
      setAhora(t);
      if (!llego(proxima, t)) return;
      setTodas(lista => ordenar(lista, yo.id, t));
      if (esPara(proxima, yo.id)) toast.success(`Llegó el día de «${nombreDe(proxima)}»`);
    }, Math.min(TOPE, Math.max(0, Date.parse(proxima.abre_en!) - Date.now()) + 500));
    return () => window.clearTimeout(id);
  }, [todas, ahora, yo.id, toast]);

  function verComo(v: 'orbita' | 'lista') {
    setVista(v);
    setRecien('');
    try { localStorage.setItem(RECUERDA, v); } catch {}
  }
  function filtrar(f: Filtro) {
    setFiltro(f);
    setRecien('');
    alPrincipio();
  }

  useEffect(() => {
    const escenario = escenarioRef.current!;
    const observador = new ResizeObserver(() => {
      const { u, ox, oy } = componer(escenario.clientWidth, escenario.clientHeight);
      setMedidas({ '--u': `${u}px`, '--ox': `${ox}px`, '--oy': `${oy}px` } as CSSProperties);
    });
    observador.observe(escenario);
    return () => observador.disconnect();
  }, []);

  /* ── Abrir y volver a ver ── */
  function ver(capsula: Capsula | undefined, estrena = false) {
    if (!capsula) return;
    irA(visibles.findIndex(c => c.id === capsula.id), vistaReal === 'lista');
    setSellada(null);
    abrir({ tipo: 'leer', capsula, estrena });
  }
  async function romperSello(capsula: Capsula) {
    try {
      const abierta = await abrirCapsula(capsula.id);
      estallar(abierta.id, 120);
      setRecien(abierta.id);
      // Cambia sin moverse de su lugar: el orden se rehace la próxima vez.
      setTodas(t => t.map(c => (c.id === abierta.id ? abierta : c)));
      ver(abierta, true);
      return true;
    } catch (e) {
      toast.error((e as Error).message === 'SELLADA' ? 'Todavía no se puede abrir.' : 'No se pudo abrir. Inténtalo de nuevo.');
      void actualizar();
      return false;
    }
  }

  const tocarRef = useRef<(i: number) => void>(() => {});
  useEffect(() => { tocarRef.current = i => { if (visibles[i]?.abierta_en) ver(visibles[i]); }; });
  useEffect(() => iniciarGestos(escenarioRef.current!, { alCambiar: setLugarFrente, alTocar: i => tocarRef.current(i) }), []);
  useEffect(() => {
    if (!tapado) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !(e.target as Element).closest?.('dialog, .musica-vista')) cerrar();
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [tapado, cerrar]);

  /* ── Crear y eliminar ── */
  function alSellar(capsula: Capsula) {
    const t = Date.now();
    const nuevas = ordenar([...todas.filter(c => c.id !== capsula.id), capsula], yo.id, t);
    // El eclipse del taller cubre su luz y gira hasta el lugar que le toca.
    mando.capsulas = nuevas;
    mando.pos = mando.destino = nuevas.indexOf(capsula);
    if (vistaReal === 'orbita') mando.nacida = capsula.id;
    mando.taller = null;
    setFiltro('todas');
    setRecien('');
    setAhora(t);
    setTodas(nuevas);
    setLugarFrente(nuevas.indexOf(capsula));
    setAdjuntos({ fotos: [], voz: null });
    toast.success(capsula.para === 'mi' ? 'Sellada. Te espera a ti' : capsula.para === 'ambos' ? 'Sellada. Los espera a los dos' : `Sellada. Espera a ${otraPersona(yo.nombre)}`);
    cerrar();
  }
  async function borrar(capsula: Capsula) {
    setBorrando(true);
    try { await borrarCapsula(capsula.id); } catch {
      toast.error('No se pudo eliminar. Inténtalo de nuevo.');
      setBorrando(false);
      return;
    }
    setBorrando(false);
    setPorBorrar(null);
    setSellada(null);
    if (leyendo) cerrar();
    const quitar = () => setTodas(t => t.filter(c => c.id !== capsula.id));
    if (vistaReal === 'lista') quitar();
    else {
      // Su luz se apaga y se vuelve polvo antes de dejar su lugar.
      window.setTimeout(() => {
        mando.borrada = capsula.id;
        estallar(capsula.id, 150);
      }, leyendo ? 700 : 0);
      window.setTimeout(quitar, leyendo ? 1900 : 1200);
    }
  }

  /* ── Vista ── */
  const capsula = visibles[frente];
  const acciones = (c: Capsula) => ({ capsula: c, yo, ahora, alAbrir: () => romperSello(c), alVer: () => ver(c), alEliminar: () => setPorBorrar(c) });
  const crear = () => abrir({ tipo: 'taller' });
  const vacio = !visibles.length && (
    <div className="car-vacia" role="status">
      {!todas.length ? <><p>Guarden algo para el futuro: una carta, su voz, unas fotos. Se abrirá en la fecha o en el momento que elijan.</p><button type="button" className="gal-boton" onClick={crear}>Preparar la primera</button></>
        : <p>{filtro === 'abiertas' ? 'Todavía no se abre ninguna.' : filtro === 'fecha' ? 'Ninguna espera una fecha.' : 'Ninguna espera un momento especial.'}</p>}
    </div>
  );
  const vistas = con3d && (
    <div className="gal-vistas" role="group" aria-label="Vista">
      <button type="button" aria-pressed={vista === 'orbita'} onClick={() => verComo('orbita')}>Órbita</button>
      <button type="button" aria-pressed={vista === 'lista'} onClick={() => verComo('lista')}>Ver todas</button>
    </div>
  );
  const filtros = todas.length > 0 && (
    <div className="gal-filtros" role="group" aria-label="Filtrar">
      {FILTROS.map(([clave, nombre]) => <button key={clave} type="button" aria-pressed={filtro === clave} onClick={() => filtrar(clave)}>{nombre}</button>)}
    </div>
  );
  const titulo = <h1>Para abrir <em>después</em></h1>;

  return (
    // Usa los estilos de la galería, las cartas y la línea de tiempo; lo propio está en «.capsulas».
    <div ref={escenarioRef} style={medidas} className={`escenario galeria cartas momentos capsulas vista-${vistaReal}${tapado ? ' con-ventana' : ''}`}>
      <div className="gal-base" inert={tapado}>
        <div ref={rotulosRef} className="lt-rotulos" aria-hidden="true">{Array.from({ length: ROTULOS }, (_, i) => <span key={i} />)}</div>
        {vistaReal === 'orbita' ? (
          <>
            <header className="gal-titulo">{titulo}</header>
            {capsula ? <Frente key={`${capsula.id}${capsula.abierta_en ? '-abierta' : ''}`} {...acciones(capsula)} /> : vacio}
            {visibles.length > 1 && (
              <div className="car-cuenta">
                <button type="button" aria-label="Cápsula anterior" disabled={frente <= 0} onClick={() => pasar(-1)}>‹</button>
                <span>{frente + 1} de {visibles.length}</span>
                <button type="button" aria-label="Cápsula siguiente" disabled={frente >= visibles.length - 1} onClick={() => pasar(1)}>›</button>
              </div>
            )}
            {filtros}
            {vistas}
          </>
        ) : (
          <ListaCapsulas capsulas={visibles} yo={yo} ahora={ahora} alElegir={c => (c.abierta_en ? ver(c) : setSellada(c))}
            cabecera={<>{titulo}<div className="gal-herramientas">{vistas}{filtros}</div>{vacio}</>} />
        )}
        {todas.length > 0 && <button type="button" className="gal-agregar-boton" aria-label="Preparar una cápsula" onClick={crear}><i aria-hidden="true">+</i><span>Preparar una cápsula</span></button>}
      </div>

      {lectura && (
        <Lectura key={lectura.capsula.id} capsula={lectura.capsula} yo={yo} estrena={lectura.estrena} con3d={con3d} saliendo={lecturaSale} oculta={false}
          alCerrar={() => cerrar()} alEliminar={() => setPorBorrar(lectura.capsula)} />
      )}
      {taller && <Taller yo={yo} adjuntos={adjuntos} alAdjuntar={setAdjuntos} saliendo={tallerSale} alCerrar={() => cerrar()} alSellar={alSellar} />}

      {sellada && (
        <Dialogo titulo={nombreDe(sellada)} alCerrar={() => setSellada(null)}>
          <div className="cap-sellada">
            <Detalle {...acciones(sellada)} />
            <button type="button" className="enlace-inicio" onClick={() => setSellada(null)}>Cerrar</button>
          </div>
        </Dialogo>
      )}
      {porBorrar && (
        <Dialogo titulo="¿Eliminar esta cápsula?" alCerrar={() => setPorBorrar(null)}>
          <p>{porBorrar.abierta_en ? 'Lo que guarda dejará de verse para los dos.' : 'Se perderá todo lo que guarda, sin que nadie llegue a verlo.'} No se puede recuperar.</p>
          <div className="gal-botones">
            <button type="button" className="gal-boton" disabled={borrando} onClick={() => void borrar(porBorrar)}>{borrando ? 'Eliminando…' : 'Eliminar'}</button>
            <button type="button" className="enlace-inicio" autoFocus onClick={() => setPorBorrar(null)}>Cancelar</button>
          </div>
        </Dialogo>
      )}
    </div>
  );
}
