'use client';

import { type CSSProperties, useCallback, useEffect, useRef, useState } from 'react';
import { celebracion, llamado } from '@/modules/cielo/celebracion';
import type { Composicion } from '@/modules/cielo/composicion';
import { useEstadoCielo } from '@/modules/cielo/estado';
import { bloquearRecorrido } from '@/modules/cielo/recorrido';
import { marcarCumpleMesVisto, obtenerCumpleMes, obtenerFotosCumpleMes } from '../actions';
import { DESTACADAS, PREVIA, type Etapa } from '../guion';
import { sonido } from '../sonido';
import { sortear } from '../reparto';
import type { CumpleMes, FotoMes } from '../types';
import { CumpleMesQuieto } from './CumpleMesQuieto';

interface CumpleMesEventoProps {
  /** Inicio ya hizo su entrada. */
  listo: boolean;
  /** Se están viendo los dos planetas, cada uno en su órbita. */
  enNosotros: boolean;
  composicion: Composicion | null;
  alEmpezar: () => void;
  alTerminar: () => void;
}

/** Milisegundos hasta que terminan las animaciones de entrada de Inicio. */
const ESPERA = 5600;
/** Lo que tarda en cubrirse la pantalla al salir antes del final. Igual que en app/globals.css. */
const VELO = 700;

/** "onda": ya se tocó la estrella y la onda está cruzando la página. */
type Modo = 'nada' | 'onda' | 'cielo' | 'quieto' | 'cerrando';

/** Lo que alcanza a leerse mientras la foto está cerca. */
const LEIBLE = 240;
/** Las descripciones de la galería admiten hasta 1000 caracteres; las muy largas se cortan entre palabras. */
function resumir(texto: string) {
  if (texto.length <= LEIBLE) return texto;
  return `${texto.slice(0, LEIBLE).replace(/\s+\S*$/, '').replace(/[\s.,;:]+$/, '')}…`;
}

/** El evento de cumple mes: invita a tocar la estrella central, lo empieza y muestra los textos sobre el cielo 3D. */
export function CumpleMesEvento({ listo, enNosotros, composicion, alEmpezar, alTerminar }: CumpleMesEventoProps) {
  const estado = useEstadoCielo();
  const [datos, setDatos] = useState<CumpleMes | null>(null);
  /** En el orden de esta función: las primeras son las que se acercan. */
  const [fotos, setFotos] = useState<FotoMes[]>([]);
  const pedidoRef = useRef<Promise<FotoMes[]> | null>(null);
  const [modo, setModo] = useState<Modo>('nada');
  const [etapa, setEtapa] = useState<Etapa>({ nombre: 'cielo' });
  const [suena, setSuena] = useState(false);
  /** Hay un cumple mes por ver. */
  const [porVer, setPorVer] = useState(false);
  /** La órbita se recogió alrededor de la estrella. */
  const [invita, setInvita] = useState(false);
  const empezoRef = useRef(false);
  const esperaRef = useRef(0);
  const repiteRef = useRef(false);
  const textosRef = useRef<HTMLDivElement>(null);
  const salirRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let vigente = true;
    obtenerCumpleMes().then(d => { if (vigente) { setDatos(d); setPorVer(!!d); } }).catch(() => {});
    return () => { vigente = false; };
  }, []);

  const terminar = useCallback(() => {
    window.clearTimeout(esperaRef.current);
    bloquearRecorrido(false);
    sonido.parar();
    empezoRef.current = false;
    llamado.toque = 0;
    setModo('nada');
    alTerminar();
  }, [alTerminar]);

  // Desde aquí ya cuenta como visto y la estrella no vuelve a invitar.
  const marcarVisto = useCallback(() => {
    if (!datos?.toca) return;
    setDatos({ ...datos, toca: false });
    marcarCumpleMesVisto(datos.numero).catch(() => {});
  }, [datos]);

  const empezar = useCallback(async () => {
    if (!datos || empezoRef.current) return;
    empezoRef.current = true;
    setPorVer(false);
    setInvita(false);
    alEmpezar();
    bloquearRecorrido(true);
    // Antes de cualquier espera: los navegadores solo permiten sonido en el mismo toque.
    sonido.empezar(setSuena);
    pedidoRef.current ??= obtenerFotosCumpleMes().catch(() => []);
    const quieto = estado === 'respaldo' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!quieto) { llamado.toque = performance.now(); setModo('onda'); }
    const [todas, motor] = await Promise.all([
      pedidoRef.current,
      quieto ? null : import('../escena').catch(() => null),
      quieto || new Promise(seguir => { esperaRef.current = window.setTimeout(seguir, PREVIA * 1000); }),
    ]);
    // Mientras tanto, la persona pudo haber salido de Inicio.
    if (!empezoRef.current) return;
    const orden = sortear(todas);
    setFotos(orden);
    sonido.ajustar(orden.length);
    setEtapa({ nombre: 'cielo' });
    if (!motor) { sonido.irAlMensaje(); marcarVisto(); setModo('quieto'); return; }
    const alCambiar = (nueva: Etapa) => {
      if (nueva.nombre === 'fin') { terminar(); return; }
      if (nueva.nombre === 'mensaje') marcarVisto();
      setEtapa(nueva);
    };
    const familia = getComputedStyle(document.documentElement).getPropertyValue('--fuente-firma').trim() || 'cursive';
    celebracion.crear = prestado => motor.crearCumpleMes(prestado, { fotos: orden, familia, alCambiar, desfase: sonido.desfase,
      altoTexto: k => (textosRef.current?.children[k] as HTMLElement | undefined)?.offsetHeight ?? 0,
    });
    setModo('cielo');
  }, [datos, estado, alEmpezar, marcarVisto, terminar]);

  // Terminadas las animaciones de entrada, la estrella invita a tocarla. No empieza sola: el sonido necesita un toque.
  const puedeInvitar = porVer && listo && modo === 'nada' && estado !== 'cargando';
  useEffect(() => {
    if (!puedeInvitar || invita) return;
    const id = window.setTimeout(() => {
      setInvita(true);
      // Se adelanta la descarga para que todo responda al instante.
      sonido.preparar();
      import('../escena').catch(() => {});
      pedidoRef.current = obtenerFotosCumpleMes().catch(() => { pedidoRef.current = null; return []; });
    }, repiteRef.current ? 0 : ESPERA);
    return () => window.clearTimeout(id);
  }, [puedeInvitar, invita]);

  useEffect(() => {
    llamado.activo = invita;
    window.dispatchEvent(new Event('inicio:avance'));
  }, [invita]);

  const repetir = useCallback(() => {
    repiteRef.current = true;
    setPorVer(true);
  }, []);

  const salir = useCallback(() => {
    window.clearTimeout(esperaRef.current);
    marcarVisto();
    sonido.parar();
    setModo('cerrando');
    esperaRef.current = window.setTimeout(terminar, VELO);
  }, [terminar, marcarVisto]);

  const abierto = modo === 'cielo' || modo === 'quieto';
  useEffect(() => {
    if (!abierto) return;
    salirRef.current?.focus({ preventScroll: true });
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape') salir(); };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [abierto, salir]);

  useEffect(() => () => {
    window.clearTimeout(esperaRef.current);
    empezoRef.current = false;
    celebracion.crear = null;
    llamado.activo = false;
    llamado.toque = 0;
    sonido.parar();
    bloquearRecorrido(false);
  }, []);

  if (!datos) return null;
  // Si el equipo pierde el lienzo 3D a mitad de camino, sigue la versión sin animación.
  const visible = modo === 'cielo' && estado === 'respaldo' ? 'quieto' : modo;

  return (
    <>
      {invita && enNosotros && composicion && (
        <>
          <button type="button" className="cumple-estrella" onClick={empezar} aria-label={`Feliz cumple mes: ${datos.frase}. Tocar para empezar`}
            style={{ '--x': `${composicion.orbita.x}px`, '--y': `${composicion.orbita.y}px`, '--r': `${composicion.anillo}px` } as CSSProperties} />
          <p className="cumple-pista" aria-hidden="true">Toca la estrella</p>
        </>
      )}
      {datos.prueba && modo === 'nada' && !porVer && enNosotros && listo && (
        <div className="cumple-prueba">
          <p>Solo para pruebas</p>
          <button type="button" className="enlace-inicio" onClick={repetir}>Repetir cumple mes</button>
        </div>
      )}
      {modo !== 'nada' && (
        <div className="cumple" role="group" aria-label="Cumple mes">
          {visible === 'quieto' && <CumpleMesQuieto datos={datos} fotos={fotos} />}
          {visible === 'cielo' && (
            <div role="status">
              {/* Los tres textos están siempre: la escena mide su alto antes de acercar cada foto. */}
              <div ref={textosRef}>
                {fotos.slice(0, DESTACADAS).map((f, k) => {
                  const texto = resumir(f.texto), aLaVista = etapa.nombre === 'foto' && etapa.foto === k;
                  return (
                    <p key={f.id} className={`cumple-foto${texto.length > 120 ? ' larga' : ''}${aLaVista ? ' visible' : ''}`} style={aLaVista ? { '--pie': `${etapa.pie}px` } as CSSProperties : undefined}>
                      {texto && <span>{texto}</span>}
                      <small>{f.fecha}</small>
                    </p>
                  );
                })}
              </div>
              {etapa.nombre === 'mensaje' && (
                <div className="cumple-mensaje">
                  <h2 className="cumple-oculto">Feliz cumple mes</h2>
                  <p>{datos.frase}</p>
                  <p><small>{datos.fecha}</small></p>
                </div>
              )}
              {etapa.nombre === 'faroles' && <p className="cumple-oculto">Y todos los que vienen</p>}
            </div>
          )}
          {abierto && (
            <div className="cumple-acciones">
              <button type="button" className="enlace-inicio" onClick={sonido.alternar}>{suena ? 'Quitar sonido' : 'Activar sonido'}</button>
              <button type="button" ref={salirRef} className="enlace-inicio cumple-salir" onClick={salir}>Volver a Inicio</button>
            </div>
          )}
        </div>
      )}
      <div className={`cumple-velo${modo === 'cerrando' ? ' cubre' : ''}`} aria-hidden="true" />
    </>
  );
}
