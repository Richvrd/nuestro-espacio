'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { viaje } from '@/modules/cielo/despegue';
import { loginAction } from './actions';

function EyeIcon({ open }: { open: boolean }) {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {open ? (
        <>
          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
          <circle cx="12" cy="12" r="3" />
        </>
      ) : (
        <>
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
          <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
          <line x1="1" y1="1" x2="23" y2="23" />
        </>
      )}
    </svg>
  );
}

/** Inicio de sesión: el cielo visto desde la Tierra. Al entrar, se despega hacia los dos planetas de Inicio. */
export function LoginForm() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [viajando, setViajando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verClave, setVerClave] = useState(false);
  const claveRef = useRef<HTMLInputElement>(null);

  // Esta página se va cuando Inicio ya está listo: ahí termina el viaje.
  useEffect(() => () => { viaje.activo = false; }, []);

  // El formulario vuelve a estar disponible recién después de dibujarse.
  useEffect(() => {
    if (error && !viajando) claveRef.current?.focus();
  }, [error, viajando]);

  function regresar(mensaje: string) {
    viaje.activo = false;
    setError(mensaje);
    setViajando(false);
  }

  async function entrar(e: FormEvent) {
    e.preventDefault();
    if (viajando) return;
    setError(null);
    setViajando(true);
    viaje.activo = true;
    try {
      const mensaje = await loginAction(email, password);
      if (mensaje) regresar(mensaje);
    } catch (err) {
      const digest = (err as { digest?: unknown } | null)?.digest;
      if (typeof digest === 'string' && digest.startsWith('NEXT_REDIRECT')) return;
      regresar('Algo salió mal, intenta de nuevo');
    }
  }

  return (
    <main className={`acceso${viajando ? ' viajando' : ''}`}>
      <div className="acceso-panel" inert={viajando}>
        <header>
          <h1>Nuestro <span>Espacio</span></h1>
          <p className="acceso-lema">Un lugar entre las estrellas, solo para dos.</p>
        </header>
        <form onSubmit={entrar}>
          <div>
            <label htmlFor="acceso-correo">Correo</label>
            <input id="acceso-correo" type="email" name="email" autoComplete="email" required
              value={email} onChange={e => setEmail(e.target.value)} />
          </div>
          <div className="acceso-clave">
            <label htmlFor="acceso-clave">Contraseña</label>
            <input id="acceso-clave" ref={claveRef} type={verClave ? 'text' : 'password'} name="password" autoComplete="current-password" required
              aria-invalid={!!error} aria-describedby={error ? 'acceso-error' : undefined}
              value={password} onChange={e => setPassword(e.target.value)} />
            <button type="button" className="acceso-ver" onClick={() => setVerClave(v => !v)}
              aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}>
              <EyeIcon open={verClave} />
            </button>
          </div>
          {error && <p id="acceso-error" className="acceso-error" role="alert">{error}</p>}
          <button type="submit" className="gal-boton">Entrar</button>
        </form>
      </div>
      <p className="acceso-mensaje" role="status">{viajando && 'Viajando a nuestro espacio…'}</p>
    </main>
  );
}
