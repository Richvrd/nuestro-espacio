import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';

/** Orden de llegada de cada línea dentro de una escena. */
export function orden(k: number) {
  return { '--k': k } as CSSProperties;
}

/** Título con su parte manuscrita. */
export function Titulo({ children, firma, salto }: { children: ReactNode; firma: string; salto?: boolean }) {
  return <h2 className="linea" style={orden(0)}>{children}{salto ? <br /> : ' '}<em>{firma}</em></h2>;
}

export function Enlace({ href, children, k = 6 }: { href: string; children: ReactNode; k?: number }) {
  return <p className="linea linea-enlace" style={orden(k)}><Link href={href} className="enlace-inicio">{children}</Link></p>;
}

interface FilaProps {
  k: number;
  principal: string;
  detalle: string;
  lateral?: string;
}

export function Fila({ k, principal, detalle, lateral }: FilaProps) {
  return (
    <li className="linea fila" style={orden(k)}>
      <span className="fila-principal">{principal}</span>
      {lateral && <span className="fila-lateral">{lateral}</span>}
      <span className="fila-detalle">{detalle}</span>
    </li>
  );
}

export function FilaCargando({ k }: { k: number }) {
  return <li className="linea fila fila-cargando" style={orden(k)} aria-hidden="true" />;
}
