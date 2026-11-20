import type { Result } from '@edukids/shared'
import type { Challenge } from '../../domain/challenge.ts'
import type { PublishedPackage } from '../../domain/published-package.ts'
import type { TeacherAccount } from '../../domain/teacher-account.ts'
import type { TeacherSession } from '../../domain/teacher-session.ts'

/** Puertos de la API: lo que los casos de uso necesitan del mundo exterior (Clean Architecture). */

export interface TeacherRepository {
  findById(id: string): Promise<TeacherAccount | null>
  findByEmail(email: string): Promise<TeacherAccount | null>
  findByCode(teacherCode: string): Promise<TeacherAccount | null>
  /** false si el correo o el código ya existen. */
  create(account: TeacherAccount): Promise<boolean>
  update(account: TeacherAccount): Promise<void>
}

export interface SessionRepository {
  save(session: TeacherSession): Promise<void>
  find(tokenHash: string): Promise<TeacherSession | null>
  delete(tokenHash: string): Promise<void>
  deleteForTeacher(teacherId: string): Promise<void>
}

export interface ChallengeRepository {
  /** El número siguiente para un reto nuevo del docente (1, 2, 3…). */
  nextNumber(teacherId: string): Promise<number>
  create(challenge: Challenge): Promise<void>
  update(challenge: Challenge): Promise<void>
  find(id: string): Promise<Challenge | null>
  listByTeacher(teacherId: string): Promise<Challenge[]>
}

export interface PackageRepository {
  add(pack: PublishedPackage): Promise<void>
  /** Los paquetes publicados de un grado: módulos y retos (de cualquier código). */
  listPublished(grade: number, teacherCode: string | null): Promise<PublishedPackage[]>
  findVersion(packageId: string, version: string): Promise<PublishedPackage | null>
  /** Todas las versiones de un paquete, publicadas o retiradas. */
  listVersions(packageId: string): Promise<PublishedPackage[]>
  listModules(): Promise<PublishedPackage[]>
  /** Retira del catálogo todas las versiones de un reto (las tablets que ya lo tienen lo conservan). */
  withdrawChallenge(challengeId: string): Promise<void>
}

/** Un archivo guardado que se puede leer por partes (descargas con Range, RF-45). */
export type StoredFile = {
  size: number
  read(start: number, end: number): AsyncIterable<Uint8Array>
}

export interface PackageStorage {
  put(key: string, bytes: Uint8Array): Promise<void>
  open(key: string): Promise<StoredFile | null>
  remove(key: string): Promise<void>
}

/** ZIP y SHA-256 de los paquetes. */
export interface PackageArchiver {
  /** ZIP con fecha fija: el mismo contenido da el mismo archivo y el mismo SHA-256. */
  zip(files: readonly { path: string; bytes: Uint8Array }[], date: Date): Uint8Array
  unzip(bytes: Uint8Array): Result<Record<string, Uint8Array>>
  sha256(bytes: Uint8Array): string
}

export interface PasswordHasher {
  hash(password: string): Promise<string>
  verify(hash: string, password: string): Promise<boolean>
}

export interface TokenService {
  /** Token aleatorio para la cookie. */
  newToken(): string
  /** SHA-256 del token: es lo único que se guarda. */
  digest(token: string): string
}

export interface Clock {
  now(): Date
}

export interface IdGenerator {
  uuid(): string
}

export interface RandomSource {
  /** Entero al azar entre 0 y size - 1. */
  index(size: number): number
}

/** Ajustes de la API que usan los casos de uso. */
export type ContentSettings = {
  /** Versión del juego que muestra los retos en el mapa. */
  challengeMinAppVersion: string
}
