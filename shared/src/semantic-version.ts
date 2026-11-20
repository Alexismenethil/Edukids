import { fail, ok, type Result } from './result.ts'

/** Versión semántica MAYOR.MENOR.PARCHE de un paquete o de la aplicación («1.2.0»). */
export type SemanticVersion = { readonly major: number; readonly minor: number; readonly patch: number }

export type VersionBump = 'major' | 'minor' | 'patch'

/** Lee «1.2.3» (o «1.2», con parche 0), igual que la tablet. */
export function parseVersion(text: string): Result<SemanticVersion> {
  const parts = text.trim().split('.')
  const invalid = fail('version_invalid', `«${text}» no es una versión válida (debe ser como 1.0.0).`)
  if (parts.length < 2 || parts.length > 3) return invalid
  if (parts.some((part) => !/^\d+$/.test(part))) return invalid
  const [major, minor, patch] = parts.map(Number)
  return ok({ major: major ?? 0, minor: minor ?? 0, patch: patch ?? 0 })
}

/** -1 si `a` es anterior a `b`, 0 si es la misma y 1 si es posterior. */
export function compareVersions(a: SemanticVersion, b: SemanticVersion): -1 | 0 | 1 {
  for (const [x, y] of [
    [a.major, b.major],
    [a.minor, b.minor],
    [a.patch, b.patch],
  ] as const) {
    if (x !== y) return x < y ? -1 : 1
  }
  return 0
}

export const formatVersion = (version: SemanticVersion): string =>
  `${version.major}.${version.minor}.${version.patch}`

/** La versión siguiente: PATCH corrige textos, MINOR agrega ítems y MAJOR cambia la estructura. */
export function bumpVersion(version: SemanticVersion, bump: VersionBump): SemanticVersion {
  if (bump === 'major') return { major: version.major + 1, minor: 0, patch: 0 }
  if (bump === 'minor') return { major: version.major, minor: version.minor + 1, patch: 0 }
  return { major: version.major, minor: version.minor, patch: version.patch + 1 }
}
