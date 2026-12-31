import Link from 'next/link';
import { Separados } from '@/modules/tropiezo/components/Tropiezo';

export default function NoExiste() {
  return (
    <Separados>
      <h1>Aquí solo hay <em>estrellas</em></h1>
      <p>La página que buscas no existe o cambió de lugar.</p>
      <div className="tropiezo-acciones">
        <Link href="/inicio" className="gal-boton">Volver a Inicio</Link>
      </div>
    </Separados>
  );
}
