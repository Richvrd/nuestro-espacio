'use client';

import { useCallback, useEffect, useState } from 'react';
import { useToast } from '@/hooks/useToast';
import { Dialogo } from '@/modules/galeria/components/Dialogo';
import { hoy } from '@/modules/galeria/fechas';
import { type ResumenPanel, type SinUso, borrarSinUso, crearCopia, limpiarVisitas, tamaño, traerResumen, traerSinUso } from '../datos';
import { Caja } from './Piezas';

const NOMBRES: Record<string, string> = { photos: 'Fotos', canciones: 'Canciones', capsulas: 'Cápsulas', aniversarios: 'Aniversarios' };
const COPIA = 'panel-ultima-copia';
const archivos = (n: number) => `${n} ${n === 1 ? 'archivo' : 'archivos'}`;

export function Mantenimiento() {
  const toast = useToast();
  const [panel, setPanel] = useState<ResumenPanel | null>(null);
  const [sinUso, setSinUso] = useState<SinUso[] | null>(null);
  const [fallo, setFallo] = useState(false);
  const [pregunta, setPregunta] = useState<'' | 'archivos' | 'visitas'>('');
  const [ocupado, setOcupado] = useState('');
  const [copia, setCopia] = useState('');

  const traer = useCallback(() => Promise.all([traerResumen(), traerSinUso()]).then(([r, s]) => { setPanel(r); setSinUso(s); }, () => setFallo(true)), []);
  useEffect(() => { void traer().then(() => { try { setCopia(localStorage.getItem(COPIA) ?? ''); } catch {} }); }, [traer]);

  async function hacer(nombre: string, tarea: () => Promise<string>, siFalla: string) {
    setOcupado(nombre);
    try { toast.success(await tarea()); } catch (e) { console.error(e); toast.error(siFalla); }
    setOcupado('');
    setPregunta('');
  }
  const borrar = () => hacer('archivos', async () => {
    const n = await borrarSinUso(sinUso!);
    await traer();
    return n === 1 ? 'Se borró 1 archivo' : `Se borraron ${n} archivos`;
  }, 'No se pudieron borrar todos los archivos.');
  const limpiar = () => hacer('visitas', async () => {
    const n = await limpiarVisitas();
    await traer();
    return n === 1 ? 'Se borró 1 visita' : `Se borraron ${n.toLocaleString('es-CL')} visitas`;
  }, 'No se pudo limpiar el registro.');
  const descargar = () => hacer('copia', async () => {
    const url = URL.createObjectURL(await crearCopia());
    const enlace = document.createElement('a');
    enlace.href = url;
    enlace.download = `nuestro-espacio-${hoy()}.json`;
    enlace.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    try { localStorage.setItem(COPIA, hoy()); } catch {}
    setCopia(hoy());
    return 'Copia descargada';
  }, 'No se pudo crear la copia.');

  if (fallo && !panel) return <div className="pan-espera"><p role="alert">No se pudo traer esta parte.</p><button type="button" className="pan-boton" onClick={() => { setFallo(false); void traer(); }}>Volver a intentar</button></div>;
  if (!panel || !sinUso) return <p className="pan-espera" role="status">Revisando la página…</p>;
  const peso = sinUso.reduce((s, a) => s + a.bytes, 0);
  const grupos = [...new Set(sinUso.map(a => a.deposito))].map(d => `${NOMBRES[d] ?? d}: ${archivos(sinUso.filter(a => a.deposito === d).length)}`);

  return (
    <>
      <header className="pan-cabeza"><div><h1>Mantenimiento</h1><p>Lo que conviene revisar de vez en cuando</p></div></header>
      <div className="pan-cajas dos">
        <Caja titulo="Archivos sin uso" nota={sinUso.length ? tamaño(peso) : undefined}>
          {sinUso.length ? <><p>{grupos.join('. ')}.</p><p className="pan-nota">Ya no pertenecen a ninguna foto, canción, cápsula ni aniversario.</p>
            <div className="pan-fila"><button type="button" className="pan-boton" onClick={() => setPregunta('archivos')}>Borrarlos</button></div></>
            : <p>No hay ninguno. Todo lo guardado está en uso.</p>}
        </Caja>
        <Caja titulo="Copia de seguridad" nota={copia && `Última: ${copia.split('-').reverse().join('/')}`}>
          <p>Descarga en un archivo las cartas, momentos, películas y demás textos de la página.</p>
          <p className="pan-nota">No incluye las fotos, los sonidos ni lo que hay dentro de las cápsulas selladas. Guárdalo en un lugar seguro: se puede leer sin contraseña.</p>
          <div className="pan-fila"><button type="button" className="pan-boton" disabled={!!ocupado} onClick={() => void descargar()}>{ocupado === 'copia' ? 'Preparando…' : 'Descargar'}</button></div>
        </Caja>
        <Caja titulo="Registro de visitas" nota={panel.visitas ? panel.visitas.toLocaleString('es-CL') : undefined}>
          {panel.visitas ? <><p>Son aperturas de la pantalla de inicio de sesión de hace más de 30 días. Ya no sirven.</p>
            <div className="pan-fila"><button type="button" className="pan-boton" onClick={() => setPregunta('visitas')}>Borrarlas</button></div></>
            : <p>Está al día: no hay visitas de hace más de 30 días.</p>}
        </Caja>
        <Caja titulo="Intentos fallidos de entrar" nota="Últimos 30 días">
          <p className="pan-grande">{panel.fallidos}</p>
          <p className="pan-nota">{panel.fallidos > 20 ? 'Son bastantes. Puede ser alguien probando contraseñas: conviene cambiar la tuya.' : 'Unos pocos son normales: contraseñas mal escritas.'}</p>
        </Caja>
      </div>
      {pregunta && (
        <Dialogo titulo={pregunta === 'archivos' ? `¿Borrar ${archivos(sinUso.length)}?` : `¿Borrar ${panel.visitas.toLocaleString('es-CL')} visitas?`} alCerrar={() => { if (!ocupado) setPregunta(''); }}>
          <p>{pregunta === 'archivos' ? 'No se pueden recuperar.' : 'Los intentos de entrar se conservan. Las visitas borradas no se pueden recuperar.'}</p>
          <div className="gal-botones">
            <button type="button" className="gal-boton" disabled={!!ocupado} onClick={() => void (pregunta === 'archivos' ? borrar() : limpiar())}>{ocupado ? 'Borrando…' : 'Borrar'}</button>
            <button type="button" className="enlace-inicio" disabled={!!ocupado} onClick={() => setPregunta('')}>Cancelar</button>
          </div>
        </Dialogo>
      )}
    </>
  );
}
