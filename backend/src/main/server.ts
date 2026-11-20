import { readFileSync } from 'node:fs'
import { buildApp } from '../interfaces/http/app.ts'
import {
  InMemoryChallengeRepository,
  InMemoryPackageRepository,
  InMemorySessionRepository,
  InMemoryTeacherRepository,
} from '../infrastructure/memory/memory-repositories.ts'
import { ZipArchiver } from '../infrastructure/packaging/zip-archiver.ts'
import {
  createPrisma,
  PrismaChallengeRepository,
  PrismaPackageRepository,
  PrismaSessionRepository,
  PrismaTeacherRepository,
} from '../infrastructure/prisma/prisma-repositories.ts'
import { Argon2PasswordHasher, CryptoIds, RandomTokenService, SystemClock } from '../infrastructure/security/security.ts'
import { LocalPackageStorage } from '../infrastructure/storage/local-package-storage.ts'
import { composeUseCases, type Adapters } from './composition-root.ts'
import { readConfig } from './config.ts'

/** Arranque de la API de contenidos de EduKids. */
const config = readConfig()
const version = (JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')) as { version: string }).version
const ids = new CryptoIds()
const prisma = config.memory || !config.databaseUrl ? null : createPrisma(config.databaseUrl)

const adapters: Adapters = {
  ...(prisma
    ? {
        teachers: new PrismaTeacherRepository(prisma),
        sessions: new PrismaSessionRepository(prisma),
        challenges: new PrismaChallengeRepository(prisma, () => ids.uuid()),
        packages: new PrismaPackageRepository(prisma),
      }
    : {
        teachers: new InMemoryTeacherRepository(),
        sessions: new InMemorySessionRepository(),
        challenges: new InMemoryChallengeRepository(),
        packages: new InMemoryPackageRepository(),
      }),
  storage: new LocalPackageStorage(config.storageDir),
  archiver: new ZipArchiver(),
  hasher: new Argon2PasswordHasher(),
  tokens: new RandomTokenService(),
  clock: new SystemClock(),
  ids,
  random: ids,
  settings: { challengeMinAppVersion: config.challengeMinAppVersion },
}

const app = await buildApp(composeUseCases(adapters), {
  secureCookies: config.production,
  panelDir: config.panelDir,
  corsOrigins: config.corsOrigins,
  logger: true,
  rateLimit: true,
  version,
})

const close = async () => {
  await app.close()
  await prisma?.$disconnect()
  process.exit(0)
}
process.on('SIGINT', close)
process.on('SIGTERM', close)

await app.listen({ port: config.port, host: config.host })
if (config.memory) app.log.warn('EDUKIDS_MEMORY=1: los datos viven en memoria y se pierden al cerrar la API.')
