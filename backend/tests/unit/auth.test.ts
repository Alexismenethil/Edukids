import { isTeacherCode } from '@edukids/shared'
import { describe, expect, it } from 'vitest'
import { DomainError } from '../../src/domain/errors.ts'
import { passwordProblem } from '../../src/domain/teacher-account.ts'
import { Argon2PasswordHasher } from '../../src/infrastructure/security/security.ts'
import { composeUseCases } from '../../src/main/composition-root.ts'
import { memoryAdapters } from '../support/test-kit.ts'

const registration = {
  name: '  Rosa   Quispe ',
  email: ' Rosa@Colegio.PE ',
  password: 'quinua-2026',
  institutionName: 'I.E. N.° 38984-22',
  grade: 6,
}

const failure = async (promise: Promise<unknown>): Promise<DomainError> => {
  try {
    await promise
  } catch (error) {
    if (error instanceof DomainError) return error
    throw error
  }
  throw new Error('se esperaba un error')
}

describe('cuentas docentes (RF-02)', () => {
  it('registra al docente con un código para la tablet y abre la sesión', async () => {
    const adapters = memoryAdapters()
    const cases = composeUseCases(adapters)
    const signedIn = await cases.register.execute(registration)
    expect(signedIn.teacher).toMatchObject({ name: 'Rosa Quispe', email: 'rosa@colegio.pe', grade: 6, role: 'teacher' })
    expect(isTeacherCode(signedIn.teacher.teacherCode)).toBe(true)
    expect(signedIn.token.length).toBeGreaterThan(30)
    expect(adapters.teachers.accounts.size).toBe(1)
    const session = await cases.authenticate.execute(signedIn.token)
    expect(session?.account.email).toBe('rosa@colegio.pe')
  })

  it('pide datos válidos y no repite correos', async () => {
    const cases = composeUseCases(memoryAdapters())
    const invalid = await failure(cases.register.execute({ ...registration, email: 'rosa', password: '1234' }))
    expect(invalid.code).toBe('invalid_fields')
    expect(invalid.details).toEqual({ fields: { email: 'Revisa tu correo.', password: 'Usa al menos 8 caracteres.' } })
    await cases.register.execute(registration)
    expect((await failure(cases.register.execute(registration))).code).toBe('email_taken')
  })

  it('rechaza contraseñas fáciles', () => {
    expect(passwordProblem('aaaaaaaaaa')).toBe('No repitas el mismo carácter.')
    expect(passwordProblem('12345678')).toBe('Es una contraseña muy fácil de adivinar.')
    expect(passwordProblem('rosaquispe1', 'rosaquispe@colegio.pe')).toBe('No uses tu correo como contraseña.')
    expect(passwordProblem('quinua-2026')).toBe('')
  })

  it('no dice si el correo existe y bloquea 15 minutos tras 5 intentos (RNF-08)', async () => {
    const adapters = memoryAdapters()
    const cases = composeUseCases(adapters)
    await cases.register.execute(registration)
    const unknown = await failure(cases.login.execute({ email: 'nadie@colegio.pe', password: 'x' }))
    const wrong = await failure(cases.login.execute({ email: 'rosa@colegio.pe', password: 'x' }))
    expect(unknown.message).toBe(wrong.message)
    for (let i = 0; i < 3; i += 1) await failure(cases.login.execute({ email: 'rosa@colegio.pe', password: 'x' }))
    const locked = await failure(cases.login.execute({ email: 'rosa@colegio.pe', password: 'x' }))
    expect(locked.kind).toBe('locked')
    expect(locked.message).toBe('Hubo muchos intentos. Vuelve a intentarlo en 15 minutos.')
    // Bloqueada, ni siquiera la contraseña correcta entra.
    expect((await failure(cases.login.execute({ email: 'rosa@colegio.pe', password: 'quinua-2026' }))).kind).toBe('locked')
    adapters.clock.advance(15)
    const signedIn = await cases.login.execute({ email: 'rosa@colegio.pe', password: 'quinua-2026' })
    expect(signedIn.teacher.email).toBe('rosa@colegio.pe')
  })

  it('la sesión vence tras 2 horas sin uso y nunca dura más de 12', async () => {
    const adapters = memoryAdapters()
    const cases = composeUseCases(adapters)
    const { token } = await cases.register.execute(registration)
    adapters.clock.advance(119)
    expect(await cases.authenticate.execute(token)).not.toBeNull()
    for (let hour = 0; hour < 10; hour += 1) {
      adapters.clock.advance(60)
      expect(await cases.authenticate.execute(token)).not.toBeNull()
    }
    adapters.clock.advance(60)
    expect(await cases.authenticate.execute(token)).toBeNull()
    const second = await cases.login.execute({ email: 'rosa@colegio.pe', password: 'quinua-2026' })
    adapters.clock.advance(121)
    expect(await cases.authenticate.execute(second.token)).toBeNull()
    await cases.logout.execute(second.token)
  })

  it('guarda la contraseña con Argon2id', async () => {
    const hasher = new Argon2PasswordHasher()
    const hash = await hasher.hash('quinua-2026')
    expect(hash.startsWith('$argon2id$')).toBe(true)
    expect(await hasher.verify(hash, 'quinua-2026')).toBe(true)
    expect(await hasher.verify(hash, 'otra-clave')).toBe(false)
    expect(await hasher.verify('no-es-un-hash', 'otra-clave')).toBe(false)
  })
})
