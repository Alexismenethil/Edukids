import { createHash } from 'node:crypto'
import { checksumsFile, SAMPLE_CHALLENGES, type ChallengeContent } from '@edukids/shared'
import type { Clock, IdGenerator, PasswordHasher, RandomSource } from '../../src/application/ports/index.ts'
import type { TeacherAccount } from '../../src/domain/teacher-account.ts'
import { buildApp, type HttpOptions } from '../../src/interfaces/http/app.ts'
import {
  InMemoryChallengeRepository,
  InMemoryPackageRepository,
  InMemorySessionRepository,
  InMemoryTeacherRepository,
} from '../../src/infrastructure/memory/memory-repositories.ts'
import { InMemoryPackageStorage } from '../../src/infrastructure/memory/memory-repositories.ts'
import { ZipArchiver } from '../../src/infrastructure/packaging/zip-archiver.ts'
import { RandomTokenService } from '../../src/infrastructure/security/security.ts'
import { composeUseCases, type Adapters } from '../../src/main/composition-root.ts'

/** Reloj que se mueve a mano. */
export class FakeClock implements Clock {
  constructor(public current = new Date('2026-11-17T12:00:00.000Z')) {}
  now() {
    return new Date(this.current)
  }
  advance(minutes: number) {
    this.current = new Date(this.current.getTime() + minutes * 60_000)
  }
}

/** Identificadores y azar predecibles. */
export class SequenceIds implements IdGenerator, RandomSource {
  private counter = 0
  private seed = 11
  uuid() {
    this.counter += 1
    return `00000000-0000-4000-8000-${String(this.counter).padStart(12, '0')}`
  }
  index(size: number) {
    this.seed = (this.seed * 7 + 3) % 1009
    return this.seed % size
  }
}

/** Hash rápido para las pruebas (la API usa Argon2id). */
export class FakeHasher implements PasswordHasher {
  async hash(password: string) {
    return `hashed:${password}`
  }
  async verify(hash: string, password: string) {
    return hash === `hashed:${password}`
  }
}

export function memoryAdapters(): Adapters & {
  clock: FakeClock
  teachers: InMemoryTeacherRepository
  packages: InMemoryPackageRepository
  storage: InMemoryPackageStorage
  challenges: InMemoryChallengeRepository
} {
  const ids = new SequenceIds()
  return {
    teachers: new InMemoryTeacherRepository(),
    sessions: new InMemorySessionRepository(),
    challenges: new InMemoryChallengeRepository(),
    packages: new InMemoryPackageRepository(),
    storage: new InMemoryPackageStorage(),
    archiver: new ZipArchiver(),
    hasher: new FakeHasher(),
    tokens: new RandomTokenService(),
    clock: new FakeClock(),
    ids,
    random: ids,
    settings: { challengeMinAppVersion: '0.2.0' },
  }
}

export const HTTP_OPTIONS: HttpOptions = {
  secureCookies: false,
  corsOrigins: ['http://localhost:5173'],
  logger: false,
  rateLimit: false,
  version: '0.1.0-test',
}

export async function testApp(options: Partial<HttpOptions> = {}) {
  const adapters = memoryAdapters()
  const useCases = composeUseCases(adapters)
  const app = await buildApp(useCases, { ...HTTP_OPTIONS, ...options })
  return { app, adapters, useCases }
}

export const sampleContent = (area: keyof typeof SAMPLE_CHALLENGES = 'math'): ChallengeContent =>
  structuredClone(SAMPLE_CHALLENGES[area])

export const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')

/** Una cuenta lista, sin pasar por el registro. */
export function account(overrides: Partial<TeacherAccount> = {}): TeacherAccount {
  return {
    id: '10000000-0000-4000-8000-000000000001',
    email: 'rosa@colegio.pe',
    name: 'Rosa Quispe',
    institutionName: 'I.E. N.° 38984-22',
    grade: 6,
    passwordHash: 'hashed:quinua-2026',
    teacherCode: 'K7M3QX',
    role: 'teacher',
    status: 'active',
    failedLogins: 0,
    lockedUntil: null,
    createdAt: new Date('2026-11-01T00:00:00.000Z'),
    ...overrides,
  }
}

/** ZIP de un módulo oficial válido (formato v1) para las pruebas del rol editor. */
export function moduleZip(version = '1.0.0', changes: Record<string, unknown> = {}): Uint8Array {
  const encode = (value: unknown) => new TextEncoder().encode(JSON.stringify(value, null, 2))
  const manifest = {
    format_version: '1.0',
    id: 'mod-math-6-02',
    kind: 'module',
    title: 'Proporciones en Quinua',
    area: 'math',
    grade: 6,
    number: 2,
    chapter: 'sierra',
    stop: 'quinua',
    version,
    min_app_version: '0.1.0',
    author: { type: 'official' },
    created_at: '2026-11-17T00:00:00Z',
    competencies: ['MAT.REGULARIDAD'],
    levels: [{ id: 'L01', kind: 'short', mechanic: 'chase', file: 'levels/l01.json', estimated_minutes: 4, lives: 3 }],
    ...changes,
  }
  const level = { id: 'L01', title: 'Mitades en la feria', guide_intro: ['¡Vamos!'], items: [SAMPLE_CHALLENGES.math.items[0]] }
  const files: Record<string, Uint8Array> = { 'manifest.json': encode(manifest), 'levels/l01.json': encode(level) }
  files['checksums.sha256'] = new TextEncoder().encode(
    checksumsFile(Object.entries(files).map(([path, bytes]) => ({ path, sha256: sha256(bytes) }))),
  )
  return new ZipArchiver().zip(
    Object.entries(files).map(([path, bytes]) => ({ path, bytes })),
    new Date('2026-11-17T00:00:00Z'),
  )
}
