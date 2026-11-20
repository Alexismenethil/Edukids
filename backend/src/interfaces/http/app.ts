import { existsSync } from 'node:fs'
import { join, resolve } from 'node:path'
import cookie from '@fastify/cookie'
import rateLimit from '@fastify/rate-limit'
import fastifyStatic from '@fastify/static'
import Fastify, { type FastifyInstance, type FastifyReply, type FastifyRequest } from 'fastify'
import type { Authenticate, Login, Logout, RegisterTeacher, UpdateProfile } from '../../application/use-cases/auth/teacher-auth.ts'
import type { GetPackageDownload, ListCatalog } from '../../application/use-cases/catalog/catalog-cases.ts'
import type {
  ArchiveChallenge,
  CreateChallenge,
  DuplicateChallenge,
  GetChallenge,
  ListChallenges,
  PublishChallenge,
  UpdateChallenge,
} from '../../application/use-cases/challenges/challenge-cases.ts'
import type { ListModules, PublishOfficialModule } from '../../application/use-cases/modules/module-cases.ts'
import type { TeacherAccount } from '../../domain/teacher-account.ts'
import { errorHandler, sendError } from './http-errors.ts'
import { authRoutes } from './routes/auth-routes.ts'
import { catalogRoutes } from './routes/catalog-routes.ts'
import { challengeRoutes } from './routes/challenge-routes.ts'
import { moduleRoutes } from './routes/module-routes.ts'

export type UseCases = {
  register: RegisterTeacher
  login: Login
  authenticate: Authenticate
  logout: Logout
  updateProfile: UpdateProfile
  listChallenges: ListChallenges
  getChallenge: GetChallenge
  createChallenge: CreateChallenge
  updateChallenge: UpdateChallenge
  duplicateChallenge: DuplicateChallenge
  archiveChallenge: ArchiveChallenge
  publishChallenge: PublishChallenge
  listCatalog: ListCatalog
  getPackageDownload: GetPackageDownload
  publishModule: PublishOfficialModule
  listModules: ListModules
}

export type HttpOptions = {
  /** Cookies solo por HTTPS (producción). */
  secureCookies: boolean
  /** Panel ya compilado (web/dist) que la API sirve en «/». */
  panelDir?: string
  /** Orígenes que pueden llamar a la API con la cookie de sesión, además del propio. */
  corsOrigins: string[]
  logger: boolean
  rateLimit: boolean
  version: string
}

export const SESSION_COOKIE = 'edukids_session'

declare module 'fastify' {
  interface FastifyRequest {
    account?: TeacherAccount
  }
  interface FastifyInstance {
    requireTeacher: (request: FastifyRequest, reply: FastifyReply) => Promise<unknown>
    startSession: (reply: FastifyReply, token: string, maxAgeSeconds: number) => void
    endSession: (reply: FastifyReply) => void
  }
}

const UNSAFE = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export async function buildApp(useCases: UseCases, options: HttpOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: options.logger ? { level: 'info', redact: ['req.headers.cookie', 'req.headers.authorization'] } : false,
    trustProxy: true,
    bodyLimit: 1024 * 1024,
  })
  app.setErrorHandler(errorHandler)
  await app.register(cookie)
  await app.register(rateLimit, {
    global: false,
    errorResponseBuilder: (_request, context) => ({
      statusCode: 429,
      error: { code: 'too_many_requests', message: `Hay demasiadas consultas. Vuelve a intentarlo en ${Math.ceil(context.ttl / 1000)} segundos.` },
    }),
  })

  const allowed = new Set(options.corsOrigins)
  app.addHook('onRequest', async (request, reply) => {
    const origin = request.headers.origin
    if (origin && allowed.has(origin)) {
      reply.header('Access-Control-Allow-Origin', origin)
      reply.header('Access-Control-Allow-Credentials', 'true')
      reply.header('Vary', 'Origin')
      if (request.method === 'OPTIONS') {
        reply.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        reply.header('Access-Control-Allow-Headers', 'Content-Type')
        return reply.status(204).send()
      }
    }
    // Contra CSRF: además de la cookie SameSite=Strict, los cambios solo se aceptan desde el panel.
    if (UNSAFE.has(request.method) && request.url.startsWith('/v1/') && origin) {
      const own = `${request.protocol}://${request.headers.host ?? ''}`
      if (origin !== own && !allowed.has(origin)) {
        return sendError(reply, 403, 'origin_not_allowed', 'Esta acción solo se puede hacer desde el panel de EduKids.')
      }
    }
  })
  app.addHook('onSend', async (_request, reply) => {
    reply.header('X-Content-Type-Options', 'nosniff')
    reply.header('Referrer-Policy', 'same-origin')
    reply.header('X-Frame-Options', 'DENY')
  })

  app.decorate('startSession', (reply: FastifyReply, token: string, maxAgeSeconds: number) => {
    reply.setCookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'strict',
      secure: options.secureCookies,
      path: '/',
      maxAge: maxAgeSeconds,
    })
  })
  app.decorate('endSession', (reply: FastifyReply) => {
    reply.clearCookie(SESSION_COOKIE, { path: '/', httpOnly: true, sameSite: 'strict', secure: options.secureCookies })
  })
  app.decorate('requireTeacher', async (request: FastifyRequest, reply: FastifyReply) => {
    const token = request.cookies[SESSION_COOKIE]
    const session = await useCases.authenticate.execute(token)
    if (!session) {
      if (token) app.endSession(reply)
      return sendError(reply, 401, 'session_expired', 'Tu sesión terminó. Vuelve a iniciar sesión.')
    }
    request.account = session.account
    if (session.maxAgeSeconds !== null && token) app.startSession(reply, token, session.maxAgeSeconds)
  })

  app.get('/v1/health', async () => ({ status: 'ok', version: options.version }))
  await app.register(catalogRoutes(useCases, options))
  await app.register(authRoutes(useCases, options))
  await app.register(challengeRoutes(useCases))
  await app.register(moduleRoutes(useCases))

  const panel = options.panelDir ? resolve(options.panelDir) : null
  if (panel && existsSync(join(panel, 'index.html'))) {
    await app.register(fastifyStatic, { root: panel, wildcard: false, index: 'index.html' })
    // El panel es una aplicación de una sola página: cualquier ruta que no sea de la API abre el panel.
    app.setNotFoundHandler((request, reply) => {
      if (request.method === 'GET' && !request.url.startsWith('/v1/')) return reply.sendFile('index.html')
      return sendError(reply, 404, 'not_found', 'No encontramos lo que buscas.')
    })
  } else {
    app.setNotFoundHandler((_request, reply) => sendError(reply, 404, 'not_found', 'No encontramos lo que buscas.'))
  }
  return app
}
