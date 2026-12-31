'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Tropiezo } from '@/modules/tropiezo/components/Tropiezo';

export default function PaginaDeError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  const ruta = usePathname();
  return (
    <Tropiezo error={error} reintentar={unstable_retry}
      volver={ruta !== '/inicio' && <Link href="/inicio" className="enlace-inicio">Volver a Inicio</Link>} />
  );
}
