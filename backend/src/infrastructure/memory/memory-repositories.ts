import type {
  ChallengeRepository,
  PackageRepository,
  PackageStorage,
  SessionRepository,
  StoredFile,
  TeacherRepository,
} from '../../application/ports/index.ts'
import type { Challenge } from '../../domain/challenge.ts'
import type { PublishedPackage } from '../../domain/published-package.ts'
import type { TeacherAccount } from '../../domain/teacher-account.ts'
import type { TeacherSession } from '../../domain/teacher-session.ts'

/** Adaptadores en memoria: para las pruebas y para probar la API sin PostgreSQL. */

const copy = <T>(value: T): T => structuredClone(value)

export class InMemoryTeacherRepository implements TeacherRepository {
  readonly accounts = new Map<string, TeacherAccount>()

  async findById(id: string) {
    const found = this.accounts.get(id)
    return found ? copy(found) : null
  }

  async findByEmail(email: string) {
    const found = [...this.accounts.values()].find((account) => account.email === email)
    return found ? copy(found) : null
  }

  async findByCode(teacherCode: string) {
    const found = [...this.accounts.values()].find((account) => account.teacherCode === teacherCode)
    return found ? copy(found) : null
  }

  async create(account: TeacherAccount) {
    const taken = [...this.accounts.values()].some(
      (other) => other.email === account.email || other.teacherCode === account.teacherCode,
    )
    if (taken) return false
    this.accounts.set(account.id, copy(account))
    return true
  }

  async update(account: TeacherAccount) {
    this.accounts.set(account.id, copy(account))
  }
}

export class InMemorySessionRepository implements SessionRepository {
  readonly sessions = new Map<string, TeacherSession>()

  async save(session: TeacherSession) {
    this.sessions.set(session.tokenHash, copy(session))
  }

  async find(tokenHash: string) {
    const found = this.sessions.get(tokenHash)
    return found ? copy(found) : null
  }

  async delete(tokenHash: string) {
    this.sessions.delete(tokenHash)
  }

  async deleteForTeacher(teacherId: string) {
    for (const [key, session] of this.sessions) if (session.teacherId === teacherId) this.sessions.delete(key)
  }
}

export class InMemoryChallengeRepository implements ChallengeRepository {
  readonly challenges = new Map<string, Challenge>()

  async nextNumber(teacherId: string) {
    const numbers = [...this.challenges.values()].filter((c) => c.teacherId === teacherId).map((c) => c.number)
    return Math.max(0, ...numbers) + 1
  }

  async create(challenge: Challenge) {
    this.challenges.set(challenge.id, copy(challenge))
  }

  async update(challenge: Challenge) {
    this.challenges.set(challenge.id, copy(challenge))
  }

  async find(id: string) {
    const found = this.challenges.get(id)
    return found ? copy(found) : null
  }

  async listByTeacher(teacherId: string) {
    return [...this.challenges.values()].filter((challenge) => challenge.teacherId === teacherId).map(copy)
  }
}

export class InMemoryPackageRepository implements PackageRepository {
  readonly packages: PublishedPackage[] = []

  async add(pack: PublishedPackage) {
    if (this.packages.some((other) => other.packageId === pack.packageId && other.version === pack.version)) {
      throw new Error(`La versión ${pack.version} de ${pack.packageId} ya existe.`)
    }
    this.packages.push(copy(pack))
  }

  async listPublished(grade: number, teacherCode: string | null) {
    return this.packages
      .filter(
        (pack) =>
          pack.status === 'published' &&
          pack.grade === grade &&
          (pack.kind === 'module' || (teacherCode !== null && pack.teacherCode === teacherCode)),
      )
      .map(copy)
  }

  async findVersion(packageId: string, version: string) {
    const found = this.packages.find((pack) => pack.packageId === packageId && pack.version === version)
    return found ? copy(found) : null
  }

  async listVersions(packageId: string) {
    return this.packages.filter((pack) => pack.packageId === packageId).map(copy)
  }

  async listModules() {
    return this.packages.filter((pack) => pack.kind === 'module').map(copy)
  }

  async withdrawChallenge(challengeId: string) {
    for (const pack of this.packages) if (pack.challengeId === challengeId) pack.status = 'withdrawn'
  }
}

export class InMemoryPackageStorage implements PackageStorage {
  readonly files = new Map<string, Uint8Array>()

  async put(key: string, bytes: Uint8Array) {
    this.files.set(key, bytes.slice())
  }

  async open(key: string): Promise<StoredFile | null> {
    const bytes = this.files.get(key)
    if (!bytes) return null
    return {
      size: bytes.byteLength,
      async *read(start: number, end: number) {
        yield bytes.subarray(start, end + 1)
      },
    }
  }

  async remove(key: string) {
    this.files.delete(key)
  }
}
