'use client';

export default function GaleriaError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div id="page-galeria" className="page active">
      <div className="escenario galeria">
        <div className="gal-vacia">
          <p>No pudimos reunir tus recuerdos. Siguen guardados.</p>
          <button type="button" className="gal-boton" onClick={() => reset()}>Volver a intentar</button>
        </div>
      </div>
    </div>
  );
}
