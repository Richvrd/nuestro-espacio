'use client';

import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/hooks/useToast';
import { componer } from '@/modules/cielo/composicion';
import { useEstadoCielo } from '@/modules/cielo/estado';
import { useVentanas } from '@/modules/galeria/hooks/useVentanas';
import { borrarCarta, marcarLeida, otraPersona, traerCartas } from '../datos';
import { fechaLarga } from '../fechas';
import { iniciarGestos } from '../gestos';
import { useSalida } from '../hooks/useSalida';
import { PETALOS, daLaVuelta, indiceDe, irA, mando, pasar } from '../mando';
import { type Carta, type Filtro, animoDe } from '../types';
import { Escribir } from './Escribir';
import { Lectura } from './Lectura';
import { ListaCartas } from './ListaCartas';

type Ventana =
  | { tipo: 'leer'; carta: Carta; nueva: boolean }
  | { tipo: 'escribir'; carta?: Carta };

const RECUERDA = 'cartas-vista';
const sinTildes = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Las cartas: una rosa en el cielo con una carta en cada pétalo, o todas en una lista. */
export function Cartas({ inicial, yo }: { inicial: Carta[]; yo: string }) {
  const [todas, setTodas] = useState(inicial);
  const [filtro, setFiltro] = useState<Filtro>('todas');
  const [busca, setBusca] = useState('');
  const [vista, setVista] = useState<'rosa' | 'lista'>('rosa');
  const [reducido, setReducido] = useState(false);
  const [frente, setFrente] = useState(inicial.length ? 0 : -1);
  const [medidas, setMedidas] = useState<CSSProperties>();
  const [enviada, setEnviada] = useState(false);
  const { ventanas, abrir, cerrar, cambiar } = useVentanas<Ventana>();
  const estado = useEstadoCielo();
  const toast = useToast();
  const escenarioRef = useRef<HTMLDivElement>(null);

  const ultima = ventanas.at(-1);
  const leyendo = ventanas.find(v => v.tipo === 'leer') ?? null;
  const abiertaId = leyendo?.carta.id;

  /* Sin WebGL o con movimiento reducido no hay rosa: queda la lista. */
  const con3d = estado !== 'respaldo' && !reducido;
  const vistaReal = con3d ? vista : 'lista';
  const texto = vistaReal === 'lista' ? sinTildes(busca.trim()) : '';
  const esNueva = useCallback((c: Carta) => !!c.unread && c.to_name === yo, [yo]);
  // La que se está leyendo sigue en «Sin leer» hasta cerrarla.
  const cartas = useMemo(() => todas.filter(c => c.id === abiertaId || (
    (filtro === 'todas' || (filtro === 'para' ? c.to_name === yo : filtro === 'de' ? c.from_name === yo : esNueva(c)))
    && (!texto || sinTildes(`${c.subject} ${c.body}`).includes(texto)))), [todas, filtro, texto, yo, esNueva, abiertaId]);
  const nuevas = todas.filter(esNueva).length;

  const [lectura, lecturaSale] = useSalida(leyendo, 480);
  const [escritura, escrituraSale] = useSalida(ultima?.tipo === 'escribir' ? ultima : null, enviada ? 950 : 480);
  const tapado = ventanas.length > 0;

  /* ── Lo que ve el cielo ── */
  useLayoutEffect(() => {
    const antes = mando.cartas[indiceDe(mando.destino)]?.id;
    if (mando.cartas !== cartas) {
      mando.cartas = cartas;
      // La carta del frente sigue al frente aunque cambie de lugar en la lista.
      const i = cartas.findIndex(c => c.id === antes);
      if (mando.escribe < 0 && i !== indiceDe(mando.destino)) irA(Math.max(0, i), true);
    }
    mando.yo = yo;
    mando.vista = ultima?.tipo === 'escribir' ? 'escribir' : vistaReal;
    mando.abierta = ultima?.tipo === 'leer' ? ultima.carta.id : '';
  });

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- solo se conocen en el navegador */
    setReducido(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    try { if (localStorage.getItem(RECUERDA) === 'lista') setVista('lista'); } catch {}
    /* eslint-enable react-hooks/set-state-in-effect */
    // Al volver a la página puede haber una carta nueva.
    const actualizar = () => { if (!document.hidden) traerCartas().then(setTodas, () => {}); };
    actualizar();
    document.addEventListener('visibilitychange', actualizar);
    return () => document.removeEventListener('visibilitychange', actualizar);
  }, []);
  function verComo(v: 'rosa' | 'lista') {
    setVista(v);
    setBusca('');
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
  function preparar(carta: Carta): Ventana {
    const nueva = esNueva(carta);
    if (nueva) {
      const marcar = (unread: boolean) => setTodas(t => t.map(c => (c.id === carta.id ? { ...c, unread } : c)));
      marcar(false);
      mando.destello = { id: carta.id, inicio: performance.now() + 500 };
      marcarLeida(yo, carta.id).catch(() => marcar(true));
    }
    return { tipo: 'leer', carta: { ...carta, unread: nueva ? false : carta.unread }, nueva: nueva && vistaReal === 'rosa' };
  }
  function abrirCarta(i: number) {
    const carta = cartas[i];
    if (!carta) return;
    irA(i);
    abrir(preparar(carta));
  }
  const lugar = leyendo ? cartas.findIndex(c => c.id === leyendo.carta.id) : -1;
  function pasarA(i: number) {
    irA(i);
    cambiar(ventanas.length - 1, preparar(cartas[i]));
  }

  const accionesRef = useRef({ abrir: (() => {}) as (i: number) => void, pasar: (() => {}) as (sentido: number) => void });
  useEffect(() => {
    accionesRef.current = {
      abrir: abrirCarta,
      pasar: sentido => { if (lugar >= 0 && cartas[lugar + sentido]) pasarA(lugar + sentido); },
    };
  });
  useEffect(() => iniciarGestos(escenarioRef.current!, { alCambiar: setFrente, alAbrir: i => accionesRef.current.abrir(i) }), []);
  useEffect(() => {
    if (!tapado) return;
    const alTeclear = (e: KeyboardEvent) => {
      if ((e.target as Element).closest?.('dialog, .musica-vista')) return;
      if (e.key === 'Escape') cerrar();
      else if (ultima?.tipo === 'leer' && !e.altKey && !e.metaKey && !e.ctrlKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) accionesRef.current.pasar(e.key === 'ArrowRight' ? 1 : -1);
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [tapado, ultima, cerrar]);

  /* ── Escribir ── */
  function escribir(carta?: Carta) {
    setEnviada(false);
    if (!carta) {
      mando.escribe = 0;
      // El pétalo nuevo crece antes del más reciente. Tras varias vueltas, la posición vuelve a contarse desde el principio.
      if (daLaVuelta()) mando.pos -= Math.round(mando.pos / cartas.length) * cartas.length;
      mando.destino = -1;
    }
    abrir({ tipo: 'escribir', carta });
  }
  const escribiendoNueva = ultima?.tipo === 'escribir' && !ultima.carta;
  useEffect(() => {
    if (!escribiendoNueva) return;
    // Al cerrar sin enviar, el pétalo se recoge y vuelve la carta más reciente.
    return () => { if (mando.escribe >= 0) { mando.escribe = -1; mando.destino = 0; } };
  }, [escribiendoNueva]);

  function alGuardar(carta: Carta) {
    const editada = ultima?.tipo === 'escribir' && ultima.carta;
    if (editada) {
      setTodas(t => t.map(c => (c.id === carta.id ? carta : c)));
      const i = ventanas.findIndex(v => v.tipo === 'leer');
      if (i >= 0) cambiar(i, { tipo: 'leer', carta, nueva: false });
      toast.success('Carta corregida');
    } else {
      // Todas corren un lugar: el pétalo que se escribía es ahora la primera carta.
      const visibles = [carta, ...todas];
      mando.escribe = -1;
      mando.cartas = visibles;
      mando.pos += 1;
      mando.destino = 0;
      mando.destello = { id: carta.id, inicio: performance.now() + 650 };
      setEnviada(true);
      setFiltro('todas');
      setBusca('');
      setTodas(visibles);
      toast.success(`Tu carta ya está en la rosa, esperando a ${carta.to_name}`);
    }
    cerrar();
  }

  async function borrar(carta: Carta) {
    try { await borrarCarta(yo, carta.id); } catch {
      toast.error('No se pudo eliminar. Inténtalo de nuevo.');
      return false;
    }
    cerrar();
    const quitar = () => setTodas(t => t.filter(c => c.id !== carta.id));
    if (vistaReal === 'lista') quitar();
    else {
      // El pétalo vuelve a la rosa y se deshace en polvo antes de dejar su lugar.
      window.setTimeout(() => {
        mando.borrada = carta.id;
        mando.destello = { id: carta.id, inicio: performance.now() + 250 };
      }, 600);
      window.setTimeout(quitar, 2000);
    }
    return true;
  }

  /* ── Vista ── */
  const carta = cartas[frente];
  const circular = cartas.length >= PETALOS;
  const animo = animoDe(carta?.mood ?? null);
  const vacio = !cartas.length && (
    <div className="car-vacia" role="status">
      {texto ? <p>Ninguna carta dice eso.</p>
        : !todas.length ? <><p>Esta rosa espera su primera carta.</p><button type="button" className="gal-boton" onClick={() => escribir()}>Escribir la primera</button></>
        : filtro === 'nuevas' ? <p>No tienes cartas por abrir.</p>
        : filtro === 'para' ? <p>Aquí florecerán las cartas de {otraPersona(yo)}.</p>
        : <><p>Todavía no le escribes a {otraPersona(yo)}.</p><button type="button" className="gal-boton" onClick={() => escribir()}>Escribir una carta</button></>}
    </div>
  );
  const FILTROS: [Filtro, string][] = [['todas', 'Todas'], ['para', 'Para mí'], ['de', 'De mí'], ['nuevas', nuevas ? `Sin leer (${nuevas})` : 'Sin leer']];
  const filtros = todas.length > 0 && (
    <div className="gal-filtros" role="group" aria-label="Filtrar">
      {FILTROS.map(([clave, nombre]) => (
        <button key={clave} type="button" aria-pressed={filtro === clave} onClick={() => setFiltro(clave)}>{nombre}</button>
      ))}
    </div>
  );
  const vistas = con3d && (
    <div className="gal-vistas" role="group" aria-label="Vista">
      <button type="button" aria-pressed={vista === 'rosa'} onClick={() => verComo('rosa')}>Rosa</button>
      <button type="button" aria-pressed={vista === 'lista'} onClick={() => verComo('lista')}>Ver todas</button>
    </div>
  );
  const titulo = <h1>Nuestras <em>cartas</em></h1>;

  return (
    <div ref={escenarioRef} style={medidas} className={`escenario galeria cartas vista-${vistaReal}${tapado ? ' con-ventana' : ''}`}>
      <div className="gal-base" inert={tapado}>
        {vistaReal === 'rosa' ? (
          <>
            <header className="gal-titulo">{titulo}</header>
            {carta ? (
              <div className="car-frente" key={carta.id} aria-live="polite">
                <p className="car-frente-linea">De {carta.from_name}, {fechaLarga(carta.created_at)}</p>
                <h2>{carta.subject}</h2>
                <p className="car-frente-texto">{esNueva(carta) ? 'Una carta nueva te espera, cerrada en su capullo.' : carta.body}</p>
                {animo && <p className="car-animo" style={{ '--animo': animo.color } as CSSProperties}><i />{animo.nombre}</p>}
                <button type="button" className="gal-boton" onClick={() => abrirCarta(frente)}>Abrir la carta</button>
              </div>
            ) : vacio}
            {cartas.length > 1 && (
              <div className="car-cuenta">
                <button type="button" aria-label="Carta más reciente" disabled={!circular && frente <= 0} onClick={() => pasar(-1)}>‹</button>
                <span>{frente + 1} de {cartas.length}</span>
                <button type="button" aria-label="Carta más antigua" disabled={!circular && frente >= cartas.length - 1} onClick={() => pasar(1)}>›</button>
              </div>
            )}
            {filtros}
            {vistas}
          </>
        ) : (
          <ListaCartas cartas={cartas} yo={yo} alAbrir={abrirCarta} cabecera={(
            <>
              {titulo}
              <div className="gal-herramientas">
                {vistas}
                {filtros}
                {todas.length > 0 && <input type="search" className="gal-busca" placeholder="Buscar en las cartas" aria-label="Buscar en las cartas" value={busca} onChange={e => setBusca(e.target.value)} />}
              </div>
              {vacio}
            </>
          )} />
        )}
        {todas.length > 0 && <button type="button" className="gal-agregar-boton" aria-label="Escribir una carta" onClick={() => escribir()}><i aria-hidden="true">+</i><span>Escribir una carta</span></button>}
      </div>

      {lectura && (
        <Lectura carta={lectura.carta} yo={yo} nueva={lectura.nueva} saliendo={lecturaSale} oculta={!lecturaSale && ultima !== leyendo}
          alCerrar={() => cerrar()} alEditar={() => escribir(lectura.carta)} alBorrar={() => borrar(lectura.carta)}
          alPasar={{ antes: lugar > 0 ? () => pasarA(lugar - 1) : undefined, despues: lugar >= 0 && lugar < cartas.length - 1 ? () => pasarA(lugar + 1) : undefined }} />
      )}
      {escritura && (
        <Escribir key={escritura.carta?.id ?? 'nueva'} yo={yo} carta={escritura.carta} saliendo={escrituraSale} enviada={enviada} alCerrar={() => cerrar()} alGuardar={alGuardar} />
      )}
    </div>
  );
}
