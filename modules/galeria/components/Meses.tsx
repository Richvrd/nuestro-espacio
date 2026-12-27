'use client';

import { useEffect, useRef } from 'react';
import { Luna } from '@/modules/inicio/components/Luna';
import { anio, mesCorto, nombreMes } from '../fechas';
import type { Mes } from '../types';

/** Una luna por mes: llena la que se mira, y menguante según se alejan. */
export function Meses({ meses, activo, alElegir }: { meses: Mes[]; activo: number; alElegir: (i: number) => void }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = ref.current, luna = nav?.querySelector<HTMLElement>('[aria-current]');
    if (!nav || !luna) return;
    // scrollIntoView podría mover también la página.
    nav.scrollTo({
      top: luna.offsetTop - (nav.clientHeight - luna.offsetHeight) / 2,
      left: luna.offsetLeft - (nav.clientWidth - luna.offsetWidth) / 2,
      behavior: 'smooth',
    });
  }, [activo, meses]);

  return (
    <nav ref={ref} className="gal-meses" aria-label="Meses" data-libre>
      {meses.map((m, i) => {
        const total = m.fotos + m.albumes;
        const nuevoAnio = i === 0 || anio(meses[i - 1].mes) !== anio(m.mes);
        return (
          <div key={m.mes} className="gal-mes">
            {nuevoAnio && <small>{anio(m.mes)}</small>}
            <button type="button" aria-current={i === activo ? 'date' : undefined} className={i === activo ? 'activa' : ''}
              aria-label={`${nombreMes(m.mes)} de ${anio(m.mes)}, ${total}`} onClick={() => alElegir(i)}>
              <span className="gal-mes-largo">{nombreMes(m.mes)}<i>{total}</i></span>
              <Luna fase={Math.min(0.94, 0.5 + Math.abs(i - activo) * 0.09)} />
              <span className="gal-mes-corto">{mesCorto(m.mes)}</span>
            </button>
          </div>
        );
      })}
    </nav>
  );
}
