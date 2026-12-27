import type { ReactNode } from 'react';
import { CieloMomentos } from '@/modules/timeline/components/CieloMomentos';

export default function LineaDeTiempoLayout({ children }: { children: ReactNode }) {
  return <><CieloMomentos />{children}</>;
}
