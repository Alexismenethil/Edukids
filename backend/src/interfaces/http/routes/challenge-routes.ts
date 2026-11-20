import type { FastifyPluginAsync } from 'fastify'
import type { UseCases } from '../app.ts'
import { parse } from '../http-errors.ts'
import { challengeBody, idParams, publishBody } from '../schemas.ts'

/** Retos del docente (RF-39, RF-41 y RF-43). Cada docente solo ve y cambia los suyos. */
export const challengeRoutes =
  (useCases: UseCases): FastifyPluginAsync =>
  async (app) => {
    app.addHook('preHandler', app.requireTeacher)

    app.get('/v1/challenges', async (request) => ({ challenges: await useCases.listChallenges.execute(request.account!) }))

    app.post('/v1/challenges', async (request, reply) => {
      const challenge = await useCases.createChallenge.execute(request.account!, parse(challengeBody, request.body))
      return reply.status(201).send({ challenge })
    })

    app.get('/v1/challenges/:id', async (request) => {
      const { id } = parse(idParams, request.params)
      return { challenge: await useCases.getChallenge.execute(request.account!, id) }
    })

    app.put('/v1/challenges/:id', async (request) => {
      const { id } = parse(idParams, request.params)
      return { challenge: await useCases.updateChallenge.execute(request.account!, id, parse(challengeBody, request.body)) }
    })

    app.delete('/v1/challenges/:id', async (request, reply) => {
      const { id } = parse(idParams, request.params)
      await useCases.archiveChallenge.execute(request.account!, id)
      return reply.status(204).send()
    })

    app.post('/v1/challenges/:id/duplicate', async (request, reply) => {
      const { id } = parse(idParams, request.params)
      return reply.status(201).send({ challenge: await useCases.duplicateChallenge.execute(request.account!, id) })
    })

    app.post('/v1/challenges/:id/publish', async (request) => {
      const { id } = parse(idParams, request.params)
      const body = parse(publishBody, request.body ?? {})
      return { publication: await useCases.publishChallenge.execute(request.account!, id, body.confirmNoPersonalData) }
    })
  }
