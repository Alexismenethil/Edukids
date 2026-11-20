/** Resultado de una operación que puede fallar con un código y un mensaje para la persona. */
export type Ok<T> = { readonly ok: true; readonly value: T }
export type Fail = { readonly ok: false; readonly code: string; readonly message: string }
export type Result<T> = Ok<T> | Fail

export const ok = <T>(value: T): Ok<T> => ({ ok: true, value })

export const fail = (code: string, message: string): Fail => ({ ok: false, code, message })
