import { AREAS, compareVersions, parseVersion, type PackageKind } from '@edukids/shared'

/**
 * Paquete publicado en el catálogo (RF-41, RF-44 y RF-45): un módulo oficial o el reto de un docente,
 * con su versión, tamaño y SHA-256. Se guardan todas las versiones; el catálogo muestra la última.
 */
export type PackageStatus = 'published' | 'withdrawn'

export type PublishedPackage = {
  id: string
  packageId: string
  kind: PackageKind
  title: string
  area: string
  grade: number
  number: number | null
  chapter: string
  stop: string | null
  version: string
  sizeBytes: number
  sha256: string
  storageKey: string
  teacherCode: string | null
  formatVersion: string
  minAppVersion: string
  status: PackageStatus
  publishedAt: Date
  challengeId: string | null
  publishedBy: string | null
}

/** Dónde se guarda el ZIP: una carpeta por paquete y el nombre del formato (`<id>-<versión>.zip`). */
export const storageKeyFor = (packageId: string, version: string): string => `${packageId}/${packageId}-${version}.zip`

export const downloadPathFor = (packageId: string, version: string): string =>
  `/v1/packages/${encodeURIComponent(packageId)}/${encodeURIComponent(version)}/download`

const versionOf = (text: string) => {
  const parsed = parseVersion(text)
  return parsed.ok ? parsed.value : { major: 0, minor: 0, patch: 0 }
}

export const newerFirst = (a: PublishedPackage, b: PublishedPackage): number =>
  compareVersions(versionOf(b.version), versionOf(a.version))

/** La última versión publicada de cada paquete. */
export function latestVersions(packages: readonly PublishedPackage[]): PublishedPackage[] {
  const latest = new Map<string, PublishedPackage>()
  for (const pack of packages) {
    if (pack.status !== 'published') continue
    const current = latest.get(pack.packageId)
    if (!current || newerFirst(pack, current) < 0) latest.set(pack.packageId, pack)
  }
  return [...latest.values()]
}

/**
 * Lo que ve una tablet (RF-06 y RN-15): los módulos del grado y solo los retos de su código, en la
 * última versión. Primero los módulos por área y número; después los retos, los más nuevos primero.
 */
export function catalogFor(
  packages: readonly PublishedPackage[],
  grade: number,
  teacherCode: string | null,
): PublishedPackage[] {
  const visible = packages.filter(
    (pack) => pack.grade === grade && (pack.kind === 'module' || (teacherCode !== null && pack.teacherCode === teacherCode)),
  )
  const area = (pack: PublishedPackage) => AREAS.indexOf(pack.area as (typeof AREAS)[number])
  return latestVersions(visible).sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === 'module' ? -1 : 1
    if (a.kind === 'module') return area(a) - area(b) || (a.number ?? 0) - (b.number ?? 0) || a.packageId.localeCompare(b.packageId)
    return b.publishedAt.getTime() - a.publishedAt.getTime()
  })
}
