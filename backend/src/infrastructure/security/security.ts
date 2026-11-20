import { createHash, randomBytes, randomInt, randomUUID } from 'node:crypto'
import { hash, verify } from '@node-rs/argon2'
import type { Clock, IdGenerator, PasswordHasher, RandomSource, TokenService } from '../../application/ports/index.ts'

/**
 * Argon2id (el algoritmo por defecto de @node-rs/argon2) con los parámetros mínimos que recomienda
 * OWASP (19 MiB, 2 pasadas, 1 hilo): seguro y liviano para un servidor pequeño (RNF-08).
 */
export class Argon2PasswordHasher implements PasswordHasher {
  constructor(private readonly options = { memoryCost: 19_456, timeCost: 2, parallelism: 1 }) {}

  hash(password: string): Promise<string> {
    return hash(password, this.options)
  }

  async verify(stored: string, password: string): Promise<boolean> {
    try {
      return await verify(stored, password)
    } catch {
      return false
    }
  }
}

/** Token de 256 bits para la cookie; en la base solo queda su SHA-256. */
export class RandomTokenService implements TokenService {
  newToken(): string {
    return randomBytes(32).toString('base64url')
  }

  digest(token: string): string {
    return createHash('sha256').update(token).digest('hex')
  }
}

export class SystemClock implements Clock {
  now(): Date {
    return new Date()
  }
}

export class CryptoIds implements IdGenerator, RandomSource {
  uuid(): string {
    return randomUUID()
  }

  index(size: number): number {
    return randomInt(size)
  }
}
