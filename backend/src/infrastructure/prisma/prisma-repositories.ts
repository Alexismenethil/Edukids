import { PrismaPg } from '@prisma/adapter-pg'
import { Prisma, PrismaClient } from '@prisma/client'
import type { ChallengeContent, ItemDraft } from '@edukids/shared'
import type {
  ChallengeRepository,
  PackageRepository,
  SessionRepository,
  TeacherRepository,
} from '../../application/ports/index.ts'
import type { Challenge } from '../../domain/challenge.ts'
import type { PublishedPackage } from '../../domain/published-package.ts'
import type { TeacherAccount } from '../../domain/teacher-account.ts'
import type { TeacherSession } from '../../domain/teacher-session.ts'

/** Cliente de Prisma sobre PostgreSQL con un grupo de conexiones pequeño (la API es liviana). */
export function createPrisma(connectionString: string): PrismaClient {
  const adapter = new PrismaPg({
    connectionString,
    max: 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 8_000,
    application_name: 'edukids-api',
  })
  return new PrismaClient({ adapter })
}

const isUniqueViolation = (error: unknown): boolean =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'

type AccountRow = Prisma.TeacherAccountGetPayload<object>

const toAccount = (row: AccountRow): TeacherAccount => ({
  id: row.id,
  email: row.email,
  name: row.name,
  institutionName: row.institutionName,
  grade: row.grade,
  passwordHash: row.passwordHash,
  teacherCode: row.teacherCode,
  role: row.role,
  status: row.status,
  failedLogins: row.failedLogins,
  lockedUntil: row.lockedUntil,
  createdAt: row.createdAt,
})

export class PrismaTeacherRepository implements TeacherRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string) {
    const row = await this.prisma.teacherAccount.findUnique({ where: { id } })
    return row ? toAccount(row) : null
  }

  async findByEmail(email: string) {
    const row = await this.prisma.teacherAccount.findUnique({ where: { email } })
    return row ? toAccount(row) : null
  }

  async findByCode(teacherCode: string) {
    const row = await this.prisma.teacherAccount.findUnique({ where: { teacherCode } })
    return row ? toAccount(row) : null
  }

  async create(account: TeacherAccount) {
    try {
      await this.prisma.teacherAccount.create({ data: { ...account } })
      return true
    } catch (error) {
      if (isUniqueViolation(error)) return false
      throw error
    }
  }

  async update(account: TeacherAccount) {
    const { id, ...data } = account
    await this.prisma.teacherAccount.update({ where: { id }, data })
  }
}

export class PrismaSessionRepository implements SessionRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async save(session: TeacherSession) {
    await this.prisma.teacherSession.upsert({
      where: { tokenHash: session.tokenHash },
      create: session,
      update: { lastSeenAt: session.lastSeenAt, expiresAt: session.expiresAt },
    })
  }

  async find(tokenHash: string) {
    return this.prisma.teacherSession.findUnique({ where: { tokenHash } })
  }

  async delete(tokenHash: string) {
    await this.prisma.teacherSession.deleteMany({ where: { tokenHash } })
  }

  async deleteForTeacher(teacherId: string) {
    await this.prisma.teacherSession.deleteMany({ where: { teacherId } })
  }
}

const challengeInclude = { items: { orderBy: { position: 'asc' } } } as const
type ChallengeRow = Prisma.ChallengeGetPayload<{ include: typeof challengeInclude }>

const toChallenge = (row: ChallengeRow): Challenge => ({
  id: row.id,
  teacherId: row.teacherId,
  number: row.number,
  status: row.status,
  currentVersion: row.currentVersion,
  publishedContent: (row.publishedContent as ChallengeContent | null) ?? null,
  publishedAt: row.publishedAt,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
  content: {
    title: row.title,
    area: row.area as ChallengeContent['area'],
    chapter: row.chapter as ChallengeContent['chapter'],
    mechanic: row.mechanic as ChallengeContent['mechanic'],
    guideIntro: row.guideIntro as string[],
    competencies: row.competencies as string[],
    items: row.items.map((item) => item.content as unknown as ItemDraft),
  },
})

const json = (value: unknown) => value as Prisma.InputJsonValue

export class PrismaChallengeRepository implements ChallengeRepository {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly uuid: () => string,
  ) {}

  async nextNumber(teacherId: string) {
    const last = await this.prisma.challenge.aggregate({ where: { teacherId }, _max: { number: true } })
    return (last._max.number ?? 0) + 1
  }

  async create(challenge: Challenge) {
    await this.prisma.challenge.create({
      data: { ...this.columns(challenge), id: challenge.id, teacherId: challenge.teacherId, number: challenge.number, createdAt: challenge.createdAt, items: { create: this.items(challenge) } },
    })
  }

  async update(challenge: Challenge) {
    // Las preguntas se reemplazan enteras: el docente guarda el reto completo.
    await this.prisma.$transaction([
      this.prisma.challengeItem.deleteMany({ where: { challengeId: challenge.id } }),
      this.prisma.challenge.update({
        where: { id: challenge.id },
        data: { ...this.columns(challenge), items: { create: this.items(challenge) } },
      }),
    ])
  }

  async find(id: string) {
    const row = await this.prisma.challenge.findUnique({ where: { id }, include: challengeInclude })
    return row ? toChallenge(row) : null
  }

  async listByTeacher(teacherId: string) {
    const rows = await this.prisma.challenge.findMany({ where: { teacherId }, include: challengeInclude })
    return rows.map(toChallenge)
  }

  private columns(challenge: Challenge) {
    return {
      title: challenge.content.title,
      area: challenge.content.area,
      chapter: challenge.content.chapter,
      mechanic: challenge.content.mechanic,
      guideIntro: json(challenge.content.guideIntro),
      competencies: json(challenge.content.competencies),
      status: challenge.status,
      currentVersion: challenge.currentVersion,
      publishedContent: challenge.publishedContent === null ? Prisma.DbNull : json(challenge.publishedContent),
      publishedAt: challenge.publishedAt,
      updatedAt: challenge.updatedAt,
    }
  }

  private items(challenge: Challenge) {
    return challenge.content.items.map((item, position) => ({
      id: this.uuid(),
      position,
      type: item.type,
      content: json(item),
    }))
  }
}

type PackageRow = Prisma.PackageGetPayload<object>

const toPackage = (row: PackageRow): PublishedPackage => ({
  id: row.id,
  packageId: row.packageId,
  kind: row.kind,
  title: row.title,
  area: row.area,
  grade: row.grade,
  number: row.number,
  chapter: row.chapter,
  stop: row.stop,
  version: row.version,
  sizeBytes: row.sizeBytes,
  sha256: row.sha256,
  storageKey: row.storageKey,
  teacherCode: row.teacherCode,
  formatVersion: row.formatVersion,
  minAppVersion: row.minAppVersion,
  status: row.status,
  publishedAt: row.publishedAt,
  challengeId: row.challengeId,
  publishedBy: row.publishedBy,
})

export class PrismaPackageRepository implements PackageRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async add(pack: PublishedPackage) {
    await this.prisma.package.create({ data: pack })
  }

  async listPublished(grade: number, teacherCode: string | null) {
    const rows = await this.prisma.package.findMany({
      where: {
        grade,
        status: 'published',
        OR: [{ kind: 'module' }, ...(teacherCode ? [{ kind: 'challenge' as const, teacherCode }] : [])],
      },
    })
    return rows.map(toPackage)
  }

  async findVersion(packageId: string, version: string) {
    const row = await this.prisma.package.findUnique({ where: { packageId_version: { packageId, version } } })
    return row ? toPackage(row) : null
  }

  async listVersions(packageId: string) {
    return (await this.prisma.package.findMany({ where: { packageId } })).map(toPackage)
  }

  async listModules() {
    return (await this.prisma.package.findMany({ where: { kind: 'module' } })).map(toPackage)
  }

  async withdrawChallenge(challengeId: string) {
    await this.prisma.package.updateMany({ where: { challengeId }, data: { status: 'withdrawn' } })
  }
}
