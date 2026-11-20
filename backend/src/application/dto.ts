import {
  checkChallenge,
  estimatedMinutes,
  personalDataWarnings,
  questionCount,
  type ChallengeContent,
  type ChallengeProblem,
  type PersonalDataWarning,
} from '@edukids/shared'
import { hasUnpublishedChanges, packageIdOf, type Challenge } from '../domain/challenge.ts'
import { downloadPathFor, type PublishedPackage } from '../domain/published-package.ts'
import type { TeacherAccount } from '../domain/teacher-account.ts'

/** Lo que los casos de uso devuelven a la interfaz: nunca las entidades tal cual. */

export type TeacherView = {
  id: string
  name: string
  email: string
  institutionName: string
  grade: number
  teacherCode: string
  role: TeacherAccount['role']
}

export const teacherView = (account: TeacherAccount): TeacherView => ({
  id: account.id,
  name: account.name,
  email: account.email,
  institutionName: account.institutionName,
  grade: account.grade,
  teacherCode: account.teacherCode,
  role: account.role,
})

export type DownloadView = { version: string; sizeBytes: number; sha256: string; path: string; publishedAt: string }

export const downloadView = (pack: PublishedPackage): DownloadView => ({
  version: pack.version,
  sizeBytes: pack.sizeBytes,
  sha256: pack.sha256,
  path: downloadPathFor(pack.packageId, pack.version),
  publishedAt: pack.publishedAt.toISOString(),
})

export type ChallengeSummary = {
  id: string
  number: number
  packageId: string
  title: string
  area: ChallengeContent['area']
  chapter: ChallengeContent['chapter']
  mechanic: ChallengeContent['mechanic']
  status: Challenge['status']
  questionCount: number
  estimatedMinutes: number
  currentVersion: string | null
  hasChanges: boolean
  /** Sin problemas: se puede publicar. */
  ready: boolean
  problemCount: number
  updatedAt: string
  publishedAt: string | null
}

export type ChallengeView = ChallengeSummary & {
  content: ChallengeContent
  problems: ChallengeProblem[]
  warnings: PersonalDataWarning[]
  download: DownloadView | null
}

export function challengeSummary(challenge: Challenge, teacherCode: string): ChallengeSummary {
  const problems = checkChallenge(challenge.content)
  return {
    id: challenge.id,
    number: challenge.number,
    packageId: packageIdOf(challenge, teacherCode),
    title: challenge.content.title,
    area: challenge.content.area,
    chapter: challenge.content.chapter,
    mechanic: challenge.content.mechanic,
    status: challenge.status,
    questionCount: questionCount(challenge.content.items),
    estimatedMinutes: estimatedMinutes(challenge.content.items),
    currentVersion: challenge.currentVersion,
    hasChanges: hasUnpublishedChanges(challenge),
    ready: problems.length === 0,
    problemCount: problems.length,
    updatedAt: challenge.updatedAt.toISOString(),
    publishedAt: challenge.publishedAt?.toISOString() ?? null,
  }
}

export function challengeView(challenge: Challenge, teacherCode: string, latest: PublishedPackage | null): ChallengeView {
  return {
    ...challengeSummary(challenge, teacherCode),
    content: challenge.content,
    problems: checkChallenge(challenge.content),
    warnings: personalDataWarnings(challenge.content),
    download: latest && latest.status === 'published' ? downloadView(latest) : null,
  }
}

export type PublishView = {
  packageId: string
  version: string
  sizeBytes: number
  sha256: string
  downloadPath: string
  /** No había cambios: se devuelve la versión que ya estaba publicada. */
  unchanged: boolean
  challenge: ChallengeView
}

export type ModuleView = {
  packageId: string
  title: string
  area: string
  grade: number
  number: number | null
  chapter: string
  stop: string | null
  versions: DownloadView[]
}
