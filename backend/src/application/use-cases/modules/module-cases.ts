import { compareVersions, FORMAT_VERSION, parseVersion, verifyPackage } from '@edukids/shared'
import { DomainError } from '../../../domain/errors.ts'
import { newerFirst, storageKeyFor, type PublishedPackage } from '../../../domain/published-package.ts'
import type { TeacherAccount } from '../../../domain/teacher-account.ts'
import { downloadView, type ModuleView } from '../../dto.ts'
import type { Clock, IdGenerator, PackageArchiver, PackageRepository, PackageStorage } from '../../ports/index.ts'

export type ModuleDeps = {
  packages: PackageRepository
  storage: PackageStorage
  archiver: PackageArchiver
  clock: Clock
  ids: IdGenerator
}

const requireEditor = (account: TeacherAccount) => {
  if (account.role !== 'editor') {
    throw new DomainError('forbidden', 'editor_only', 'Solo el equipo de contenidos publica los módulos oficiales.')
  }
}

/**
 * RF-44 y CU-10: el equipo de contenidos (rol editor) publica una versión nueva de un módulo oficial.
 * El ZIP se revisa con las mismas reglas que la tablet; la versión debe ser mayor que la última
 * publicada y las anteriores se conservan.
 */
export class PublishOfficialModule {
  constructor(private readonly deps: ModuleDeps) {}

  async execute(account: TeacherAccount, zip: Uint8Array): Promise<ModuleView> {
    requireEditor(account)
    const files = this.deps.archiver.unzip(zip)
    if (!files.ok) throw new DomainError('unprocessable', files.code, files.message)
    const verified = verifyPackage(files.value, (bytes) => this.deps.archiver.sha256(bytes))
    if (!verified.ok) throw new DomainError('unprocessable', verified.code, verified.message)
    const manifest = verified.value
    if (manifest.kind !== 'module') {
      throw new DomainError('unprocessable', 'not_a_module', 'Ese paquete es un reto: los retos se crean en el panel.')
    }
    if (manifest.number < 0 || manifest.number > 9 || manifest.stop === '' || manifest.grade < 1 || manifest.grade > 6) {
      throw new DomainError('unprocessable', 'manifest_invalid', 'El módulo necesita grado, número (0 a 9) y parada.')
    }
    const previous = (await this.deps.packages.listVersions(manifest.id)).sort(newerFirst)[0]
    const version = parseVersion(manifest.version)
    if (previous && version.ok) {
      const before = parseVersion(previous.version)
      if (before.ok && compareVersions(version.value, before.value) <= 0) {
        throw new DomainError(
          'conflict',
          'version_not_newer',
          `Ya está publicada la versión ${previous.version}: sube una versión mayor.`,
        )
      }
    }
    const storageKey = storageKeyFor(manifest.id, manifest.version)
    await this.deps.storage.put(storageKey, zip)
    const pack: PublishedPackage = {
      id: this.deps.ids.uuid(),
      packageId: manifest.id,
      kind: 'module',
      title: manifest.title,
      area: manifest.area,
      grade: manifest.grade,
      number: manifest.number,
      chapter: manifest.chapter,
      stop: manifest.stop,
      version: manifest.version,
      sizeBytes: zip.byteLength,
      sha256: this.deps.archiver.sha256(zip),
      storageKey,
      teacherCode: null,
      formatVersion: FORMAT_VERSION,
      minAppVersion: manifest.minAppVersion,
      status: 'published',
      publishedAt: this.deps.clock.now(),
      challengeId: null,
      publishedBy: account.id,
    }
    await this.deps.packages.add(pack)
    return (await new ListModules(this.deps).execute(account)).find((module) => module.packageId === manifest.id)!
  }
}

/** Los módulos oficiales con todas sus versiones (rol editor). */
export class ListModules {
  constructor(private readonly deps: Pick<ModuleDeps, 'packages'>) {}

  async execute(account: TeacherAccount): Promise<ModuleView[]> {
    requireEditor(account)
    const groups = new Map<string, PublishedPackage[]>()
    for (const pack of await this.deps.packages.listModules()) {
      groups.set(pack.packageId, [...(groups.get(pack.packageId) ?? []), pack])
    }
    return [...groups.values()]
      .map((versions) => {
        const sorted = versions.sort(newerFirst)
        const latest = sorted[0]!
        return {
          packageId: latest.packageId,
          title: latest.title,
          area: latest.area,
          grade: latest.grade,
          number: latest.number,
          chapter: latest.chapter,
          stop: latest.stop,
          versions: sorted.filter((pack) => pack.status === 'published').map(downloadView),
        }
      })
      .sort((a, b) => a.packageId.localeCompare(b.packageId))
  }
}
