import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';

/** Orden de llegada de cada línea dentro de una escena. */
export function orden(k: number) {
  return { '--k': k } as CSSProperties;
}

interface EscenaProps {
  titulo: string;
  texto: string;
  enlace: { href: string; texto: string };
  children: ReactNode;
}

/** Título, texto, contenido y enlace, con entrada escalonada. */
export function Escena({ titulo, texto, enlace, children }: EscenaProps) {
  return (
    <div className="escena-texto">
      <h2 className="linea" style={orden(0)}>{titulo}</h2>
      <p className="linea entradilla" style={orden(1)}>{texto}</p>
      <div className="escena-cuerpo">{children}</div>
      <p className="linea" style={orden(6)}>
        <Link href={enlace.href} className="enlace-estrella">{enlace.texto}</Link>
      </p>
    </div>
  );
}

interface FilaProps {
  k: number;
  principal: string;
  detalle: string;
  lateral: string;
}

export function Fila({ k, principal, detalle, lateral }: FilaProps) {
  return (
    <li className="linea fila" style={orden(k)}>
      <span className="fila-principal">{principal}</span>
      <span className="fila-lateral">{lateral}</span>
      <span className="fila-detalle">{detalle}</span>
    </li>
  );
}

export function FilaCargando({ k }: { k: number }) {
  return <li className="linea fila fila-cargando" style={orden(k)} aria-hidden="true" />;
}
