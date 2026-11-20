import { fail, ok, type Result } from '../result.ts'

/**
 * Número escrito por el estudiante: entero, decimal (con coma o con punto), fracción o número mixto,
 * igual que en el juego (android/src/domain/value_objects/number_answer.gd).
 * «0,5», «0.5» y «1/2» valen lo mismo; cada ítem decide qué formatos acepta.
 */
export const NUMBER_FORMATS = ['decimal', 'fraction'] as const
export type NumberFormat = (typeof NUMBER_FORMATS)[number]

export type NumberAnswer = { readonly value: number; readonly format: NumberFormat }

/** Margen para comparar decimales sin errores de redondeo. */
const EPSILON = 0.000001

const isDigits = (text: string): boolean => /^[0-9]+$/.test(text)

/** Lee lo que escribió el estudiante. Los espacios entre cifras se ignoran («1 440»). */
export function parseNumber(text: string): Result<NumberAnswer> {
  const clean = text.trim()
  if (clean === '') return fail('number_empty', 'Escribe un número.')
  if (clean.includes('/')) return parseFraction(clean)
  const decimal = withoutThousands(clean).replaceAll(',', '.')
  if (!isDecimal(decimal)) return fail('number_invalid', 'Revisa cómo escribiste el número.')
  return ok({ value: Number(decimal), format: 'decimal' })
}

export const sameNumber = (a: number, b: number, tolerance = 0): boolean =>
  Math.abs(a - b) <= Math.max(tolerance, 0) + EPSILON

/** Escribe un número como en los libros del Perú: espacio para los miles y coma decimal. */
export function spokenNumber(number: number): string {
  const negative = number < 0
  let text = Math.abs(number).toFixed(6)
  if (text.includes('.')) text = text.replace(/0+$/, '').replace(/\.$/, '')
  const [whole = '', decimals = ''] = text.split('.')
  let grouped = whole
  if (whole.length > 3) {
    grouped = ''
    let count = 0
    for (let index = whole.length - 1; index >= 0; index -= 1) {
      grouped = whole.charAt(index) + grouped
      count += 1
      if (count % 3 === 0 && index > 0) grouped = ' ' + grouped
    }
  }
  const result = decimals === '' ? grouped : `${grouped},${decimals}`
  return negative ? `-${result}` : result
}

function parseFraction(text: string): Result<NumberAnswer> {
  const invalid = fail('number_invalid', 'Revisa cómo escribiste la fracción.')
  let rest = text.replaceAll(' /', '/').replaceAll('/ ', '/')
  const negative = rest.startsWith('-')
  rest = rest.replace(/^-/, '').trim()
  let whole = 0
  const pieces = rest.split(' ').filter((piece) => piece !== '')
  if (pieces.length === 2) {
    if (!isDigits(pieces[0] ?? '')) return invalid
    whole = Number(pieces[0])
    rest = pieces[1] ?? ''
  } else if (pieces.length !== 1) {
    return invalid
  }
  const parts = rest.split('/')
  if (parts.length !== 2 || !isDigits(parts[0] ?? '') || !isDigits(parts[1] ?? '')) return invalid
  const denominator = Number(parts[1])
  if (denominator === 0) return invalid
  const number = whole + Number(parts[0]) / denominator
  return ok({ value: negative ? -number : number, format: 'fraction' })
}

/** Quita los espacios de los miles («1 254 300»). Devuelve «» si los grupos no son de tres cifras. */
function withoutThousands(text: string): string {
  if (!text.includes(' ')) return text
  const groups = text.split(' ').filter((group) => group !== '')
  const first = (groups[0] ?? '').replace(/^-/, '')
  if (first === '' || first.length > 3) return ''
  for (let index = 1; index < groups.length; index += 1) {
    const group = groups[index] ?? ''
    const whole = group.split(',')[0]?.split('.')[0] ?? ''
    if (whole.length !== 3 || (index < groups.length - 1 && whole !== group)) return ''
  }
  return groups.join('')
}

function isDecimal(text: string): boolean {
  const digits = text.replace(/^-/, '')
  if (digits === '' || digits.split('.').length - 1 > 1 || digits.endsWith('.')) return false
  return [...digits].every((character) => character === '.' || isDigits(character))
}
