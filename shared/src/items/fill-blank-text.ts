import type { BlankDraft } from './item-draft.ts'
import { splitBlankText } from './parse-item.ts'

/**
 * Para escribir un ítem de completar sin conocer el formato: el docente pone entre corchetes lo que
 * el estudiante debe completar («El Perú tiene [tres] regiones») y el panel lo guarda como
 * `{{1}}` con su respuesta aceptada. Las otras respuestas válidas y el banco de palabras se conservan.
 */
export function bracketsToBlanks(written: string, previous: readonly BlankDraft[] = []): { text: string; blanks: BlankDraft[] } {
  const blanks: BlankDraft[] = []
  const text = written.replace(/\[([^\]]*)\]/g, (_match, answer: string) => {
    const id = String(blanks.length + 1)
    const before = previous.find((blank) => blank.id === id)
    const main = answer.trim()
    const others = (before?.accepted ?? []).slice(1).filter((other) => other.trim() !== '' && other !== main)
    blanks.push({ id, accepted: [main, ...others], ...(before?.options ? { options: before.options } : {}) })
    return `{{${id}}}`
  })
  return { text, blanks }
}

/** El texto con los corchetes, para editarlo: cada `{{n}}` muestra su primera respuesta aceptada. */
export function blanksToBrackets(text: string, blanks: readonly BlankDraft[]): string {
  return splitBlankText(text)
    .map((token) => {
      if (!('blank' in token)) return token.text
      const answer = blanks.find((blank) => blank.id === token.blank)?.accepted[0] ?? ''
      return `[${answer}]`
    })
    .join('')
}
