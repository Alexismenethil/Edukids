/**
 * Datos de demostración para probar el panel y la tablet en una computadora:
 * - una docente con el código K7M3QX (el mismo del aula de demostración del juego, --demo-data);
 * - los tres retos de ejemplo, publicados en el catálogo;
 * - una cuenta del equipo de contenidos (rol editor).
 * Se puede correr varias veces: lo que ya existe no se duplica.
 *
 * Uso: pnpm --filter @edukids/backend demo:seed   (con DATABASE_URL en backend/.env)
 * La contraseña de las dos cuentas es DEMO_PASSWORD (o «quinua-2026» si no se define). Solo para pruebas.
 */
import { SAMPLE_CHALLENGES, type Area } from '@edukids/shared'
import type { TeacherAccount } from '../src/domain/teacher-account.ts'
import { ZipArchiver } from '../src/infrastructure/packaging/zip-archiver.ts'
import {
  createPrisma,
  PrismaChallengeRepository,
  PrismaPackageRepository,
  PrismaSessionRepository,
  PrismaTeacherRepository,
} from '../src/infrastructure/prisma/prisma-repositories.ts'
import { Argon2PasswordHasher, CryptoIds, RandomTokenService, SystemClock } from '../src/infrastructure/security/security.ts'
import { LocalPackageStorage } from '../src/infrastructure/storage/local-package-storage.ts'
import { composeUseCases } from '../src/main/composition-root.ts'
import { readConfig } from '../src/main/config.ts'

const config = readConfig()
if (!config.databaseUrl) throw new Error('Falta DATABASE_URL.')
const password = process.env.DEMO_PASSWORD ?? 'quinua-2026'
const prisma = createPrisma(config.databaseUrl)
const ids = new CryptoIds()
const hasher = new Argon2PasswordHasher()
const teachers = new PrismaTeacherRepository(prisma)
const cases = composeUseCases({
  teachers,
  sessions: new PrismaSessionRepository(prisma),
  challenges: new PrismaChallengeRepository(prisma, () => ids.uuid()),
  packages: new PrismaPackageRepository(prisma),
  storage: new LocalPackageStorage(config.storageDir),
  archiver: new ZipArchiver(),
  hasher,
  tokens: new RandomTokenService(),
  clock: new SystemClock(),
  ids,
  random: ids,
  settings: { challengeMinAppVersion: config.challengeMinAppVersion },
})

async function account(email: string, name: string, teacherCode: string, role: TeacherAccount['role']): Promise<TeacherAccount> {
  const found = await teachers.findByEmail(email)
  if (found) return found
  const created: TeacherAccount = {
    id: ids.uuid(),
    email,
    name,
    institutionName: 'I.E. N.° 38984-22 Alfredo Mendoza Salazar',
    grade: 6,
    passwordHash: await hasher.hash(password),
    teacherCode,
    role,
    status: 'active',
    failedLogins: 0,
    lockedUntil: null,
    createdAt: new Date(),
  }
  if (!(await teachers.create(created))) throw new Error(`No se pudo crear ${email} (¿el código ${teacherCode} ya está en uso?).`)
  console.log(`Cuenta creada: ${email} (código ${teacherCode}, rol ${role})`)
  return created
}

const rosa = await account('demo@edukids.pe', 'Rosa Quispe', 'K7M3QX', 'teacher')
await account('editor@edukids.pe', 'Equipo de contenidos', 'E9D7T4', 'editor')

const existing = await cases.listChallenges.execute(rosa)
for (const area of Object.keys(SAMPLE_CHALLENGES) as Area[]) {
  const sample = SAMPLE_CHALLENGES[area]
  if (existing.some((challenge) => challenge.title === sample.title)) continue
  const challenge = await cases.createChallenge.execute(rosa, structuredClone(sample))
  const published = await cases.publishChallenge.execute(rosa, challenge.id, true)
  console.log(`Publicado: ${published.packageId} ${published.version} · ${sample.title}`)
}

const catalog = await cases.listCatalog.execute(6, 'K7M3QX')
console.log(`Catálogo de 6.° grado con K7M3QX: ${catalog.length} paquetes.`)
await prisma.$disconnect()
