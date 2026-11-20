/**
 * Sesión del panel con vida corta (RNF-08): dura 2 horas desde el último uso y nunca más de 12 horas
 * desde que se inició. Solo se guarda el SHA-256 del token; el token viaja en una cookie httpOnly.
 */
export type TeacherSession = {
  tokenHash: string
  teacherId: string
  createdAt: Date
  lastSeenAt: Date
  expiresAt: Date
}

export const SESSION_IDLE_MINUTES = 120
export const SESSION_MAX_HOURS = 12
/** Para no escribir en la base en cada petición: se renueva como mucho una vez por minuto. */
export const SESSION_TOUCH_SECONDS = 60

const minutes = (count: number) => count * 60_000

export function newSession(tokenHash: string, teacherId: string, now: Date): TeacherSession {
  return { tokenHash, teacherId, createdAt: now, lastSeenAt: now, expiresAt: new Date(now.getTime() + minutes(SESSION_IDLE_MINUTES)) }
}

export const isExpired = (session: TeacherSession, now: Date): boolean => session.expiresAt.getTime() <= now.getTime()

export const needsTouch = (session: TeacherSession, now: Date): boolean =>
  now.getTime() - session.lastSeenAt.getTime() >= SESSION_TOUCH_SECONDS * 1000

/** Renueva la sesión por el uso, sin pasar el máximo desde que se inició. */
export function touchSession(session: TeacherSession, now: Date): TeacherSession {
  const limit = session.createdAt.getTime() + minutes(SESSION_MAX_HOURS * 60)
  return { ...session, lastSeenAt: now, expiresAt: new Date(Math.min(now.getTime() + minutes(SESSION_IDLE_MINUTES), limit)) }
}

/** Segundos que le quedan, para la cookie. */
export const secondsLeft = (session: TeacherSession, now: Date): number =>
  Math.max(0, Math.floor((session.expiresAt.getTime() - now.getTime()) / 1000))
