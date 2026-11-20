import { parseManifest, verifyPackage } from '@edukids/shared'
import { describe, expect, it } from 'vitest'
import { DomainError } from '../../src/domain/errors.ts'
import { ZipArchiver } from '../../src/infrastructure/packaging/zip-archiver.ts'
import { composeUseCases } from '../../src/main/composition-root.ts'
import { account, memoryAdapters, sampleContent, sha256 } from '../support/test-kit.ts'

const setup = () => {
  const adapters = memoryAdapters()
  const teacher = account()
  adapters.teachers.accounts.set(teacher.id, teacher)
  return { adapters, cases: composeUseCases(adapters), teacher }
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

describe('retos del docente (RF-39 y RF-41)', () => {
  it('guarda el borrador aunque esté incompleto, pero no lo publica', async () => {
    const { cases, teacher } = setup()
    const content = sampleContent()
    const first = content.items[0]
    if (first?.type !== 'multiple_choice') throw new Error('se esperaba opción múltiple')
    first.options.forEach((option) => delete option.correct)
    const draft = await cases.createChallenge.execute(teacher, content)
    expect(draft).toMatchObject({ status: 'draft', number: 1, packageId: 'chl-K7M3QX-0001', ready: false, problemCount: 1 })
    const error = await failure(cases.publishChallenge.execute(teacher, draft.id, true))
    expect(error.code).toBe('challenge_incomplete')
    expect(error.details).toEqual({
      problems: [{ item: 0, question: null, field: 'correct', message: 'Marca cuál es la respuesta correcta.' }],
    })
  })

  it('pide confirmar que no hay datos personales (RN-19)', async () => {
    const { cases, teacher } = setup()
    const draft = await cases.createChallenge.execute(teacher, sampleContent())
    expect((await failure(cases.publishChallenge.execute(teacher, draft.id, false))).code).toBe('confirmation_required')
  })

  it('publica un paquete que la tablet puede instalar, con el código del docente', async () => {
    const { adapters, cases, teacher } = setup()
    const draft = await cases.createChallenge.execute(teacher, sampleContent('language'))
    const published = await cases.publishChallenge.execute(teacher, draft.id, true)
    expect(published).toMatchObject({ packageId: 'chl-K7M3QX-0001', version: '1.0.0', unchanged: false })
    expect(published.downloadPath).toBe('/v1/packages/chl-K7M3QX-0001/1.0.0/download')
    const zip = adapters.storage.files.get('chl-K7M3QX-0001/chl-K7M3QX-0001-1.0.0.zip')!
    expect(sha256(zip)).toBe(published.sha256)
    expect(zip.byteLength).toBe(published.sizeBytes)
    const files = new ZipArchiver().unzip(zip)
    if (!files.ok) throw new Error(files.message)
    expect(Object.keys(files.value).sort()).toEqual(['checksums.sha256', 'levels/l01.json', 'manifest.json'])
    const manifest = verifyPackage(files.value, sha256)
    expect(manifest).toMatchObject({ ok: true, value: { kind: 'challenge', teacherCode: 'K7M3QX', minAppVersion: '0.2.0' } })
    expect(published.challenge).toMatchObject({ status: 'published', currentVersion: '1.0.0', hasChanges: false })
    expect(adapters.packages.packages).toHaveLength(1)
  })

  it('versiona: sin cambios no publica otra vez; textos = PATCH; preguntas = MINOR; mecánica = MAJOR', async () => {
    const { cases, teacher } = setup()
    const content = sampleContent()
    const { id } = await cases.createChallenge.execute(teacher, content)
    expect((await cases.publishChallenge.execute(teacher, id, true)).version).toBe('1.0.0')
    expect(await cases.publishChallenge.execute(teacher, id, true)).toMatchObject({ version: '1.0.0', unchanged: true })

    content.items[0]!.prompt = 'Doña Rosa partió una torta en 8 trozos iguales y vendió 3. ¿Qué fracción vendió?'
    expect((await cases.updateChallenge.execute(teacher, id, content)).hasChanges).toBe(true)
    expect((await cases.publishChallenge.execute(teacher, id, true)).version).toBe('1.0.1')

    content.items.push({ ...structuredClone(content.items[1]!), id: 'nueva-1' })
    await cases.updateChallenge.execute(teacher, id, content)
    expect((await cases.publishChallenge.execute(teacher, id, true)).version).toBe('1.1.0')

    await cases.updateChallenge.execute(teacher, id, { ...content, mechanic: 'bridge' })
    expect((await cases.publishChallenge.execute(teacher, id, true)).version).toBe('2.0.0')
  })

  it('cada docente ve solo sus retos y archivar lo retira del catálogo', async () => {
    const { adapters, cases, teacher } = setup()
    const other = account({ id: '10000000-0000-4000-8000-000000000002', email: 'otro@colegio.pe', teacherCode: 'ZZ9Z9Z' })
    adapters.teachers.accounts.set(other.id, other)
    const { id } = await cases.createChallenge.execute(teacher, sampleContent('science'))
    await cases.publishChallenge.execute(teacher, id, true)
    expect(await cases.listChallenges.execute(other)).toEqual([])
    expect((await failure(cases.getChallenge.execute(other, id))).code).toBe('challenge_not_found')
    expect(await cases.listCatalog.execute(6, 'K7M3QX')).toHaveLength(1)
    await cases.archiveChallenge.execute(teacher, id)
    expect(await cases.listCatalog.execute(6, 'K7M3QX')).toEqual([])
    expect(await cases.listChallenges.execute(teacher)).toEqual([])
  })

  it('duplica un reto como borrador nuevo con el número siguiente', async () => {
    const { cases, teacher } = setup()
    const { id } = await cases.createChallenge.execute(teacher, sampleContent())
    const copy = await cases.duplicateChallenge.execute(teacher, id)
    expect(copy).toMatchObject({ number: 2, title: 'Fracciones en la feria (copia)', status: 'draft' })
  })

  it('el manifiesto lleva el grado del docente', async () => {
    const { adapters, cases } = setup()
    const fifth = account({ id: '10000000-0000-4000-8000-000000000003', email: 'quinto@colegio.pe', teacherCode: 'Q5Q5Q5', grade: 5 })
    adapters.teachers.accounts.set(fifth.id, fifth)
    const { id } = await cases.createChallenge.execute(fifth, sampleContent())
    await cases.publishChallenge.execute(fifth, id, true)
    const files = new ZipArchiver().unzip(adapters.storage.files.get('chl-Q5Q5Q5-0001/chl-Q5Q5Q5-0001-1.0.0.zip')!)
    if (!files.ok) throw new Error(files.message)
    const manifest = parseManifest(JSON.parse(new TextDecoder().decode(files.value['manifest.json'])))
    expect(manifest).toMatchObject({ ok: true, value: { grade: 5 } })
    expect(await cases.listCatalog.execute(6, 'Q5Q5Q5')).toEqual([])
    expect(await cases.listCatalog.execute(5, 'Q5Q5Q5')).toHaveLength(1)
  })
})
