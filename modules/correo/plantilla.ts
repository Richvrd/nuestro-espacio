/** Lo único que cambia entre un correo y otro. Sirve para cualquier sección. */
export interface Contenido {
  /** Imagen de encabezado, de `modules/correo/imagenes/`. */
  imagen: 'senal-sarai' | 'senal-ricardo' | 'carta-sarai' | 'carta-ricardo' | 'capsula-sarai' | 'capsula-ricardo' | 'capsula-lista';
  /** Lo que dice la imagen, para cuando no se muestra. */
  titulo: string;
  /** Texto que la bandeja de entrada muestra junto al asunto. */
  resumen: string;
  texto: string;
  fecha: string;
  boton: { texto: string; url: string };
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (s: string) => s.replace(/[&<>"]/g, c => ESCAPES[c]);

const LETRA = "font-family:Georgia,'Times New Roman',serif;";
const TABLA = 'role="presentation" cellpadding="0" cellspacing="0" border="0"';

/** Tablas y estilos en línea: Gmail y otros no admiten hojas de estilo completas ni fuentes propias. */
export function plantilla({ imagen, titulo, resumen, texto, fecha, boton }: Contenido) {
  const tamano = texto.length > 140 ? 18 : 22;
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="dark">
<meta name="supported-color-schemes" content="dark">
<title>${esc(titulo)}</title>
</head>
<body style="margin:0;padding:0;background-color:#0c0b10;">
<div style="display:none;max-height:0;overflow:hidden;">${esc(resumen)}</div>
<table ${TABLA} width="100%" bgcolor="#0c0b10" style="background-color:#0c0b10;"><tr><td align="center">
<table ${TABLA} width="100%" style="max-width:600px;">
<tr><td><img src="cid:${imagen}" width="600" alt="${esc(titulo)}" style="display:block;width:100%;height:auto;border:0;color:#f3dcc0;${LETRA}font-size:26px;text-align:center;"></td></tr>
<tr><td align="center" style="padding:22px 32px 0;${LETRA}font-size:${tamano}px;line-height:1.65;color:#f0ece0;">${esc(texto).replace(/\n/g, '<br>')}</td></tr>
<tr><td align="center" style="padding:20px 32px 0;${LETRA}font-size:15px;line-height:1.5;font-style:italic;color:#d99a8b;">${esc(fecha)}</td></tr>
<tr><td align="center" style="padding:34px 32px 0;"><table ${TABLA}><tr><td bgcolor="#e6c48f" style="background-color:#e6c48f;border-radius:26px;"><a href="${esc(boton.url)}" style="display:inline-block;padding:15px 34px;${LETRA}font-size:17px;line-height:22px;color:#1a1116;text-decoration:none;">${esc(boton.texto)}</a></td></tr></table></td></tr>
<tr><td style="padding-top:26px;"><img src="cid:pie" width="600" alt="" style="display:block;width:100%;height:auto;border:0;"></td></tr>
</table>
</td></tr></table>
</body>
</html>`;
}

/** La misma información para quien lee el correo sin formato. */
export function sinFormato({ titulo, texto, fecha, boton }: Contenido) {
  return `${titulo}\n\n${texto}\n\n${fecha}\n\n${boton.texto}: ${boton.url}`;
}
