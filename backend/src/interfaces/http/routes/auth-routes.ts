import type { FastifyPluginAsync } from 'fastify'
import { teacherView } from '../../../application/dto.ts'
import { SESSION_COOKIE, type HttpOptions, type UseCases } from '../app.ts'
import { parse } from '../http-errors.ts'
import { loginBody, profileBody, registerBody } from '../schemas.ts'

/** Cuentas del panel docente (RF-02): registro, inicio y cierre de sesión, y datos del docente. */
export const authRoutes =
  (useCases: UseCases, options: HttpOptions): FastifyPluginAsync =>
  async (app) => {
    // Pocos intentos por minuto desde cada dirección, además del bloqueo de la cuenta (RNF-08).
    const limit = (max: number) => ({ rateLimit: options.rateLimit ? { max, timeWindow: '1 minute' } : (false as const) })

    app.post('/v1/auth/register', { config: limit(10) }, async (request, reply) => {
      const signedIn = await useCases.register.execute(parse(registerBody, request.body))
      app.startSession(reply, signedIn.token, signedIn.maxAgeSeconds)
      return reply.status(201).send({ teacher: signedIn.teacher })
    })

    app.post('/v1/auth/login', { config: limit(10) }, async (request, reply) => {
      const signedIn = await useCases.login.execute(parse(loginBody, request.body))
      app.startSession(reply, signedIn.token, signedIn.maxAgeSeconds)
      return { teacher: signedIn.teacher }
    })

    app.post('/v1/auth/logout', async (request, reply) => {
      await useCases.logout.execute(request.cookies[SESSION_COOKIE])
      app.endSession(reply)
      return reply.status(204).send()
    })

    app.get('/v1/auth/me', { preHandler: app.requireTeacher }, async (request) => ({ teacher: teacherView(request.account!) }))

    app.put('/v1/auth/me', { preHandler: app.requireTeacher }, async (request) => ({
      teacher: await useCases.updateProfile.execute(request.account!, parse(profileBody, request.body)),
    }))
  }
