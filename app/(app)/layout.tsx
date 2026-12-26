import { ReactNode } from 'react';
import { BarraSuperior } from '@/components/layout/BarraSuperior';
import { CieloEspacial } from '@/modules/cielo/components/CieloEspacial';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <CieloEspacial />
      <div id="app">
        <BarraSuperior />
        <main id="main">
          {children}
        </main>
      </div>
    </>
  );
}
