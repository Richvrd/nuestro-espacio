import { type ReactNode, Suspense } from 'react';
import { unstable_rethrow } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { COUPLE, USER_EMAIL_MAP } from '@/lib/constants';
import { InicioInfinito, type EscenaInicio } from '@/modules/inicio/components/InicioInfinito';
import { AnilloFotos } from '@/modules/inicio/components/AnilloFotos';
import { ConstelacionMomentos } from '@/modules/inicio/components/ConstelacionMomentos';
import { Enlace, Fila, FilaCargando, Titulo, orden } from '@/modules/inicio/components/Escena';
import { SenalPlanetas } from '@/modules/senal/components/SenalPlanetas';
import { obtenerSenales } from '@/modules/senal/actions';
import { consultarCapsulas } from '@/modules/capsula/datos';
import { esPara, llego, ordenar, puedeAbrir, quienes } from '@/modules/capsula/estado';
import { diaLargo } from '@/modules/capsula/fechas';
import type { Persona } from '@/modules/capsula/types';
import { Miniatura } from '@/modules/galeria/components/Miniatura';
import { SeccionFallida } from '@/modules/tropiezo/components/SeccionFallida';

/* ── Datos ── */

async function getMomentos() {
  const supabase = await createClient();
  const { data, error } = await supabase.from('moments').select('id, title, description, date')
    .order('date', { ascending: false }).order('created_at', { ascending: false }).limit(3);
  if (error) throw error;
  return data;
}

async function getFotos() {
  const supabase = await createClient();
  const { data, error } = await supabase.from('photos').select('id, url, miniatura, caption, title')
    .not('url', 'is', null).order('tomada_en', { ascending: false }).order('created_at', { ascending: false }).limit(5);
  if (error) throw error;
  return data;
}

/** Las últimas cartas dedicadas a quien inició sesión. */
async function getCartas(para: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.from('letters').select('id, subject, from_name, created_at')
    .eq('to_name', para)
    .order('created_at', { ascending: false }).limit(3);
  if (error) throw error;
  return data;
}

/** Lo que hay para contar: una que ya puede abrir, la próxima con fecha o cuántas esperan su momento. */
async function getCapsulas(yoId: string) {
  const capsulas = await consultarCapsulas(await createClient());
  const ahora = Date.now();
  const lista = ordenar(capsulas, yoId, ahora).filter(c => !c.abierta_en);
  const abrir = lista.find(c => c.abre_en && puedeAbrir(c, yoId, ahora));
  const proxima = lista.find(c => c.abre_en && !llego(c, ahora));
  return {
    abrir, proxima, momentos: lista.filter(c => !c.abre_en && esPara(c, yoId)).length,
    dias: proxima ? Math.ceil((Date.parse(proxima.abre_en!) - ahora) / 86_400_000) : 0,
  };
}

function fecha(valor: string, opciones: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) {
  // Una fecha sin hora se interpreta en UTC; se muestra en UTC para no cambiar de día.
  const timeZone = valor.length === 10 ? 'UTC' : 'America/Santiago';
  return new Date(valor).toLocaleDateString('es-CL', { ...opciones, timeZone });
}

/* ── Contenido de cada escena ── */

/** Si no llegan los datos de una escena, lo dice ahí mismo y el resto de Inicio sigue. */
function conAviso<P>(Contenido: (p: P) => Promise<ReactNode>, aviso: string) {
  return async function ConAviso(p: P) {
    try {
      return await Contenido(p);
    } catch (error) {
      unstable_rethrow(error);
      console.error(error);
      return <SeccionFallida>{aviso}</SeccionFallida>;
    }
  };
}

const Momentos = conAviso(async () => {
  const momentos = await getMomentos();
  return (
    <ConstelacionMomentos momentos={momentos.map(m => ({
      id: m.id, titulo: m.title, detalle: m.description || '', fecha: fecha(m.date),
    }))} />
  );
}, 'No pudimos traer sus momentos. Siguen guardados.');

const Fotos = conAviso(async () => {
  const fotos = await getFotos();
  if (!fotos.length) return <p className="linea sin-fotos" style={orden(2)}>Suban su primera foto y girará en estos anillos.</p>;
  return (
    <AnilloFotos fotos={fotos.map(f => ({
      id: f.id, imagen: <Miniatura src={f.url} reducida={f.miniatura} alt={f.caption || f.title || 'Foto'} sizes="(max-width: 768px) 40vw, 260px" />,
    }))} />
  );
}, 'No pudimos traer sus fotos. Siguen guardadas.');

const Cartas = conAviso(async ({ para }: { para?: string }) => {
  const cartas = para ? await getCartas(para) : [];
  if (!cartas.length) return <ul><Fila k={2} principal="Todavía no hay cartas para ti" detalle="Aquí aparecerán cuando te escriban" /></ul>;
  return (
    <ul>
      {cartas.map((c, i) => (
        <Fila key={c.id} k={2 + i} principal={c.subject} detalle={`De ${c.from_name}`} lateral={fecha(c.created_at)} />
      ))}
    </ul>
  );
}, 'No pudimos traer las cartas. Siguen guardadas.');

const Capsulas = conAviso(async ({ yo }: { yo: Persona }) => {
  const { abrir, proxima, momentos, dias } = await getCapsulas(yo.id);
  const guardadas = momentos > 0 && <p>{momentos === 1 ? 'Una más te espera' : `Otras ${momentos} te esperan`} para {momentos === 1 ? 'cuando la necesites' : 'cuando las necesites'}.</p>;
  if (abrir) {
    return (
      <>
        <p className="eclipse-dias linea" style={orden(1)}><strong>Hoy</strong><span>ya puedes abrirla</span></p>
        <div className="capsula-datos linea" style={orden(2)}><p>«{abrir.titulo}» llegó a su día.</p>{guardadas}</div>
      </>
    );
  }
  if (proxima) {
    return (
      <>
        <p className="eclipse-dias linea" style={orden(1)}>
          <strong>{dias}</strong>
          <span>{dias === 1 ? 'día' : 'días'} para abrirla</span>
        </p>
        <div className="capsula-datos linea" style={orden(2)}>
          <p>{proxima.titulo}. {quienes(proxima, yo)}.</p>
          <p>La luz vuelve el {diaLargo(proxima.abre_en!)}.</p>
        </div>
      </>
    );
  }
  return (
    <div className="capsula-datos linea" style={orden(2)}>
      <p>{momentos ? `${momentos === 1 ? 'Una cápsula te espera' : `${momentos} cápsulas te esperan`} para cuando ${momentos === 1 ? 'la' : 'las'} necesites.` : 'Ninguna cápsula en espera. Guarden algo para el futuro.'}</p>
    </div>
  );
}, 'No pudimos traer las cápsulas. Siguen guardadas.');

async function Senal({ yoId, nombre }: { yoId: string; nombre?: string }) {
  const iniciales = await obtenerSenales(yoId);
  return <SenalPlanetas yo={nombre === COUPLE.name1 ? 0 : 1} yoId={yoId} iniciales={iniciales} />;
}

const cargando = [2, 3, 4].map(k => <FilaCargando key={k} k={k} />);

/* ── Página ── */

export default async function InicioPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const currentUserName = user?.email ? (USER_EMAIL_MAP[user.email] || user.email) : undefined;

  const escenas: EscenaInicio[] = [
    {
      id: 'momentos', nombre: 'Momentos',
      contenido: (
        <>
          <div className="escena-texto">
            <Titulo firma="vivimos">Las estrellas <br />que</Titulo>
            <p className="linea entradilla" style={orden(1)}>Toca una estrella para volver a ella.</p>
            <Enlace href="/linea-de-tiempo" k={2}>Ver la línea de tiempo</Enlace>
          </div>
          <Suspense fallback={null}><Momentos /></Suspense>
        </>
      ),
    },
    {
      id: 'galeria', nombre: 'Galería',
      contenido: (
        <>
          <Titulo firma="mirado juntos" salto>Lo que hemos</Titulo>
          <Suspense fallback={null}><Fotos /></Suspense>
          <div className="galeria-pie">
            <p className="linea entradilla" style={orden(1)}>Las fotos viajan en los anillos. Gíralos.</p>
            <Enlace href="/galeria" k={2}>Abrir la galería</Enlace>
          </div>
        </>
      ),
    },
    {
      id: 'cartas', nombre: 'Cartas',
      contenido: (
        <div className="escena-texto">
          <Titulo firma="para ti">Escrito</Titulo>
          <p className="linea entradilla" style={orden(1)}>Una nebulosa que se abre como una rosa. Cada pétalo guarda una carta.</p>
          <Suspense fallback={<ul>{cargando}</ul>}><Cartas para={currentUserName} /></Suspense>
          <Enlace href="/cartas" k={5}>Leer las cartas</Enlace>
        </div>
      ),
    },
    { id: 'senal', nombre: 'Señal', contenido: <Suspense fallback={null}><Senal yoId={user?.id ?? ''} nombre={currentUserName} /></Suspense> },
    {
      id: 'capsulas', nombre: 'Cápsulas',
      contenido: (
        <>
          <Titulo firma="después">Para abrir</Titulo>
          <Suspense fallback={null}><Capsulas yo={{ id: user?.id ?? '', nombre: currentUserName ?? COUPLE.name2 }} /></Suspense>
          <Enlace href="/capsula" k={3}>Ver las cápsulas</Enlace>
        </>
      ),
    },
  ];

  return (
    <div id="page-home" className="page active">
      <InicioInfinito escenas={escenas} />
    </div>
  );
}
