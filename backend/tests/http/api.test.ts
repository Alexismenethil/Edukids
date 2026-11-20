import { verifyPackage } from '@edukids/shared'
import type { FastifyInstance } from 'fastify'
import { afterEach, describe, expect, it } from 'vitest'
import { ZipArchiver } from '../../src/infrastructure/packaging/zip-archiver.ts'
import { account, moduleZip, sampleContent, sha256, testApp } from '../support/test-kit.ts'

let app: FastifyInstance | undefined
afterEach(async () => app?.close())

const json = { 'content-type': 'application/json' }

/** Registra un docente y devuelve la cookie de su sesión. */
async function register(server: FastifyInstance, email = 'rosa@colegio.pe') {
  const response = await server.inject({
    method: 'POST',
    url: '/v1/auth/register',
    headers: json,
    payload: { name: 'Rosa Quispe', email, password: 'quinua-2026', institutionName: 'I.E. 38984-22', grade: 6 },
  })
  expect(response.statusCode).toBe(201)
  const cookie = response.cookies.find((entry) => entry.name === 'edukids_session')!
  expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Strict', path: '/' })
  return { cookie: `edukids_session=${cookie.value}`, teacher: response.json().teacher as { teacherCode: string } }
}

describe('API del panel docente', () => {
  it('registra, consulta la sesión, cierra y vuelve a pedirla', async () => {
    ;({ app } = await testApp())
    const { cookie, teacher } = await register(app)
    const me = await app.inject({ method: 'GET', url: '/v1/auth/me', headers: { cookie } })
    expect(me.json().teacher).toMatchObject({ name: 'Rosa Quispe', teacherCode: teacher.teacherCode })
    expect(me.json().teacher).not.toHaveProperty('passwordHash')
    const logout = await app.inject({ method: 'POST', url: '/v1/auth/logout', headers: { cookie } })
    expect(logout.statusCode).toBe(204)
    const after = await app.inject({ method: 'GET', url: '/v1/auth/me', headers: { cookie } })
    expect(after.statusCode).toBe(401)
    expect(after.json()).toEqual({ error: { code: 'session_expired', message: 'Tu sesión terminó. Vuelve a iniciar sesión.' } })
  })

  it('responde los errores en español y con los campos a revisar', async () => {
    ;({ app } = await testApp())
    const bad = await app.inject({ method: 'POST', url: '/v1/auth/login', headers: json, payload: { email: 1 } })
    expect(bad.statusCode).toBe(400)
    expect(bad.json().error).toMatchObject({ code: 'invalid_request', message: 'Revisa los datos enviados.' })
    const wrong = await app.inject({
      method: 'POST',
      url: '/v1/auth/login',
      headers: json,
      payload: { email: 'nadie@colegio.pe', password: 'quinua-2026' },
    })
    expect(wrong.statusCode).toBe(401)
    expect(wrong.json().error.message).toBe('Correo o contraseña incorrectos.')
    expect((await app.inject({ method: 'GET', url: '/v1/nada' })).statusCode).toBe(404)
  })

  it('no acepta cambios que vienen de otro sitio (CSRF)', async () => {
    ;({ app } = await testApp())
    const { cookie } = await register(app)
    const attack = await app.inject({
      method: 'POST',
      url: '/v1/challenges',
      headers: { ...json, cookie, origin: 'https://otro-sitio.example' },
      payload: { content: sampleContent() },
    })
    expect(attack.statusCode).toBe(403)
    const panel = await app.inject({
      method: 'POST',
      url: '/v1/challenges',
      headers: { ...json, cookie, origin: 'http://localhost:5173' },
      payload: { content: sampleContent() },
    })
    expect(panel.statusCode).toBe(201)
    expect(panel.headers['access-control-allow-origin']).toBe('http://localhost:5173')
  })

  it('crea, edita, publica y deja descargar el paquete para USB (RF-41 y RF-43)', async () => {
    ;({ app } = await testApp())
    const { cookie, teacher } = await register(app)
    const created = await app.inject({ method: 'POST', url: '/v1/challenges', headers: { ...json, cookie }, payload: { content: sampleContent() } })
    const challenge = created.json().challenge as { id: string; packageId: string; ready: boolean }
    expect(challenge).toMatchObject({ packageId: `chl-${teacher.teacherCode}-0001`, ready: true })
    const list = await app.inject({ method: 'GET', url: '/v1/challenges', headers: { cookie } })
    expect(list.json().challenges).toHaveLength(1)
    const noConfirm = await app.inject({ method: 'POST', url: `/v1/challenges/${challenge.id}/publish`, headers: { ...json, cookie }, payload: {} })
    expect(noConfirm.statusCode).toBe(422)
    const published = await app.inject({
      method: 'POST',
      url: `/v1/challenges/${challenge.id}/publish`,
      headers: { ...json, cookie },
      payload: { confirmNoPersonalData: true },
    })
    expect(published.statusCode).toBe(200)
    const publication = published.json().publication as { downloadPath: string; sha256: string; sizeBytes: number }
    const download = await app.inject({ method: 'GET', url: publication.downloadPath })
    expect(download.statusCode).toBe(200)
    expect(download.headers['content-type']).toBe('application/zip')
    expect(download.headers['content-disposition']).toBe(`attachment; filename="chl-${teacher.teacherCode}-0001-1.0.0.zip"`)
    expect(sha256(download.rawPayload)).toBe(publication.sha256)
    const files = new ZipArchiver().unzip(download.rawPayload)
    if (!files.ok) throw new Error(files.message)
    expect(verifyPackage(files.value, sha256).ok).toBe(true)
  })

  it('no deja ver ni cambiar retos sin sesión', async () => {
    ;({ app } = await testApp())
    expect((await app.inject({ method: 'GET', url: '/v1/challenges' })).statusCode).toBe(401)
    const { cookie } = await register(app)
    const missing = await app.inject({ method: 'GET', url: '/v1/challenges/00000000-0000-4000-8000-999999999999', headers: { cookie } })
    expect(missing.statusCode).toBe(404)
  })
})

describe('API pública del catálogo v1 (contrato con la tablet)', () => {
  async function published() {
    const kit = await testApp()
    app = kit.app
    const { cookie, teacher } = await register(kit.app)
    const created = await kit.app.inject({ method: 'POST', url: '/v1/challenges', headers: { ...json, cookie }, payload: { content: sampleContent('science') } })
    const id = created.json().challenge.id as string
    await kit.app.inject({ method: 'POST', url: `/v1/challenges/${id}/publish`, headers: { ...json, cookie }, payload: { confirmNoPersonalData: true } })
    await kit.useCases.publishModule.execute(account({ role: 'editor' }), moduleZip('1.0.0'))
    return { app: kit.app, code: teacher.teacherCode }
  }

  it('responde el catálogo con la forma del contrato', async () => {
    const { app: server, code } = await published()
    const response = await server.inject({ method: 'GET', url: `/v1/catalog?grade=6&teacherCode=${code}` })
    expect(response.statusCode).toBe(200)
    const body = response.json() as { format_version: string; generated_at: string; packages: Record<string, unknown>[] }
    expect(body.format_version).toBe('1.0')
    expect(Number.isNaN(Date.parse(body.generated_at))).toBe(false)
    expect(body.packages).toHaveLength(2)
    const [module, challenge] = body.packages
    expect(Object.keys(module!).sort()).toEqual(
      ['area', 'chapter', 'download_url', 'grade', 'id', 'kind', 'min_app_version', 'number', 'published_at', 'sha256', 'size_bytes', 'stop', 'title', 'version'].sort(),
    )
    expect(module).toMatchObject({ id: 'mod-math-6-02', kind: 'module', number: 2, stop: 'quinua', download_url: '/v1/packages/mod-math-6-02/1.0.0/download' })
    expect(challenge).toMatchObject({ id: `chl-${code}-0001`, kind: 'challenge', teacher_code: code, area: 'science', min_app_version: '0.2.0' })
    expect(challenge).not.toHaveProperty('number')
    expect(challenge!.sha256).toMatch(/^[0-9a-f]{64}$/)
    const withoutCode = await server.inject({ method: 'GET', url: '/v1/catalog?grade=6' })
    expect(withoutCode.json().packages.map((p: { kind: string }) => p.kind)).toEqual(['module'])
    const invalid = await server.inject({ method: 'GET', url: '/v1/catalog?grade=6&teacherCode=K0O1I' })
    expect(invalid.statusCode).toBe(400)
  })

  it('descarga por rangos: 206 desde el byte pedido y 416 si se pasa (RF-45)', async () => {
    const { app: server, code } = await published()
    const catalog = await server.inject({ method: 'GET', url: `/v1/catalog?grade=6&teacherCode=${code}` })
    const entry = (catalog.json().packages as { kind: string; download_url: string; size_bytes: number; sha256: string }[]).find(
      (p) => p.kind === 'challenge',
    )!
    const full = await server.inject({ method: 'GET', url: entry.download_url })
    expect(full.headers['accept-ranges']).toBe('bytes')
    expect(full.headers.etag).toBe(`"${entry.sha256}"`)
    expect(full.rawPayload.byteLength).toBe(entry.size_bytes)
    const cut = 300
    const rest = await server.inject({ method: 'GET', url: entry.download_url, headers: { range: `bytes=${cut}-` } })
    expect(rest.statusCode).toBe(206)
    expect(rest.headers['content-range']).toBe(`bytes ${cut}-${entry.size_bytes - 1}/${entry.size_bytes}`)
    const joined = Buffer.concat([full.rawPayload.subarray(0, cut), rest.rawPayload])
    expect(sha256(joined)).toBe(entry.sha256)
    const beyond = await server.inject({ method: 'GET', url: entry.download_url, headers: { range: `bytes=${entry.size_bytes}-` } })
    expect(beyond.statusCode).toBe(416)
    expect(beyond.headers['content-range']).toBe(`bytes */${entry.size_bytes}`)
    const head = await server.inject({ method: 'HEAD', url: entry.download_url })
    expect(head.statusCode).toBe(200)
    expect(head.headers['content-length']).toBe(String(entry.size_bytes))
    const gone = await server.inject({ method: 'GET', url: '/v1/packages/chl-ZZZZZZ-0001/1.0.0/download' })
    expect(gone.statusCode).toBe(404)
  })

  it('el editor sube un módulo como ZIP', async () => {
    const kit = await testApp()
    app = kit.app
    const { cookie } = await register(kit.app, 'editor@edukids.pe')
    const [editor] = [...kit.adapters.teachers.accounts.values()]
    kit.adapters.teachers.accounts.set(editor!.id, { ...editor!, role: 'editor' })
    const upload = await kit.app.inject({
      method: 'POST',
      url: '/v1/modules',
      headers: { cookie, 'content-type': 'application/zip' },
      payload: Buffer.from(moduleZip('1.0.0')),
    })
    expect(upload.statusCode).toBe(201)
    expect(upload.json().module).toMatchObject({ packageId: 'mod-math-6-02' })
    const list = await kit.app.inject({ method: 'GET', url: '/v1/modules', headers: { cookie } })
    expect(list.json().modules).toHaveLength(1)
  })
})
