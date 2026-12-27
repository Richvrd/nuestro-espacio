export interface FotoMes {
  id: string;
  url: string;
  miniatura: string | null;
  /** La foto en 24 píxeles, como texto. */
  muestra: string | null;
  texto: string;
  fecha: string;
  /** Se tomó durante el mes que se cumple. */
  delMes: boolean;
}

export interface CumpleMes {
  /** Meses que se cumplen. */
  numero: number;
  /** «Once meses de nosotros» */
  frase: string;
  /** «7 de enero de 2027» */
  fecha: string;
  /** Es la fecha y esta persona todavía no lo vio. */
  toca: boolean;
  /** Vista previa: muestra el botón para repetirlo y no guarda nada. */
  prueba: boolean;
}
