import { fail, ok, type Result } from './result.ts'

/**
 * Formato de paquete v1 (docs/03-diseno-de-software/formato-de-paquete.md): el contrato entre el
 * panel, la API y el juego. Estas reglas son las mismas que aplica la tablet al instalar
 * (android/src/domain/rules/package_rules.gd).
 */
export const FORMAT_VERSION = '1.0'

export const AREAS = ['math', 'language', 'science'] as const
export type Area = (typeof AREAS)[number]

export const CHAPTERS = ['sierra', 'selva', 'costa'] as const
export type Chapter = (typeof CHAPTERS)[number]

export const MECHANICS = ['chase', 'bridge', 'caiman', 'classic'] as const
export type Mechanic = (typeof MECHANICS)[number]

export const LEVEL_KINDS = ['short', 'regular', 'final'] as const
export type LevelKind = (typeof LEVEL_KINDS)[number]

export const PACKAGE_KINDS = ['module', 'challenge'] as const
export type PackageKind = (typeof PACKAGE_KINDS)[number]

export const GRADES = [1, 2, 3, 4, 5, 6] as const

export const ALLOWED_EXTENSIONS = ['json', 'webp', 'png', 'ogg', 'sha256', 'txt'] as const
export const MANIFEST = 'manifest.json'
export const CHECKSUMS = 'checksums.sha256'
export const MEGABYTE = 1024 * 1024
/** 100 MB como máximo por paquete (50 MB es el objetivo). */
export const MAX_PACKAGE_BYTES = 100 * MEGABYTE
/** Ítems de un nivel (cada unidad de lectura cuenta como uno). */
export const MAX_LEVEL_ITEMS = 20
export const MAX_LIVES = 5

/** Competencias del CNEB por área (formato de paquete, «Códigos de competencia»). */
export const COMPETENCIES: Record<Area, readonly string[]> = {
  math: ['MAT.CANTIDAD', 'MAT.REGULARIDAD', 'MAT.FORMA', 'MAT.DATOS'],
  language: ['COM.LEE', 'COM.ESCRIBE', 'COM.ORAL'],
  science: ['CYT.INDAGA', 'CYT.EXPLICA', 'CYT.DISENA'],
}

export const isArea = (value: unknown): value is Area => AREAS.includes(value as Area)
export const isChapter = (value: unknown): value is Chapter => CHAPTERS.includes(value as Chapter)
export const isMechanic = (value: unknown): value is Mechanic => MECHANICS.includes(value as Mechanic)

/** Problema de una ruta del ZIP, o «» si está permitida (las carpetas terminan en «/»). */
export function pathProblem(path: string): string {
  if (path === '' || path.startsWith('/') || path.includes('\\') || path.includes(':')) {
    return `La ruta «${path}» no es relativa.`
  }
  if (path !== path.toLowerCase()) return `La ruta «${path}» tiene mayúsculas.`
  const segments = path.replace(/\/$/, '').split('/')
  if (segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
    return `La ruta «${path}» no está permitida.`
  }
  if (path.endsWith('/')) return ''
  const name = segments[segments.length - 1] ?? ''
  const dot = name.lastIndexOf('.')
  const extension = dot >= 0 ? name.slice(dot + 1) : ''
  if (!(ALLOWED_EXTENSIONS as readonly string[]).includes(extension)) {
    return `El archivo «${path}» no está permitido: un paquete solo trae datos e imágenes.`
  }
  return ''
}

/** Rutas dentro del manifiesto: relativas, en minúsculas, sin «..» ni rutas absolutas. */
export function isSafePath(path: string): boolean {
  return (
    path !== '' &&
    path === path.toLowerCase() &&
    !path.startsWith('/') &&
    !path.includes('..') &&
    !path.includes('\\') &&
    !path.includes(':')
  )
}

/** Escribe «checksums.sha256» como sha256sum: «hash␠␠ruta» por línea. */
export function checksumsFile(entries: readonly { path: string; sha256: string }[]): string {
  return entries
    .filter((entry) => entry.path !== CHECKSUMS)
    .map((entry) => `${entry.sha256.toLowerCase()}  ${entry.path}`)
    .join('\n')
    .concat('\n')
}

/** Lee «checksums.sha256». Devuelve { ruta: hash en minúsculas }. */
export function parseChecksums(text: string): Result<Record<string, string>> {
  const sums: Record<string, string> = {}
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim()
    if (line === '') continue
    const space = line.indexOf(' ')
    if (space !== 64) {
      return fail('checksums_invalid', `La línea «${line}» de checksums.sha256 no tiene el formato esperado.`)
    }
    const digest = line.slice(0, 64).toLowerCase()
    if (!/^[0-9a-f]{64}$/.test(digest)) {
      return fail('checksums_invalid', `La línea «${line}» de checksums.sha256 no tiene un SHA-256.`)
    }
    sums[line.slice(space).trim().replace(/^\*/, '')] = digest
  }
  if (Object.keys(sums).length === 0) return fail('checksums_invalid', 'checksums.sha256 está vacío.')
  return ok(sums)
}

/** Compara el SHA-256 de cada archivo con la lista (menos la propia lista). */
export function checkSums(expected: Record<string, string>, actual: Record<string, string>): Result<true> {
  for (const [path, digest] of Object.entries(actual)) {
    if (path === CHECKSUMS) continue
    const wanted = expected[path]
    if (wanted === undefined) {
      return fail('checksum_missing', `El archivo «${path}» no figura en checksums.sha256.`)
    }
    if (wanted !== digest.toLowerCase()) {
      return fail('checksum_mismatch', `El archivo «${path}» está dañado (su SHA-256 no coincide).`)
    }
  }
  for (const path of Object.keys(expected)) {
    if (!(path in actual)) {
      return fail('checksum_missing', `Falta el archivo «${path}» que figura en checksums.sha256.`)
    }
  }
  return ok(true)
}

/** Megabytes con un decimal y coma, para los mensajes («12,5 MB»). */
export function megabytes(bytes: number): string {
  return (bytes / MEGABYTE).toFixed(1).replace('.', ',')
}
