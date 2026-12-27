'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { reloj } from '../fechas';

const Pausa = () => <svg viewBox="0 0 20 20" aria-hidden="true"><path d="M6 4v12M14 4v12" /></svg>;
const Tocar = () => <svg viewBox="0 0 20 20" aria-hidden="true"><path className="lleno" d="M6 3.5v13l10.5-6.5z" /></svg>;

interface NotaProps {
  url: string;
  segundos: number;
  /** Avisa cuándo suena, para callar la canción mientras tanto. */
  alSonar?: (suena: boolean) => void;
}

/** Una nota de voz: se toca, se detiene y se adelanta. */
export function NotaDeVoz({ url, segundos, alSonar }: NotaProps) {
  const ref = useRef<HTMLAudioElement>(null);
  const [suena, setSuena] = useState(false);
  const [tiempo, setTiempo] = useState(0);
  const [fallo, setFallo] = useState(false);
  const avisar = (s: boolean) => { setSuena(s); alSonar?.(s); };
  return (
    <div className="cap-voz">
      <audio ref={ref} src={url} preload="metadata" onPlay={() => { setFallo(false); avisar(true); }} onPause={() => avisar(false)} onEnded={() => { avisar(false); setTiempo(0); }}
        onTimeUpdate={e => setTiempo(e.currentTarget.currentTime)} onError={() => setFallo(true)} />
      <button type="button" className="cap-tocar" aria-label={suena ? 'Detener la nota de voz' : 'Escuchar la nota de voz'}
        onClick={() => { const a = ref.current!; if (a.paused) a.play().catch(() => setFallo(true)); else a.pause(); }}>{suena ? <Pausa /> : <Tocar />}</button>
      <input type="range" min={0} max={Math.max(1, segundos)} step={0.1} value={Math.min(tiempo, segundos)} aria-label="Avance de la nota de voz" aria-valuetext={`${reloj(tiempo)} de ${reloj(segundos)}`}
        style={{ '--parte': tiempo / Math.max(1, segundos) } as CSSProperties} onChange={e => { const v = Number(e.target.value); ref.current!.currentTime = v; setTiempo(v); }} />
      <span>{fallo ? 'No se pudo escuchar' : reloj(suena || tiempo ? tiempo : segundos)}</span>
    </div>
  );
}

interface CancionProps {
  cancion: { titulo: string; artista: string; url: string };
  /** Segundos antes de empezar. */
  demora: number;
  /** Hay una nota de voz sonando. */
  callada: boolean;
}

/** La canción que acompaña a la cápsula: empieza sola y espera mientras suena la nota de voz. */
export function CancionDeFondo({ cancion, demora, callada }: CancionProps) {
  const ref = useRef<HTMLAudioElement>(null);
  /** Lo que quiere la persona, aunque una nota de voz la tenga en pausa. */
  const [quiere, setQuiere] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setQuiere(true), demora * 1000);
    return () => window.clearTimeout(id);
  }, [demora]);
  useEffect(() => {
    const a = ref.current!;
    // El navegador puede exigir un toque antes de permitir sonido: queda el botón.
    if (quiere && !callada) a.play().catch(() => setQuiere(false));
    else a.pause();
  }, [quiere, callada]);
  return (
    <div className="cap-cancion">
      <audio ref={ref} src={cancion.url} preload="auto" onEnded={() => setQuiere(false)} onError={() => setQuiere(false)} />
      <button type="button" className="cap-tocar" aria-label={quiere ? 'Detener la canción' : 'Escuchar la canción'} onClick={() => setQuiere(q => !q)}>{quiere ? <Pausa /> : <Tocar />}</button>
      <p><strong>{cancion.titulo}</strong>{cancion.artista && <span>{cancion.artista}</span>}</p>
    </div>
  );
}
