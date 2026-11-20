import type { NumberFormat } from './number-answer.ts'

/**
 * Ítems tal como se escriben en el archivo de nivel del paquete (formato v1). El panel los edita
 * con esta misma forma, así lo que se guarda es exactamente lo que se publica.
 */
export const ITEM_TYPES = [
  'multiple_choice',
  'multi_select',
  'true_false',
  'ordering',
  'matching',
  'classification',
  'fill_blank',
  'numeric',
  'reading_unit',
] as const
export type ItemType = (typeof ITEM_TYPES)[number]
export type QuestionType = Exclude<ItemType, 'reading_unit'>

export const isItemType = (value: unknown): value is ItemType => ITEM_TYPES.includes(value as ItemType)

export type FeedbackDraft = { correct: string; incorrect: string }

export type ItemMetadata = {
  competency?: string
  capacity?: string
  pisa?: { category?: string; process?: string }
  difficulty?: 1 | 2 | 3
  estimated_seconds?: number
}

type BaseDraft = {
  id: string
  prompt: string
  feedback: FeedbackDraft
  hint?: string
  image?: string
  metadata?: ItemMetadata
}

export type OptionDraft = { id: string; text: string; correct?: boolean; feedback?: string }
export type StatementDraft = { id: string; text: string; answer: boolean; feedback?: string }
export type ElementDraft = { id: string; text: string }
export type GroupDraft = { id: string; label: string }
export type GroupedElementDraft = { id: string; text: string; group: string }
export type PairDraft = { left: string; right: string }
export type BlankDraft = { id: string; accepted: string[]; options?: string[] }

export type MultipleChoiceDraft = BaseDraft & { type: 'multiple_choice'; options: OptionDraft[] }
export type MultiSelectDraft = BaseDraft & { type: 'multi_select'; options: OptionDraft[] }
export type TrueFalseDraft = BaseDraft & { type: 'true_false'; statements: StatementDraft[] }
export type OrderingDraft = BaseDraft & { type: 'ordering'; elements: ElementDraft[]; correct_order: string[] }
export type MatchingDraft = BaseDraft & {
  type: 'matching'
  left: ElementDraft[]
  right: ElementDraft[]
  pairs: PairDraft[]
}
export type ClassificationDraft = BaseDraft & {
  type: 'classification'
  groups: GroupDraft[]
  elements: GroupedElementDraft[]
}
export type FillBlankDraft = BaseDraft & { type: 'fill_blank'; text: string; blanks: BlankDraft[] }
export type NumericDraft = BaseDraft & {
  type: 'numeric'
  answer: number
  tolerance?: number
  unit?: string
  accepted_formats?: NumberFormat[]
}

export type QuestionDraft =
  | MultipleChoiceDraft
  | MultiSelectDraft
  | TrueFalseDraft
  | OrderingDraft
  | MatchingDraft
  | ClassificationDraft
  | FillBlankDraft
  | NumericDraft

export type TextStimulus = { type: 'text'; title: string; content: string[] }
export type TableStimulus = {
  type: 'table'
  title: string
  content: { columns: string[]; rows: string[][] }
  note?: string
}
export type StimulusDraft = TextStimulus | TableStimulus

/** Unidad de lectura: un texto o una tabla y de 1 a 8 preguntas que se responden con el texto a la vista. */
export type ReadingUnitDraft = {
  id: string
  type: 'reading_unit'
  prompt: string
  stimulus: StimulusDraft
  items: QuestionDraft[]
  metadata?: ItemMetadata
}

export type ItemDraft = QuestionDraft | ReadingUnitDraft

/** Límites de cada tipo (los mismos que valida el juego). */
export const ITEM_LIMITS = {
  multiple_choice: { min: 2, max: 6 },
  multi_select: { min: 3, max: 8 },
  true_false: { min: 1, max: 6 },
  ordering: { min: 2, max: 7 },
  matching: { min: 2, max: 6, extraRight: 2 },
  classification: { minGroups: 2, maxGroups: 4, min: 2, max: 10 },
  fill_blank: { min: 1, max: 5 },
  reading_unit: { min: 1, max: 8 },
} as const

/** Unidades que se escriben antes del número. */
export const PREFIX_UNITS = ['S/', '$', 'US$'] as const
