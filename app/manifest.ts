import type { MetadataRoute } from 'next';

/** Nombre e ícono al guardar el sitio en la pantalla del celular. Se abre en el navegador, como siempre. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Nuestro Espacio',
    short_name: 'Nuestro Espacio',
    lang: 'es',
    start_url: '/inicio',
    display: 'browser',
    background_color: '#0c0b10',
    theme_color: '#0c0b10',
    icons: [
      { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
