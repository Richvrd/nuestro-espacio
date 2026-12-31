'use client';

import { musica } from '@/components/layout/musica';
import { borrar, subir } from '@/modules/aniversario/datos';
import { type Aniversario, MAX_VIDEO } from '@/modules/aniversario/types';
import { reloj } from '@/modules/capsula/fechas';
import { tamaño } from '../datos';
import type { Cambiar, CambiarYa } from '../useAniversario';
import { useSubida } from '../useSubida';
import { Avance, BotonArchivo, Caja, useDireccion } from './Piezas';

/** Comprueba que este navegador puede mostrarlo y dice cuánto dura. */
function leerVideo(archivo: File): Promise<number> {
  return new Promise((listo, falla) => {
    const video = document.createElement('video');
    const url = URL.createObjectURL(archivo);
    const fin = (f: () => void) => { URL.revokeObjectURL(url); f(); };
    video.preload = 'metadata';
    video.onloadedmetadata = () => fin(() => (video.videoWidth && Number.isFinite(video.duration) ? listo(video.duration) : falla(new Error('Sin imagen'))));
    video.onerror = () => fin(() => falla(new Error('No se puede leer')));
    video.src = url;
  });
}

export function VideoFinal({ a, cambiarYa }: { a: Aniversario; cambiarYa: CambiarYa }) {
  const { avance, aviso, setAviso, correr, cancelar } = useSubida();
  const { url, fallo } = useDireccion(a.video);
  const elegir = (archivo: File) => {
    if (archivo.size > MAX_VIDEO) { setAviso(`Pesa ${tamaño(archivo.size)} y el máximo es 50 MB. Redúcelo antes de subirlo.`); return; }
    void correr(async (senal, avanzar) => {
      const segundos = await leerVideo(archivo);
      const antes = a.video;
      const extension = archivo.name.match(/\.(\w{2,5})$/)?.[1].toLowerCase() ?? 'mp4';
      const nuevo = await subir(a.numero, archivo, extension, archivo.type.startsWith('video/') ? archivo.type : 'video/mp4', senal, avanzar);
      if (await cambiarYa({ video: nuevo, video_segundos: segundos })) await borrar(antes);
    }, 'No se pudo usar ese video. Prueba con un MP4.');
  };
  return (
    <Caja titulo="Video final" nota={a.video_segundos ? reloj(a.video_segundos) : 'Opcional'}>
      {avance !== null ? <Avance parte={avance} texto="Subiendo el video…" alCancelar={cancelar} /> : (
        <>
          {!a.video ? <p>Se ve después de «Feliz aniversario». Sin video, el evento termina ahí.</p>
            : url ? <video className="pan-video" src={url} controls playsInline preload="metadata" onPlay={() => musica.callar()} onPause={() => musica.volver()} />
              : <p role={fallo ? 'alert' : 'status'}>{fallo ? 'No se pudo traer el video.' : 'Trayendo el video…'}</p>}
          <div className="pan-fila">
            <BotonArchivo acepta="video/*" alElegir={elegir}>{a.video ? 'Cambiar' : 'Elegir video'}</BotonArchivo>
            {a.video && <button type="button" className="pan-enlace" onClick={async () => { const antes = a.video; if (await cambiarYa({ video: null, video_segundos: null })) await borrar(antes); }}>Quitar</button>}
          </div>
          <p className="pan-nota">Hasta 50 MB. Lo ideal es un MP4 de 1 a 3 minutos.</p>
        </>
      )}
      {aviso && <p className="pan-aviso" role="alert">{aviso}</p>}
    </Caja>
  );
}

export function Sonido({ a, cambiar }: { a: Aniversario; cambiar: Cambiar }) {
  return (
    <Caja titulo="Sonido">
      {([['volumen_cancion', 'Canción'], ['volumen_efectos', 'Efectos']] as const).map(([clave, nombre]) => (
        <label key={clave} className="pan-volumen"><span>{nombre} <i>{a[clave]} %</i></span>
          <input type="range" min={0} max={100} step={5} value={a[clave]} onChange={e => cambiar({ [clave]: Number(e.target.value) })} /></label>
      ))}
      <p className="pan-nota">Los valores iniciales sirven para casi todas las canciones. Se podrán comprobar en el ensayo.</p>
    </Caja>
  );
}
