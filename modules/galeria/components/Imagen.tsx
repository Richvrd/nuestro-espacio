'use client';

import { type CSSProperties, useState } from 'react';

interface ImagenProps {
  src: string;
  /** Los colores de la foto, que se ven mientras llega. */
  muestra?: string | null;
  alt: string;
  className?: string;
  style?: CSSProperties;
}

/** La foto aparece enfocándose sobre sus propios colores. Las que ya estaban en el equipo se ven enseguida. */
export function Imagen({ src, muestra, alt, className = '', style }: ImagenProps) {
  const [lista, setLista] = useState('');
  return (
    <span className={`gal-imagen ${className}`} style={{ ...style, ...(muestra ? { backgroundImage: `url("${muestra}")` } : {}) }}>
      {/* Las miniaturas ya vienen reducidas: no pasan por el servidor de imágenes, que tiene un límite mensual. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} decoding="async" draggable={false} className={lista === src ? 'lista' : ''}
        ref={el => { if (el?.complete && el.naturalWidth) setLista(src); }} onLoad={() => setLista(src)} />
    </span>
  );
}
