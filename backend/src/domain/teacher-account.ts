/**
 * Cuenta docente del panel (RF-02). Las tablets nunca inician sesión: solo usan el código público
 * (ADR-012). La contraseña se guarda con Argon2id y el inicio de sesión se bloquea un rato después
 * de varios intentos fallidos (RNF-08).
 */
export type TeacherRole = 'teacher' | 'editor'
export type AccountStatus = 'active' | 'disabled'

export type TeacherAccount = {
  id: string
  email: string
  name: string
  institutionName: string
  grade: number
  passwordHash: string
  teacherCode: string
  role: TeacherRole
  status: AccountStatus
  failedLogins: number
  lockedUntil: Date | null
  createdAt: Date
}

export const NAME_MAX = 80
export const INSTITUTION_MAX = 120
export const PASSWORD_MIN = 8
export const PASSWORD_MAX = 128
export const MAX_FAILED_LOGINS = 5
export const LOCK_MINUTES = 15

export const normalizeEmail = (email: string): string => email.trim().toLowerCase()

export const isEmail = (email: string): boolean => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254

/** Qué le falta a una contraseña, o «» si sirve. */
export function passwordProblem(password: string, email = ''): string {
  if (password.length < PASSWORD_MIN) return `Usa al menos ${PASSWORD_MIN} caracteres.`
  if (password.length > PASSWORD_MAX) return `Usa como máximo ${PASSWORD_MAX} caracteres.`
  if (/^(.)\1+$/.test(password)) return 'No repitas el mismo carácter.'
  if (['12345678', '123456789', 'password', 'contraseña', 'edukids123'].includes(password.toLowerCase())) {
    return 'Es una contraseña muy fácil de adivinar.'
  }
  const local = normalizeEmail(email).split('@')[0] ?? ''
  if (local.length >= 4 && password.toLowerCase().includes(local)) return 'No uses tu correo como contraseña.'
  return ''
}

export const isLocked = (account: TeacherAccount, now: Date): boolean =>
  account.lockedUntil !== null && account.lockedUntil.getTime() > now.getTime()

/** Minutos que faltan para volver a intentar (al menos 1). */
export const minutesLocked = (account: TeacherAccount, now: Date): number =>
  Math.max(1, Math.ceil(((account.lockedUntil?.getTime() ?? 0) - now.getTime()) / 60_000))

/** Un intento fallido más: al quinto, la cuenta se bloquea 15 minutos. */
export function afterFailedLogin(account: TeacherAccount, now: Date): TeacherAccount {
  const failedLogins = account.failedLogins + 1
  if (failedLogins >= MAX_FAILED_LOGINS) {
    return { ...account, failedLogins: 0, lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000) }
  }
  return { ...account, failedLogins }
}

export const afterSuccessfulLogin = (account: TeacherAccount): TeacherAccount => ({
  ...account,
  failedLogins: 0,
  lockedUntil: null,
})
