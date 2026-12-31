'use client';

import { ModuloFallido } from '@/modules/tropiezo/components/ModuloFallido';

export default function CartasError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return <ModuloFallido id="page-cartas" clases="cartas" frase="No pudimos traer las cartas. Siguen guardadas." error={error} reintentar={unstable_retry} />;
}
