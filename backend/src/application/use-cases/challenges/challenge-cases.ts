import {
  CHALLENGE_LIMITS,
  CHECKSUMS,
  checkChallenge,
  checksumsFile,
  challengePackageFiles,
  FORMAT_VERSION,
  personalDataWarnings,
  verifyPackage,
  type ChallengeContent,
} from '@edukids/shared'
import { DomainError } from '../../../domain/errors.ts'
import {
  hasUnpublishedChanges,
  nextVersion,
  packageIdOf,
  type Challenge,
} from '../../../domain/challenge.ts'
import { newerFirst, storageKeyFor, type PublishedPackage } from '../../../domain/published-package.ts'
import type { TeacherAccount } from '../../../domain/teacher-account.ts'
import { challengeSummary, challengeView, type ChallengeSummary, type ChallengeView, type PublishView } from '../../dto.ts'
import type {
  ChallengeRepository,
  Clock,
  ContentSettings,
  IdGenerator,
  PackageArchiver,
  PackageRepository,
  PackageStorage,
} from '../../ports/index.ts'

export type ChallengeDeps = {
  challenges: ChallengeRepository
  packages: PackageRepository
  storage: PackageStorage
  archiver: PackageArchiver
  clock: Clock
  ids: IdGenerator
  settings: ContentSettings
}

/** Base de los casos de uso de retos: cada docente solo ve y cambia los suyos. */
abstract class ChallengeCase {
  constructor(protected readonly deps: ChallengeDeps) {}

  protected async own(account: TeacherAccount, id: string): Promise<Challenge> {
    const challenge = await this.deps.challenges.find(id)
    if (!challenge || challenge.teacherId !== account.id || challenge.status === 'archived') {
      throw new DomainError('not_found', 'challenge_not_found', 'No encontramos ese reto.')
    }
    return challenge
  }

  protected async latestPackage(account: TeacherAccount, challenge: Challenge): Promise<PublishedPackage | null> {
    const versions = await this.deps.packages.listVersions(packageIdOf(challenge, account.teacherCode))
    return versions.filter((pack) => pack.status === 'published').sort(newerFirst)[0] ?? null
  }

  protected async view(account: TeacherAccount, challenge: Challenge): Promise<ChallengeView> {
    return challengeView(challenge, account.teacherCode, await this.latestPackage(account, challenge))
  }
}

/** Lista de los retos del docente, los más recientes primero. */
export class ListChallenges extends ChallengeCase {
  async execute(account: TeacherAccount): Promise<ChallengeSummary[]> {
    const challenges = await this.deps.challenges.listByTeacher(account.id)
    return challenges
      .filter((challenge) => challenge.status !== 'archived')
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map((challenge) => challengeSummary(challenge, account.teacherCode))
  }
}

export class GetChallenge extends ChallengeCase {
  async execute(account: TeacherAccount, id: string): Promise<ChallengeView> {
    return this.view(account, await this.own(account, id))
  }
}

/**
 * RF-39: crea un reto. Se guarda aunque esté incompleto (el borrador nunca se pierde), pero no se
 * publica mientras le falte la respuesta correcta o la retroalimentación.
 */
export class CreateChallenge extends ChallengeCase {
  async execute(account: TeacherAccount, content: ChallengeContent): Promise<ChallengeView> {
    const now = this.deps.clock.now()
    const challenge: Challenge = {
      id: this.deps.ids.uuid(),
      teacherId: account.id,
      number: await this.deps.challenges.nextNumber(account.id),
      content: normalized(content),
      status: 'draft',
      currentVersion: null,
      publishedContent: null,
      publishedAt: null,
      createdAt: now,
      updatedAt: now,
    }
    await this.deps.challenges.create(challenge)
    return this.view(account, challenge)
  }
}

export class UpdateChallenge extends ChallengeCase {
  async execute(account: TeacherAccount, id: string, content: ChallengeContent): Promise<ChallengeView> {
    const challenge = await this.own(account, id)
    const updated: Challenge = { ...challenge, content: normalized(content), updatedAt: this.deps.clock.now() }
    await this.deps.challenges.update(updated)
    return this.view(account, updated)
  }
}

/** Copia un reto como borrador nuevo (para hacer una variante sin tocar el publicado). */
export class DuplicateChallenge extends ChallengeCase {
  async execute(account: TeacherAccount, id: string): Promise<ChallengeView> {
    const source = await this.own(account, id)
    const title = `${source.content.title.trim()} (copia)`.slice(0, CHALLENGE_LIMITS.titleMax)
    return new CreateChallenge(this.deps).execute(account, { ...structuredClone(source.content), title })
  }
}

/** Quita el reto del panel y lo retira del catálogo; las tablets que ya lo tienen lo conservan. */
export class ArchiveChallenge extends ChallengeCase {
  async execute(account: TeacherAccount, id: string): Promise<void> {
    const challenge = await this.own(account, id)
    await this.deps.challenges.update({ ...challenge, status: 'archived', updatedAt: this.deps.clock.now() })
    await this.deps.packages.withdrawChallenge(challenge.id)
  }
}

/**
 * RF-41: publica el reto. Valida (RF-39), pide confirmar que no hay datos personales (RN-19), arma
 * el paquete del formato v1 con su `checksums.sha256`, lo revisa con las mismas reglas que la tablet,
 * calcula el SHA-256 del ZIP y lo agrega al catálogo con el código del docente.
 */
export class PublishChallenge extends ChallengeCase {
  async execute(account: TeacherAccount, id: string, confirmedNoPersonalData: boolean): Promise<PublishView> {
    const challenge = await this.own(account, id)
    const problems = checkChallenge(challenge.content)
    if (problems.length > 0) {
      throw new DomainError('unprocessable', 'challenge_incomplete', 'Al reto le faltan algunos datos antes de publicarlo.', {
        problems,
      })
    }
    if (!confirmedNoPersonalData) {
      throw new DomainError(
        'unprocessable',
        'confirmation_required',
        'Confirma que el reto no tiene nombres ni datos personales de tus estudiantes.',
        { warnings: personalDataWarnings(challenge.content) },
      )
    }
    const packageId = packageIdOf(challenge, account.teacherCode)
    const latest = await this.latestPackage(account, challenge)
    if (challenge.status === 'published' && latest && !hasUnpublishedChanges(challenge)) {
      return this.result(account, challenge, latest, true)
    }
    const now = this.deps.clock.now()
    const version = nextVersion(challenge)
    const files = challengePackageFiles({
      teacherCode: account.teacherCode,
      grade: account.grade,
      number: challenge.number,
      version,
      createdAt: now.toISOString(),
      minAppVersion: this.deps.settings.challengeMinAppVersion,
      content: challenge.content,
    }).map((file) => ({ path: file.path, bytes: new TextEncoder().encode(file.text) }))
    const archiver = this.deps.archiver
    const checksums = checksumsFile(files.map((file) => ({ path: file.path, sha256: archiver.sha256(file.bytes) })))
    files.push({ path: CHECKSUMS, bytes: new TextEncoder().encode(checksums) })
    const verified = verifyPackage(Object.fromEntries(files.map((file) => [file.path, file.bytes])), (bytes) =>
      archiver.sha256(bytes),
    )
    if (!verified.ok) throw new Error(`El paquete del reto no pasó la revisión: ${verified.message}`)
    const zip = archiver.zip(files, now)
    const storageKey = storageKeyFor(packageId, version)
    await this.deps.storage.put(storageKey, zip)
    const pack: PublishedPackage = {
      id: this.deps.ids.uuid(),
      packageId,
      kind: 'challenge',
      title: challenge.content.title.trim(),
      area: challenge.content.area,
      grade: account.grade,
      number: null,
      chapter: challenge.content.chapter,
      stop: null,
      version,
      sizeBytes: zip.byteLength,
      sha256: archiver.sha256(zip),
      storageKey,
      teacherCode: account.teacherCode,
      formatVersion: FORMAT_VERSION,
      minAppVersion: this.deps.settings.challengeMinAppVersion,
      status: 'published',
      publishedAt: now,
      challengeId: challenge.id,
      publishedBy: account.id,
    }
    await this.deps.packages.add(pack)
    const published: Challenge = {
      ...challenge,
      status: 'published',
      currentVersion: version,
      publishedContent: structuredClone(challenge.content),
      publishedAt: now,
    }
    await this.deps.challenges.update(published)
    return this.result(account, published, pack, false)
  }

  private result(account: TeacherAccount, challenge: Challenge, pack: PublishedPackage, unchanged: boolean): PublishView {
    const view = challengeView(challenge, account.teacherCode, pack)
    return {
      packageId: pack.packageId,
      version: pack.version,
      sizeBytes: pack.sizeBytes,
      sha256: pack.sha256,
      downloadPath: view.download?.path ?? '',
      unchanged,
      challenge: view,
    }
  }
}

/** Limpia espacios del título y del saludo; el resto se guarda tal cual lo escribió el docente. */
function normalized(content: ChallengeContent): ChallengeContent {
  return {
    ...content,
    title: content.title.replace(/\s+/g, ' ').trim(),
    guideIntro: content.guideIntro.map((line) => line.trim()).filter((line) => line !== ''),
    competencies: [...new Set(content.competencies)],
  }
}
