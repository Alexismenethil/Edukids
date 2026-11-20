import {
  challengeLevel,
  challengePackageId,
  formatVersion,
  bumpVersion,
  parseVersion,
  type ChallengeContent,
  type VersionBump,
} from '@edukids/shared'

/**
 * Reto guardado en la nube (RF-39): su contenido actual, el que se publicó la última vez y la versión.
 * Un reto publicado que se vuelve a editar queda con «cambios sin publicar» hasta que se publica otra vez.
 */
export type ChallengeStatus = 'draft' | 'published' | 'archived'

export type Challenge = {
  id: string
  teacherId: string
  number: number
  content: ChallengeContent
  status: ChallengeStatus
  currentVersion: string | null
  publishedContent: ChallengeContent | null
  publishedAt: Date | null
  createdAt: Date
  updatedAt: Date
}

export const FIRST_VERSION = '1.0.0'

export const packageIdOf = (challenge: Challenge, teacherCode: string): string =>
  challengePackageId(teacherCode, challenge.number)

/** Forma canónica del contenido: la misma que va al paquete (sin campos vacíos). */
const canonical = (content: ChallengeContent): string =>
  JSON.stringify({
    area: content.area,
    chapter: content.chapter,
    mechanic: content.mechanic,
    competencies: content.competencies,
    level: challengeLevel({ teacherCode: '', grade: 0, number: 0, version: '', createdAt: '', minAppVersion: '', content }),
  })

export const sameContent = (a: ChallengeContent, b: ChallengeContent): boolean => canonical(a) === canonical(b)

export const hasUnpublishedChanges = (challenge: Challenge): boolean =>
  challenge.status === 'published' &&
  (challenge.publishedContent === null || !sameContent(challenge.content, challenge.publishedContent))

/**
 * Qué tanto cambió (formato de paquete, «Versionado»): MAJOR si cambia el área, el capítulo o la
 * mecánica; MINOR si se agregan o quitan preguntas; PATCH si solo se corrigen textos.
 */
export function changeKind(before: ChallengeContent, after: ChallengeContent): VersionBump {
  if (before.area !== after.area || before.chapter !== after.chapter || before.mechanic !== after.mechanic) return 'major'
  const ids = (content: ChallengeContent) =>
    content.items.flatMap((item) => (item.type === 'reading_unit' ? [item.id, ...item.items.map((q) => q.id)] : [item.id])).sort()
  return JSON.stringify(ids(before)) === JSON.stringify(ids(after)) ? 'patch' : 'minor'
}

/** Versión de la próxima publicación. */
export function nextVersion(challenge: Challenge): string {
  if (challenge.currentVersion === null) return FIRST_VERSION
  const current = parseVersion(challenge.currentVersion)
  if (!current.ok) return FIRST_VERSION
  const kind = challenge.publishedContent ? changeKind(challenge.publishedContent, challenge.content) : 'minor'
  return formatVersion(bumpVersion(current.value, kind))
}
