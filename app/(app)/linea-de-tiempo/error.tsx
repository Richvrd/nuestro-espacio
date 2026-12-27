'use client';

import { ModuloFallido } from '@/modules/tropiezo/components/ModuloFallido';

export default function LineaDeTiempoError({ error, unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return <ModuloFallido id="page-momentos" clases="cartas momentos" frase="No pudimos traer su historia. Sigue guardada." error={error} reintentar={unstable_retry} />;
}
