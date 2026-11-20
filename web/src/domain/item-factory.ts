import type { ItemDraft, ItemType, QuestionDraft, ReadingUnitDraft } from '@edukids/shared'

/**
 * Preguntas nuevas listas para escribir, con el mínimo de partes de cada tipo (las mismas reglas del
 * juego). Los ids son cortos y únicos dentro del reto; los de opciones son letras como en los módulos.
 */
export type NewId = () => string

/** Id corto al azar: «q-k3x9p2». */
export const randomId: NewId = () => `q-${Math.random().toString(36).slice(2, 8)}`

const feedback = () => ({ correct: '', incorrect: '' })

export function newQuestion(type: Exclude<ItemType, 'reading_unit'>, id: NewId = randomId): QuestionDraft {
  const base = { id: id(), prompt: '', feedback: feedback() }
  switch (type) {
    case 'multiple_choice':
      return { ...base, type, options: ['a', 'b', 'c'].map((letter) => ({ id: letter, text: '' })) }
    case 'multi_select':
      return { ...base, type, options: ['a', 'b', 'c', 'd'].map((letter) => ({ id: letter, text: '' })) }
    case 'true_false':
      return { ...base, type, prompt: '¿Verdadero o falso?', statements: [1, 2].map((n) => ({ id: `s${n}`, text: '', answer: true })) }
    case 'ordering':
      return { ...base, type, elements: [1, 2, 3].map((n) => ({ id: `e${n}`, text: '' })), correct_order: ['e1', 'e2', 'e3'] }
    case 'matching':
      return {
        ...base,
        type,
        left: [1, 2, 3].map((n) => ({ id: `l${n}`, text: '' })),
        right: [1, 2, 3].map((n) => ({ id: `r${n}`, text: '' })),
        pairs: [1, 2, 3].map((n) => ({ left: `l${n}`, right: `r${n}` })),
      }
    case 'classification':
      return {
        ...base,
        type,
        groups: [
          { id: 'g1', label: '' },
          { id: 'g2', label: '' },
        ],
        elements: [1, 2, 3, 4].map((n) => ({ id: `x${n}`, text: '', group: n % 2 === 1 ? 'g1' : 'g2' })),
      }
    case 'fill_blank':
      return { ...base, type, prompt: 'Completa con la palabra correcta.', text: '', blanks: [] }
    case 'numeric':
      return { ...base, type, answer: null as unknown as number, tolerance: 0, unit: '', accepted_formats: ['decimal'] }
  }
}

export function newReading(id: NewId = randomId): ReadingUnitDraft {
  return {
    id: id(),
    type: 'reading_unit',
    prompt: 'Lee el texto y responde.',
    stimulus: { type: 'text', title: '', content: [''] },
    items: [newQuestion('multiple_choice', id)],
  }
}

export const newItem = (type: ItemType, id: NewId = randomId): ItemDraft =>
  type === 'reading_unit' ? newReading(id) : newQuestion(type, id)

/** Copia de una pregunta con ids nuevos (los ids de sus partes se conservan: son locales a la pregunta). */
export function copyItem(item: ItemDraft, id: NewId = randomId): ItemDraft {
  const copy = structuredClone(item)
  copy.id = id()
  if (copy.type === 'reading_unit') copy.items = copy.items.map((question) => ({ ...question, id: id() }))
  return copy
}

/** Siguiente id libre con un prefijo («e4», «x7»…) para agregar partes a una pregunta. */
export function nextPartId(prefix: string, used: readonly string[]): string {
  let n = used.length + 1
  while (used.includes(`${prefix}${n}`)) n += 1
  return `${prefix}${n}`
}

/** Letras de las opciones: a, b, c… (sin repetir las que ya existen). */
export function nextLetter(used: readonly string[]): string {
  for (let code = 97; code < 123; code += 1) {
    const letter = String.fromCharCode(code)
    if (!used.includes(letter)) return letter
  }
  return nextPartId('o', used)
}
