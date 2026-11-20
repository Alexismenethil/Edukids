import { FORMAT_VERSION, MECHANICS } from '../package-format.ts'
import type { ItemDraft, ItemMetadata, QuestionDraft, StimulusDraft } from '../items/item-draft.ts'
import { DANGER_MAX, DANGER_START, DEFAULT_LIVES } from '../rules/level-rules.ts'
import { DEFAULT_INTRO, estimatedMinutes, levelKindFor, type ChallengeContent } from './challenge.ts'

/**
 * El paquete de un reto (formato v1): `chl-<código>-<número>-<versión>.zip` con su manifiesto y un
 * nivel. Estas funciones solo arman los archivos JSON; el ZIP y los SHA-256 los calcula la API.
 */
export type ChallengePackageSpec = {
  teacherCode: string
  /** Grado de la sección del docente (el catálogo filtra por grado). */
  grade: number
  /** Número del reto del docente (1, 2, 3…). */
  number: number
  version: string
  /** Fecha de publicación en ISO 8601. */
  createdAt: string
  minAppVersion: string
  content: ChallengeContent
}

export const LEVEL_ID = 'L01'
export const LEVEL_FILE = 'levels/l01.json'

export const challengePackageId = (teacherCode: string, number: number): string =>
  `chl-${teacherCode}-${String(number).padStart(4, '0')}`

export const packageFileName = (id: string, version: string): string => `${id}-${version}.zip`

export function challengeManifest(spec: ChallengePackageSpec): Record<string, unknown> {
  const { content } = spec
  return {
    format_version: FORMAT_VERSION,
    id: challengePackageId(spec.teacherCode, spec.number),
    kind: 'challenge',
    title: content.title.trim(),
    area: content.area,
    grade: spec.grade,
    chapter: content.chapter,
    version: spec.version,
    min_app_version: spec.minAppVersion,
    author: { type: 'teacher', teacher_code: spec.teacherCode },
    created_at: spec.createdAt,
    competencies: content.competencies,
    levels: [
      {
        id: LEVEL_ID,
        kind: levelKindFor(content.items),
        mechanic: MECHANICS.includes(content.mechanic) ? content.mechanic : 'classic',
        file: LEVEL_FILE,
        estimated_minutes: estimatedMinutes(content.items),
        lives: DEFAULT_LIVES,
        danger: { start: DANGER_START, max: DANGER_MAX },
      },
    ],
  }
}

export function challengeLevel(spec: ChallengePackageSpec): Record<string, unknown> {
  const { content } = spec
  const intro = content.guideIntro.map((line) => line.trim()).filter((line) => line !== '')
  const competency = content.competencies[0]
  return {
    id: LEVEL_ID,
    title: content.title.trim(),
    guide_intro: intro.length > 0 ? intro : DEFAULT_INTRO[content.mechanic],
    items: content.items.map((item) => cleanItem(item, competency)),
  }
}

/** Los archivos JSON del paquete, con su ruta y su texto (UTF-8, con sangría para leerlos). */
export function challengePackageFiles(spec: ChallengePackageSpec): { path: string; text: string }[] {
  return [
    { path: 'manifest.json', text: `${JSON.stringify(challengeManifest(spec), null, 2)}\n` },
    { path: LEVEL_FILE, text: `${JSON.stringify(challengeLevel(spec), null, 2)}\n` },
  ]
}

const trimmed = (text: string | undefined): string => (text ?? '').trim()

/** Agrega `key` solo si tiene texto. */
function optional(target: Record<string, unknown>, key: string, text: string | undefined): void {
  if (trimmed(text) !== '') target[key] = trimmed(text)
}

function metadataOf(item: ItemDraft, competency: string | undefined): ItemMetadata | undefined {
  const metadata: ItemMetadata = { ...item.metadata }
  if (metadata.competency === undefined && competency !== undefined) metadata.competency = competency
  return Object.keys(metadata).length > 0 ? metadata : undefined
}

/**
 * Copia solo los campos del formato v1 de cada tipo, sin textos vacíos. Así el paquete no lleva nada
 * que el panel no haya pedido y su contenido es siempre el mismo para el mismo reto.
 */
export function cleanItem(item: ItemDraft, competency?: string): Record<string, unknown> {
  if (item.type === 'reading_unit') {
    const unit: Record<string, unknown> = {
      id: item.id,
      type: item.type,
      prompt: trimmed(item.prompt),
      stimulus: cleanStimulus(item.stimulus),
      items: item.items.map((question) => cleanItem(question, competency)),
    }
    const metadata = metadataOf(item, competency)
    if (metadata) unit.metadata = metadata
    return unit
  }
  const clean: Record<string, unknown> = { id: item.id, type: item.type, prompt: trimmed(item.prompt) }
  optional(clean, 'image', item.image)
  Object.assign(clean, cleanSpec(item))
  clean.feedback = { correct: trimmed(item.feedback.correct), incorrect: trimmed(item.feedback.incorrect) }
  optional(clean, 'hint', item.hint)
  const metadata = metadataOf(item, competency)
  if (metadata) clean.metadata = metadata
  return clean
}

function cleanSpec(item: QuestionDraft): Record<string, unknown> {
  const entry = (id: string, text: string, extra: Record<string, unknown> = {}) => ({ id, text: trimmed(text), ...extra })
  switch (item.type) {
    case 'multiple_choice':
    case 'multi_select':
      return {
        options: item.options.map((option) => {
          const clean: Record<string, unknown> = entry(option.id, option.text)
          if (option.correct === true) clean.correct = true
          optional(clean, 'feedback', option.feedback)
          return clean
        }),
      }
    case 'true_false':
      return {
        statements: item.statements.map((statement) => {
          const clean: Record<string, unknown> = entry(statement.id, statement.text, { answer: statement.answer })
          optional(clean, 'feedback', statement.feedback)
          return clean
        }),
      }
    case 'ordering':
      return {
        elements: item.elements.map((element) => entry(element.id, element.text)),
        correct_order: item.correct_order,
      }
    case 'matching':
      return {
        left: item.left.map((element) => entry(element.id, element.text)),
        right: item.right.map((element) => entry(element.id, element.text)),
        pairs: item.pairs.map((pair) => ({ left: pair.left, right: pair.right })),
      }
    case 'classification':
      return {
        groups: item.groups.map((group) => ({ id: group.id, label: trimmed(group.label) })),
        elements: item.elements.map((element) => entry(element.id, element.text, { group: element.group })),
      }
    case 'fill_blank':
      return {
        text: trimmed(item.text),
        blanks: item.blanks.map((blank) => {
          const clean: Record<string, unknown> = {
            id: blank.id,
            accepted: blank.accepted.map(trimmed).filter((text) => text !== ''),
          }
          const options = (blank.options ?? []).map(trimmed).filter((text) => text !== '')
          if (options.length > 0) clean.options = options
          return clean
        }),
      }
    case 'numeric': {
      const clean: Record<string, unknown> = { answer: item.answer, tolerance: item.tolerance ?? 0 }
      optional(clean, 'unit', item.unit)
      clean.accepted_formats = item.accepted_formats?.length ? item.accepted_formats : ['decimal']
      return clean
    }
  }
}

function cleanStimulus(stimulus: StimulusDraft): Record<string, unknown> {
  if (stimulus.type === 'text') {
    return {
      type: 'text',
      title: trimmed(stimulus.title),
      content: stimulus.content.map(trimmed).filter((paragraph) => paragraph !== ''),
    }
  }
  const clean: Record<string, unknown> = {
    type: 'table',
    title: trimmed(stimulus.title),
    content: {
      columns: stimulus.content.columns.map(trimmed),
      rows: stimulus.content.rows.map((row) => row.map(trimmed)),
    },
  }
  optional(clean, 'note', stimulus.note)
  return clean
}
