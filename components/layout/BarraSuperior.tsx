'use client';

import { type CSSProperties, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AudioPlayer } from './AudioPlayer';
import { createClient } from '@/lib/supabase/client';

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

  async function salir() {
    setAbierto(false);
    await createClient().auth.signOut();
    router.push('/login');
  }

  const enlaces = PAGINAS.map(({ href, nombre }, i) => {
    const activa = ruta === href || ruta.startsWith(`${href}/`);
    return (
      <Link key={href} href={href} className={`barra-enlace${activa ? ' activa' : ''}`} aria-current={activa ? 'page' : undefined}
        style={{ '--n': i } as CSSProperties} onClick={() => setAbierto(false)}>
        <span className="barra-orbita" aria-hidden="true" />
        {/* El nombre rueda al pasar el cursor */}
        <span className="barra-nombre" data-nombre={nombre}><span>{nombre}</span></span>
      </Link>
    );
  });

  return (
    <header className={`barra${ruta === '/inicio' ? ' barra-inicio' : ''}${abierto ? ' abierta' : ''}`}>
      <Link href="/inicio" className="barra-marca" onClick={() => setAbierto(false)}>
        <span className="binaria" aria-hidden="true"><i /><i /></span>
        Nuestro Espacio
      </Link>

      <nav className="barra-paginas" aria-label="Páginas">{enlaces}</nav>

      <div className="barra-acciones">
        <AudioPlayer />
        <button type="button" className="barra-salir" onClick={salir}>Salir</button>
        <button type="button" className="barra-menu" ref={botonRef} aria-expanded={abierto} aria-controls="menu-paginas"
          aria-label={abierto ? 'Cerrar el menú' : 'Abrir el menú'} onClick={() => setAbierto(a => !a)}>
          <i /><i />
        </button>
      </div>

      <div id="menu-paginas" className="menu-paginas" ref={menuRef} inert={!abierto}>
        <nav aria-label="Páginas">{enlaces}</nav>
        <button type="button" onClick={salir}>Volver a la Tierra (salir)</button>
      </div>
    </header>
  );
}
