import { ReactNode } from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { CieloEspacial } from '@/modules/cielo/components/CieloEspacial';
import { ShootingStars } from '@/components/shared/ShootingStars';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <CieloEspacial />
      <ShootingStars />
      <div id="app">
        <Sidebar />
        <main id="main">
          {children}
        </main>
      </div>
    </>
  );
}
