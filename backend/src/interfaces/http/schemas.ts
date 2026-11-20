import { AREAS, CHAPTERS, MECHANICS, NUMBER_FORMATS, type ChallengeContent } from '@edukids/shared'
import { z } from 'zod'

/**
 * Forma de lo que llega a la API (Zod en la capa de interfaces). Aquí solo se revisa la forma y el
 * tamaño; lo que falta para publicar lo dice `checkChallenge` (el borrador se guarda incompleto).
 * Los campos que no están en el formato se descartan.
 */
const text = (max: number) => z.string().max(max)
const id = z.string().min(1).max(40).regex(/^[\w-]+$/, 'id no válido')

const feedback = z.object({ correct: text(300), incorrect: text(300) })
const metadata = z
  .object({
    competency: text(20).optional(),
    capacity: text(200).optional(),
    pisa: z.object({ category: text(40).optional(), process: text(40).optional() }).optional(),
    difficulty: z.union([z.literal(1), z.literal(2), z.literal(3)]).optional(),
    estimated_seconds: z.number().int().min(5).max(900).optional(),
  })
  .optional()

const base = { id, prompt: text(600), feedback, hint: text(300).optional(), metadata }
const option = z.object({ id, text: text(200), correct: z.boolean().optional(), feedback: text(300).optional() })
const element = z.object({ id, text: text(200) })

const question = z.discriminatedUnion('type', [
  z.object({ ...base, type: z.literal('multiple_choice'), options: z.array(option).max(8) }),
  z.object({ ...base, type: z.literal('multi_select'), options: z.array(option).max(10) }),
  z.object({
    ...base,
    type: z.literal('true_false'),
    statements: z.array(z.object({ id, text: text(300), answer: z.boolean(), feedback: text(300).optional() })).max(8),
  }),
  z.object({ ...base, type: z.literal('ordering'), elements: z.array(element).max(9), correct_order: z.array(id).max(9) }),
  z.object({
    ...base,
    type: z.literal('matching'),
    left: z.array(element).max(8),
    right: z.array(element).max(10),
    pairs: z.array(z.object({ left: id, right: id })).max(8),
  }),
  z.object({
    ...base,
    type: z.literal('classification'),
    groups: z.array(z.object({ id, label: text(60) })).max(6),
    elements: z.array(z.object({ id, text: text(200), group: z.string().max(40) })).max(12),
  }),
  z.object({
    ...base,
    type: z.literal('fill_blank'),
    text: text(600),
    blanks: z.array(z.object({ id, accepted: z.array(text(80)).max(8), options: z.array(text(80)).max(10).optional() })).max(6),
  }),
  z.object({
    ...base,
    type: z.literal('numeric'),
    answer: z.number().nullable(),
    tolerance: z.number().min(0).optional(),
    unit: text(12).optional(),
    accepted_formats: z.array(z.enum(NUMBER_FORMATS)).max(2).optional(),
  }),
])

const stimulus = z.discriminatedUnion('type', [
  z.object({ type: z.literal('text'), title: text(120), content: z.array(text(2000)).max(12) }),
  z.object({
    type: z.literal('table'),
    title: text(120),
    content: z.object({ columns: z.array(text(60)).max(6), rows: z.array(z.array(text(120)).max(6)).max(15) }),
    note: text(300).optional(),
  }),
])

const readingUnit = z.object({
  id,
  type: z.literal('reading_unit'),
  prompt: text(300),
  stimulus,
  items: z.array(question).max(10),
  metadata,
})

const item = z.union([question, readingUnit])

export const challengeContentSchema = z.object({
  title: text(120),
  area: z.enum(AREAS),
  chapter: z.enum(CHAPTERS),
  mechanic: z.enum(MECHANICS),
  guideIntro: z.array(text(300)).max(5),
  competencies: z.array(text(20)).max(6),
  items: z.array(item).max(40),
})

/** La forma validada es la del reto del formato (el número `null` de una respuesta sin escribir se revisa al publicar). */
export const challengeBody = z.object({ content: challengeContentSchema }).transform((body) => body.content as ChallengeContent)

export const publishBody = z.object({ confirmNoPersonalData: z.boolean().default(false) })

export const registerBody = z.object({
  name: text(200),
  email: text(254),
  password: z.string().max(500),
  institutionName: text(300).default(''),
  grade: z.number().int().default(6),
})

export const loginBody = z.object({ email: text(254), password: z.string().max(500) })

export const profileBody = z.object({ name: text(200), institutionName: text(300), grade: z.number().int() })

export const catalogQuery = z.object({
  grade: z.coerce.number().int(),
  teacherCode: z.string().max(20).optional(),
})

export const idParams = z.object({ id: z.uuid() })

export const packageParams = z.object({
  packageId: z.string().min(1).max(80).regex(/^[a-zA-Z0-9-]+$/),
  version: z.string().min(1).max(20).regex(/^\d+\.\d+(\.\d+)?$/),
})
