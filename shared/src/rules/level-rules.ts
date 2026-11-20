/**
 * Reglas de un nivel de práctica que la vista previa del panel reproduce igual que el juego:
 * el medidor de peligro (RN-13), las vidas (RN-14) y las estrellas (RN-11).
 */
export const DANGER_START = 2
export const DANGER_MAX = 4
export const DEFAULT_LIVES = 3

export type DangerMeter = { readonly value: number; readonly start: number; readonly maximum: number }

export const newDangerMeter = (start = DANGER_START, maximum = DANGER_MAX): DangerMeter => {
  const top = Math.max(1, maximum)
  const first = Math.min(Math.max(start, 1), top)
  return { value: first, start: first, maximum: top }
}

/** Un acierto suma 1, hasta el máximo. */
export const meterHit = (meter: DangerMeter): DangerMeter => ({
  ...meter,
  value: Math.min(meter.value + 1, meter.maximum),
})

/** Un error resta 1. En 0, Atoq alcanza al avatar (`caught`) y el medidor vuelve a su inicio. */
export function meterMiss(meter: DangerMeter): { meter: DangerMeter; caught: boolean } {
  const value = meter.value - 1
  if (value <= 0) return { meter: { ...meter, value: meter.start }, caught: true }
  return { meter: { ...meter, value }, caught: false }
}

/**
 * Estrellas (RN-11): ★ completar; ★★ aciertos válidos ≥ 70 %; ★★★ ≥ 90 % y sin perder vidas.
 * Un acierto válido es una respuesta correcta al primer intento y sin pista.
 */
export function starsFor(validHits: number, totalItems: number, livesLost: number, completed: boolean): number {
  if (!completed || totalItems <= 0) return 0
  const hits = Math.min(Math.max(validHits, 0), totalItems)
  if (hits * 100 >= 90 * totalItems && livesLost <= 0) return 3
  if (hits * 100 >= 70 * totalItems) return 2
  return 1
}
