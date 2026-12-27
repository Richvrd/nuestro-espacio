'use client';

import { type CSSProperties, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/hooks/useToast';
import { useSalida } from '@/modules/cartas/hooks/useSalida';
import { componer } from '@/modules/cielo/composicion';
import { useEstadoCielo } from '@/modules/cielo/estado';
import { useVentanas } from '@/modules/galeria/hooks/useVentanas';
import { guardarMomento } from '@/modules/timeline/datos';
import { type Cambios, agregarTitulo, borrarTitulo, cambiarTitulo, opinar, porCompletar, quererVer, traerCine, traerFicha } from '../datos';
import { FILTRO_DE, type Gustos, candidatas, generosDe, ordenar, simple, sortear, valorDe } from '../estado';
import { iniciarGestos } from '../gestos';
import { alPrincipio, apagar, estallar, girarHasta, irA, mando, mostrar, pasar } from '../mando';
import type { Estado, Filtro, Nota, Opinion, Persona, Resultado, Titulo } from '../types';
import { Buscar } from './Buscar';
import { Cartelera } from './Cartelera';
import { Ficha } from './Ficha';
import { Frente } from './Frente';
import { Historia } from './Historia';
import { Sorteo } from './Sorteo';

type Ventana = { tipo: 'ficha'; id: string } | { tipo: 'buscar' | 'sorteo' | 'historia' };
type Orden = 'recientes' | 'nota' | 'nombre' | 'anio';

const RECUERDA = 'peliculas-vista';
const FILTROS: [Filtro, string][] = [['pendientes', 'Por ver'], ['viendo', 'Viendo'], ['vistas', 'Vistas']];
const ORDENES: [Orden, string][] = [['recientes', 'Más recientes'], ['nota', 'Mejor nota'], ['nombre', 'Nombre'], ['anio', 'Año de estreno']];
const SIN_GUSTOS: Gustos = { tiempo: 0, genero: '', tipo: '' };

/** Sus películas y series: un cielo de cometas con sus afiches, o todas en una cartelera. */
export function Peliculas({ inicial, yo }: { inicial: { titulos: Titulo[]; opiniones: Opinion[] }; yo: Persona }) {
  const [todos, setTodos] = useState(() => ordenar(inicial.titulos));
  const [opiniones, setOpiniones] = useState(inicial.opiniones);
  const [filtro, setFiltro] = useState<Filtro>(() => FILTROS.map(f => f[0]).find(f => inicial.titulos.some(t => FILTRO_DE[t.estado] === f)) ?? 'pendientes');
  const [vista, setVista] = useState<'cometas' | 'lista'>('cometas');
  const [reducido, setReducido] = useState(false);
  const [lugarFrente, setLugarFrente] = useState(0);
  const [texto, setTexto] = useState('');
  const [genero, setGenero] = useState('');
  const [orden, setOrden] = useState<Orden>('recientes');
  const [gustos, setGustos] = useState(SIN_GUSTOS);
  const [sorteada, setSorteada] = useState('');
  const [girando, setGirando] = useState(false);
  const [medidas, setMedidas] = useState<CSSProperties>();
  const { ventanas, abrir, cerrar } = useVentanas<Ventana>();
  const estado = useEstadoCielo();
  const toast = useToast();
  const escenarioRef = useRef<HTMLDivElement>(null);

  const ultima = ventanas.at(-1);
  const tapado = ventanas.length > 0;
  const abiertaId = ultima?.tipo === 'ficha' ? ultima.id : '';
  const [idFicha, fichaSale] = useSalida(abiertaId || null, 480);
  const enFicha = todos.find(t => t.id === idFicha);
  const [buscando, buscarSale] = useSalida(ultima?.tipo === 'buscar' ? ultima : null, 480);
  const [sorteo, sorteoSale] = useSalida(ultima?.tipo === 'sorteo' ? ultima : null, 480);
  const [historia, historiaSale] = useSalida(ventanas.find(v => v.tipo === 'historia') ?? null, 480);

  /* Sin WebGL o con movimiento reducido no hay cometas: queda la cartelera. */
  const con3d = estado !== 'respaldo' && !reducido;
  const vistaReal = con3d ? vista : 'lista';
  const delFiltro = useMemo(() => todos.filter(t => FILTRO_DE[t.estado] === filtro), [todos, filtro]);
  const generos = useMemo(() => generosDe(delFiltro).map(g => g[0]).sort((a, b) => a.localeCompare(b, 'es')), [delFiltro]);
  const visibles = useMemo(() => {
    if (vistaReal !== 'lista') return delFiltro;
    const busca = simple(texto.trim());
    const lista = delFiltro.filter(t => (!genero || t.generos.includes(genero)) && (!busca || simple(`${t.titulo} ${t.direccion} ${t.generos.join(' ')} ${t.anio}`).includes(busca)));
    if (orden === 'nota') lista.sort((a, b) => (valorDe(b, opiniones) ?? -1) - (valorDe(a, opiniones) ?? -1));
    else if (orden === 'nombre') lista.sort((a, b) => a.titulo.localeCompare(b.titulo, 'es'));
    else if (orden === 'anio') lista.sort((a, b) => (b.anio ?? '').localeCompare(a.anio ?? ''));
    return lista;
  }, [delFiltro, vistaReal, texto, genero, orden, opiniones]);
  const frente = Math.max(0, Math.min(visibles.length - 1, lugarFrente));

  /* ── Lo que ve el cielo ── */
  useLayoutEffect(() => {
    mando.opiniones = opiniones;
    if (mando.titulos !== visibles) {
      const antes = mando.titulos?.[Math.round(mando.destino)]?.id;
      mando.titulos = visibles;
      // El del frente sigue al frente aunque cambie de lugar.
      const i = visibles.findIndex(t => t.id === antes);
      if (!mando.giro) irA(i >= 0 ? i : Math.round(mando.destino), true);
    }
    mando.vista = vistaReal;
    mando.abierta = abiertaId;
    mando.panel = tapado && !abiertaId;
  });

  const poner = useCallback((t: Titulo) => setTodos(lista => ordenar(lista.some(x => x.id === t.id) ? lista.map(x => (x.id === t.id ? t : x)) : [...lista, t])), []);
  const actualizar = useCallback(() => traerCine().then(c => { setTodos(ordenar(c.titulos)); setOpiniones(c.opiniones); }, () => {}), []);
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- solo se conocen en el navegador */
    setReducido(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    try { if (localStorage.getItem(RECUERDA) === 'lista') setVista('lista'); } catch {}
    /* eslint-enable react-hooks/set-state-in-effect */
    // La otra persona pudo agregar algo o dejar su nota.
    const alVolver = () => { if (!document.hidden) void actualizar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [actualizar]);

  /* Las que se registraron antes no guardaban género ni duración, y el sorteo y el resumen los usan. */
  const [porCompletarAlInicio] = useState(() => inicial.titulos.filter(t => !t.generos.length && !t.minutos).slice(0, 12));
  useEffect(() => {
    let vigente = true;
    void (async () => {
      for (const t of porCompletarAlInicio) {
        try {
          const cambios = porCompletar(t, await traerFicha(t.tipo, t.tmdb_id));
          if (!vigente) return;
          if (cambios) poner(await cambiarTitulo(t.id, cambios));
        } catch { /* se intenta de nuevo en la próxima visita */ }
      }
    })();
    return () => { vigente = false; };
  }, [porCompletarAlInicio, poner]);

  function verComo(v: 'cometas' | 'lista') {
    setVista(v);
    try { localStorage.setItem(RECUERDA, v); } catch {}
  }
  function filtrar(f: Filtro) {
    setFiltro(f);
    setGenero('');
    setSorteada('');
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

  /* ── Ver ── */
  function ver(t: Titulo | undefined) {
    if (!t) return;
    const i = visibles.indexOf(t);
    if (i >= 0) irA(i, vistaReal === 'lista');
    abrir({ tipo: 'ficha', id: t.id });
  }
  const tocarRef = useRef<(i: number) => void>(() => {});
  useEffect(() => { tocarRef.current = i => ver(visibles[i]); });
  useEffect(() => iniciarGestos(escenarioRef.current!, {
    alCambiar: setLugarFrente, alTocar: i => tocarRef.current(i),
    alDetenerse: () => {
      setLugarFrente(mando.destino);
      setGirando(false);
      const elegida = mando.titulos?.[mando.destino];
      if (elegida) estallar(elegida.id);
    },
  }), []);
  useEffect(() => {
    if (!tapado) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !(e.target as Element).closest?.('dialog, .musica-vista')) cerrar();
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [tapado, cerrar]);

  /* ── ¿Qué vemos hoy? ── */
  function elegir() {
    const lista = candidatas(todos, gustos);
    // Al pedir otra no se repite la misma, si hay más.
    const otras = lista.length > 1 ? lista.filter(t => t.id !== sorteada) : lista;
    const elegida = sortear(otras, Math.random());
    if (!elegida) return;
    setSorteada(elegida.id);
    if (vistaReal === 'lista') {
      // Sin cometas a la vista, se abre directamente. Reemplaza al panel para que «atrás» vuelva a la cartelera.
      if (tapado) cerrar();
      window.setTimeout(() => abrirRef.current(elegida.id), tapado ? 60 : 0);
      return;
    }
    const suyo = FILTRO_DE[elegida.estado], donde = todos.filter(t => FILTRO_DE[t.estado] === suyo);
    setFiltro(suyo);
    setGirando(true);
    girarHasta(donde, elegida.id);
    if (tapado) cerrar();
  }
  const abrirRef = useRef<(id: string) => void>(() => {});
  useEffect(() => { abrirRef.current = id => abrir({ tipo: 'ficha', id }); });

  /* ── Cambios ── */
  async function agregar(r: Resultado, donde: Estado) {
    try {
      const { datos } = await traerFicha(r.tipo, r.tmdb_id);
      const t = await agregarTitulo(datos, { estado: donde, vistas: donde === 'vista' ? [null] : [] });
      poner(t);
      setFiltro(FILTRO_DE[donde]);
      setGenero('');
      setTexto('');
      setSorteada('');
      const nuevos = ordenar([...todos, t]).filter(x => x.estado === donde);
      mostrar(nuevos, t.id);
      window.setTimeout(() => estallar(t.id), 900);
      toast.success(donde === 'pendiente' ? `«${t.titulo}» quedó por ver` : donde === 'viendo' ? `«${t.titulo}» está entre las que ven` : `«${t.titulo}» quedó entre las vistas`);
      return true;
    } catch (e) {
      const repetida = (e as Error).message === 'REPETIDA';
      if (repetida) void actualizar();
      toast.error(repetida ? 'Ya estaba en su lista.' : 'No se pudo agregar. Inténtalo de nuevo.');
      return false;
    }
  }
  /** Tras cambiar de estado, la lista de atrás muestra dónde quedó. */
  function acomodar(t: Titulo) {
    poner(t);
    if (FILTRO_DE[t.estado] === filtro) return;
    const nuevos = ordenar([...todos.filter(x => x.id !== t.id), t]).filter(x => x.estado === t.estado);
    mostrar(nuevos, t.id);
    setFiltro(FILTRO_DE[t.estado]);
    setGenero('');
    setSorteada('');
  }
  async function cambiar(id: string, cambios: Cambios, aviso?: string) {
    try {
      acomodar(await cambiarTitulo(id, cambios));
      if (aviso) toast.success(aviso);
      if (cambios.estado === 'vista' || cambios.capitulo) estallar(id);
      return true;
    } catch {
      toast.error('No se pudo guardar. Inténtalo de nuevo.');
      return false;
    }
  }
  async function querer(id: string, quiere: boolean) {
    try { poner(await quererVer(id, quiere)); } catch { toast.error('No se pudo guardar. Inténtalo de nuevo.'); }
  }
  async function darNota(id: string, nota: Nota, comentario: string) {
    try {
      const r = await opinar(id, yo.id, nota, comentario);
      poner(r.titulo);
      setOpiniones(o => [...o.filter(x => x.cine_id !== id), ...r.opiniones]);
      if (r.opiniones.length > 1) estallar(id, 250);
      return true;
    } catch {
      toast.error('No se pudo guardar tu nota. Sigue escrita aquí.');
      return false;
    }
  }
  async function recordar(dia: string, titulo: string, detalle: string) {
    try {
      await guardarMomento({ titulo, fecha: dia, texto: detalle, nota: '', categoria: 'cotidiano', intensidad: 'normal', simbolo: '🌟' });
      toast.success('Ya está en la línea de tiempo');
      return true;
    } catch {
      toast.error('No se pudo crear el momento. Inténtalo de nuevo.');
      return false;
    }
  }
  async function borrar(id: string) {
    try { await borrarTitulo(id); } catch {
      toast.error('No se pudo eliminar. Inténtalo de nuevo.');
      return false;
    }
    const enCielo = vistaReal === 'cometas';
    if (enCielo) apagar(id);
    window.setTimeout(() => cerrar(), enCielo ? 900 : 0);
    window.setTimeout(() => { setTodos(l => l.filter(t => t.id !== id)); setOpiniones(o => o.filter(x => x.cine_id !== id)); }, enCielo ? 1500 : 500);
    return true;
  }

  /* ── Vista ── */
  const alFrente = visibles[frente];
  const porVer = todos.filter(t => t.estado !== 'vista').length;
  const crear = () => abrir({ tipo: 'buscar' });
  const vacio = !visibles.length && (
    <div className="car-vacia" role="status">
      {!todos.length ? <><p>Aquí irán las películas y series que quieren ver y las que ya vieron.</p><button type="button" className="gal-boton" onClick={crear}>Agregar la primera</button></>
        : delFiltro.length ? <><p>Ninguna coincide con lo que buscan.</p><button type="button" className="gal-todas" onClick={() => { setTexto(''); setGenero(''); }}>Quitar los filtros</button></>
        : <><p>{filtro === 'pendientes' ? 'No queda ninguna por ver. ¿Cuál sigue?' : filtro === 'viendo' ? 'No están viendo ninguna serie.' : 'Todavía no marcan ninguna como vista.'}</p>{filtro === 'pendientes' && <button type="button" className="gal-boton" onClick={crear}>Buscar una</button>}</>}
    </div>
  );
  const vistas = (
    <div className="gal-vistas">
      {con3d && <button type="button" aria-pressed={vista === 'cometas'} onClick={() => verComo('cometas')}>Cometas</button>}
      {con3d && <button type="button" aria-pressed={vista === 'lista'} onClick={() => verComo('lista')}>Ver todas</button>}
      {todos.length > 0 && <button type="button" onClick={() => abrir({ tipo: 'historia' })}>Su historia</button>}
    </div>
  );
  const filtros = todos.length > 0 && (
    <div className="gal-filtros" role="group" aria-label="Filtrar">
      {FILTROS.map(([clave, nombre]) => {
        const n = todos.filter(t => FILTRO_DE[t.estado] === clave).length;
        return (clave !== 'viendo' || n > 0 || filtro === 'viendo') && <button key={clave} type="button" aria-pressed={filtro === clave} disabled={girando} onClick={() => filtrar(clave)}>{nombre} <small>{n}</small></button>;
      })}
    </div>
  );
  const titulo = (
    <>
      <h1>Nuestro <em>cine</em></h1>
      {porVer > 1 && <button type="button" className="gal-todas cin-que" disabled={girando} onClick={() => abrir({ tipo: 'sorteo' })}>¿Qué vemos hoy?</button>}
    </>
  );

  return (
    // Usa los estilos de la galería, las cartas y la línea de tiempo; lo propio está en «.cine».
    <div ref={escenarioRef} style={medidas} className={`escenario galeria cartas momentos cine vista-${vistaReal}${tapado ? ' con-ventana' : ''}`}>
      <div className="gal-base" inert={tapado}>
        {vistaReal === 'cometas' ? (
          <>
            <header className="gal-titulo">{titulo}</header>
            {girando ? <p className="car-frente cin-girando" role="status">El cielo está eligiendo…</p>
              : alFrente ? <Frente key={`${alFrente.id}${alFrente.estado}`} titulo={alFrente} opiniones={opiniones} yo={yo} sorteada={alFrente.id === sorteada}
                alAbrir={() => ver(alFrente)} alQuerer={() => void querer(alFrente.id, true)} alSortear={elegir} /> : vacio}
            {visibles.length > 1 && !girando && (
              <div className="car-cuenta">
                <button type="button" aria-label="Anterior" disabled={frente <= 0} onClick={() => pasar(-1)}>‹</button>
                <span>{frente + 1} de {visibles.length}</span>
                <button type="button" aria-label="Siguiente" disabled={frente >= visibles.length - 1} onClick={() => pasar(1)}>›</button>
              </div>
            )}
            {filtros}
            {vistas}
          </>
        ) : (
          <Cartelera titulos={visibles} opiniones={opiniones} yo={yo} alAbrir={ver}
            cabecera={<>{titulo}<div className="gal-herramientas">{vistas}{filtros}
              {delFiltro.length > 3 && (
                <div className="cin-refinar">
                  <input type="search" className="gal-busca" placeholder="Buscar" aria-label="Buscar en la lista" value={texto} onChange={e => setTexto(e.target.value)} />
                  {generos.length > 1 && <select aria-label="Género" value={genero} onChange={e => setGenero(e.target.value)}><option value="">Todos los géneros</option>{generos.map(g => <option key={g}>{g}</option>)}</select>}
                  <select aria-label="Orden" value={orden} onChange={e => setOrden(e.target.value as Orden)}>{ORDENES.map(([v, nombre]) => <option key={v} value={v}>{nombre}</option>)}</select>
                </div>
              )}</div>{vacio}</>} />
        )}
        {todos.length > 0 && <button type="button" className="gal-agregar-boton" aria-label="Agregar una película o serie" onClick={crear}><i aria-hidden="true">+</i><span>Agregar</span></button>}
      </div>

      {historia && <Historia titulos={todos} opiniones={opiniones} saliendo={historiaSale} oculta={ultima?.tipo === 'ficha'} alCerrar={() => cerrar()} alVer={t => abrir({ tipo: 'ficha', id: t.id })} />}
      {buscando && <Buscar titulos={todos} saliendo={buscarSale} alCerrar={() => cerrar()} alAgregar={agregar} alVer={t => abrir({ tipo: 'ficha', id: t.id })} />}
      {sorteo && <Sorteo titulos={todos} gustos={gustos} alCambiar={setGustos} saliendo={sorteoSale} alCerrar={() => cerrar()} alSortear={elegir} />}
      {enFicha && (
        <Ficha key={enFicha.id} titulo={enFicha} opiniones={opiniones} yo={yo} con3d={con3d && visibles.includes(enFicha)} saliendo={fichaSale} alCerrar={() => cerrar()}
          alCambiar={(c, aviso) => cambiar(enFicha.id, c, aviso)} alQuerer={q => querer(enFicha.id, q)} alOpinar={(n, c) => darNota(enFicha.id, n, c)}
          alRecordar={recordar} alBorrar={() => borrar(enFicha.id)}
          alLlegar={f => { const c = porCompletar(enFicha, f); if (c) cambiarTitulo(enFicha.id, c).then(poner, () => {}); }} />
      )}
    </div>
  );
}
