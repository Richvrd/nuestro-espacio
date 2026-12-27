import type { ReactNode } from 'react';
import { CieloCapsulas } from '@/modules/capsula/components/CieloCapsulas';

export default function CapsulaLayout({ children }: { children: ReactNode }) {
  return <><CieloCapsulas />{children}</>;
}
