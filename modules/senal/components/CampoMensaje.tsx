import { useState } from 'react';
import { LARGO } from '../mensajes';

/** Campo del mensaje propio, con los caracteres usados y el máximo siempre a la vista. */
export function CampoMensaje({ inicial }: { inicial: string }) {
  const [usados, setUsados] = useState(inicial.length);
  const lleno = usados >= LARGO;
  // El límite va arriba del campo: abajo lo taparía el teclado del celular.
  return (
    <>
      <p id="escribir-limite" className={`escribir-limite${lleno ? ' lleno' : ''}`}>
        <span>{lleno ? 'Llegaste al máximo' : `Máximo ${LARGO} caracteres`}</span>
        <span>{usados} / {LARGO}</span>
      </p>
      <textarea name="mensaje" rows={7} maxLength={LARGO} required autoFocus defaultValue={inicial}
        onChange={e => setUsados(e.target.value.length)}
        aria-labelledby="escribir-titulo" aria-describedby="escribir-limite" />
      <p className="solo-lector" role="status">{lleno ? `Llegaste al máximo de ${LARGO} caracteres` : ''}</p>
    </>
  );
}
