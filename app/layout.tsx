import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import NextTopLoader from "nextjs-toploader";
import { ToastProvider } from "@/contexts/ToastContext";
import { LoadingProvider } from "@/contexts/LoadingContext";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { LoadingOverlay } from "@/components/ui/LoadingOverlay";

// Reloj, cifras y rótulos
const jura = localFont({ src: "./fuentes/jura.woff2", weight: "300 700", variable: "--fuente-tiempo" });
// Títulos
const tenor = localFont({ src: "./fuentes/tenor-sans.woff2", weight: "400", variable: "--fuente-titulo" });
// Lectura
const hanken = localFont({ src: "./fuentes/hanken-grotesk.woff2", weight: "100 900", variable: "--fuente-texto" });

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
    <html lang="es" className={`${jura.variable} ${tenor.variable} ${hanken.variable}`}>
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
