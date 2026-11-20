import { createHash } from 'node:crypto'
import { fail, MAX_PACKAGE_BYTES, ok, type Result } from '@edukids/shared'
import { unzipSync, zipSync, type Zippable } from 'fflate'
import type { PackageArchiver } from '../../application/ports/index.ts'

/** Máximo de archivos dentro de un paquete subido (protege contra ZIP con miles de entradas). */
const MAX_ENTRIES = 2000

/**
 * ZIP con fflate y SHA-256 con node:crypto. Los archivos JSON se comprimen; las imágenes y el audio
 * ya vienen comprimidos y se guardan tal cual.
 */
export class ZipArchiver implements PackageArchiver {
  zip(files: readonly { path: string; bytes: Uint8Array }[], date: Date): Uint8Array {
    const entries: Zippable = {}
    for (const file of files) {
      const stored = /\.(webp|png|ogg)$/.test(file.path)
      entries[file.path] = [file.bytes, { level: stored ? 0 : 9, mtime: date }]
    }
    return zipSync(entries)
  }

  unzip(bytes: Uint8Array): Result<Record<string, Uint8Array>> {
    if (bytes.byteLength === 0) return fail('package_empty', 'El archivo está vacío.')
    if (bytes.byteLength > MAX_PACKAGE_BYTES) return fail('package_too_big', 'El paquete pesa más de 100 MB.')
    let total = 0
    let count = 0
    try {
      const files = unzipSync(bytes, {
        // Antes de descomprimir cada archivo: cuenta las entradas y su tamaño (contra «bombas ZIP»).
        filter: (entry) => {
          count += 1
          total += entry.originalSize
          if (count > MAX_ENTRIES || total > MAX_PACKAGE_BYTES) throw new Error('too_big')
          return true
        },
      })
      return ok(files)
    } catch (error) {
      if (error instanceof Error && error.message === 'too_big') {
        return fail('package_too_big', 'El paquete descomprimido pesa más de 100 MB.')
      }
      return fail('zip_invalid', 'El archivo no es un ZIP válido.')
    }
  }

  sha256(bytes: Uint8Array): string {
    return createHash('sha256').update(bytes).digest('hex')
  }
}
