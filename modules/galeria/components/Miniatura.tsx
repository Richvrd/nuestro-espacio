import Image from 'next/image';

const ORIGEN_FOTOS = process.env.NEXT_PUBLIC_SUPABASE_URL;

interface MiniaturaProps {
  src: string;
  alt: string;
  /** Ancho en pantalla, en formato del atributo sizes. */
  sizes: string;
  className?: string;
}

/** Foto reducida al tamaño en que se muestra y cargada al acercarse a ella. */
export function Miniatura({ src, alt, sizes, className }: MiniaturaProps) {
  // next/image solo acepta el dominio configurado; otras direcciones van sin optimizar.
  if (!ORIGEN_FOTOS || !src.startsWith(`${ORIGEN_FOTOS}/`)) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={className} loading="lazy" decoding="async" />;
  }
  return <Image src={src} alt={alt} className={className} width={640} height={640} sizes={sizes} />;
}
