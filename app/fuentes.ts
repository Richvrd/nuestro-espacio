import localFont from "next/font/local";

// Nombres y palabras manuscritas
const firma = localFont({ src: "./fuentes/mea-culpa.woff2", weight: "400", variable: "--fuente-firma", adjustFontFallback: false });
// Títulos, contador e Inicio
const titulo = localFont({
  src: [
    { path: "./fuentes/cormorant-400.woff2", weight: "400" },
    { path: "./fuentes/cormorant-500.woff2", weight: "500" },
    { path: "./fuentes/cormorant-500-cursiva.woff2", weight: "500", style: "italic" },
  ],
  variable: "--fuente-titulo",
  adjustFontFallback: "Times New Roman",
});
// Lectura y textos pequeños
const texto = localFont({
  src: [
    { path: "./fuentes/lora.woff2", weight: "400 700" },
    { path: "./fuentes/lora-cursiva.woff2", weight: "400 700", style: "italic" },
  ],
  variable: "--fuente-texto",
  adjustFontFallback: "Times New Roman",
});

/** Las usan el layout raíz y global-error, que lo reemplaza. */
export const fuentes = `${firma.variable} ${titulo.variable} ${texto.variable}`;
