import { isTeacherCode, normalizeTeacherCode } from '@edukids/shared'
import { DomainError } from '../../../domain/errors.ts'
import { catalogFor, type PublishedPackage } from '../../../domain/published-package.ts'
import type { PackageRepository, PackageStorage, StoredFile } from '../../ports/index.ts'

/**
 * RF-06 y RN-15: el catálogo público que consulta la tablet sin iniciar sesión. Devuelve los módulos
 * del grado y solo los retos del código pedido, en su última versión. Nunca incluye datos de
 * estudiantes (RN-08 y RN-19).
 */
export class ListCatalog {
  constructor(private readonly packages: PackageRepository) {}

  async execute(grade: number, teacherCode: string | undefined): Promise<PublishedPackage[]> {
    if (!Number.isInteger(grade) || grade < 1 || grade > 6) {
      throw new DomainError('invalid', 'invalid_grade', 'El grado debe estar entre 1 y 6.')
    }
    let code: string | null = null
    if (teacherCode !== undefined && teacherCode.trim() !== '') {
      code = normalizeTeacherCode(teacherCode)
      if (!isTeacherCode(code)) {
        throw new DomainError('invalid', 'invalid_teacher_code', 'Revisa el código de docente: son 6 letras o números.')
      }
    }
    return catalogFor(await this.packages.listPublished(grade, code), grade, code)
  }
}

/** RF-45: el archivo de una versión publicada, para descargarlo entero o por partes. */
export class GetPackageDownload {
  constructor(
    private readonly packages: PackageRepository,
    private readonly storage: PackageStorage,
  ) {}

  async execute(packageId: string, version: string): Promise<{ pack: PublishedPackage; file: StoredFile }> {
    const pack = await this.packages.findVersion(packageId, version)
    if (!pack || pack.status !== 'published') {
      throw new DomainError('not_found', 'package_not_found', 'Ese paquete ya no está en el catálogo.')
    }
    const file = await this.storage.open(pack.storageKey)
    if (!file) throw new DomainError('not_found', 'package_not_found', 'No encontramos el archivo del paquete.')
    return { pack, file }
  }
}
