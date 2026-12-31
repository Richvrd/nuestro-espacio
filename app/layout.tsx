import type { Metadata, Viewport } from "next";
import "./globals.css";
import NextTopLoader from "nextjs-toploader";
import { ToastProvider } from "@/contexts/ToastContext";
import { ToastContainer } from "@/components/ui/ToastContainer";
import { CieloEspacial } from "@/modules/cielo/components/CieloEspacial";
import { Conexion } from "@/modules/tropiezo/components/Conexion";
import { fuentes } from "./fuentes";

export const metadata: Metadata = {
  title: "Nuestro Espacio ✦",
  description: "Un espacio especial para nosotros",
};

export const viewport: Viewport = { themeColor: "#0c0b10" };

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={fuentes}>
      <body>
        {/* La estela y su estrella están en app/globals.css (#nprogress) */}
        <NextTopLoader color="transparent" shadow={false} height={2} initialPosition={0.08} crawlSpeed={200} speed={300} easing="ease" showSpinner={false} />
        <ToastProvider>
          <CieloEspacial />
          <Conexion />
          {children}
          <ToastContainer />
        </ToastProvider>
      </body>
    </html>
  );
}
