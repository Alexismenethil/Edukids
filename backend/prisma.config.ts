import { defineConfig } from 'prisma/config'

// La URL viene del entorno (.env en desarrollo, variables del servicio en producción).
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? 'postgresql://edukids@localhost:5432/edukids' },
})
