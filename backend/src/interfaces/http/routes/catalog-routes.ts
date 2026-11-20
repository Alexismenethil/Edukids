import { Readable } from 'node:stream'
import { FORMAT_VERSION } from '@edukids/shared'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { downloadPathFor, type PublishedPackage } from '../../../domain/published-package.ts'
import type { HttpOptions, UseCases } from '../app.ts'
import { parse, sendError } from '../http-errors.ts'
import { catalogQuery, packageParams } from '../schemas.ts'

/**
 * API pública del catálogo v1 (docs/03-diseno-de-software/api-del-catalogo.md): la tablet la consulta
 * sin iniciar sesión y descarga los paquetes por rangos (RF-06, RF-07 y RF-45).
 */
export function catalogEntry(pack: PublishedPackage): Record<string, unknown> {
  return {
    id: pack.packageId,
    kind: pack.kind,
    title: pack.title,
    area: pack.area,
    grade: pack.grade,
    ...(pack.kind === 'module' ? { number: pack.number ?? 0 } : {}),
    chapter: pack.chapter,
    ...(pack.kind === 'module' && pack.stop ? { stop: pack.stop } : {}),
    ...(pack.kind === 'challenge' && pack.teacherCode ? { teacher_code: pack.teacherCode } : {}),
    version: pack.version,
    min_app_version: pack.minAppVersion,
    size_bytes: pack.sizeBytes,
    sha256: pack.sha256,
    download_url: downloadPathFor(pack.packageId, pack.version),
    published_at: pack.publishedAt.toISOString(),
  }
}

/** Lee «Range: bytes=N-» o «bytes=N-M» (un solo rango). null si no hay o no se entiende. */
export function parseRange(header: string | undefined, size: number): { start: number; end: number } | 'unsatisfiable' | null {
  if (!header) return null
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim())
  if (!match) return null
  const [, from = '', to = ''] = match
  if (from === '' && to === '') return null
  if (from === '') {
    // «bytes=-500»: los últimos 500 bytes.
    const suffix = Number(to)
    if (suffix === 0) return 'unsatisfiable'
    return { start: Math.max(0, size - suffix), end: size - 1 }
  }
  const start = Number(from)
  if (start >= size) return 'unsatisfiable'
  const end = to === '' ? size - 1 : Math.min(Number(to), size - 1)
  if (end < start) return null
  return { start, end }
}

export const catalogRoutes =
  (useCases: UseCases, options: HttpOptions): FastifyPluginAsync =>
  async (app) => {
    const limit = (max: number) => ({ rateLimit: options.rateLimit ? { max, timeWindow: '1 minute' } : (false as const) })

    app.get('/v1/catalog', { config: limit(60) }, async (request, reply) => {
      const query = parse(catalogQuery, request.query)
      const packages = await useCases.listCatalog.execute(query.grade, query.teacherCode)
      reply.header('Cache-Control', 'public, max-age=60')
      return { format_version: FORMAT_VERSION, generated_at: new Date().toISOString(), packages: packages.map(catalogEntry) }
    })

    const download = async (request: FastifyRequest, reply: FastifyReply) => {
      const params = parse(packageParams, request.params)
      const { pack, file } = await useCases.getPackageDownload.execute(params.packageId, params.version)
      reply.header('Accept-Ranges', 'bytes')
      reply.header('ETag', `"${pack.sha256}"`)
      const range = parseRange(request.headers.range, file.size)
      if (range === 'unsatisfiable') {
        // El archivo ya está completo en la tablet (o el pedido es imposible): el contrato pide 416.
        reply.header('Content-Range', `bytes */${file.size}`)
        return sendError(reply, 416, 'range_not_satisfiable', 'Esa parte del archivo no existe.')
      }
      reply.header('Content-Type', 'application/zip')
      reply.header('Cache-Control', 'public, max-age=31536000, immutable')
      reply.header('Content-Disposition', `attachment; filename="${pack.packageId}-${pack.version}.zip"`)
      const { start, end } = range ?? { start: 0, end: file.size - 1 }
      if (range) {
        reply.status(206)
        reply.header('Content-Range', `bytes ${start}-${end}/${file.size}`)
      }
      reply.header('Content-Length', String(end - start + 1))
      if (request.method === 'HEAD') return reply.send()
      const body = file.read(start, end)
      return reply.send(body instanceof Readable ? body : Readable.from(body))
    }

    app.get('/v1/packages/:packageId/:version/download', { config: limit(120), exposeHeadRoute: false }, download)
    app.head('/v1/packages/:packageId/:version/download', { config: limit(120) }, download)
  }
