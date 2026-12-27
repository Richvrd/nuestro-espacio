export interface FotoMes {
  id: string;
  url: string;
  miniatura: string | null;
  texto: string;
  fecha: string;
}

export interface CumpleMes {
  /** Meses que se cumplen. */
  numero: number;
  /** «Once meses de nosotros» */
  frase: string;
  /** «7 de enero de 2027» */
  fecha: string;
  fotos: FotoMes[];
  /** Es la fecha y esta persona todavía no lo vio. */
  toca: boolean;
  /** Vista previa: muestra el botón para repetirlo y no guarda nada. */
  prueba: boolean;
}
