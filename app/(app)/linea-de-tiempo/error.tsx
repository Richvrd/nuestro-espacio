'use client';

export default function LineaDeTiempoError({ unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return (
    <div id="page-momentos" className="page active">
      <div className="escenario galeria cartas momentos">
        <div className="gal-vacia">
          <p>No pudimos traer su historia. Sigue guardada.</p>
          <button type="button" className="gal-boton" onClick={() => unstable_retry()}>Volver a intentar</button>
        </div>
      </div>
    </div>
  );
}
