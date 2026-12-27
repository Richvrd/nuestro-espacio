'use client';

export default function PeliculasError({ unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return (
    <div id="page-cine" className="page active">
      <div className="escenario galeria cartas momentos cine">
        <div className="gal-vacia">
          <p>No pudimos traer sus películas. Siguen guardadas.</p>
          <button type="button" className="gal-boton" onClick={() => unstable_retry()}>Volver a intentar</button>
        </div>
      </div>
    </div>
  );
}
