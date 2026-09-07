# Atribuciones de assets 3D

Fecha de descarga: 2026-09-07

## Kloppenheim 02 HDRI

- Nombre: Kloppenheim 02 HDRI, version 1K
- Autor: Greg Zaal
- URL del asset: https://polyhaven.com/a/kloppenheim_02
- Licencia: CC0 1.0 Universal
- URL de licencia: https://polyhaven.com/license
- Archivo local: `public/three/hdri/kloppenheim_02_1k.hdr`
- Modificaciones: ninguna; se eligio la variante 1K para respetar la carga inicial movil.

## CGI Moon Kit

- Nombre: `lroc_color_2k.jpg`, CGI Moon Kit
- Autor/visualizador: Ernie Wright, USRA; NASA Goddard Scientific Visualization Studio
- URL del asset: https://svs.gsfc.nasa.gov/4720
- Licencia/pautas: NASA Images and Media Usage Guidelines
- URL de licencia/pautas: https://www.nasa.gov/multimedia/guidelines/index.html
- Archivo local: `public/three/textures/lroc_color_2k.jpg`
- Modificaciones: ninguna en el archivo; el runtime lo marca como `SRGBColorSpace` y limita el anisotropico a 2.

## Corazon protagonista

- Procedencia: geometria propia generada con `THREE.Shape` y `THREE.ExtrudeGeometry`.
- Licencia: codigo original de este proyecto.
- Archivo: `modules/inicio/three/objects/OrbitHeart.tsx`
- Motivo: evita una dependencia externa y una descarga autenticada de Sketchfab, manteniendo el presupuesto de triangulos y la atribucion local.

No se suben fotografias, cartas, nombres de usuario, correos ni contenido de Supabase a ningun servicio externo. Las imagenes privadas solo aparecen en el DOM de la aplicacion.
