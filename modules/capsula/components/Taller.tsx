'use client';

import { type FormEvent, useEffect, useRef, useState } from 'react';
import { useToast } from '@/hooks/useToast';
import { Dialogo } from '@/modules/galeria/components/Dialogo';
import { direccionChica } from '@/modules/galeria/direccion';
import { preparar } from '@/modules/galeria/preparar';
import type { Cancion } from '@/modules/musica/types';
import { guardarBorrador, leerBorrador, sellarCapsula, traerCanciones } from '../datos';
import { adentro, otraPersona } from '../estado';
import { atajos, cuando, diaEnChile, enChile } from '../fechas';
import { mando } from '../mando';
import { type Borrador, type Capsula, type FotoElegida, type Grabacion, LARGO_MOMENTO, MAX_FOTOS, MOMENTOS, type Para, type Persona } from '../types';
import { ElegirFotos } from './ElegirFotos';
import { Grabadora } from './Grabadora';

/** Lo que no cabe en el borrador del dispositivo. Se conserva mientras la página siga abierta. */
export interface Adjuntos { fotos: FotoElegida[]; voz: Grabacion | null }

interface TallerProps {
  yo: Persona;
  adjuntos: Adjuntos;
  alAdjuntar: (adjuntos: Adjuntos) => void;
  saliendo: boolean;
  alCerrar: () => void;
  alSellar: (capsula: Capsula) => void;
}

const VACIO: Borrador = { para: 'otra', modo: 'fecha', titulo: '', fecha: '', hora: '00:00', momento: '', carta: '', cancion: '' };
const conAlgo = (b: Borrador) => !!(b.titulo || b.fecha || b.momento || b.carta || b.cancion);

/** Donde se prepara una cápsula: cada cosa que se guarda le suma luz al eclipse. */
export function Taller({ yo, adjuntos, alAdjuntar, saliendo, alCerrar, alSellar }: TallerProps) {
  const [recuperado] = useState(() => leerBorrador(yo.id));
  const [datos, setDatos] = useState<Borrador>({ ...VACIO, ...recuperado });
  const [guardado, setGuardado] = useState(!!recuperado);
  const [fotos, setFotos] = useState(adjuntos.fotos);
  const [voz, setVoz] = useState(adjuntos.voz);
  const [canciones, setCanciones] = useState<Pick<Cancion, 'id' | 'titulo' | 'artista'>[]>([]);
  const [otroMomento, setOtroMomento] = useState(!!datos.momento && !MOMENTOS.includes(datos.momento));
  const [leyendo, setLeyendo] = useState(0);
  const [grabando, setGrabando] = useState(false);
  const [ventana, setVentana] = useState<'' | 'fotos' | 'sellar'>('');
  const [aviso, setAviso] = useState('');
  /** Avance de la subida, o null. */
  const [parte, setParte] = useState<number | null>(null);
  const textoRef = useRef<HTMLTextAreaElement>(null);
  const cerrarRef = useRef<HTMLButtonElement>(null);
  const archivosRef = useRef<HTMLInputElement>(null);
  const controlRef = useRef<AbortController | null>(null);
  const vivoRef = useRef(true);
  const toast = useToast();
  const otra = otraPersona(yo.nombre);
  const [hoy] = useState(() => diaEnChile(new Date()));

  useEffect(() => {
    vivoRef.current = true;
    cerrarRef.current?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    traerCanciones().then(setCanciones, () => {});
    return () => { vivoRef.current = false; controlRef.current?.abort(); };
  }, []);
  useEffect(() => { alAdjuntar({ fotos, voz }); }, [fotos, voz, alAdjuntar]);
  useEffect(() => {
    const campo = textoRef.current!, rollo = campo.closest('.lt-rollo')!;
    const { scrollTop } = rollo;
    campo.style.height = 'auto';
    campo.style.height = `${campo.scrollHeight}px`;
    rollo.scrollTop = scrollTop;
  }, [datos.carta]);
  useEffect(() => {
    if (saliendo) return;
    const lleno = Math.min(0.45, datos.carta.length / 1200) + fotos.length * 0.09 + (voz ? 0.25 : 0) + (datos.cancion ? 0.15 : 0);
    mando.taller = { para: datos.para, momento: datos.modo === 'momento', lleno: Math.min(1, lleno) };
  }, [datos, fotos, voz, saliendo]);

  function cambiar(cambios: Partial<Borrador>) {
    const nuevos = { ...datos, ...cambios };
    setDatos(nuevos);
    setAviso('');
    const vale = conAlgo(nuevos);
    setGuardado(guardarBorrador(yo.id, vale ? nuevos : null) && vale);
  }
  function descartar() {
    guardarBorrador(yo.id, null);
    setDatos(VACIO);
    setOtroMomento(false);
    setGuardado(false);
  }
  const entro = () => { mando.entra = performance.now(); };

  async function agregarFotos(lista: File[]) {
    const elegidos = lista.slice(0, MAX_FOTOS - fotos.length);
    let ilegibles = 0;
    setLeyendo(elegidos.length);
    // De a una: varias fotos grandes abiertas a la vez agotan la memoria de un celular.
    for (const archivo of elegidos) {
      try {
        const { grande, muestra, ancho, alto } = await preparar(archivo);
        if (!vivoRef.current) return;
        const nueva: FotoElegida = { tipo: 'nueva', clave: crypto.randomUUID(), vista: URL.createObjectURL(grande), datos: grande, muestra, ancho, alto };
        setFotos(f => [...f, nueva]);
        entro();
      } catch { ilegibles++; }
      if (!vivoRef.current) return;
      setLeyendo(n => n - 1);
    }
    const sobran = lista.length - elegidos.length;
    if (ilegibles) setAviso(ilegibles === 1 ? 'Una foto no se pudo leer.' : `${ilegibles} fotos no se pudieron leer.`);
    else if (sobran) setAviso(`Caben ${MAX_FOTOS} fotos. ${sobran === 1 ? 'Una quedó' : `${sobran} quedaron`} fuera.`);
  }
  function quitarFoto(foto: FotoElegida) {
    if (foto.tipo === 'nueva') URL.revokeObjectURL(foto.vista);
    setFotos(f => f.filter(x => x !== foto));
  }

  const abreEn = datos.modo === 'fecha' && datos.fecha ? enChile(datos.fecha, datos.hora) : null;
  const lleva = { con_carta: !!datos.carta.trim(), fotos: fotos.length, con_voz: !!voz, con_cancion: !!datos.cancion };
  const llena = lleva.con_carta || lleva.fotos > 0 || lleva.con_voz || lleva.con_cancion;
  const ocupado = parte !== null;

  function revisar(e: FormEvent) {
    e.preventDefault();
    if (ocupado || leyendo || grabando) return;
    const falta = datos.modo === 'momento' ? !datos.momento.trim() && 'Elige el momento en que se abre.'
      : !datos.titulo.trim() ? 'Ponle un título.' : !abreEn ? 'Elige el día en que se abre.' : abreEn.getTime() <= Date.now() + 60_000 && 'Esa fecha ya pasó. Elige una más adelante.';
    if (falta || !llena) { setAviso(falta || 'Todavía está vacía: guarda al menos una cosa.'); return; }
    setAviso('');
    setVentana('sellar');
  }
  async function sellar() {
    setVentana('');
    setParte(0);
    controlRef.current = new AbortController();
    try {
      const capsula = await sellarCapsula({
        para: datos.para, titulo: datos.modo === 'fecha' ? datos.titulo : '', momento: datos.modo === 'momento' ? datos.momento : '',
        carta: datos.carta, cancion: datos.cancion, abreEn, fotos, voz,
      }, controlRef.current.signal, setParte);
      guardarBorrador(yo.id, null);
      fotos.forEach(f => { if (f.tipo === 'nueva') URL.revokeObjectURL(f.vista); });
      if (voz) URL.revokeObjectURL(voz.url);
      alSellar(capsula);
    } catch {
      if (!vivoRef.current) return;
      setParte(null);
      toast.error('No se pudo sellar. Todo sigue aquí, inténtalo de nuevo.');
    }
  }

  const PARA: [Para, string][] = [['otra', `Para ${otra}`], ['ambos', 'Para los dos'], ['mi', 'Para mí']];
  const quienAbre = datos.para === 'otra' ? `Solo ${otra} podrá abrirla` : datos.para === 'ambos' ? 'Cualquiera de los dos podrá abrirla' : 'Solo tú podrás verla y abrirla';
  return (
    <section className={`lt-taller cap-taller${saliendo ? ' sale' : ''}`} role="dialog" aria-label="Preparar una cápsula" inert={saliendo} data-libre>
      <form className="lt-rollo gal-formulario" onSubmit={revisar} noValidate>
        <fieldset disabled={ocupado}>
          <h2>Una cápsula <em>nueva</em></h2>
          <div className="lt-opciones" role="group" aria-label="Para quién">
            <p>¿Para quién?</p>
            <div>{PARA.map(([valor, nombre]) => <button key={valor} type="button" aria-pressed={datos.para === valor} onClick={() => cambiar({ para: valor })}>{nombre}</button>)}</div>
          </div>
          <div className="lt-opciones" role="group" aria-label="Cuándo se abre">
            <p>¿Cuándo se abre?</p>
            <div>
              <button type="button" aria-pressed={datos.modo === 'fecha'} onClick={() => cambiar({ modo: 'fecha' })}>En una fecha</button>
              <button type="button" aria-pressed={datos.modo === 'momento'} onClick={() => cambiar({ modo: 'momento' })}>En un momento especial</button>
            </div>
          </div>
          {datos.modo === 'fecha' ? (
            <>
              <div className="cap-fecha">
                <label>Día<input type="date" value={datos.fecha} min={hoy} onChange={e => cambiar({ fecha: e.target.value })} /></label>
                <label>Hora<input type="time" value={datos.hora} onChange={e => cambiar({ hora: e.target.value })} /></label>
              </div>
              <div className="lt-opciones cap-atajos"><div>{atajos(hoy).map(([nombre, fecha]) => <button key={nombre} type="button" aria-pressed={datos.fecha === fecha} onClick={() => cambiar({ fecha })}>{nombre}</button>)}</div></div>
              <label>Título
                <input className="lt-campo-titulo" value={datos.titulo} maxLength={120} autoComplete="off" onChange={e => cambiar({ titulo: e.target.value })} />
                <small>Se ve desde ahora. Lo de adentro, no.</small>
              </label>
            </>
          ) : (
            <div className="lt-opciones cap-momentos" role="group" aria-label="Momento">
              <p>Ábrela cuando…</p>
              <div>
                {MOMENTOS.map(m => <button key={m} type="button" aria-pressed={!otroMomento && datos.momento === m} onClick={() => { setOtroMomento(false); cambiar({ momento: m }); }}>{m}</button>)}
                <button type="button" aria-pressed={otroMomento} onClick={() => { setOtroMomento(true); cambiar({ momento: '' }); }}>otro momento</button>
              </div>
              {otroMomento && <label>Ábrela cuando<input className="lt-campo-titulo" value={datos.momento} maxLength={LARGO_MOMENTO} autoFocus autoComplete="off" onChange={e => cambiar({ momento: e.target.value })} /></label>}
            </div>
          )}

          <h3 className="cap-dentro">Lo que guardas adentro</h3>
          <label>Carta
            <textarea ref={textoRef} rows={3} value={datos.carta} maxLength={20000} placeholder="Escríbele a ese día" onChange={e => cambiar({ carta: e.target.value })} />
          </label>
          <div className="lt-opciones" role="group" aria-label="Fotos">
            <p>Fotos{fotos.length > 0 && <span> ({fotos.length} de {MAX_FOTOS})</span>}</p>
            {(fotos.length > 0 || leyendo > 0) && (
              <ul className="cap-tira">
                {fotos.map((f, i) => (
                  <li key={f.clave} style={{ backgroundImage: `url("${f.tipo === 'nueva' ? f.vista : direccionChica(f.elemento)}")` }}>
                    <button type="button" aria-label={`Quitar la foto ${i + 1}`} onClick={() => quitarFoto(f)}>×</button>
                  </li>
                ))}
                {Array.from({ length: leyendo }, (_, i) => <li key={`espera-${i}`} className="espera" />)}
              </ul>
            )}
            {fotos.length < MAX_FOTOS && (
              <div>
                <button type="button" disabled={leyendo > 0} onClick={() => setVentana('fotos')}>Elegir de la galería</button>
                <button type="button" disabled={leyendo > 0} onClick={() => archivosRef.current?.click()}>Subir nuevas</button>
              </div>
            )}
            <input ref={archivosRef} type="file" accept="image/*" multiple hidden onChange={e => { const lista = [...(e.target.files ?? [])]; e.target.value = ''; setAviso(''); if (lista.length) void agregarFotos(lista); }} />
          </div>
          <Grabadora voz={voz} alOcupar={setGrabando} alCambiar={v => { if (voz) URL.revokeObjectURL(voz.url); setVoz(v); if (v) entro(); }} />
          {canciones.length > 0 && (
            <label>Canción que suena al abrirla
              <select value={datos.cancion} onChange={e => { cambiar({ cancion: e.target.value }); if (e.target.value) entro(); }}>
                <option value="">Ninguna</option>
                {canciones.map(c => <option key={c.id} value={c.id}>{c.titulo}{c.artista && `, ${c.artista}`}</option>)}
              </select>
            </label>
          )}

          {aviso && <p className="gal-aviso" role="alert">{aviso}</p>}
          <div className="lt-guardar">
            <button type="submit" className="gal-boton" disabled={ocupado || leyendo > 0 || grabando}>{ocupado ? (parte > 0 ? `Guardando ${Math.round(parte * 100)} %` : 'Guardando…') : 'Sellar la cápsula'}</button>
            {guardado && !ocupado && <p>Borrador guardado en este dispositivo{(fotos.length > 0 || voz) && ', sin las fotos ni la voz'}. <button type="button" onClick={descartar}>Descartar</button></p>}
          </div>
        </fieldset>
      </form>
      <button ref={cerrarRef} type="button" className="gal-cerrar" aria-label="Cerrar" onClick={alCerrar}>×</button>

      {ventana === 'fotos' && (
        <ElegirFotos elegidas={fotos.flatMap(f => (f.tipo === 'galeria' ? [f.elemento] : []))} caben={MAX_FOTOS - fotos.filter(f => f.tipo === 'nueva').length} alCerrar={() => setVentana('')}
          alElegir={elegidas => {
            const antes = fotos.length;
            const nuevas = [...fotos.filter(f => f.tipo === 'nueva' || elegidas.some(e => e.id === f.elemento.id)),
              ...elegidas.filter(e => !fotos.some(f => f.tipo === 'galeria' && f.elemento.id === e.id)).map((elemento): FotoElegida => ({ tipo: 'galeria', clave: elemento.id, elemento }))];
            setFotos(nuevas);
            setAviso('');
            setVentana('');
            if (nuevas.length > antes) entro();
          }} />
      )}
      {ventana === 'sellar' && (
        <Dialogo titulo="¿Sellar la cápsula?" alCerrar={() => setVentana('')}>
          <p>Guarda {adentro(lleva)}. {quienAbre}{abreEn ? `, desde el ${cuando(abreEn)}` : `, una sola vez, cuando ${datos.momento.trim()}`}.</p>
          <p className="cap-nota">Después de sellarla no se puede cambiar ni ver lo que lleva. Solo podrás eliminarla.</p>
          <div className="gal-botones">
            <button type="button" className="gal-boton" onClick={() => void sellar()}>Sellar</button>
            <button type="button" className="enlace-inicio" autoFocus onClick={() => setVentana('')}>Seguir preparándola</button>
          </div>
        </Dialogo>
      )}
    </section>
  );
}
