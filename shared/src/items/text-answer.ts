/**
 * Respuestas escritas: se comparan sin mayúsculas, sin tildes y sin signos ni espacios de más,
 * igual que en el juego (android/src/domain/value_objects/text_answer.gd).
 * Así «Pero», « pero. » y «PERO» valen lo mismo.
 */
const PLAIN: Record<string, string> = { á: 'a', é: 'e', í: 'i', ó: 'o', ú: 'u', ü: 'u', ñ: 'n' }
/** Signos y espacios especiales (incluido el espacio que no se corta) que cuentan como espacio. */
const MARKS = '.,;:¡!¿?"\'«»()\t\n\r  '

export function normalizeText(text: string): string {
  let plain = ''
  for (const character of text.toLowerCase()) {
    plain += MARKS.includes(character) ? ' ' : (PLAIN[character] ?? character)
  }
  return plain
    .split(' ')
    .filter((word) => word !== '')
    .join(' ')
}

/** true si el texto coincide con alguna de las respuestas aceptadas. */
export function textMatches(text: string, accepted: readonly string[]): boolean {
  const wanted = normalizeText(text)
  if (wanted === '') return false
  return accepted.some((option) => normalizeText(String(option)) === wanted)
}
