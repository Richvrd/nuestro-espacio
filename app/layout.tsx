import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import NextTopLoader from "nextjs-toploader";
import { ToastProvider } from "@/contexts/ToastContext";
import { LoadingProvider } from "@/contexts/LoadingContext";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { LoadingOverlay } from "@/components/ui/LoadingOverlay";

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

export const metadata: Metadata = {
  title: "Nuestro Espacio ✦",
  description: "Un espacio especial para nostros",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${firma.variable} ${titulo.variable} ${texto.variable}`}>
      <body>
        <NextTopLoader
          color="var(--gold, #c9a96e)"
          initialPosition={0.08}
          crawlSpeed={200}
          height={2}
          crawl={true}
          showSpinner={false}
          easing="ease"
          speed={200}
          shadow="0 0 10px rgba(201,169,110,0.4), 0 0 5px rgba(201,169,110,0.2)"
        />
        <ToastProvider>
          <LoadingProvider>
            {children}
            <ToastContainer />
            <LoadingOverlay />
          </LoadingProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
