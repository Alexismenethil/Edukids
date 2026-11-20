import { PREFIX_UNITS } from './item-draft.ts'
import { parseNumber, sameNumber, spokenNumber } from './number-answer.ts'
import {
  asText,
  feedbackOf,
  idList,
  idsOf,
  splitBlankText,
  textOf,
  type ParsedItem,
} from './parse-item.ts'
import { normalizeText, textMatches } from './text-answer.ts'

/**
 * Corrección de una respuesta, igual que en el juego (android/src/domain/evaluators/*).
 * `parts` dice qué partes respondidas están bien, para marcarlas sin revelar la solución;
 * `missing` cuenta lo que faltó marcar (selección múltiple).
 */
export type Evaluation = {
  /** false si falta responder alguna parte: no se corrige ni cuenta como intento. */
  readonly complete: boolean
  readonly correct: boolean
  /** Retroalimentación propia de la opción o parte equivocada; vacía si se usa la general del ítem. */
  readonly feedback: string
  readonly parts: Readonly<Record<string, boolean>>
  readonly missing: number
}

/**
 * La respuesta del estudiante, con la forma de cada tipo:
 * opción múltiple → id; selección múltiple y ordenar → lista de ids; verdadero o falso → {id: bool};
 * emparejar → {izquierda: derecha}; clasificar → {elemento: grupo}; completar → {espacio: texto};
 * numérica → texto escrito; unidad de lectura → {pregunta: su respuesta}.
 */
export type Answer = unknown

export const INCOMPLETE: Evaluation = { complete: false, correct: false, feedback: '', parts: {}, missing: 0 }

const evaluation = (correct: boolean, parts: Record<string, boolean> = {}, feedback = '', missing = 0): Evaluation => ({
  complete: true,
  correct,
  feedback,
  parts,
  missing,
})

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

const asId = (value: unknown): string => (typeof value === 'string' ? value : '')

const allRight = (parts: Record<string, boolean>): boolean => !Object.values(parts).includes(false)

export function evaluate(item: ParsedItem, answer: Answer): Evaluation {
  switch (item.type) {
    case 'multiple_choice': {
      const choice = asId(answer)
      if (!idsOf(item.options).includes(choice)) return INCOMPLETE
      const right = choice === item.correct
      return evaluation(right, { [choice]: right }, right ? '' : feedbackOf(item.options, choice))
    }
    case 'multi_select': {
      if (!Array.isArray(answer) || answer.length === 0) return INCOMPLETE
      const options = idsOf(item.options)
      const parts: Record<string, boolean> = {}
      let feedback = ''
      for (const value of answer) {
        const choice = asId(value)
        if (!options.includes(choice) || choice in parts) return INCOMPLETE
        parts[choice] = item.correct.includes(choice)
        if (!parts[choice] && feedback === '') feedback = feedbackOf(item.options, choice)
      }
      const missing = item.correct.filter((optionId) => !(optionId in parts)).length
      return evaluation(missing === 0 && allRight(parts), parts, feedback, missing)
    }
    case 'true_false': {
      if (!isRecord(answer)) return INCOMPLETE
      const parts: Record<string, boolean> = {}
      let feedback = ''
      for (const statement of item.statements) {
        const given = answer[statement.id]
        if (typeof given !== 'boolean') return INCOMPLETE
        parts[statement.id] = given === statement.answer
        if (!parts[statement.id] && feedback === '') feedback = asText(statement.feedback).trim()
      }
      return evaluation(allRight(parts), parts, feedback)
    }
    case 'ordering': {
      const order = idList(answer)
      const elementIds = idsOf(item.elements)
      if (order.length !== item.correctOrder.length || !order.every((entry) => elementIds.includes(entry))) {
        return INCOMPLETE
      }
      const parts: Record<string, boolean> = {}
      order.forEach((entry, index) => (parts[entry] = entry === item.correctOrder[index]))
      return evaluation(allRight(parts), parts)
    }
    case 'matching': {
      if (!isRecord(answer)) return INCOMPLETE
      const rightIds = idsOf(item.right)
      const parts: Record<string, boolean> = {}
      for (const leftId of idsOf(item.left)) {
        const chosen = asId(answer[leftId])
        if (!rightIds.includes(chosen)) return INCOMPLETE
        parts[leftId] = chosen === item.pairs[leftId]
      }
      return evaluation(allRight(parts), parts)
    }
    case 'classification': {
      if (!isRecord(answer)) return INCOMPLETE
      const groupIds = idsOf(item.groups)
      const parts: Record<string, boolean> = {}
      for (const element of item.elements) {
        const chosen = asId(answer[element.id])
        if (!groupIds.includes(chosen)) return INCOMPLETE
        parts[element.id] = chosen === element.group
      }
      return evaluation(allRight(parts), parts)
    }
    case 'fill_blank': {
      if (!isRecord(answer)) return INCOMPLETE
      const parts: Record<string, boolean> = {}
      for (const blank of item.blanks) {
        const written = asText(answer[blank.id])
        if (normalizeText(written) === '') return INCOMPLETE
        parts[blank.id] = textMatches(written, blank.accepted)
      }
      return evaluation(allRight(parts), parts)
    }
    case 'numeric': {
      const parsed = parseNumber(asText(answer))
      if (!parsed.ok) return INCOMPLETE
      const right =
        item.formats.includes(parsed.value.format) && sameNumber(parsed.value.value, item.answer, item.tolerance)
      return evaluation(right, { value: right })
    }
    case 'reading_unit': {
      if (!isRecord(answer)) return INCOMPLETE
      const parts: Record<string, boolean> = {}
      for (const question of item.items) {
        const result = evaluate(question, answer[question.id])
        if (!result.complete) return INCOMPLETE
        parts[question.id] = result.correct
      }
      return evaluation(allRight(parts), parts)
    }
  }
}

/** La respuesta correcta en pocas palabras, para mostrarla cuando ya no queda otra oportunidad. */
export function solutionText(item: ParsedItem): string {
  switch (item.type) {
    case 'multiple_choice':
      return textOf(item.options, item.correct)
    case 'multi_select':
      return item.correct.map((optionId) => textOf(item.options, optionId)).join(', ')
    case 'true_false':
      return item.statements
        .map((statement, index) => `${index + 1}. ${statement.answer ? 'Verdadero' : 'Falso'}`)
        .join(' · ')
    case 'ordering':
      return item.correctOrder.map((elementId) => textOf(item.elements, elementId)).join(' → ')
    case 'matching':
      return idsOf(item.left)
        .map((leftId) => `${textOf(item.left, leftId)} ↔ ${textOf(item.right, item.pairs[leftId] ?? '')}`)
        .join(' · ')
    case 'classification':
      return item.groups
        .map((group) => {
          const members = item.elements.filter((element) => element.group === group.id).map((element) => element.text)
          return `${group.text}: ${members.join(', ')}`
        })
        .join(' · ')
    case 'fill_blank':
      return splitBlankText(item.text)
        .map((token) =>
          'blank' in token ? (item.blanks.find((blank) => blank.id === token.blank)?.accepted[0] ?? '') : token.text,
        )
        .join('')
    case 'numeric':
      return withUnit(spokenNumber(item.answer), item.unit)
    case 'reading_unit':
      return item.items.map(solutionText).join(' · ')
  }
}

/** Retroalimentación que corresponde a una corrección: la propia de la parte equivocada o la general. */
export function feedbackFor(item: ParsedItem, result: Evaluation): string {
  if (result.feedback !== '') return result.feedback
  return result.correct ? item.feedbackCorrect : item.feedbackIncorrect
}

export function withUnit(number: string, unit: string): string {
  if (unit === '') return number
  return (PREFIX_UNITS as readonly string[]).includes(unit) ? `${unit} ${number}` : `${number} ${unit}`
}
