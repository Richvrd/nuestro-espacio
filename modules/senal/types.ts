export interface Senal {
  id: string;
  /** Cuenta de quien la envió. */
  de: string;
  mensaje: string;
  creada_en: string;
  /** Momento en que el planeta de quien envió vuelve a estar listo. */
  recarga_en: string;
  leida_en: string | null;
}

/** Lo que la página entrega al abrir Inicio. */
export interface SenalesIniciales {
  /** De la más nueva a la más antigua. */
  senales: Senal[];
  enviadas: number;
}
