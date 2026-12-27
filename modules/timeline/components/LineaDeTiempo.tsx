'use client';

import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/hooks/useToast';
import { useSalida } from '@/modules/cartas/hooks/useSalida';
import { componer } from '@/modules/cielo/composicion';
import { useEstadoCielo } from '@/modules/cielo/estado';
import { useVentanas } from '@/modules/galeria/hooks/useVentanas';
import { borrarMomento, ordenar, traerMomentos } from '../datos';
import { iniciarGestos } from '../gestos';
import { irA, mando, pasar } from '../mando';
import { CATEGORIAS, type Filtro, type Momento } from '../types';
import { Frente } from './Frente';
import { Lectura } from './Lectura';
import { ListaMomentos } from './ListaMomentos';
import { Regla } from './Regla';
import { Taller } from './Taller';

type Ventana = { tipo: 'leer'; momento: Momento } | { tipo: 'taller'; momento?: Momento };

const RECUERDA = 'momentos-vista';
/** Fechas que acompañan a las próximas estrellas. */
const ROTULOS = 4;
const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Su historia: un hilo de estrellas que se aleja hacia el pasado, o todos los momentos en una lista. */
export function LineaDeTiempo({ inicial }: { inicial: Momento[] }) {
  const [todos, setTodos] = useState(inicial);
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [busca, setBusca] = useState('');
  const [vista, setVista] = useState<'viaje' | 'lista'>('viaje');
  const [reducido, setReducido] = useState(false);
  const [lugarFrente, setLugarFrente] = useState(0);
  const [reviviendo, setReviviendo] = useState(false);
  const [medidas, setMedidas] = useState<CSSProperties>();
  const { ventanas, abrir, cerrar, cambiar } = useVentanas<Ventana>();
  const estado = useEstadoCielo();
  const toast = useToast();
  const escenarioRef = useRef<HTMLDivElement>(null);
  const rotulosRef = useRef<HTMLDivElement>(null);

  const ultima = ventanas.at(-1);
  const leyendo = ventanas.find(v => v.tipo === 'leer') ?? null;
  const tapado = ventanas.length > 0;
  const [lectura, lecturaSale] = useSalida(leyendo, 480);
  const [taller, tallerSale] = useSalida(ultima?.tipo === 'taller' ? ultima : null, 480);

  /* Sin WebGL o con movimiento reducido no hay viaje: queda la lista. */
  const con3d = estado !== 'respaldo' && !reducido;
  const vistaReal = con3d ? vista : 'lista';
  const frente = Math.max(0, Math.min(todos.length - 1, lugarFrente));

  const texto = sinTildes(busca.trim());
  const abiertoId = leyendo?.momento.id;
  // El que se está leyendo no desaparece de la lista aunque deje de cumplir el filtro.
  const visibles = useMemo(() => (vistaReal === 'viaje' ? todos : todos.filter(m => m.id === abiertoId || (
    (filtro === 'todos' || (filtro === 'destacados' ? m.intensity !== 'normal' : m.category === filtro))
    && (!texto || sinTildes(`${m.title} ${m.description ?? ''} ${m.private_note ?? ''}`).includes(texto))))), [todos, vistaReal, filtro, texto, abiertoId]);

  /* ── Lo que ve el cielo ── */
  useLayoutEffect(() => {
    if (mando.momentos !== todos) {
      const antes = mando.momentos[Math.round(mando.destino)]?.id;
      mando.momentos = todos;
      // El momento del frente sigue al frente aunque cambie de lugar.
      const i = todos.findIndex(m => m.id === antes);
      if (i >= 0 && i !== Math.round(mando.destino)) irA(i, true);
      else if (i < 0) irA(Math.round(mando.destino));
    }
    mando.vista = vistaReal;
    mando.abierto = ultima?.tipo === 'leer' ? ultima.momento.id : '';
    if (ultima?.tipo !== 'taller') mando.taller = null;
  });
  useEffect(() => { mando.rotulos = [...rotulosRef.current!.children] as HTMLElement[]; }, []);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- solo se conocen en el navegador */
    setReducido(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    try { if (localStorage.getItem(RECUERDA) === 'lista') setVista('lista'); } catch {}
    /* eslint-enable react-hooks/set-state-in-effect */
    // Al volver a la página puede haber un momento nuevo.
    const actualizar = () => { if (!document.hidden) traerMomentos().then(setTodos, () => {}); };
    actualizar();
    document.addEventListener('visibilitychange', actualizar);
    return () => document.removeEventListener('visibilitychange', actualizar);
  }, []);
  function verComo(v: 'viaje' | 'lista') {
    setVista(v);
    setReviviendo(false);
    setBusca('');
    setFiltro('todos');
    try { localStorage.setItem(RECUERDA, v); } catch {}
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

  /* ── Leer ── */
  const ir = useCallback((m: Momento, deInmediato = false) => irA(mando.momentos.findIndex(x => x.id === m.id), deInmediato), []);
  function abrirMomento(momento: Momento | undefined) {
    if (!momento) return;
    setReviviendo(false);
    ir(momento, vistaReal === 'lista');
    abrir({ tipo: 'leer', momento });
  }
  const lugar = leyendo ? visibles.findIndex(m => m.id === leyendo.momento.id) : -1;
  function pasarA(i: number) {
    ir(visibles[i]);
    cambiar(ventanas.length - 1, { tipo: 'leer', momento: visibles[i] });
  }

  const accionesRef = useRef({ abrir: (() => {}) as (i: number) => void, pasar: (() => {}) as (sentido: number) => void });
  useEffect(() => {
    accionesRef.current = {
      abrir: i => abrirMomento(todos[i]),
      pasar: sentido => { if (lugar >= 0 && visibles[lugar + sentido]) pasarA(lugar + sentido); },
    };
  });
  useEffect(() => iniciarGestos(escenarioRef.current!, {
    alCambiar: setLugarFrente, alAbrir: i => accionesRef.current.abrir(i), alTomar: () => setReviviendo(false),
  }), []);
  useEffect(() => {
    if (!tapado) return;
    const alTeclear = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.('dialog, .musica-vista')) return;
      if (e.key === 'Escape') cerrar();
      else if (ultima?.tipo === 'leer' && !e.altKey && !e.metaKey && !e.ctrlKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) accionesRef.current.pasar(e.key === 'ArrowLeft' ? 1 : -1);
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [tapado, ultima, cerrar]);

  /* ── Revivir ── del primer momento al más reciente, con tiempo para leer cada uno. */
  function revivir() {
    irA(todos.length - 1);
    setReviviendo(true);
  }
  useEffect(() => {
    if (!reviviendo) return;
    const leer = 4200 + Math.min(200, todos[frente]?.description?.length ?? 0) * 32;
    const id = window.setTimeout(() => {
      // Todavía viaja hacia el principio.
      if (Math.round(mando.destino) !== frente) return;
      if (frente > 0) pasar(-1);
      else setReviviendo(false);
    }, leer);
    return () => window.clearTimeout(id);
  }, [reviviendo, frente, todos]);

  /* ── Crear, corregir y eliminar ── */
  function crear(momento?: Momento) {
    setReviviendo(false);
    abrir({ tipo: 'taller', momento });
  }
  function alGuardar(momento: Momento) {
    const editado = ultima?.tipo === 'taller' && ultima.momento;
    const nuevos = ordenar([...todos.filter(m => m.id !== momento.id), momento]);
    const i = nuevos.indexOf(momento);
    // El viaje sigue desde donde estaba hasta el lugar que le toca.
    const alFrente = editado ? momento.id : mando.momentos[Math.round(mando.pos)]?.id;
    const desde = nuevos.findIndex(m => m.id === alFrente);
    mando.momentos = nuevos;
    if (desde >= 0) mando.pos = desde;
    mando.destino = i;
    setTodos(nuevos);
    if (editado) {
      const k = ventanas.findIndex(v => v.tipo === 'leer');
      if (k >= 0) cambiar(k, { tipo: 'leer', momento });
      toast.success('Momento corregido');
    } else {
      if (vistaReal === 'viaje') {
        mando.nacido = momento.id;
        mando.destello = { id: momento.id, inicio: performance.now() + 1250 };
      }
      setFiltro('todos');
      setBusca('');
      toast.success('Una estrella más en su historia');
    }
    mando.taller = null;
    cerrar();
  }
  async function borrar(momento: Momento) {
    try { await borrarMomento(momento.id); } catch {
      toast.error('No se pudo eliminar. Inténtalo de nuevo.');
      return false;
    }
    cerrar();
    const quitar = () => setTodos(t => t.filter(m => m.id !== momento.id));
    if (vistaReal === 'lista') quitar();
    else {
      // La constelación vuelve al hilo y se deshace antes de dejar su lugar.
      window.setTimeout(() => {
        mando.borrado = momento.id;
        mando.destello = { id: momento.id, inicio: performance.now() + 250 };
      }, 500);
      window.setTimeout(quitar, 1900);
    }
    return true;
  }

  /* ── Vista ── */
  const momento = todos[frente];
  const vacio = !visibles.length && (
    <div className="car-vacia" role="status">
      {!todos.length ? <><p>Su historia espera la primera estrella.</p><button type="button" className="gal-boton" onClick={() => crear()}>Agregar el primer momento</button></>
        : <p>{texto ? 'Ningún momento dice eso.' : 'Todavía no hay momentos así.'}</p>}
    </div>
  );
  const vistas = con3d && (
    <div className="gal-vistas" role="group" aria-label="Vista">
      <button type="button" aria-pressed={vista === 'viaje'} onClick={() => verComo('viaje')}>Viaje</button>
      <button type="button" aria-pressed={vista === 'lista'} onClick={() => verComo('lista')}>Ver todos</button>
    </div>
  );
  const FILTROS: [Filtro, string][] = [['todos', 'Todos'], ['destacados', 'Especiales'],
    ...CATEGORIAS.filter(c => c.valor === filtro || todos.some(m => m.category === c.valor)).map((c): [Filtro, string] => [c.valor, c.varios])];
  const titulo = <h1>Nuestra <em>historia</em></h1>;

  return (
    // Usa los estilos de la galería y de las cartas; lo propio está en «.momentos».
    <div ref={escenarioRef} style={medidas} className={`escenario galeria cartas momentos vista-${vistaReal}${tapado ? ' con-ventana' : ''}${reviviendo ? ' reviviendo' : ''}`}>
      <div className="gal-base" inert={tapado}>
        <div ref={rotulosRef} className="lt-rotulos" aria-hidden="true">{Array.from({ length: ROTULOS }, (_, i) => <span key={i} />)}</div>
        {vistaReal === 'viaje' ? (
          <>
            <header className="gal-titulo">{titulo}</header>
            {momento ? <Frente key={momento.id} momento={momento} alAbrir={() => abrirMomento(momento)} /> : vacio}
            {todos.length > 1 && (
              <>
                <button type="button" className="lt-revivir" onClick={() => (reviviendo ? setReviviendo(false) : revivir())}>{reviviendo ? 'Detener' : 'Revivirla desde el principio'}</button>
                <Regla momentos={todos} frente={frente} alIr={i => { setReviviendo(false); irA(i); }} alPasar={s => { setReviviendo(false); pasar(s); }} />
              </>
            )}
            {vistas}
          </>
        ) : (
          <ListaMomentos momentos={visibles} alAbrir={abrirMomento} cabecera={(
            <>
              {titulo}
              <div className="gal-herramientas">
                {vistas}
                {todos.length > 0 && (
                  <>
                    <div className="gal-filtros" role="group" aria-label="Filtrar">
                      {FILTROS.map(([clave, nombre]) => <button key={clave} type="button" aria-pressed={filtro === clave} onClick={() => setFiltro(clave)}>{nombre}</button>)}
                    </div>
                    <input type="search" className="gal-busca" placeholder="Buscar en su historia" aria-label="Buscar en su historia" value={busca} onChange={e => setBusca(e.target.value)} />
                  </>
                )}
              </div>
              {vacio}
            </>
          )} />
        )}
        {todos.length > 0 && <button type="button" className="gal-agregar-boton" aria-label="Agregar un momento" onClick={() => crear()}><i aria-hidden="true">+</i><span>Agregar un momento</span></button>}
      </div>

      {lectura && (
        <Lectura momento={lectura.momento} con3d={con3d} saliendo={lecturaSale} oculta={!lecturaSale && ultima !== leyendo}
          alCerrar={() => cerrar()} alEditar={() => crear(lectura.momento)} alBorrar={() => borrar(lectura.momento)}
          alPasar={{ antes: lugar >= 0 && lugar < visibles.length - 1 ? () => pasarA(lugar + 1) : undefined, despues: lugar > 0 ? () => pasarA(lugar - 1) : undefined }} />
      )}
      {taller && <Taller key={taller.momento?.id ?? 'nuevo'} momento={taller.momento} saliendo={tallerSale} alCerrar={() => cerrar()} alGuardar={alGuardar} />}
    </div>
  );
}
