import {
  checkSums,
  CHECKSUMS,
  MANIFEST,
  MAX_PACKAGE_BYTES,
  megabytes,
  parseChecksums,
  pathProblem,
} from '../package-format.ts'
import { fail, ok, type Result } from '../result.ts'
import { parseLevel, parseManifest, type Manifest } from './manifest.ts'

/**
 * Revisión completa de un paquete, la misma que hace la tablet antes de instalar (flujo 4 de
 * flujos-principales.md): rutas y extensiones permitidas, tamaño, `checksums.sha256` de cada archivo,
 * manifiesto válido y niveles que se pueden jugar. Recibe los archivos ya descomprimidos y una
 * función que calcula el SHA-256 (así no depende de Node ni del navegador).
 */
export type PackageEntries = Readonly<Record<string, Uint8Array>>

export function verifyPackage(files: PackageEntries, sha256: (bytes: Uint8Array) => string): Result<Manifest> {
  const paths = Object.keys(files)
  if (paths.length === 0) return fail('package_empty', 'El archivo no tiene contenido.')
  let total = 0
  for (const path of paths) {
    const problem = pathProblem(path)
    if (problem !== '') return fail('forbidden_content', problem)
    total += files[path]?.byteLength ?? 0
  }
  if (!(MANIFEST in files)) return fail('manifest_missing', 'El paquete no tiene «manifest.json».')
  if (!(CHECKSUMS in files)) {
    return fail('checksums_missing', 'El paquete no tiene «checksums.sha256» para comprobar sus archivos.')
  }
  if (total > MAX_PACKAGE_BYTES) {
    return fail('package_too_big', `El paquete pesa ${megabytes(total)} MB y el máximo es 100 MB.`)
  }
  const decoder = new TextDecoder('utf-8', { fatal: true })
  const text = (path: string): Result<string> => {
    try {
      return ok(decoder.decode(files[path]))
    } catch {
      return fail('encoding_invalid', `«${path}» no está en UTF-8.`)
    }
  }
  const sumsText = text(CHECKSUMS)
  if (!sumsText.ok) return sumsText
  const expected = parseChecksums(sumsText.value)
  if (!expected.ok) return expected
  const actual: Record<string, string> = {}
  for (const path of paths) {
    if (!path.endsWith('/')) actual[path] = sha256(files[path] ?? new Uint8Array())
  }
  const sums = checkSums(expected.value, actual)
  if (!sums.ok) return sums
  const json = (path: string): Result<unknown> => {
    const content = text(path)
    if (!content.ok) return content
    try {
      return ok(JSON.parse(content.value))
    } catch {
      return fail('json_invalid', `«${path}» no es un JSON válido.`)
    }
  }
  const rawManifest = json(MANIFEST)
  if (!rawManifest.ok) return rawManifest
  const manifest = parseManifest(rawManifest.value)
  if (!manifest.ok) return manifest
  for (const entry of manifest.value.levels) {
    if (!(entry.file in files)) return fail('level_missing', `Falta el archivo «${entry.file}» del nivel ${entry.id}.`)
    const rawLevel = json(entry.file)
    if (!rawLevel.ok) return rawLevel
    const level = parseLevel(rawLevel.value, entry)
    if (!level.ok) return level
  }
  return manifest
}
