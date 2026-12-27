'use client';

import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useToast } from '@/hooks/useToast';
import { COUPLE } from '@/lib/constants';
import { componer } from '@/modules/cielo/composicion';
import { useEstadoCielo } from '@/modules/cielo/estado';
import { elegirPortada as guardarPortada, traerAlbum, traerUno } from '../datos';
import { anio, diaYMes, nombreDe, nombreMes, resumen, tituloDe } from '../fechas';
import { type EstadoGestos, iniciarGestos } from '../gestos';
import { useColeccion } from '../hooks/useColeccion';
import { useVentanas } from '../hooks/useVentanas';
import { Lista } from '../lista';
import { mando } from '../mando';
import type { Elemento, Filtro, GaleriaInicial, Persona } from '../types';
import { Agregar } from './Agregar';
import { AlbumAbierto } from './AlbumAbierto';
import { FotoAbierta } from './FotoAbierta';
import { Meses } from './Meses';
import { type ControlMuro, Muro } from './Muro';

type Vista = 'anillos' | 'muro';
type Ventana =
  | { tipo: 'album'; album: Elemento; lista: Lista }
  | { tipo: 'foto'; lista: Lista }
  | { tipo: 'agregar'; archivos: File[]; album?: string };

const FILTROS: [Filtro, string][] = [['todo', 'Todo'], ['fotos', 'Fotos'], ['albumes', 'Álbumes'], ['especiales', 'Especiales']];
const RECUERDA = 'galeria-vista';

/** La galería: los anillos de cada mes en el cielo, o todas las fotos en filas. */
export function Galeria({ inicial, yo }: { inicial: GaleriaInicial; yo: Persona }) {
  const { filtro, busca, meses, listas, ocupada, fallo, cargar, avisar } = useColeccion(inicial);
  const { ventanas, abrir, cerrar, cambiar } = useVentanas<Ventana>();
  const [vista, setVista] = useState<Vista>('anillos');
  const [reducido, setReducido] = useState(false);
  const [gestos, setGestos] = useState<EstadoGestos>({ mes: 0, frente: 0, reuniendo: false });
  const [mesMuro, setMesMuro] = useState(0);
  const [medidas, setMedidas] = useState<CSSProperties>();
  const [eligiendo, setEligiendo] = useState(false);
  const estado = useEstadoCielo();
  const toast = useToast();
  const escenarioRef = useRef<HTMLDivElement>(null);
  const archivosRef = useRef<HTMLInputElement>(null);
  const muroRef = useRef<ControlMuro>(null);
  const paraAlbumRef = useRef<string | undefined>(undefined);

  /* Sin WebGL o con movimiento reducido no hay anillos: todo se ve en filas. */
  const con3d = estado !== 'respaldo' && !reducido;
  const ultima = ventanas[ventanas.length - 1];
  const album = ventanas.find(v => v.tipo === 'album');
  const foto = ultima?.tipo === 'foto' ? ultima : undefined;
  const agregar = ultima?.tipo === 'agregar' ? ultima : undefined;
  const vistaReal: Vista = con3d ? vista : 'muro';
  const en3d = con3d && (!!album || vista === 'anillos');

  const autorDe = (cuenta: string | null) => (!cuenta ? '' : cuenta === yo.id ? yo.nombre : yo.nombre === COUPLE.name1 ? COUPLE.name2 : COUPLE.name1);

  /* ── Lo que ve el cielo ── */
  useLayoutEffect(() => {
    mando.autor = autorDe;
    mando.meses = listas;
    mando.vista = agregar ? 'agregar' : en3d ? 'anillos' : 'muro';
    mando.album = album?.lista ?? null;
    mando.abierta = foto?.lista ?? null;
  });

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- solo se conocen en el navegador */
    setReducido(window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    try { if (localStorage.getItem(RECUERDA) === 'muro') setVista('muro'); } catch {}
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  function verComo(v: Vista) {
    if (v === 'anillos') irAMes(mesMuro);
    setMesMuro(gestos.mes);
    setVista(v);
    if (v === 'muro') requestAnimationFrame(() => requestAnimationFrame(() => muroRef.current?.irAMes(gestos.mes)));
    try { localStorage.setItem(RECUERDA, v); } catch {}
  }
  function irAMes(i: number) { mando.mesDestino = Math.max(0, Math.min(listas.length - 1, i)); }

  useEffect(() => {
    const escenario = escenarioRef.current!;
    const observador = new ResizeObserver(() => {
      const { u, ox, oy } = componer(escenario.clientWidth, escenario.clientHeight);
      setMedidas({ '--u': `${u}px`, '--ox': `${ox}px`, '--oy': `${oy}px` } as CSSProperties);
    });
    observador.observe(escenario);
    return () => observador.disconnect();
  }, []);

  /* ── Gestos ── */
  const accionesRef = useRef({ tocar: (() => {}) as (lista: Lista, lugar: number) => void, cerrar: () => {} });
  useEffect(() => {
    accionesRef.current = { tocar: (lista, lugar) => abrirLugar(lista, lugar), cerrar: () => cerrar() };
  });
  useEffect(() => iniciarGestos(escenarioRef.current!, {
    alCambiar: setGestos,
    alTocar: (lista, lugar) => accionesRef.current.tocar(lista, lugar),
    alCerrar: () => accionesRef.current.cerrar(),
  }), []);
  useEffect(() => {
    if (!ventanas.length) return;
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || (e.target as Element).closest?.('dialog, .musica-vista')) return;
      if (eligiendo) setEligiendo(false);
      else cerrar();
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [ventanas.length, eligiendo, cerrar]);

  /* ── Abrir ── */
  function abrirAlbum(elemento: Elemento) {
    const lista = new Lista(`album:${elemento.id}`, elemento.cantidad, desde => traerAlbum(elemento.id, desde), avisar);
    // Empieza con la pantalla llena, no con la primera foto sola en el centro.
    lista.irA(Math.min(Math.floor((elemento.cantidad - 1) / 2), window.innerWidth > window.innerHeight ? 2 : 0), true);
    void lista.pedir(0);
    abrir({ tipo: 'album', album: elemento, lista });
  }
  function abrirLugar(lista: Lista, lugar: number) {
    const elemento = lista.elementos[lista.indice(lugar)];
    if (!elemento) return;
    if (elemento.tipo === 'album') { abrirAlbum(elemento); return; }
    if (eligiendo && album) { void elegirPortada(elemento); return; }
    lista.destino = lugar;
    abrir({ tipo: 'foto', lista });
  }
  function abrirDelMuro(lista: Lista, indice: number, elemento: Elemento) {
    if (elemento.tipo === 'foto' && !eligiendo) lista.irA(indice, true);
    abrirLugar(lista, lista.circular && elemento.tipo === 'foto' ? lista.destino : indice);
  }
  async function abrirAlbumPorId(id: string) {
    try {
      const elemento = await traerUno('album', id);
      if (elemento) abrirAlbum(elemento);
    } catch { toast.error('No se pudo abrir el álbum. Inténtalo de nuevo.'); }
  }

  /* ── Cambios ── */
  function filtrar(cambios: { filtro?: Filtro; busca?: string }) {
    void cargar({ ...cambios, mes: meses[vistaReal === 'muro' ? mesMuro : gestos.mes]?.mes }).then(quedarse);
  }
  function quedarse(mes: number | null, deInmediato = true) {
    if (mes === null) return;
    mando.mesDestino = mes;
    if (deInmediato) mando.mes = mes;
  }

  /** Vuelve a pedir los meses y, si hay un álbum abierto, también sus fotos. */
  async function refrescar(mes?: string, sigue?: { foto: string; album: string | null }) {
    const [quedo] = await Promise.all([cargar({ mes: mes ?? meses[vistaReal === 'muro' ? mesMuro : gestos.mes]?.mes, ...sigue }), refrescarAlbum()]);
    quedarse(quedo, !mes);
  }
  async function refrescarAlbum() {
    const i = ventanas.findIndex(v => v.tipo === 'album');
    const abierto = ventanas[i];
    if (abierto?.tipo !== 'album') return;
    const elemento = await traerUno('album', abierto.album.id);
    if (!elemento) return;
    const lista = new Lista(abierto.lista.clave, elemento.cantidad, desde => traerAlbum(elemento.id, desde), avisar);
    lista.irA(Math.max(0, Math.min(abierto.lista.frente, lista.total - 1)), true);
    await lista.pedir(lista.frente);
    cambiar(i, { tipo: 'album', album: elemento, lista });
  }
  async function alMover({ foto: cual, fecha, quitada }: { foto: Elemento; fecha?: string; quitada?: boolean }) {
    // Si era la última del álbum, el álbum ya no existe.
    const vacio = quitada && album && album.lista.total <= 1 && album.album.id === cual.album_id;
    if (fecha || quitada) cerrar(vacio ? ventanas.length : 1);
    try { await refrescar(fecha?.slice(0, 7), fecha ? { foto: cual.id, album: cual.album_id } : undefined); } catch { toast.warning('Se guardó, pero no se pudo actualizar la galería. Recarga la página.'); }
    mando.borrada = '';
  }
  async function elegirPortada(elemento: Elemento) {
    setEligiendo(false);
    try {
      await guardarPortada(album!.album.id, elemento.id);
      toast.success('El álbum ya tiene su portada');
      await refrescar();
    } catch { toast.error('No se pudo cambiar la portada. Inténtalo de nuevo.'); }
  }
  function corregir(id: string, cambios: Partial<Elemento>) {
    [...listas, ...(album ? [album.lista] : [])].forEach(l => l.corregir(id, cambios));
    avisar();
  }

  function elegirArchivos(paraAlbum?: string) {
    paraAlbumRef.current = paraAlbum;
    archivosRef.current?.click();
  }

  /* ── Vista ── */
  const mesActivo = vistaReal === 'muro' ? mesMuro : Math.min(gestos.mes, meses.length - 1);
  const mes = meses[mesActivo];
  const frente = listas[mesActivo]?.elementos[gestos.frente];
  const autor = frente && autorDe(frente.subida_por);
  const vacia = !meses.length;
  const fotoAbierta = foto && (gestos.frente >= 0 ? foto.lista.indice(foto.lista.destino) : 0);
  const tapado = ventanas.length > 0;

  const vacio = (
    <div className="gal-vacia" role="status">
      {ocupada ? <p>Reuniendo recuerdos</p>
        : fallo ? <><p>No se pudieron cargar tus recuerdos.</p><button type="button" className="enlace-inicio" onClick={() => filtrar({})}>Reintentar</button></>
        : busca ? <p>Nada se llama así todavía.</p>
        : filtro !== 'todo' ? <p>{filtro === 'especiales' ? 'Marca una foto como especial y aparecerá aquí.' : filtro === 'albumes' ? 'Aún no hay álbumes. Se crean al agregar fotos.' : 'Aún no hay fotos.'}</p>
        : <><p>Este planeta espera sus primeros recuerdos.</p><button type="button" className="gal-boton" onClick={() => elegirArchivos()}>Agregar recuerdos</button></>}
    </div>
  );
  const filtros = (
    <div className="gal-filtros" role="group" aria-label="Filtrar">
      {FILTROS.map(([clave, nombre]) => (
        <button key={clave} type="button" aria-pressed={filtro === clave} onClick={() => { if (clave !== filtro) filtrar({ filtro: clave }); }}>{nombre}</button>
      ))}
    </div>
  );
  const vistas = con3d && (
    <div className="gal-vistas" role="group" aria-label="Vista">
      <button type="button" aria-pressed={vista === 'anillos'} onClick={() => verComo('anillos')}>Anillos</button>
      <button type="button" aria-pressed={vista === 'muro'} onClick={() => verComo('muro')}>Ver todo</button>
    </div>
  );

  return (
    <div ref={escenarioRef} style={medidas} data-lista={medidas ? '' : undefined}
      className={`escenario galeria vista-${vistaReal}${tapado ? ' con-ventana' : ''}${eligiendo ? ' eligiendo' : ''}`}>
      <div className="gal-base" inert={tapado}>
        {vistaReal === 'anillos' ? (
          <>
            {mes && (
              <header className="gal-titulo" key={mes.mes}>
                <h1>{nombreMes(mes.mes)}<br /><em>de {anio(mes.mes)}</em></h1>
                <p>{filtro === 'especiales' ? `${mes.fotos} ${mes.fotos === 1 ? 'especial' : 'especiales'}` : resumen(mes)}</p>
              </header>
            )}
            {vacia ? vacio : gestos.reuniendo || !frente ? <div className="gal-pie" role="status"><strong>{listas[mesActivo]?.fallo ? 'Reintentando' : 'Reuniendo recuerdos'}</strong></div> : (
              <button key={frente.id} type="button" className="gal-pie" aria-label={`Abrir: ${nombreDe(frente)}`} onClick={() => abrirLugar(listas[mesActivo], Math.round(listas[mesActivo].destino))}>
                <strong>{tituloDe(frente) || (frente.tipo === 'album' ? 'Álbum' : diaYMes(frente.fecha))}</strong>
                <span>{frente.tipo === 'album' ? `Álbum de ${frente.cantidad} ${frente.cantidad === 1 ? 'foto' : 'fotos'}`
                  : [tituloDe(frente) && diaYMes(frente.fecha), autor && `${tituloDe(frente) ? 'por' : 'Por'} ${autor}`].filter(Boolean).join(', ')}</span>
              </button>
            )}
            {filtros}
            {vistas}
          </>
        ) : (
          <Muro listas={listas} meses={meses} control={muroRef} alAbrir={abrirDelMuro} alPasar={setMesMuro} cabecera={(
            <>
              <h1>Todo <em>nuestro cielo</em></h1>
              <div className="gal-herramientas">
                {vistas}
                {filtros}
                <Buscador alBuscar={texto => filtrar({ busca: texto })} />
              </div>
              {vacia && vacio}
            </>
          )} />
        )}
        {!vacia && <Meses meses={meses} activo={mesActivo} alElegir={i => { irAMes(i); if (vistaReal === 'muro') muroRef.current?.irAMes(i); }} />}
        <button type="button" className="gal-agregar-boton" aria-label="Agregar recuerdos" onClick={() => elegirArchivos()}><i aria-hidden="true">+</i><span>Agregar recuerdos</span></button>
      </div>

      {album && (
        <AlbumAbierto album={album.album} lista={album.lista} en3d={con3d} oculto={ultima !== album} eligiendo={eligiendo}
          alCerrar={() => { setEligiendo(false); cerrar(); }} alAgregar={() => elegirArchivos(album.album.id)} alElegirPortada={() => setEligiendo(e => !e)}
          alAbrir={i => abrirDelMuro(album.lista, i, album.lista.elementos[i]!)}
          alCorregir={cambios => {
            cambiar(ventanas.indexOf(album), { ...album, album: { ...album.album, ...cambios } });
            listas.forEach(l => l.corregir(album.album.id, cambios));
          }}
          alBorrar={async () => { cerrar(ventanas.length); await cargar({ mes: mes?.mes }).then(quedarse); }} />
      )}
      {foto && (
        <FotoAbierta lista={foto.lista} indice={fotoAbierta ?? 0} en3d={en3d} enAlbum={foto.lista === album?.lista}
          autor={autorDe(foto.lista.elementos[fotoAbierta ?? 0]?.subida_por ?? null)}
          alCerrar={() => cerrar()} alCorregir={corregir} alMover={alMover} alAbrirAlbum={abrirAlbumPorId} />
      )}
      {agregar && <Agregar archivos={agregar.archivos} album={agregar.album} alCerrar={() => cerrar()} alGuardar={guardadas => {
        const ultima = guardadas.reduce((a, b) => (b.fecha > a.fecha ? b : a));
        void refrescar(ultima.fecha.slice(0, 7), { foto: ultima.id, album: ultima.album });
      }} />}

      <input ref={archivosRef} type="file" accept="image/*" multiple hidden onChange={e => {
        const archivos = [...(e.target.files ?? [])];
        e.target.value = ''; // permite volver a elegir las mismas
        if (archivos.length) abrir({ tipo: 'agregar', archivos, album: paraAlbumRef.current });
      }} />
    </div>
  );
}

/** Busca al dejar de escribir. */
function Buscador({ alBuscar }: { alBuscar: (texto: string) => void }) {
  const espera = useRef(0);
  useEffect(() => () => window.clearTimeout(espera.current), []);
  return (
    <input type="search" className="gal-busca" placeholder="Buscar un recuerdo" aria-label="Buscar por título o descripción" onChange={e => {
      const texto = e.target.value.trim();
      window.clearTimeout(espera.current);
      espera.current = window.setTimeout(() => alBuscar(texto), 350);
    }} />
  );
}
