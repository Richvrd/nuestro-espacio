'use client';

import { useCounter } from '@/hooks/useCounter';

/** Años, meses y días con el mismo peso; debajo, la hora. */
export function Contador() {
  const t = useCounter();
  return (
    <div className="contador" role="timer" aria-label="Nuestro tiempo juntos">
      <div className="contador-fechas">
        <Unidad valor={t?.years} uno="año" varios="años" />
        <Unidad valor={t?.months} uno="mes" varios="meses" />
        <Unidad valor={t?.days} uno="día" varios="días" />
      </div>
      <div className="contador-hora">
        <Unidad valor={t?.hours} dos uno="hora" varios="horas" corto="h" />
        <Unidad valor={t?.minutes} dos uno="minuto" varios="minutos" corto="min" />
        <Unidad valor={t?.seconds} dos uno="segundo" varios="segundos" corto="s" />
      </div>
    </div>
  );
}

interface UnidadProps { valor?: number; uno: string; varios: string; corto?: string; dos?: boolean }

function Unidad({ valor, uno, varios, corto, dos }: UnidadProps) {
  const cifras = valor === undefined ? ['\u2013'] : [...String(valor).padStart(dos ? 2 : 1, '0')];
  const rotulo = valor === 1 ? uno : varios;
  return (
    <span className="unidad">
      <span className="cifras">
        {cifras.map((c, i) => <span className="cifra" key={cifras.length - i}><span key={c}>{c}</span></span>)}
      </span>{' '}
      <small>
        <span className={corto && 'rotulo-largo'}>{rotulo}</span>
        {corto && <span className="rotulo-corto" aria-hidden="true">{corto}</span>}
      </small>
    </span>
  );
}
