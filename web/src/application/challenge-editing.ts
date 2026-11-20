import type { ChallengeContent, ItemDraft, ItemType, QuestionDraft } from '@edukids/shared'
import { CHALLENGE_LIMITS, ITEM_LIMITS } from '@edukids/shared'
import { copyItem, newItem, newQuestion, type NewId, randomId } from '../domain/item-factory.ts'

/**
 * Cambios del editor de retos como funciones puras: reciben el contenido y devuelven uno nuevo.
 * Así el editor (React) solo guarda el estado y estas reglas se prueban sin pantalla.
 */
export type Selection = { item: number; question: number | null }

export const canAddItem = (content: ChallengeContent): boolean => content.items.length < CHALLENGE_LIMITS.maxItems

export function addItem(content: ChallengeContent, type: ItemType, at = content.items.length, id: NewId = randomId): ChallengeContent {
  if (!canAddItem(content)) return content
  const items = [...content.items]
  items.splice(at, 0, newItem(type, id))
  return { ...content, items }
}

export function replaceItem(content: ChallengeContent, index: number, item: ItemDraft): ChallengeContent {
  return { ...content, items: content.items.map((current, i) => (i === index ? item : current)) }
}

export function removeItem(content: ChallengeContent, index: number): ChallengeContent {
  return { ...content, items: content.items.filter((_item, i) => i !== index) }
}

export function moveItem(content: ChallengeContent, from: number, to: number): ChallengeContent {
  if (to < 0 || to >= content.items.length || from === to) return content
  const items = [...content.items]
  const [moved] = items.splice(from, 1)
  items.splice(to, 0, moved!)
  return { ...content, items }
}

export function duplicateItem(content: ChallengeContent, index: number, id: NewId = randomId): ChallengeContent {
  const source = content.items[index]
  if (!source || !canAddItem(content)) return content
  const items = [...content.items]
  items.splice(index + 1, 0, copyItem(source, id))
  return { ...content, items }
}

/** La pregunta seleccionada (dentro de una lectura, si `question` no es null). */
export function selectedQuestion(content: ChallengeContent, selection: Selection): ItemDraft | null {
  const item = content.items[selection.item]
  if (!item) return null
  if (selection.question === null || item.type !== 'reading_unit') return item
  return item.items[selection.question] ?? null
}

/** Reemplaza la pregunta seleccionada (sea un ítem o una pregunta de una lectura). */
export function replaceSelected(content: ChallengeContent, selection: Selection, question: ItemDraft): ChallengeContent {
  const item = content.items[selection.item]
  if (!item) return content
  if (selection.question === null || item.type !== 'reading_unit') return replaceItem(content, selection.item, question)
  const items = item.items.map((current, i) => (i === selection.question ? (question as QuestionDraft) : current))
  return replaceItem(content, selection.item, { ...item, items })
}

export function addReadingQuestion(
  content: ChallengeContent,
  index: number,
  type: Exclude<ItemType, 'reading_unit'>,
  id: NewId = randomId,
): ChallengeContent {
  const item = content.items[index]
  if (!item || item.type !== 'reading_unit' || item.items.length >= ITEM_LIMITS.reading_unit.max) return content
  return replaceItem(content, index, { ...item, items: [...item.items, newQuestion(type, id)] })
}

export function removeReadingQuestion(content: ChallengeContent, index: number, question: number): ChallengeContent {
  const item = content.items[index]
  if (!item || item.type !== 'reading_unit') return content
  return replaceItem(content, index, { ...item, items: item.items.filter((_q, i) => i !== question) })
}

/** Después de borrar o mover, la selección sigue en un lugar que existe. */
export function clampSelection(content: ChallengeContent, selection: Selection): Selection {
  if (content.items.length === 0) return { item: 0, question: null }
  const item = Math.min(selection.item, content.items.length - 1)
  const current = content.items[item]
  if (selection.question === null || current?.type !== 'reading_unit') return { item, question: null }
  return { item, question: current.items.length === 0 ? null : Math.min(selection.question, current.items.length - 1) }
}

/** Un reto en blanco con una primera pregunta lista. */
export function blankChallenge(base: Pick<ChallengeContent, 'area' | 'chapter' | 'mechanic' | 'title'>, id: NewId = randomId): ChallengeContent {
  return { ...base, guideIntro: [], competencies: [], items: [newQuestion('multiple_choice', id)] }
}
