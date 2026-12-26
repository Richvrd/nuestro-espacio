import { type ReactNode, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface MensajeProps {
  texto: string;
  /** Encabezado del mensaje completo. Sin él no se ofrece leerlo aparte. */
  titulo?: string;
  alAbrir?: () => void;
  alCerrar?: () => void;
  children?: ReactNode;
}

/** Un mensaje de Señal. Si no cabe entero, se corta y se puede leer completo aparte. */
export function Mensaje({ texto, titulo, alAbrir, alCerrar, children }: MensajeProps) {
  const [cortado, setCortado] = useState(false);
  const citaRef = useRef<HTMLQuoteElement>(null);
  const dialogoRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const cita = citaRef.current;
    if (!cita) return;
    const observador = new ResizeObserver(() => setCortado(cita.scrollHeight > cita.clientHeight + 4));
    observador.observe(cita);
    return () => observador.disconnect();
  }, []);

  function abrir() {
    dialogoRef.current?.showModal();
    alAbrir?.();
  }

  return (
    <>
      {/* Los mensajes largos se escriben más pequeños para que quepan. */}
      <blockquote ref={citaRef} className={texto.length > 200 ? 'largo extenso' : texto.length > 80 ? 'largo' : undefined}>{texto}</blockquote>
      <div className="senal-acciones">
        {cortado && titulo && <button type="button" className="enlace-inicio" onClick={abrir}>Leer completo</button>}
        {children}
      </div>
      {titulo && createPortal(
        <dialog ref={dialogoRef} className="lectura" aria-label={titulo} onClose={alCerrar}
          onClick={e => { if (e.target === e.currentTarget) dialogoRef.current?.close(); }}>
          <div className="lectura-caja">
            <h3>{titulo}</h3>
            <p className="lectura-texto" tabIndex={0}>{texto}</p>
            <button type="button" className="enlace-inicio" onClick={() => dialogoRef.current?.close()}>Cerrar</button>
          </div>
        </dialog>,
        document.body,
      )}
    </>
  );
}
