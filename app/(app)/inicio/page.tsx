import { Suspense } from 'react';
import { createClient } from '@/lib/supabase/server';
import { USER_EMAIL_MAP } from '@/lib/constants';
import { InicioInfinito, type EscenaInicio } from '@/modules/inicio/components/InicioInfinito';
import { Escena, Fila, FilaCargando, orden } from '@/modules/inicio/components/Escena';
import { WishButton } from '@/modules/inicio/components/WishButton';
import { Miniatura } from '@/modules/galeria/components/Miniatura';

/* ── Datos ── */

async function getMomentos() {
  const supabase = await createClient();
  const { data } = await supabase.from('moments').select('id, title, description, date')
    .order('date', { ascending: false }).limit(3);
  return data || [];
}

async function getFotos() {
  const supabase = await createClient();
  const { data, count } = await supabase.from('photos').select('id, url, caption, title', { count: 'exact' })
    .not('url', 'is', null).order('created_at', { ascending: false }).limit(5);
  return { fotos: data || [], total: count || 0 };
}

async function getCartas() {
  const supabase = await createClient();
  const { data } = await supabase.from('letters').select('id, subject, from_name, created_at')
    .order('created_at', { ascending: false }).limit(3);
  return data || [];
}

async function getCapsulas() {
  const supabase = await createClient();
  const { data } = await supabase.from('capsules').select('id, subject, to_name, open_date')
    .order('created_at', { ascending: false }).limit(2);
  return data || [];
}

function fecha(valor: string, opciones: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  // Una fecha sin hora se interpreta en UTC; se muestra en UTC para no cambiar de día.
  const timeZone = valor.length === 10 ? 'UTC' : 'America/Santiago';
  return new Date(valor).toLocaleDateString('es-CL', { ...opciones, timeZone });
}

/* ── Contenido de cada escena ── */

async function Momentos() {
  const momentos = await getMomentos();
  if (!momentos.length) return <Fila k={2} principal="Aún no hay momentos" detalle="El primero que guarden aparecerá aquí" lateral="" />;
  return momentos.map((m, i) => (
    <Fila key={m.id} k={2 + i} principal={m.title} detalle={m.description || ''} lateral={fecha(m.date)} />
  ));
}

async function Fotos() {
  const { fotos, total } = await getFotos();
  if (!fotos.length) return <p className="linea entradilla" style={orden(2)}>Suban su primera foto y aparecerá en este lugar.</p>;
  return (
    <>
      <div className="abanico">
        {fotos.map((f, i) => (
          <figure key={f.id} className="abanico-foto" style={{ ...orden(1 + i), ...{ '--i': i - (fotos.length - 1) / 2 } }}>
            <Miniatura src={f.url} alt={f.caption || f.title || 'Foto'} sizes="(max-width: 768px) 45vw, 280px" />
          </figure>
        ))}
      </div>
      <p className="linea abanico-total" style={orden(5)}>{total === 1 ? '1 foto guardada' : `${total} fotos guardadas`}</p>
    </>
  );
}

async function Cartas() {
  const cartas = await getCartas();
  if (!cartas.length) return <Fila k={2} principal="Todavía no hay cartas" detalle="Escriban la primera" lateral="" />;
  return cartas.map((c, i) => (
    <Fila key={c.id} k={2 + i} principal={c.subject} detalle={`De ${c.from_name}`} lateral={fecha(c.created_at)} />
  ));
}

async function Capsulas() {
  const capsulas = await getCapsulas();
  if (!capsulas.length) return <Fila k={2} principal="Ninguna cápsula en espera" detalle="Guarden algo para el futuro" lateral="" />;
  return capsulas.map((c, i) => (
    <Fila key={c.id} k={2 + i} principal={c.subject} detalle={`Para ${c.to_name}`}
      lateral={`Se abre el ${fecha(c.open_date, { day: 'numeric', month: 'short', year: 'numeric' })}`} />
  ));
}

const cargando = [2, 3, 4].map(k => <FilaCargando key={k} k={k} />);

/* ── Página ── */

export default async function InicioPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const currentUserName = user?.email ? (USER_EMAIL_MAP[user.email] || user.email) : undefined;

  const escenas: EscenaInicio[] = [
    {
      id: 'momentos', nombre: 'Momentos', color: '#8fc7ff',
      contenido: (
        <Escena titulo="Lo último que vivimos" texto="Cada momento es una pieza de este reloj."
          enlace={{ href: '/linea-de-tiempo', texto: 'Ver la línea de tiempo' }}>
          <ul><Suspense fallback={cargando}><Momentos /></Suspense></ul>
        </Escena>
      ),
    },
    {
      id: 'galeria', nombre: 'Galería', color: '#6fe0d2',
      contenido: (
        <Escena titulo="Lo que hemos visto" texto="La luz de cada foto ya viajó hasta aquí."
          enlace={{ href: '/galeria', texto: 'Abrir la galería' }}>
          <Suspense fallback={null}><Fotos /></Suspense>
        </Escena>
      ),
    },
    {
      id: 'cartas', nombre: 'Cartas', color: '#ffc48a',
      contenido: (
        <Escena titulo="Palabras en órbita" texto="Siempre vuelven a pasar cerca."
          enlace={{ href: '/cartas', texto: 'Leer las cartas' }}>
          <ul><Suspense fallback={cargando}><Cartas /></Suspense></ul>
        </Escena>
      ),
    },
    {
      id: 'capsulas', nombre: 'Cápsulas', color: '#ff8193',
      contenido: (
        <Escena titulo="Para abrir después" texto="El tiempo las guarda hasta su fecha."
          enlace={{ href: '/capsula', texto: 'Ver las cápsulas' }}>
          <ul><Suspense fallback={cargando}><Capsulas /></Suspense></ul>
          <div className="linea" style={orden(5)}><WishButton /></div>
        </Escena>
      ),
    },
  ];

  return (
    <div id="page-home" className="page active">
      <InicioInfinito escenas={escenas} currentUserName={currentUserName} />
    </div>
  );
}
