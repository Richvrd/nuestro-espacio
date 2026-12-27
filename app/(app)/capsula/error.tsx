'use client';

import { ModuloFallido } from '@/modules/tropiezo/components/ModuloFallido';

export default function CapsulaError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return <ModuloFallido id="page-capsulas" clases="cartas momentos capsulas" frase="No pudimos traer sus cápsulas. Siguen guardadas." error={error} reintentar={unstable_retry} />;
}
