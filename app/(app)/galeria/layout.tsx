import type { ReactNode } from 'react';
import { CieloGaleria } from '@/modules/galeria/components/CieloGaleria';

export default function GaleriaLayout({ children }: { children: ReactNode }) {
  return <><CieloGaleria />{children}</>;
}
