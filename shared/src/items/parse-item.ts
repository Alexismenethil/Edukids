import { fail, ok, type Result } from '../result.ts'
import { isItemType, ITEM_LIMITS, type ItemType } from './item-draft.ts'
import { NUMBER_FORMATS, type NumberFormat } from './number-answer.ts'
import { textMatches } from './text-answer.ts'

/**
 * Lectura y validación de un ítem del archivo de nivel, con las mismas reglas del juego
 * (android/src/domain/evaluators/*). El resultado es el ítem normalizado que usan los evaluadores.
 */
export type Entry = { id: string; text: string; image?: string; feedback?: string; [key: string]: unknown }
export type Statement = Entry & { answer: boolean }
export type GroupedEntry = Entry & { group: string }
export type Blank = { id: string; accepted: string[]; options: string[] }
export type Stimulus =
  | { type: 'text'; title: string; paragraphs: string[] }
  | { type: 'table'; title: string; columns: string[]; rows: string[][]; note: string }
  | { type: 'image'; title: string; file: string }

type Common = {
  id: string
  prompt: string
  image: string
  hint: string
  feedbackCorrect: string
  feedbackIncorrect: string
  metadata: Record<string, unknown>
}

export type ParsedItem =
  | (Common & { type: 'multiple_choice'; options: Entry[]; correct: string })
  | (Common & { type: 'multi_select'; options: Entry[]; correct: string[] })
  | (Common & { type: 'true_false'; statements: Statement[] })
  | (Common & { type: 'ordering'; elements: Entry[]; correctOrder: string[] })
  | (Common & { type: 'matching'; left: Entry[]; right: Entry[]; pairs: Record<string, string> })
  | (Common & { type: 'classification'; groups: Entry[]; elements: GroupedEntry[] })
  | (Common & { type: 'fill_blank'; text: string; blanks: Blank[] })
  | (Common & { type: 'numeric'; answer: number; tolerance: number; unit: string; formats: NumberFormat[] })
  | (Common & { type: 'reading_unit'; stimulus: Stimulus; items: ParsedItem[] })

export type ParsedQuestion = Exclude<ParsedItem, { type: 'reading_unit' }>

type Raw = Record<string, unknown>
type SpecOf<T extends ItemType> = Omit<Extract<ParsedItem, { type: T }>, keyof Common | 'type'>

const isObject = (value: unknown): value is Raw =>
  typeof value === 'object' && value !== null && !Array.isArray(value)

/** Como `str()` de GDScript para los valores de un JSON: null y ausente son «». */
export const asText = (value: unknown): string => (value === undefined || value === null ? '' : String(value))

export const invalid = (itemId: string, reason: string) => fail('item_invalid', `${itemId}: ${reason}.`)

/** Valida un ítem. Dentro de una unidad de lectura no se permite otra unidad (`allowUnits` en false). */
export function parseItem(raw: unknown, allowUnits = true): Result<ParsedItem> {
  if (!isObject(raw)) return fail('item_invalid', 'Cada ítem debe ser un objeto.')
  const id = asText(raw.id).trim()
  if (id === '') return fail('item_invalid', 'Hay un ítem sin «id».')
  const type = asText(raw.type)
  if (!isItemType(type) || (type === 'reading_unit' && !allowUnits)) {
    return invalid(id, `el tipo «${type}» no se puede usar aquí`)
  }
  const prompt = asText(raw.prompt).trim()
  if (prompt === '') return invalid(id, 'falta el enunciado («prompt»)')
  const feedback = isObject(raw.feedback) ? raw.feedback : {}
  const common: Common = {
    id,
    prompt,
    image: asText(raw.image).trim(),
    hint: asText(raw.hint).trim(),
    feedbackCorrect: asText(feedback.correct).trim(),
    feedbackIncorrect: asText(feedback.incorrect).trim(),
    metadata: isObject(raw.metadata) ? raw.metadata : {},
  }
  if (type !== 'reading_unit' && (common.feedbackCorrect === '' || common.feedbackIncorrect === '')) {
    return invalid(id, 'falta la retroalimentación «correct» o «incorrect»')
  }
  const spec = SPECS[type](raw, id)
  if (!spec.ok) return spec
  return ok({ ...common, type, ...spec.value } as ParsedItem)
}

/** Lee una lista de entradas {id, text}: ids únicos y textos no vacíos (los grupos usan «label»). */
export function entries(
  raw: Raw,
  key: string,
  itemId: string,
  minimum: number,
  maximum: number,
  textKey = 'text',
): Result<Entry[]> {
  const list = raw[key]
  if (!Array.isArray(list)) return invalid(itemId, `falta la lista «${key}»`)
  if (list.length < minimum || list.length > maximum) {
    return invalid(itemId, `«${key}» debe tener de ${minimum} a ${maximum} elementos`)
  }
  const seen = new Set<string>()
  const parsed: Entry[] = []
  for (const entry of list) {
    if (!isObject(entry)) return invalid(itemId, `cada elemento de «${key}» debe ser un objeto`)
    const entryId = asText(entry.id).trim()
    const text = asText(entry[textKey]).trim()
    if (entryId === '' || seen.has(entryId)) return invalid(itemId, `cada elemento de «${key}» necesita un id único`)
    if (text === '' && asText(entry.image) === '') return invalid(itemId, `el elemento «${entryId}» no tiene texto`)
    seen.add(entryId)
    const clean: Entry = { ...structuredClone(entry), id: entryId, text }
    if (textKey !== 'text') delete clean[textKey]
    parsed.push(clean)
  }
  return ok(parsed)
}

export const idsOf = (list: readonly Entry[]): string[] => list.map((entry) => entry.id)

export const textOf = (list: readonly Entry[], entryId: string): string =>
  list.find((entry) => entry.id === entryId)?.text ?? ''

export const feedbackOf = (list: readonly Entry[], entryId: string): string =>
  asText(list.find((entry) => entry.id === entryId)?.feedback).trim()

/** Lista de ids escritos en el contenido: textos no vacíos y sin repetir (si no, lista vacía). */
export function idList(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const ids: string[] = []
  for (const entry of value) {
    const entryId = asText(entry).trim()
    if (entryId === '' || ids.includes(entryId)) return []
    ids.push(entryId)
  }
  return ids
}

const sameIds = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((entry) => b.includes(entry))

/** Parte el texto de un ítem para completar en trozos: {text} o {blank}. */
export function splitBlankText(text: string): ({ text: string } | { blank: string })[] {
  const tokens: ({ text: string } | { blank: string })[] = []
  let rest = text
  while (rest !== '') {
    const start = rest.indexOf('{{')
    const finish = start >= 0 ? rest.indexOf('}}', start + 2) : -1
    if (start < 0 || finish < 0) {
      tokens.push({ text: rest })
      break
    }
    if (start > 0) tokens.push({ text: rest.slice(0, start) })
    tokens.push({ blank: rest.slice(start + 2, finish).trim() })
    rest = rest.slice(finish + 2)
  }
  return tokens
}

const texts = (value: unknown): string[] =>
  Array.isArray(value) ? value.map((entry) => asText(entry).trim()).filter((text) => text !== '') : []

const STIMULUS_TYPES = ['text', 'image', 'table']

function parseStimulus(value: unknown, itemId: string): Result<Stimulus> {
  if (!isObject(value)) return invalid(itemId, 'falta el estímulo («stimulus»)')
  const kind = asText(value.type ?? 'text')
  if (!STIMULUS_TYPES.includes(kind)) return invalid(itemId, `estímulo de tipo «${kind}» desconocido`)
  const title = asText(value.title).trim()
  if (kind === 'text') {
    const content = value.content ?? ''
    const raw = Array.isArray(content) ? content : asText(content).split('\n\n')
    const paragraphs = raw.map((paragraph) => asText(paragraph).trim()).filter((paragraph) => paragraph !== '')
    if (paragraphs.length === 0) return invalid(itemId, 'el texto del estímulo está vacío')
    return ok({ type: 'text', title, paragraphs })
  }
  if (kind === 'table') {
    const table = value.content
    if (!isObject(table) || !Array.isArray(table.columns) || !Array.isArray(table.rows) || table.rows.length === 0) {
      return invalid(itemId, 'la tabla del estímulo necesita «columns» y «rows»')
    }
    const columns = table.columns.map(asText)
    const rows: string[][] = []
    for (const row of table.rows) {
      if (!Array.isArray(row) || row.length !== columns.length) {
        return invalid(itemId, `cada fila de la tabla debe tener ${columns.length} celdas`)
      }
      rows.push(row.map(asText))
    }
    return ok({ type: 'table', title, columns, rows, note: asText(value.note).trim() })
  }
  const file = asText(value.file).trim()
  if (file === '') return invalid(itemId, 'la imagen del estímulo necesita «file»')
  return ok({ type: 'image', title, file })
}

function correctIds(options: readonly Entry[]): string[] {
  return options.filter((option) => option.correct === true).map((option) => option.id)
}

function readPairs(value: unknown): Record<string, string> {
  const pairs: Record<string, string> = {}
  if (!Array.isArray(value)) return pairs
  for (const pair of value) {
    let left = ''
    let right = ''
    if (Array.isArray(pair) && pair.length === 2) {
      left = asText(pair[0])
      right = asText(pair[1])
    } else if (isObject(pair)) {
      left = asText(pair.left)
      right = asText(pair.right)
    }
    if (left === '' || left in pairs) return {}
    pairs[left] = right
  }
  return pairs
}

const SPECS: { [T in ItemType]: (raw: Raw, itemId: string) => Result<SpecOf<T>> } = {
  multiple_choice(raw, itemId) {
    const parsed = entries(raw, 'options', itemId, ITEM_LIMITS.multiple_choice.min, ITEM_LIMITS.multiple_choice.max)
    if (!parsed.ok) return parsed
    const correct = correctIds(parsed.value)
    if (correct.length !== 1) return invalid(itemId, 'debe tener exactamente una opción correcta')
    return ok({ options: parsed.value, correct: correct[0] ?? '' })
  },
  multi_select(raw, itemId) {
    const parsed = entries(raw, 'options', itemId, ITEM_LIMITS.multi_select.min, ITEM_LIMITS.multi_select.max)
    if (!parsed.ok) return parsed
    const correct = correctIds(parsed.value)
    if (correct.length === 0) return invalid(itemId, 'debe tener al menos una opción correcta')
    return ok({ options: parsed.value, correct })
  },
  true_false(raw, itemId) {
    const parsed = entries(raw, 'statements', itemId, ITEM_LIMITS.true_false.min, ITEM_LIMITS.true_false.max)
    if (!parsed.ok) return parsed
    for (const statement of parsed.value) {
      if (typeof statement.answer !== 'boolean') {
        return invalid(itemId, `la afirmación «${statement.id}» necesita «answer» true o false`)
      }
    }
    return ok({ statements: parsed.value as Statement[] })
  },
  ordering(raw, itemId) {
    const parsed = entries(raw, 'elements', itemId, ITEM_LIMITS.ordering.min, ITEM_LIMITS.ordering.max)
    if (!parsed.ok) return parsed
    const order = idList(raw.correct_order)
    if (!sameIds(order, idsOf(parsed.value))) {
      return invalid(itemId, '«correct_order» debe nombrar cada elemento una sola vez')
    }
    return ok({ elements: parsed.value, correctOrder: order })
  },
  matching(raw, itemId) {
    const limits = ITEM_LIMITS.matching
    const left = entries(raw, 'left', itemId, limits.min, limits.max)
    if (!left.ok) return left
    const right = entries(raw, 'right', itemId, limits.min, limits.max + limits.extraRight)
    if (!right.ok) return right
    const pairs = readPairs(raw.pairs)
    const rightIds = idsOf(right.value)
    const used = new Set<string>()
    for (const leftId of idsOf(left.value)) {
      const rightId = pairs[leftId] ?? ''
      if (!rightIds.includes(rightId) || used.has(rightId)) {
        return invalid(itemId, '«pairs» debe unir cada elemento de la izquierda con uno distinto de la derecha')
      }
      used.add(rightId)
    }
    if (Object.keys(pairs).length !== left.value.length) return invalid(itemId, '«pairs» nombra elementos que no existen')
    return ok({ left: left.value, right: right.value, pairs })
  },
  classification(raw, itemId) {
    const limits = ITEM_LIMITS.classification
    const groups = entries(raw, 'groups', itemId, limits.minGroups, limits.maxGroups, 'label')
    if (!groups.ok) return groups
    const elements = entries(raw, 'elements', itemId, limits.min, limits.max)
    if (!elements.ok) return elements
    const groupIds = idsOf(groups.value)
    for (const element of elements.value) {
      if (!groupIds.includes(asText(element.group))) {
        return invalid(itemId, `el elemento «${element.id}» apunta a un grupo que no existe`)
      }
      element.group = asText(element.group)
    }
    return ok({ groups: groups.value, elements: elements.value as GroupedEntry[] })
  },
  fill_blank(raw, itemId) {
    const text = asText(raw.text).trim()
    const markers: string[] = []
    for (const token of splitBlankText(text)) {
      if ('blank' in token) {
        if (markers.includes(token.blank)) return invalid(itemId, `el espacio {{${token.blank}}} aparece dos veces`)
        markers.push(token.blank)
      }
    }
    if (markers.length === 0 || markers.length > ITEM_LIMITS.fill_blank.max) {
      return invalid(itemId, `«text» debe tener de 1 a ${ITEM_LIMITS.fill_blank.max} espacios {{…}}`)
    }
    const rawBlanks = raw.blanks
    if (!Array.isArray(rawBlanks) || rawBlanks.length !== markers.length) {
      return invalid(itemId, '«blanks» debe describir cada espacio del texto')
    }
    const blanks: Blank[] = []
    for (const entry of rawBlanks) {
      if (!isObject(entry)) return invalid(itemId, 'cada espacio de «blanks» debe ser un objeto')
      const blankId = asText(entry.id).trim()
      const accepted = texts(entry.accepted)
      const options = texts(entry.options)
      if (!markers.includes(blankId)) return invalid(itemId, `el espacio «${blankId}» no está en el texto`)
      if (accepted.length === 0) return invalid(itemId, `el espacio «${blankId}» necesita respuestas aceptadas`)
      if (options.length > 0 && !options.some((option) => textMatches(option, accepted))) {
        return invalid(itemId, `las opciones del espacio «${blankId}» no incluyen una respuesta aceptada`)
      }
      blanks.push({ id: blankId, accepted, options })
    }
    return ok({ text, blanks })
  },
  numeric(raw, itemId) {
    if (typeof raw.answer !== 'number' || !Number.isFinite(raw.answer)) {
      return invalid(itemId, '«answer» debe ser un número')
    }
    const tolerance = raw.tolerance ?? 0
    if (typeof tolerance !== 'number' || tolerance < 0) {
      return invalid(itemId, '«tolerance» debe ser un número mayor o igual que 0')
    }
    const rawFormats = raw.accepted_formats ?? ['decimal']
    if (!Array.isArray(rawFormats)) return invalid(itemId, '«accepted_formats» debe ser una lista')
    const formats: NumberFormat[] = []
    for (const entry of rawFormats) {
      const format = asText(entry)
      if (!(NUMBER_FORMATS as readonly string[]).includes(format)) {
        return invalid(itemId, `formato «${format}» desconocido`)
      }
      if (!formats.includes(format as NumberFormat)) formats.push(format as NumberFormat)
    }
    if (formats.length === 0) return invalid(itemId, '«accepted_formats» no puede estar vacío')
    return ok({ answer: raw.answer, tolerance, unit: asText(raw.unit).trim(), formats })
  },
  reading_unit(raw, itemId) {
    const stimulus = parseStimulus(raw.stimulus, itemId)
    if (!stimulus.ok) return stimulus
    const limits = ITEM_LIMITS.reading_unit
    const rawItems = raw.items
    if (!Array.isArray(rawItems) || rawItems.length < limits.min || rawItems.length > limits.max) {
      return invalid(itemId, `«items» debe tener de ${limits.min} a ${limits.max} preguntas`)
    }
    const items: ParsedItem[] = []
    for (const rawItem of rawItems) {
      const parsed = parseItem(rawItem, false)
      if (!parsed.ok) return parsed
      items.push(parsed.value)
    }
    return ok({ stimulus: stimulus.value, items })
  },
}

/** Las preguntas de un ítem: él mismo o, si es una unidad de lectura, cada una de las suyas. */
export const questionsOf = (item: ParsedItem): ParsedQuestion[] =>
  item.type === 'reading_unit' ? (item.items as ParsedQuestion[]) : [item]
