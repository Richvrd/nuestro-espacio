'use client';

export default function GaleriaError({ unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return (
    <div id="page-galeria" className="page active">
      <div className="escenario galeria">
        <div className="gal-vacia">
          <p>No pudimos reunir tus recuerdos. Siguen guardados.</p>
          <button type="button" className="gal-boton" onClick={() => unstable_retry()}>Volver a intentar</button>
        </div>
      </div>
    </div>
  );
}
