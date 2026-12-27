import type { NextConfig } from "next";

const nextConfig: NextConfig = {

    // ✅ Permite que tu IP local acceda a los recursos de desarrollo de Next.js
  allowedDevOrigins: ['192.168.0.12', '*'],

  // Miniaturas de la galería: solo el Storage público de este proyecto de Supabase
  images: {
    remotePatterns: process.env.NEXT_PUBLIC_SUPABASE_URL
      ? [new URL('/storage/v1/object/public/**', process.env.NEXT_PUBLIC_SUPABASE_URL)]
      : [],
  },

  // Imágenes que se adjuntan a los correos (modules/correo)
  outputFileTracingIncludes: {
    '/inicio': ['./modules/correo/imagenes/*.jpg'],
    '/api/avisos': ['./modules/correo/imagenes/*.jpg'],
  },

  experimental: {
    serverActions: {
      bodySizeLimit: '10mb',
    },
  },
};

export default nextConfig;