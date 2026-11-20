import { describe, expect, it } from 'vitest'
import { DomainError } from '../../src/domain/errors.ts'
import { catalogFor, latestVersions, type PublishedPackage } from '../../src/domain/published-package.ts'
import { composeUseCases } from '../../src/main/composition-root.ts'
import { account, memoryAdapters, moduleZip } from '../support/test-kit.ts'

const pack = (overrides: Partial<PublishedPackage>): PublishedPackage => ({
  id: crypto.randomUUID(),
  packageId: 'mod-math-6-01',
  kind: 'module',
  title: 'Módulo',
  area: 'math',
  grade: 6,
  number: 1,
  chapter: 'sierra',
  stop: 'huamanga',
  version: '1.0.0',
  sizeBytes: 100,
  sha256: 'a'.repeat(64),
  storageKey: 'x',
  teacherCode: null,
  formatVersion: '1.0',
  minAppVersion: '0.1.0',
  status: 'published',
  publishedAt: new Date('2026-11-10T00:00:00Z'),
  challengeId: null,
  publishedBy: null,
  ...overrides,
})

const failure = async (promise: Promise<unknown>): Promise<DomainError> => {
  try {
    await promise
  } catch (error) {
    if (error instanceof DomainError) return error
    throw error
  }
  throw new Error('se esperaba un error')
}

describe('catálogo (RF-06 y RN-15)', () => {
  it('muestra la última versión de cada paquete', () => {
    const latest = latestVersions([
      pack({ version: '1.0.0' }),
      pack({ version: '1.10.0' }),
      pack({ version: '1.9.3' }),
      pack({ version: '2.0.0', status: 'withdrawn' }),
    ])
    expect(latest.map((p) => p.version)).toEqual(['1.10.0'])
  })

  it('trae los módulos del grado y solo los retos del código pedido', () => {
    const packages = [
      pack({ packageId: 'mod-science-6-01', area: 'science' }),
      pack({ packageId: 'mod-math-6-02', number: 2 }),
      pack({ packageId: 'mod-math-6-01' }),
      pack({ packageId: 'mod-math-5-01', grade: 5 }),
      pack({ packageId: 'chl-K7M3QX-0001', kind: 'challenge', teacherCode: 'K7M3QX', number: null, stop: null }),
      pack({ packageId: 'chl-ZZ9Z9Z-0001', kind: 'challenge', teacherCode: 'ZZ9Z9Z', number: null, stop: null }),
    ]
    expect(catalogFor(packages, 6, 'K7M3QX').map((p) => p.packageId)).toEqual([
      'mod-math-6-01',
      'mod-math-6-02',
      'mod-science-6-01',
      'chl-K7M3QX-0001',
    ])
    expect(catalogFor(packages, 6, null).map((p) => p.kind)).toEqual(['module', 'module', 'module'])
  })

  it('rechaza un grado o un código de docente no válidos', async () => {
    const cases = composeUseCases(memoryAdapters())
    expect((await failure(cases.listCatalog.execute(9, undefined))).code).toBe('invalid_grade')
    expect((await failure(cases.listCatalog.execute(6, 'K0M3'))).code).toBe('invalid_teacher_code')
    expect(await cases.listCatalog.execute(6, ' k7m-3qx ')).toEqual([])
  })
})

describe('módulos oficiales (RF-44)', () => {
  const editor = account({ role: 'editor' })

  it('el editor publica versiones nuevas y se conservan las anteriores', async () => {
    const adapters = memoryAdapters()
    const cases = composeUseCases(adapters)
    const first = await cases.publishModule.execute(editor, moduleZip('1.0.0'))
    expect(first).toMatchObject({ packageId: 'mod-math-6-02', stop: 'quinua', versions: [{ version: '1.0.0' }] })
    const second = await cases.publishModule.execute(editor, moduleZip('1.1.0'))
    expect(second.versions.map((v) => v.version)).toEqual(['1.1.0', '1.0.0'])
    expect((await cases.listCatalog.execute(6, undefined)).map((p) => p.version)).toEqual(['1.1.0'])
    expect((await failure(cases.publishModule.execute(editor, moduleZip('1.1.0')))).code).toBe('version_not_newer')
  })

  it('solo el equipo de contenidos publica módulos y el ZIP se revisa como en la tablet', async () => {
    const cases = composeUseCases(memoryAdapters())
    expect((await failure(cases.publishModule.execute(account(), moduleZip()))).kind).toBe('forbidden')
    expect((await failure(cases.publishModule.execute(editor, new Uint8Array([1, 2, 3])))).code).toBe('zip_invalid')
    const challenge = moduleZip('1.0.0', { kind: 'challenge' })
    expect((await failure(cases.publishModule.execute(editor, challenge))).code).toBe('not_a_module')
    const broken = moduleZip('1.0.0', { levels: [{ id: 'L01', kind: 'final', mechanic: 'chase', file: 'levels/l01.json' }] })
    expect((await failure(cases.publishModule.execute(editor, broken))).message).toContain('RN-10')
  })
})
