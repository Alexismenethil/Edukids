import { MAX_PACKAGE_BYTES } from '@edukids/shared'
import type { FastifyPluginAsync } from 'fastify'
import type { UseCases } from '../app.ts'
import { sendError } from '../http-errors.ts'

/** Módulos oficiales (RF-44): el equipo de contenidos sube el ZIP de una versión nueva. */
export const moduleRoutes =
  (useCases: UseCases): FastifyPluginAsync =>
  async (app) => {
    app.addContentTypeParser(['application/zip', 'application/octet-stream'], { parseAs: 'buffer', bodyLimit: MAX_PACKAGE_BYTES }, (_request, body, done) =>
      done(null, body),
    )
    app.addHook('preHandler', app.requireTeacher)

    app.get('/v1/modules', async (request) => ({ modules: await useCases.listModules.execute(request.account!) }))

    app.post('/v1/modules', { bodyLimit: MAX_PACKAGE_BYTES }, async (request, reply) => {
      if (!(request.body instanceof Buffer)) {
        return sendError(reply, 415, 'zip_required', 'Sube el paquete como archivo .zip.')
      }
      const module = await useCases.publishModule.execute(request.account!, new Uint8Array(request.body))
      return reply.status(201).send({ module })
    })
  }
