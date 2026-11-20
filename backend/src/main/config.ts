import { z } from 'zod'

/** Ajustes de la API desde las variables de entorno (ver .env.example). */
const schema = z.object({
  DATABASE_URL: z.string().optional(),
  PORT: z.coerce.number().int().default(3000),
  HOST: z.string().default('0.0.0.0'),
  STORAGE_DIR: z.string().default('./storage'),
  PANEL_DIR: z.string().optional(),
  CORS_ORIGINS: z.string().default(''),
  CHALLENGE_MIN_APP_VERSION: z.string().regex(/^\d+\.\d+\.\d+$/).default('0.2.0'),
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  /** Sin base de datos: todo en memoria (solo para probar el panel en una computadora). */
  EDUKIDS_MEMORY: z.enum(['0', '1']).default('0'),
})

export type Config = {
  databaseUrl: string | null
  port: number
  host: string
  storageDir: string
  panelDir: string | undefined
  corsOrigins: string[]
  challengeMinAppVersion: string
  production: boolean
  memory: boolean
}

export function readConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = schema.parse(env)
  const memory = parsed.EDUKIDS_MEMORY === '1'
  if (!memory && !parsed.DATABASE_URL) {
    throw new Error('Falta DATABASE_URL (o usa EDUKIDS_MEMORY=1 para probar sin base de datos).')
  }
  return {
    databaseUrl: parsed.DATABASE_URL ?? null,
    port: parsed.PORT,
    host: parsed.HOST,
    storageDir: parsed.STORAGE_DIR,
    panelDir: parsed.PANEL_DIR || undefined,
    corsOrigins: parsed.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
    challengeMinAppVersion: parsed.CHALLENGE_MIN_APP_VERSION,
    production: parsed.NODE_ENV === 'production',
    memory,
  }
}
