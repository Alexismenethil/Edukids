/**
 * Error esperado de una regla del negocio, con un mensaje para la persona. `kind` dice qué pasó
 * (la capa HTTP lo traduce a un código de estado) y `details` lleva datos para la pantalla.
 */
export type ErrorKind =
  | 'invalid'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'locked'
  | 'unprocessable'

export class DomainError extends Error {
  constructor(
    readonly kind: ErrorKind,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message)
    this.name = 'DomainError'
  }
}
