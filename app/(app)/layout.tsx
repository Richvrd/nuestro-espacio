import { ReactNode } from 'react';
import { BarraSuperior } from '@/components/layout/BarraSuperior';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div id="app">
      <BarraSuperior />
      <main id="main">
        {children}
      </main>
    </div>
  );
}
