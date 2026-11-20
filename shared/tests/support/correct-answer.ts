import { spokenNumber, type Answer, type ParsedItem } from '../../src/index.ts'

/** La respuesta correcta de un ítem ya validado, como la daría un estudiante en el juego. */
export function correctAnswer(item: ParsedItem): Answer {
  switch (item.type) {
    case 'multiple_choice':
      return item.correct
    case 'multi_select':
      return [...item.correct]
    case 'true_false':
      return Object.fromEntries(item.statements.map((statement) => [statement.id, statement.answer]))
    case 'ordering':
      return [...item.correctOrder]
    case 'matching':
      return { ...item.pairs }
    case 'classification':
      return Object.fromEntries(item.elements.map((element) => [element.id, element.group]))
    case 'fill_blank':
      return Object.fromEntries(item.blanks.map((blank) => [blank.id, blank.accepted[0]]))
    case 'numeric':
      return item.formats.includes('decimal') ? spokenNumber(item.answer) : asFraction(item.answer)
    case 'reading_unit':
      return Object.fromEntries(item.items.map((question) => [question.id, correctAnswer(question)]))
  }
}

function asFraction(value: number): string {
  for (let denominator = 1; denominator <= 1000; denominator += 1) {
    const numerator = Math.round(value * denominator)
    if (Math.abs(numerator / denominator - value) < 1e-9) return `${numerator}/${denominator}`
  }
  throw new Error(`No pude escribir ${value} como fracción`)
}
