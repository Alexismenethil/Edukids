/**
 * Da o quita el rol del equipo de contenidos (editor), que publica los módulos oficiales (RF-44).
 * Uso: pnpm --filter @edukids/backend account:role correo@ejemplo.pe editor   (o teacher)
 */
import { createPrisma, PrismaTeacherRepository } from '../src/infrastructure/prisma/prisma-repositories.ts'
import { normalizeEmail } from '../src/domain/teacher-account.ts'
import { readConfig } from '../src/main/config.ts'

const [email, role] = process.argv.slice(2)
if (!email || (role !== 'editor' && role !== 'teacher')) {
  console.error('Uso: account:role <correo> <editor|teacher>')
  process.exit(1)
}
const config = readConfig()
const prisma = createPrisma(config.databaseUrl!)
const teachers = new PrismaTeacherRepository(prisma)
const account = await teachers.findByEmail(normalizeEmail(email))
if (!account) {
  console.error(`No hay una cuenta con el correo ${email}.`)
  process.exitCode = 1
} else {
  await teachers.update({ ...account, role })
  console.log(`${account.email} ahora tiene el rol ${role}.`)
}
await prisma.$disconnect()
