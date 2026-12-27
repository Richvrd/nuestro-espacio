import type { ReactNode } from 'react';
import { CieloCartas } from '@/modules/cartas/components/CieloCartas';

export default function CartasLayout({ children }: { children: ReactNode }) {
  return <><CieloCartas />{children}</>;
}
