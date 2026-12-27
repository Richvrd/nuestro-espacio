export interface Carta {
  id: string;
  from_name: string;
  to_name: string;
  subject: string;
  body: string;
  unread: boolean | null;
  mood: string | null;
  created_at: string;
}

/** Lo que se escribe en la hoja. */
export interface Borrador { asunto: string; texto: string; animo: string | null }

export type Filtro = 'todas' | 'para' | 'de' | 'nuevas';

export const ANIMOS = [
  { valor: 'amor', nombre: 'Amor', color: '#b8756a' },
  { valor: 'nostalgia', nombre: 'Nostalgia', color: '#8a7ab5' },
  { valor: 'gratitud', nombre: 'Gratitud', color: '#c9a96e' },
  { valor: 'alegría', nombre: 'Alegría', color: '#7ab58a' },
  { valor: 'melancolía', nombre: 'Melancolía', color: '#5a9ba5' },
] as const;

export const animoDe = (valor: string | null) => ANIMOS.find(a => a.valor === valor);
