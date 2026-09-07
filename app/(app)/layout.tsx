import { ReactNode } from 'react';
import { Sidebar } from '@/components/layout/Sidebar';
import { BackgroundLayers } from '@/components/shared/BackgroundLayers';
import { SessionTimer } from '@/components/shared/SessionTimer';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <BackgroundLayers />
      <SessionTimer />
      <div id="app">
        <Sidebar />
        <main id="main">
          {children}
        </main>
      </div>
    </>
  );
}
