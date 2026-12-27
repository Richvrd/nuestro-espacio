/**
 * La letra manuscrita es para minúsculas: dos mayúsculas seguidas enredan sus rizos y no se leen.
 * Esos asuntos van con la letra de los títulos, tal como se escribieron.
 */
export const claseTitulo = (asunto: string) => (/\p{Lu}{2,}/u.test(asunto) ? 'versal' : '');
