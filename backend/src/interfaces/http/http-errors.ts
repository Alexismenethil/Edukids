import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify'
import { type z, ZodError } from 'zod'
import { DomainError, type ErrorKind } from '../../domain/errors.ts'

/** Todas las respuestas de error tienen la misma forma: { error: { code, message, details? } }. */
const STATUS: Record<ErrorKind, number> = {
  invalid: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  unprocessable: 422,
  locked: 429,
}

const MESSAGES: Record<number, string> = {
  400: 'Revisa los datos enviados.',
  401: 'Tu sesión terminó. Vuelve a iniciar sesión.',
  403: 'No tienes permiso para hacer esto.',
  404: 'No encontramos lo que buscas.',
  413: 'El archivo es demasiado grande.',
  415: 'Ese tipo de archivo no se puede subir.',
  429: 'Hay demasiadas consultas. Espera un minuto y vuelve a intentarlo.',
}

/** Valida con Zod; si no cumple, responde 400 con los campos que hay que revisar. */
export function parse<T extends z.ZodType>(schema: T, value: unknown): z.output<T> {
  return schema.parse(value)
}

export function sendError(reply: FastifyReply, status: number, code: string, message: string, details?: unknown) {
  return reply.status(status).send({ error: { code, message, ...(details === undefined ? {} : { details }) } })
}

export function errorHandler(error: FastifyError | Error, request: FastifyRequest, reply: FastifyReply) {
  if (error instanceof DomainError) {
    const status = STATUS[error.kind]
    if (error.kind === 'locked') {
      const minutes = (error.details as { minutes?: number } | undefined)?.minutes ?? 1
      reply.header('Retry-After', String(minutes * 60))
    }
    return sendError(reply, status, error.code, error.message, error.details)
  }
  if (error instanceof ZodError) {
    const fields: Record<string, string> = {}
    for (const issue of error.issues) fields[issue.path.join('.') || '_'] ??= issue.message
    return sendError(reply, 400, 'invalid_request', MESSAGES[400]!, { fields })
  }
  const status = 'statusCode' in error && typeof error.statusCode === 'number' ? error.statusCode : 500
  if (status >= 400 && status < 500) {
    const code = 'code' in error && typeof error.code === 'string' ? error.code.toLowerCase() : 'request_error'
    return sendError(reply, status, code, MESSAGES[status] ?? MESSAGES[400]!)
  }
  request.log.error({ err: error }, 'Error inesperado')
  return sendError(reply, 500, 'internal', 'Algo salió mal. Vuelve a intentarlo en un momento.')
}
