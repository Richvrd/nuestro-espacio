'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { COUPLE, USER_EMAIL_MAP } from '@/lib/constants';
import { createClient } from '@/lib/supabase/client';
import { Reproductor } from '@/modules/musica/components/Reproductor';
import { olvidarEnlaces } from '@/modules/musica/datos';

const PAGINAS = [
  { href: '/inicio', nombre: 'Inicio' },
  { href: '/galeria', nombre: 'Galería' },
  { href: '/cartas', nombre: 'Cartas' },
  { href: '/linea-de-tiempo', nombre: 'Línea de tiempo' },
  { href: '/capsula', nombre: 'Cápsulas' },
  { href: '/peliculas', nombre: 'Películas' },
];

export function BarraSuperior() {
  const ruta = usePathname();
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [conPanel, setConPanel] = useState(false);
  const botonRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!abierto) return;
    menuRef.current?.querySelector('a')?.focus();
    const alTeclear = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAbierto(false);
      botonRef.current?.focus();
    };
    document.addEventListener('keydown', alTeclear);
    return () => document.removeEventListener('keydown', alTeclear);
  }, [abierto]);

  // Solo muestra el enlace. Quién puede entrar lo deciden app/(app)/panel/page.tsx y la base de datos.
  useEffect(() => {
    let vigente = true;
    void createClient().auth.getSession().then(({ data: { session } }) => {
      if (vigente) setConPanel(USER_EMAIL_MAP[session?.user.email ?? ''] === COUPLE.name2);
    });
    return () => { vigente = false; };
  }, []);

  async function salir() {
    setAbierto(false);
    olvidarEnlaces();
    await createClient().auth.signOut();
    router.push('/login');
  }

  const enlaces = PAGINAS.map(({ href, nombre }, i) => {
    const activa = ruta === href || ruta.startsWith(`${href}/`);
    return (
      <Link key={href} href={href} className={`barra-enlace${activa ? ' activa' : ''}`} aria-current={activa ? 'page' : undefined}
        style={{ '--n': i } as CSSProperties} onClick={() => setAbierto(false)}>
        {nombre}
        <svg className="barra-trazo" viewBox="0 0 60 9" preserveAspectRatio="none" aria-hidden="true">
          <path d="M1 6C18 0 26 2 30 5c4 3 12 5 29-1" pathLength={1} />
        </svg>
      </Link>
    );
  });

  return (
    <header className={`barra${abierto ? ' abierta' : ''}`}>
      <Link href="/inicio" className="barra-marca" onClick={() => setAbierto(false)}>
        Nuestro Espacio
      </Link>

      <nav className="barra-paginas" aria-label="Páginas">{enlaces}</nav>

      <div className="barra-acciones">
        <Reproductor />
        {conPanel && <Link href="/panel" className="barra-salir" aria-current={ruta === '/panel' ? 'page' : undefined}>Panel</Link>}
        <button type="button" className="barra-salir" onClick={salir}>Volver a la Tierra</button>
        <button type="button" className="barra-menu" ref={botonRef} aria-expanded={abierto} aria-controls="menu-paginas"
          aria-label={abierto ? 'Cerrar el menú' : 'Abrir el menú'} onClick={() => setAbierto(a => !a)}>
          <i /><i />
        </button>
      </div>

      <div id="menu-paginas" className="menu-paginas" ref={menuRef} inert={!abierto}>
        <nav aria-label="Páginas">{enlaces}</nav>
        {conPanel && <Link href="/panel" className="menu-panel" onClick={() => setAbierto(false)}>Panel privado</Link>}
        <button type="button" onClick={salir}>Volver a la Tierra</button>
      </div>
    </header>
  );
}
