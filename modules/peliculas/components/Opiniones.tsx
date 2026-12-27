'use client';

import { type CSSProperties, useState } from 'react';
import { COUPLE } from '@/lib/constants';
import { afinidad, fraseAfinidad, notaDe, opinionesDe, otraPersona } from '../estado';
import { LARGO_COMENTARIO, NOTAS, type Nota, type Opinion, type Persona, type Titulo } from '../types';
import { InsigniaNota } from './InsigniaNota';

interface OpinionesProps {
  titulo: Titulo;
  opiniones: Opinion[];
  yo: Persona;
  /** Devuelve si se pudo guardar. */
  alOpinar: (nota: Nota, comentario: string) => Promise<boolean>;
}

const claveDe = (id: string, yo: string) => `cine-opinion:${yo}:${id}`;
function leerBorrador(clave: string): { nota: Nota | null; comentario: string } | null {
  try { return JSON.parse(localStorage.getItem(clave) ?? 'null'); } catch { return null; }
}
function guardarBorrador(clave: string, valor: object | null) {
  try { if (valor) localStorage.setItem(clave, JSON.stringify(valor)); else localStorage.removeItem(clave); } catch {}
}

/** La nota de cada quien. La de la otra persona no llega hasta que están las dos. */
export function Opiniones({ titulo, opiniones, yo, alOpinar }: OpinionesProps) {
  const suyas = opinionesDe(titulo, opiniones);
  const mia = suyas.find(o => o.de === yo.id), otraNota = suyas.find(o => o.de !== yo.id);
  const otra = otraPersona(yo.nombre), otraLista = titulo.opinaron.some(q => q !== yo.id);
  const clave = claveDe(titulo.id, yo.id);
  const [borrador] = useState(() => (mia ? null : leerBorrador(clave)));
  const [nota, setNota] = useState<Nota | null>(borrador?.nota ?? null);
  const [comentario, setComentario] = useState(borrador?.comentario ?? '');
  const [editando, setEditando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  /** Se acaban de juntar las dos: se dan vuelta como cartas. */
  const [revela, setRevela] = useState(false);

  function cambiar(n: Nota | null, c: string) {
    setNota(n);
    setComentario(c);
    if (!mia) guardarBorrador(clave, n || c ? { nota: n, comentario: c } : null);
  }
  async function guardar() {
    if (!nota) return;
    setOcupado(true);
    if (await alOpinar(nota, comentario)) {
      guardarBorrador(clave, null);
      setEditando(false);
      if (!mia && otraLista) setRevela(true);
    }
    setOcupado(false);
  }

  if (!mia || editando) {
    return (
      <div className="cin-opinar gal-formulario">
        <h3>{editando ? 'Tu nota' : '¿Qué te pareció?'}</h3>
        {!editando && <p>{otraLista ? `${otra} ya dejó la suya. Se verán juntas cuando guardes la tuya.` : `${otra} no la verá hasta que también deje la suya.`}</p>}
        <div className="cin-escala" role="radiogroup" aria-label="Nota">
          {NOTAS.map(({ valor, dice, color }) => (
            <button key={valor} type="button" role="radio" aria-checked={nota === valor} aria-label={`${valor}: ${dice}`} disabled={ocupado} style={{ '--tono': color } as CSSProperties} onClick={() => cambiar(valor, comentario)}>{valor}</button>
          ))}
        </div>
        <p className="cin-dice">{nota ? notaDe(nota).dice : 'Elige una nota'}</p>
        <label>Comentario, si quieres
          <textarea rows={3} value={comentario} maxLength={LARGO_COMENTARIO} disabled={ocupado} onChange={e => cambiar(nota, e.target.value)} />
        </label>
        <div className="gal-botones">
          <button type="button" className="gal-boton" disabled={!nota || ocupado} onClick={() => void guardar()}>{ocupado ? 'Guardando…' : 'Guardar mi nota'}</button>
          {editando && <button type="button" className="gal-todas" disabled={ocupado} onClick={() => setEditando(false)}>Cancelar</button>}
        </div>
      </div>
    );
  }

  const tarjeta = (o: Opinion | undefined, nombre: string, propia: boolean) => (
    <div className={`cin-opinion ${nombre === COUPLE.name1 ? 'de-rosa' : 'de-oro'}${o ? '' : ' guardada'}`}>
      <h4>{nombre}</h4>
      {o ? <><p className="cin-opinion-nota"><InsigniaNota nota={o.nota} />{notaDe(o.nota).dice}</p>{o.comentario && <p className="cin-comentario">{o.comentario}</p>}</>
        : <p>Todavía no deja su nota. Cuando lo haga, se verán las dos.</p>}
      {propia && <button type="button" className="gal-todas" onClick={() => { cambiar(o!.nota, o!.comentario); setEditando(true); }}>Cambiar</button>}
    </div>
  );
  const parte = otraNota ? afinidad(mia.nota, otraNota.nota) : null;
  const izquierda = yo.nombre === COUPLE.name1;
  return (
    <div className={`cin-opiniones${revela ? ' revela' : ''}`}>
      {parte !== null && (
        <div className="cin-afinidad" style={{ '--parte': parte / 100 } as CSSProperties} role="status">
          <strong>{parte} %</strong><span>{fraseAfinidad(parte)}</span><i aria-hidden="true" />
        </div>
      )}
      <div className="cin-pareja">
        {izquierda ? tarjeta(mia, yo.nombre, true) : tarjeta(otraNota, otra, false)}
        {izquierda ? tarjeta(otraNota, otra, false) : tarjeta(mia, yo.nombre, true)}
      </div>
    </div>
  );
}
