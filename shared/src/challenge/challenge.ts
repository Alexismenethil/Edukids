import type { Area, Chapter, Mechanic } from '../package-format.ts'
import type { ItemDraft } from '../items/item-draft.ts'

/**
 * Reto de un docente (RF-39): un nivel con la mecánica que elige el docente y sus preguntas.
 * Se publica como un paquete del formato v1 con su código de docente (RF-41).
 */
export type ChallengeContent = {
  title: string
  area: Area
  chapter: Chapter
  mechanic: Mechanic
  /** Lo que dice el guía antes de empezar (si se deja vacío, se usa un saludo según la mecánica). */
  guideIntro: string[]
  /** Competencias del CNEB que trabaja (opcional). */
  competencies: string[]
  items: ItemDraft[]
}

export const CHALLENGE_LIMITS = {
  titleMax: 60,
  minItems: 1,
  /** Ítems del nivel: el juego acepta hasta 20 (cada unidad de lectura cuenta como uno). */
  maxItems: 20,
  /** Preguntas en total, contando por separado las de cada lectura. */
  maxQuestions: 30,
  introLines: 3,
  introLineMax: 160,
  textMax: 600,
  readingMax: 4000,
} as const

/** Saludo del guía si el docente no escribe uno. */
export const DEFAULT_INTRO: Record<Mechanic, string[]> = {
  chase: ['¡Hola! Tu profe preparó este reto para ti.', 'Cada respuesta correcta te aleja de Atoq. ¡Corre!'],
  bridge: ['¡Hola! Tu profe preparó este reto para ti.', 'Cada respuesta correcta pone una tabla del puente.'],
  caiman: ['¡Hola! Tu profe preparó este reto para ti.', 'Cada respuesta correcta es una fruta para Coco.'],
  classic: ['¡Hola! Tu profe preparó este reto para ti.', 'Piensa con calma: cada acierto suma.'],
}

/** Segundos que toma cada tipo de pregunta si el docente no dice otra cosa. */
export const DEFAULT_SECONDS: Record<ItemDraft['type'], number> = {
  multiple_choice: 40,
  multi_select: 60,
  true_false: 45,
  ordering: 60,
  matching: 60,
  classification: 75,
  fill_blank: 50,
  numeric: 60,
  reading_unit: 90,
}

/** Cuántas preguntas tiene: las de una unidad de lectura cuentan por separado. */
export const questionCount = (items: readonly ItemDraft[]): number =>
  items.reduce((total, item) => total + (item.type === 'reading_unit' ? item.items.length : 1), 0)

/** Duración estimada en minutos (RF-27). */
export function estimatedMinutes(items: readonly ItemDraft[]): number {
  const seconds = items.reduce((total, item) => {
    const own = item.metadata?.estimated_seconds ?? DEFAULT_SECONDS[item.type]
    if (item.type !== 'reading_unit') return total + own
    return total + own + item.items.reduce((sum, question) => sum + (question.metadata?.estimated_seconds ?? DEFAULT_SECONDS[question.type]), 0)
  }, 0)
  return Math.max(1, Math.round(seconds / 60))
}

/** Un reto corto dura hasta 5 minutos; si no, es regular (RF-27). */
export const levelKindFor = (items: readonly ItemDraft[]): 'short' | 'regular' =>
  estimatedMinutes(items) <= 5 ? 'short' : 'regular'
