import { isArea, isChapter, isMechanic, COMPETENCIES } from '../package-format.ts'
import { ITEM_LIMITS, type ItemDraft, type QuestionDraft } from '../items/item-draft.ts'
import { parseItem, splitBlankText } from '../items/parse-item.ts'
import { normalizeText, textMatches } from '../items/text-answer.ts'
import { CHALLENGE_LIMITS, questionCount, type ChallengeContent } from './challenge.ts'

/**
 * Lo que falta o está mal en un reto, con mensajes para el docente (RF-39: el panel no guarda un
 * reto sin respuesta correcta o sin retroalimentación). `item` es la posición de la pregunta
 * (desde 0), `question` la de una pregunta dentro de una lectura y `field` la parte a revisar.
 */
export type ChallengeProblem = {
  item: number | null
  question: number | null
  field: string
  message: string
}

export const letter = (index: number): string => String.fromCharCode(65 + index)

const blank = (text: string | undefined): boolean => (text ?? '').trim() === ''

type Report = (field: string, message: string) => void

export function checkChallenge(content: ChallengeContent): ChallengeProblem[] {
  const problems: ChallengeProblem[] = []
  const general: Report = (field, message) => problems.push({ item: null, question: null, field, message })
  const title = content.title.trim()
  if (title === '') general('title', 'Ponle un nombre al reto.')
  else if (title.length > CHALLENGE_LIMITS.titleMax) {
    general('title', `El nombre es muy largo: usa como máximo ${CHALLENGE_LIMITS.titleMax} letras.`)
  }
  if (!isArea(content.area)) general('area', 'Elige el área del reto.')
  if (!isChapter(content.chapter)) general('chapter', 'Elige el capítulo del reto.')
  if (!isMechanic(content.mechanic)) general('mechanic', 'Elige cómo se juega el reto.')
  if (content.guideIntro.length > CHALLENGE_LIMITS.introLines) {
    general('guideIntro', `El saludo del guía tiene como máximo ${CHALLENGE_LIMITS.introLines} frases.`)
  }
  if (content.guideIntro.some((line) => line.length > CHALLENGE_LIMITS.introLineMax)) {
    general('guideIntro', `Cada frase del guía tiene como máximo ${CHALLENGE_LIMITS.introLineMax} letras.`)
  }
  if (isArea(content.area) && content.competencies.some((code) => !COMPETENCIES[content.area].includes(code))) {
    general('competencies', 'Una de las competencias no es de esta área.')
  }
  if (content.items.length < CHALLENGE_LIMITS.minItems) general('items', 'Agrega al menos una pregunta.')
  if (content.items.length > CHALLENGE_LIMITS.maxItems) {
    general('items', `Un reto tiene como máximo ${CHALLENGE_LIMITS.maxItems} preguntas.`)
  }
  if (questionCount(content.items) > CHALLENGE_LIMITS.maxQuestions) {
    general('items', `Un reto tiene como máximo ${CHALLENGE_LIMITS.maxQuestions} preguntas, contando las de las lecturas.`)
  }
  const seen = new Set<string>()
  content.items.forEach((item, index) => {
    const before = problems.length
    const report = (question: number | null): Report => (field, message) =>
      problems.push({ item: index, question, field, message })
    for (const id of idsInside(item)) {
      if (seen.has(id)) report(null)('id', 'Esta pregunta está repetida: vuelve a crearla.')
      seen.add(id)
    }
    if (item.type === 'reading_unit') {
      checkReading(item, report)
    } else {
      checkQuestion(item, report(null))
    }
    // Lo que las reglas de arriba no hayan visto, lo dice la validación del juego.
    if (problems.length === before) {
      const parsed = parseItem(item)
      if (!parsed.ok) report(null)('item', `Revisa esta pregunta: ${parsed.message.replace(/^[^:]+: /, '')}`)
    }
  })
  return problems
}

/** ¿Se puede publicar? (sin ningún problema) */
export const isPublishable = (content: ChallengeContent): boolean => checkChallenge(content).length === 0

function idsInside(item: ItemDraft): string[] {
  return item.type === 'reading_unit' ? [item.id, ...item.items.map((question) => question.id)] : [item.id]
}

function checkReading(item: Extract<ItemDraft, { type: 'reading_unit' }>, report: (question: number | null) => Report): void {
  const own = report(null)
  if (blank(item.prompt)) own('prompt', 'Escribe la indicación de la lectura (por ejemplo, «Lee el texto y responde»).')
  const stimulus = item.stimulus
  if (stimulus.type === 'text') {
    const words = stimulus.content.join('\n\n')
    if (blank(words)) own('stimulus', 'Escribe el texto de la lectura.')
    else if (words.length > CHALLENGE_LIMITS.readingMax) {
      own('stimulus', `La lectura es muy larga: usa como máximo ${CHALLENGE_LIMITS.readingMax} letras.`)
    }
  } else {
    const { columns, rows } = stimulus.content
    if (columns.length < 2 || columns.some((column) => blank(column))) own('stimulus', 'Ponle nombre a cada columna de la tabla.')
    if (rows.length === 0) own('stimulus', 'Agrega al menos una fila a la tabla.')
    if (rows.some((row) => row.length !== columns.length || row.every((cell) => blank(cell)))) {
      own('stimulus', 'Completa las filas de la tabla.')
    }
  }
  const limits = ITEM_LIMITS.reading_unit
  if (item.items.length < limits.min) own('items', 'Agrega al menos una pregunta sobre la lectura.')
  if (item.items.length > limits.max) own('items', `Usa como máximo ${limits.max} preguntas por lectura.`)
  item.items.forEach((question, index) => {
    if ((question.type as string) === 'reading_unit') report(index)('type', 'Una lectura no puede tener otra lectura dentro.')
    else checkQuestion(question, report(index))
  })
}

function checkQuestion(item: QuestionDraft, report: Report): void {
  if (blank(item.prompt)) report('prompt', 'Escribe la pregunta.')
  else if (item.prompt.length > CHALLENGE_LIMITS.textMax) report('prompt', 'La pregunta es muy larga.')
  if (blank(item.feedback?.correct)) report('feedback.correct', 'Escribe qué dice el guía cuando acierta.')
  if (blank(item.feedback?.incorrect)) report('feedback.incorrect', 'Escribe qué dice el guía cuando se equivoca.')
  switch (item.type) {
    case 'multiple_choice':
    case 'multi_select': {
      const limits = ITEM_LIMITS[item.type]
      if (item.options.length < limits.min) report('options', `Agrega al menos ${limits.min} opciones.`)
      if (item.options.length > limits.max) report('options', `Usa como máximo ${limits.max} opciones.`)
      item.options.forEach((option, index) => {
        if (blank(option.text)) report(`options.${index}.text`, `Escribe el texto de la opción ${letter(index)}.`)
      })
      repeated(item.options.map((option) => option.text), (a, b) =>
        report('options', `Las opciones ${letter(a)} y ${letter(b)} dicen lo mismo.`),
      )
      const correct = item.options.filter((option) => option.correct === true).length
      if (item.type === 'multiple_choice' && correct === 0) report('correct', 'Marca cuál es la respuesta correcta.')
      if (item.type === 'multiple_choice' && correct > 1) report('correct', 'Marca una sola respuesta correcta.')
      if (item.type === 'multi_select' && correct === 0) report('correct', 'Marca al menos una respuesta correcta.')
      break
    }
    case 'true_false': {
      const limits = ITEM_LIMITS.true_false
      if (item.statements.length < limits.min) report('statements', 'Agrega al menos una afirmación.')
      if (item.statements.length > limits.max) report('statements', `Usa como máximo ${limits.max} afirmaciones.`)
      item.statements.forEach((statement, index) => {
        if (blank(statement.text)) report(`statements.${index}.text`, `Escribe la afirmación ${index + 1}.`)
        if (typeof statement.answer !== 'boolean') {
          report(`statements.${index}.answer`, `Marca si la afirmación ${index + 1} es verdadera o falsa.`)
        }
      })
      break
    }
    case 'ordering': {
      const limits = ITEM_LIMITS.ordering
      if (item.elements.length < limits.min) report('elements', `Agrega al menos ${limits.min} pasos.`)
      if (item.elements.length > limits.max) report('elements', `Usa como máximo ${limits.max} pasos.`)
      item.elements.forEach((element, index) => {
        if (blank(element.text)) report(`elements.${index}.text`, `Escribe el paso ${index + 1}.`)
      })
      repeated(item.elements.map((element) => element.text), (a, b) =>
        report('elements', `Los pasos ${a + 1} y ${b + 1} dicen lo mismo.`),
      )
      break
    }
    case 'matching': {
      const limits = ITEM_LIMITS.matching
      if (item.left.length < limits.min) report('pairs', `Agrega al menos ${limits.min} parejas.`)
      if (item.left.length > limits.max) report('pairs', `Usa como máximo ${limits.max} parejas.`)
      if (item.right.length - item.left.length > limits.extraRight) {
        report('right', `Usa como máximo ${limits.extraRight} opciones sobrantes.`)
      }
      item.left.forEach((left, index) => {
        const pair = item.pairs.find((entry) => entry.left === left.id)
        const right = item.right.find((entry) => entry.id === pair?.right)
        if (blank(left.text) || blank(right?.text)) report(`pairs.${index}`, `Completa la pareja ${index + 1}.`)
      })
      item.right.forEach((right, index) => {
        if (blank(right.text)) report(`right.${index}.text`, 'Completa las opciones de la derecha.')
      })
      repeated(item.right.map((entry) => entry.text), () => report('right', 'Dos opciones de la derecha dicen lo mismo.'))
      break
    }
    case 'classification': {
      const limits = ITEM_LIMITS.classification
      if (item.groups.length < limits.minGroups) report('groups', `Agrega al menos ${limits.minGroups} grupos.`)
      if (item.groups.length > limits.maxGroups) report('groups', `Usa como máximo ${limits.maxGroups} grupos.`)
      item.groups.forEach((group, index) => {
        if (blank(group.label)) report(`groups.${index}.label`, `Ponle nombre al grupo ${index + 1}.`)
      })
      if (item.elements.length < limits.min) report('elements', `Agrega al menos ${limits.min} elementos para clasificar.`)
      if (item.elements.length > limits.max) report('elements', `Usa como máximo ${limits.max} elementos.`)
      item.elements.forEach((element, index) => {
        if (blank(element.text)) report(`elements.${index}.text`, `Escribe el elemento ${index + 1}.`)
        else if (!item.groups.some((group) => group.id === element.group)) {
          report(`elements.${index}.group`, `Elige el grupo de «${element.text.trim()}».`)
        }
      })
      break
    }
    case 'fill_blank': {
      const markers = splitBlankText(item.text).filter((token) => 'blank' in token)
      if (markers.length === 0) report('text', 'Marca entre [corchetes] las palabras que se deben completar.')
      if (markers.length > ITEM_LIMITS.fill_blank.max) {
        report('text', `Usa como máximo ${ITEM_LIMITS.fill_blank.max} espacios para completar.`)
      }
      item.blanks.forEach((entry, index) => {
        const accepted = entry.accepted.filter((text) => !blank(text))
        if (accepted.length === 0) report(`blanks.${index}`, `Escribe la respuesta del espacio ${index + 1}.`)
        const options = (entry.options ?? []).filter((text) => !blank(text))
        if (options.length > 0 && !options.some((option) => textMatches(option, accepted))) {
          report(`blanks.${index}.options`, `El banco de palabras debe incluir la respuesta del espacio ${index + 1}.`)
        }
      })
      break
    }
    case 'numeric': {
      if (typeof item.answer !== 'number' || !Number.isFinite(item.answer)) {
        report('answer', 'Escribe la respuesta correcta (un número).')
      }
      if ((item.tolerance ?? 0) < 0) report('tolerance', 'El margen no puede ser negativo.')
      break
    }
  }
}

/** Llama a `found(a, b)` por cada par de textos iguales (sin mayúsculas ni tildes). */
function repeated(texts: readonly string[], found: (a: number, b: number) => void): void {
  const seen = new Map<string, number>()
  texts.forEach((text, index) => {
    const key = normalizeText(text)
    if (key === '') return
    const first = seen.get(key)
    if (first !== undefined) found(first, index)
    else seen.set(key, index)
  })
}
