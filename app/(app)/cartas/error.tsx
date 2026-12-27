'use client';

export default function CartasError({ unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return (
    <div id="page-cartas" className="page active">
      <div className="escenario galeria cartas">
        <div className="gal-vacia">
          <p>No pudimos traer las cartas. Siguen guardadas.</p>
          <button type="button" className="gal-boton" onClick={() => unstable_retry()}>Volver a intentar</button>
        </div>
      </div>
    </div>
  );
}
