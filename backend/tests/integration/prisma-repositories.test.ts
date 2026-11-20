import type { PrismaClient } from '@prisma/client'
import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import {
  createPrisma,
  PrismaChallengeRepository,
  PrismaPackageRepository,
  PrismaSessionRepository,
  PrismaTeacherRepository,
} from '../../src/infrastructure/prisma/prisma-repositories.ts'
import { composeUseCases } from '../../src/main/composition-root.ts'
import { account, memoryAdapters, sampleContent } from '../support/test-kit.ts'

/**
 * Repositorios de Prisma contra un PostgreSQL de verdad. Solo corren si hay TEST_DATABASE_URL
 * (con las migraciones aplicadas: `prisma migrate deploy`); en CI se usa un servicio de PostgreSQL.
 */
const url = process.env.TEST_DATABASE_URL

describe.skipIf(!url)('repositorios de PostgreSQL', () => {
  let prisma: PrismaClient

  const kit = () => {
    const adapters = memoryAdapters()
    const real = {
      ...adapters,
      teachers: new PrismaTeacherRepository(prisma),
      sessions: new PrismaSessionRepository(prisma),
      challenges: new PrismaChallengeRepository(prisma, () => crypto.randomUUID()),
      packages: new PrismaPackageRepository(prisma),
    }
    return { adapters: real, cases: composeUseCases(real) }
  }

  beforeEach(async () => {
    prisma ??= createPrisma(url!)
    await prisma.$executeRawUnsafe('TRUNCATE teacher_account, teacher_session, challenge, challenge_item, package CASCADE')
  })

  afterAll(async () => prisma?.$disconnect())

  it('guarda cuentas sin repetir correo ni código', async () => {
    const teachers = new PrismaTeacherRepository(prisma)
    const rosa = account()
    expect(await teachers.create(rosa)).toBe(true)
    expect(await teachers.create({ ...rosa, id: crypto.randomUUID() })).toBe(false)
    expect(await teachers.create({ ...rosa, id: crypto.randomUUID(), email: 'otra@colegio.pe' })).toBe(false)
    expect((await teachers.findByCode('K7M3QX'))?.email).toBe('rosa@colegio.pe')
    await teachers.update({ ...rosa, failedLogins: 3 })
    expect((await teachers.findByEmail('rosa@colegio.pe'))?.failedLogins).toBe(3)
  })

  it('registra, guarda la sesión y la cierra', async () => {
    const { cases } = kit()
    const signedIn = await cases.register.execute({
      name: 'Rosa Quispe',
      email: 'rosa@colegio.pe',
      password: 'quinua-2026',
      institutionName: 'I.E. 38984-22',
      grade: 6,
    })
    expect((await cases.authenticate.execute(signedIn.token))?.account.teacherCode).toBe(signedIn.teacher.teacherCode)
    await cases.logout.execute(signedIn.token)
    expect(await cases.authenticate.execute(signedIn.token)).toBeNull()
  })

  it('guarda el reto con sus preguntas en orden, lo publica y lo retira', async () => {
    const { cases } = kit()
    const teacher = account()
    await new PrismaTeacherRepository(prisma).create(teacher)
    const content = sampleContent('language')
    const created = await cases.createChallenge.execute(teacher, content)
    expect(created.number).toBe(1)
    const read = await cases.getChallenge.execute(teacher, created.id)
    expect(read.content).toEqual(content)
    content.items.reverse()
    const updated = await cases.updateChallenge.execute(teacher, created.id, content)
    expect(updated.content.items.map((item) => item.id)).toEqual(['ejc-2', 'ejc-1'])
    expect(await prisma.challengeItem.count()).toBe(2)
    const published = await cases.publishChallenge.execute(teacher, created.id, true)
    expect(published.version).toBe('1.0.0')
    expect((await cases.getChallenge.execute(teacher, created.id)).hasChanges).toBe(false)
    const catalog = await cases.listCatalog.execute(6, 'K7M3QX')
    expect(catalog.map((pack) => pack.packageId)).toEqual(['chl-K7M3QX-0001'])
    expect((await cases.createChallenge.execute(teacher, sampleContent())).number).toBe(2)
    await cases.archiveChallenge.execute(teacher, created.id)
    expect(await cases.listCatalog.execute(6, 'K7M3QX')).toEqual([])
    expect((await cases.listChallenges.execute(teacher)).map((c) => c.number)).toEqual([2])
  })
})
