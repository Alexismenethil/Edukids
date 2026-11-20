import { isTeacherCode, newTeacherCode } from '@edukids/shared'
import { DomainError } from '../../../domain/errors.ts'
import {
  afterFailedLogin,
  afterSuccessfulLogin,
  INSTITUTION_MAX,
  isEmail,
  isLocked,
  minutesLocked,
  NAME_MAX,
  normalizeEmail,
  passwordProblem,
  type TeacherAccount,
} from '../../../domain/teacher-account.ts'
import { isExpired, needsTouch, newSession, secondsLeft, touchSession } from '../../../domain/teacher-session.ts'
import { teacherView, type TeacherView } from '../../dto.ts'
import type {
  Clock,
  IdGenerator,
  PasswordHasher,
  RandomSource,
  SessionRepository,
  TeacherRepository,
  TokenService,
} from '../../ports/index.ts'

/** Sesión recién creada: el token va solo en la cookie. */
export type SignedIn = { teacher: TeacherView; token: string; maxAgeSeconds: number }

export type AuthDeps = {
  teachers: TeacherRepository
  sessions: SessionRepository
  hasher: PasswordHasher
  tokens: TokenService
  clock: Clock
  ids: IdGenerator
  random: RandomSource
}

const WRONG = 'Correo o contraseña incorrectos.'

async function startSession(deps: AuthDeps, account: TeacherAccount): Promise<SignedIn> {
  const token = deps.tokens.newToken()
  const now = deps.clock.now()
  const session = newSession(deps.tokens.digest(token), account.id, now)
  await deps.sessions.save(session)
  return { teacher: teacherView(account), token, maxAgeSeconds: secondsLeft(session, now) }
}

export type RegisterRequest = { name: string; email: string; password: string; institutionName: string; grade: number }

/** RF-02: el docente crea su cuenta y recibe su código para la tablet. */
export class RegisterTeacher {
  constructor(private readonly deps: AuthDeps) {}

  async execute(request: RegisterRequest): Promise<SignedIn> {
    const email = normalizeEmail(request.email)
    const name = request.name.trim().replace(/\s+/g, ' ')
    const institutionName = request.institutionName.trim().replace(/\s+/g, ' ')
    const fields: Record<string, string> = {}
    if (name.length < 2 || name.length > NAME_MAX) fields.name = 'Escribe tu nombre.'
    if (!isEmail(email)) fields.email = 'Revisa tu correo.'
    const weak = passwordProblem(request.password, email)
    if (weak !== '') fields.password = weak
    if (institutionName.length > INSTITUTION_MAX) fields.institutionName = 'El nombre de la institución es muy largo.'
    if (!Number.isInteger(request.grade) || request.grade < 1 || request.grade > 6) fields.grade = 'Elige un grado del 1.° al 6.°.'
    if (Object.keys(fields).length > 0) throw new DomainError('invalid', 'invalid_fields', 'Revisa los datos marcados.', { fields })
    if (await this.deps.teachers.findByEmail(email)) {
      throw new DomainError('conflict', 'email_taken', 'Ya hay una cuenta con ese correo. Inicia sesión.', {
        fields: { email: 'Ya hay una cuenta con ese correo.' },
      })
    }
    const passwordHash = await this.deps.hasher.hash(request.password)
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const teacherCode = newTeacherCode((size) => this.deps.random.index(size))
      if (!isTeacherCode(teacherCode) || (await this.deps.teachers.findByCode(teacherCode))) continue
      const account: TeacherAccount = {
        id: this.deps.ids.uuid(),
        email,
        name,
        institutionName,
        grade: request.grade,
        passwordHash,
        teacherCode,
        role: 'teacher',
        status: 'active',
        failedLogins: 0,
        lockedUntil: null,
        createdAt: this.deps.clock.now(),
      }
      if (await this.deps.teachers.create(account)) return startSession(this.deps, account)
      if (await this.deps.teachers.findByEmail(email)) {
        throw new DomainError('conflict', 'email_taken', 'Ya hay una cuenta con ese correo. Inicia sesión.')
      }
    }
    throw new Error('No se pudo generar un código de docente libre.')
  }
}

export type LoginRequest = { email: string; password: string }

/** RF-02: inicio de sesión con bloqueo de 15 minutos tras 5 intentos fallidos (RNF-08). */
export class Login {
  /** Un hash de verdad para gastar el mismo tiempo cuando el correo no existe. */
  private decoy: Promise<string> | null = null

  constructor(private readonly deps: AuthDeps) {}

  async execute(request: LoginRequest): Promise<SignedIn> {
    const now = this.deps.clock.now()
    const account = await this.deps.teachers.findByEmail(normalizeEmail(request.email))
    if (!account) {
      this.decoy ??= this.deps.hasher.hash('edukids-decoy-password')
      await this.deps.hasher.verify(await this.decoy, request.password)
      throw new DomainError('unauthorized', 'invalid_credentials', WRONG)
    }
    if (isLocked(account, now)) throw this.locked(account, now)
    const valid = await this.deps.hasher.verify(account.passwordHash, request.password)
    if (!valid) {
      const failed = afterFailedLogin(account, now)
      await this.deps.teachers.update(failed)
      if (isLocked(failed, now)) throw this.locked(failed, now)
      throw new DomainError('unauthorized', 'invalid_credentials', WRONG)
    }
    if (account.status !== 'active') {
      throw new DomainError('forbidden', 'account_disabled', 'Esta cuenta está desactivada. Escribe al equipo de EduKids.')
    }
    const updated = afterSuccessfulLogin(account)
    if (updated.failedLogins !== account.failedLogins || updated.lockedUntil !== account.lockedUntil) {
      await this.deps.teachers.update(updated)
    }
    return startSession(this.deps, updated)
  }

  private locked(account: TeacherAccount, now: Date): DomainError {
    const minutes = minutesLocked(account, now)
    return new DomainError(
      'locked',
      'account_locked',
      `Hubo muchos intentos. Vuelve a intentarlo en ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}.`,
      { minutes },
    )
  }
}

/** La cuenta de una sesión válida (renovándola por el uso), o null. */
export class Authenticate {
  constructor(private readonly deps: Pick<AuthDeps, 'teachers' | 'sessions' | 'tokens' | 'clock'>) {}

  async execute(token: string | undefined): Promise<{ account: TeacherAccount; maxAgeSeconds: number | null } | null> {
    if (!token || token.length > 200) return null
    const tokenHash = this.deps.tokens.digest(token)
    const session = await this.deps.sessions.find(tokenHash)
    const now = this.deps.clock.now()
    if (!session) return null
    if (isExpired(session, now)) {
      await this.deps.sessions.delete(tokenHash)
      return null
    }
    const account = await this.deps.teachers.findById(session.teacherId)
    if (!account || account.status !== 'active') return null
    if (!needsTouch(session, now)) return { account, maxAgeSeconds: null }
    const touched = touchSession(session, now)
    await this.deps.sessions.save(touched)
    return { account, maxAgeSeconds: secondsLeft(touched, now) }
  }
}

export class Logout {
  constructor(private readonly deps: Pick<AuthDeps, 'sessions' | 'tokens'>) {}

  async execute(token: string | undefined): Promise<void> {
    if (token) await this.deps.sessions.delete(this.deps.tokens.digest(token))
  }
}

export type ProfileRequest = { name: string; institutionName: string; grade: number }

/** El docente corrige su nombre, su institución o el grado que enseña. */
export class UpdateProfile {
  constructor(private readonly deps: Pick<AuthDeps, 'teachers'>) {}

  async execute(account: TeacherAccount, request: ProfileRequest): Promise<TeacherView> {
    const name = request.name.trim().replace(/\s+/g, ' ')
    const institutionName = request.institutionName.trim().replace(/\s+/g, ' ')
    const fields: Record<string, string> = {}
    if (name.length < 2 || name.length > NAME_MAX) fields.name = 'Escribe tu nombre.'
    if (institutionName.length > INSTITUTION_MAX) fields.institutionName = 'El nombre de la institución es muy largo.'
    if (!Number.isInteger(request.grade) || request.grade < 1 || request.grade > 6) fields.grade = 'Elige un grado del 1.° al 6.°.'
    if (Object.keys(fields).length > 0) throw new DomainError('invalid', 'invalid_fields', 'Revisa los datos marcados.', { fields })
    const updated = { ...account, name, institutionName, grade: request.grade }
    await this.deps.teachers.update(updated)
    return teacherView(updated)
  }
}
