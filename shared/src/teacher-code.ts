/**
 * Código de docente (ADR-012 y RN-15): 6 caracteres públicos, sin letras ni números que se
 * confundan (sin 0, O, 1 ni I). La tablet lo guarda en la configuración y el catálogo le devuelve
 * los retos publicados con ese código.
 */
export const TEACHER_CODE_LENGTH = 6
export const TEACHER_CODE_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'

/** Mayúsculas y sin espacios ni guiones, como lo escribe la tablet. */
export const normalizeTeacherCode = (text: string): string => text.trim().toUpperCase().replace(/[\s-]/g, '')

export function isTeacherCode(text: string): boolean {
  const code = normalizeTeacherCode(text)
  return (
    code.length === TEACHER_CODE_LENGTH && [...code].every((character) => TEACHER_CODE_ALPHABET.includes(character))
  )
}

/** Un código nuevo. `randomIndex(n)` devuelve un entero al azar entre 0 y n - 1. */
export function newTeacherCode(randomIndex: (size: number) => number): string {
  let code = ''
  for (let i = 0; i < TEACHER_CODE_LENGTH; i += 1) {
    code += TEACHER_CODE_ALPHABET[randomIndex(TEACHER_CODE_ALPHABET.length)] ?? '2'
  }
  return code
}

/** «K7M3QX» → «K7M 3QX», más fácil de dictar y de copiar en la tablet. */
export const spacedTeacherCode = (code: string): string => `${code.slice(0, 3)} ${code.slice(3)}`
