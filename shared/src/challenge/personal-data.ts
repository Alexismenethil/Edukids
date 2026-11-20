import type { ItemDraft } from '../items/item-draft.ts'
import type { ChallengeContent } from './challenge.ts'

/**
 * RN-19: los retos no deben incluir nombres ni datos personales de estudiantes. El panel lo
 * advierte antes de publicar y marca lo que parece un dato personal (correo, celular o DNI).
 * No bloquea: un número de 8 cifras puede ser parte de un problema de matemática.
 */
export type PersonalDataWarning = {
  item: number | null
  kind: 'email' | 'phone' | 'dni'
  excerpt: string
}

const PATTERNS: { kind: PersonalDataWarning['kind']; pattern: RegExp }[] = [
  { kind: 'email', pattern: /[\w.+-]+@[\w-]+\.[\w.-]+/g },
  { kind: 'phone', pattern: /(?<!\d)9\d{2}[\s-]?\d{3}[\s-]?\d{3}(?!\d)/g },
  { kind: 'dni', pattern: /\bDNI\b[^\d]{0,12}\d{8}|(?<![\d\s])\d{8}(?![\d])/gi },
]

export function personalDataWarnings(content: ChallengeContent): PersonalDataWarning[] {
  const warnings: PersonalDataWarning[] = []
  const scan = (item: number | null, text: string) => {
    for (const { kind, pattern } of PATTERNS) {
      for (const match of text.matchAll(pattern)) {
        if (!warnings.some((warning) => warning.excerpt === match[0])) warnings.push({ item, kind, excerpt: match[0] })
      }
    }
  }
  scan(null, [content.title, ...content.guideIntro].join('\n'))
  content.items.forEach((item, index) => scan(index, textsOf(item).join('\n')))
  return warnings
}

/** Todos los textos que verá el estudiante en un ítem. */
export function textsOf(item: ItemDraft): string[] {
  if (item.type === 'reading_unit') {
    const stimulus =
      item.stimulus.type === 'text'
        ? item.stimulus.content
        : [...item.stimulus.content.columns, ...item.stimulus.content.rows.flat(), item.stimulus.note ?? '']
    return [item.prompt, item.stimulus.title, ...stimulus, ...item.items.flatMap(textsOf)]
  }
  const own = [item.prompt, item.feedback.correct, item.feedback.incorrect, item.hint ?? '']
  switch (item.type) {
    case 'multiple_choice':
    case 'multi_select':
      return [...own, ...item.options.flatMap((option) => [option.text, option.feedback ?? ''])]
    case 'true_false':
      return [...own, ...item.statements.flatMap((statement) => [statement.text, statement.feedback ?? ''])]
    case 'ordering':
      return [...own, ...item.elements.map((element) => element.text)]
    case 'matching':
      return [...own, ...item.left.map((entry) => entry.text), ...item.right.map((entry) => entry.text)]
    case 'classification':
      return [...own, ...item.groups.map((group) => group.label), ...item.elements.map((element) => element.text)]
    case 'fill_blank':
      return [...own, item.text, ...item.blanks.flatMap((entry) => [...entry.accepted, ...(entry.options ?? [])])]
    case 'numeric':
      return [...own, item.unit ?? '']
  }
}
