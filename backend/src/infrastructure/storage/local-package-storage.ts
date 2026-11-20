import { createReadStream } from 'node:fs'
import { mkdir, rename, rm, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve, sep } from 'node:path'
import type { PackageStorage, StoredFile } from '../../application/ports/index.ts'

/**
 * Paquetes guardados en una carpeta del servidor. Sirve para un servidor con disco propio; para
 * varios servidores se cambia por un adaptador de almacenamiento compatible con S3 (ADR-017) sin
 * tocar los casos de uso.
 */
export class LocalPackageStorage implements PackageStorage {
  private readonly root: string

  constructor(root: string) {
    this.root = resolve(root)
  }

  async put(key: string, bytes: Uint8Array): Promise<void> {
    const path = this.pathOf(key)
    await mkdir(dirname(path), { recursive: true })
    // Primero a un archivo temporal y después se renombra: nunca queda un ZIP a medio escribir.
    const temporary = `${path}.${process.pid}.tmp`
    await writeFile(temporary, bytes)
    await rename(temporary, path)
  }

  async open(key: string): Promise<StoredFile | null> {
    const path = this.pathOf(key)
    try {
      const info = await stat(path)
      if (!info.isFile()) return null
      return {
        size: info.size,
        read: (start: number, end: number) => createReadStream(path, { start, end }),
      }
    } catch {
      return null
    }
  }

  async remove(key: string): Promise<void> {
    await rm(this.pathOf(key), { force: true })
  }

  /** La ruta de una clave, sin salir de la carpeta raíz. */
  private pathOf(key: string): string {
    const path = resolve(join(this.root, key))
    if (!path.startsWith(this.root + sep)) throw new Error(`Clave de almacenamiento no válida: ${key}`)
    return path
  }
}
