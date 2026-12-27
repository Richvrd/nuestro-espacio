'use client';

export default function CapsulaError({ unstable_retry }: { error: Error & { digest?: string }; unstable_retry: () => void }) {
  return (
    <div id="page-capsulas" className="page active">
      <div className="escenario galeria cartas momentos capsulas">
        <div className="gal-vacia">
          <p>No pudimos traer sus cápsulas. Siguen guardadas.</p>
          <button type="button" className="gal-boton" onClick={() => unstable_retry()}>Volver a intentar</button>
        </div>
      </div>
    </div>
  );
}
