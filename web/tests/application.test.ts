import { checkChallenge, SAMPLE_CHALLENGES, type ChallengeContent } from '@edukids/shared'
import { describe, expect, it } from 'vitest'
import {
  addItem,
  addReadingQuestion,
  blankChallenge,
  clampSelection,
  duplicateItem,
  moveItem,
  removeItem,
  replaceSelected,
  selectedQuestion,
} from '../src/application/challenge-editing.ts'
import { ApiError } from '../src/application/ports.ts'
import { PreviewSession } from '../src/application/preview-session.ts'
import { newQuestion } from '../src/domain/item-factory.ts'
import { HttpPanelApi } from '../src/infrastructure/http-panel-api.ts'

const sample = (): ChallengeContent => structuredClone(SAMPLE_CHALLENGES.math)
let counter = 0
const ids = () => `id-${(counter += 1)}`

describe('edición del reto', () => {
  it('agrega, mueve, copia y quita preguntas sin tocar el original', () => {
    const content = sample()
    const added = addItem(content, 'true_false', 1, ids)
    expect(added.items.map((item) => item.type)).toEqual(['multiple_choice', 'true_false', 'numeric', 'true_false', 'fill_blank'])
    expect(content.items).toHaveLength(4)
    const moved = moveItem(added, 0, 2)
    expect(moved.items[2]?.id).toBe('ejm-1')
    const copied = duplicateItem(moved, 2, ids)
    expect(copied.items[3]?.prompt).toBe(copied.items[2]?.prompt)
    expect(copied.items[3]?.id).not.toBe(copied.items[2]?.id)
    const removed = removeItem(copied, 0)
    expect(removed.items).toHaveLength(5)
    expect(clampSelection(removed, { item: 9, question: null })).toEqual({ item: 4, question: null })
  })

  it('edita una pregunta dentro de una lectura', () => {
    const content = structuredClone(SAMPLE_CHALLENGES.language)
    const selection = { item: 0, question: 1 }
    const question = selectedQuestion(content, selection)
    expect(question?.id).toBe('ejc-1b')
    const changed = replaceSelected(content, selection, { ...question!, prompt: 'Ordena los pasos.' })
    const unit = changed.items[0]
    expect(unit?.type === 'reading_unit' && unit.items[1]?.prompt).toBe('Ordena los pasos.')
    const grown = addReadingQuestion(changed, 0, 'numeric', ids)
    expect(grown.items[0]?.type === 'reading_unit' && grown.items[0].items).toHaveLength(4)
  })

  it('un reto en blanco empieza con una pregunta que pide completarse', () => {
    const content = blankChallenge({ area: 'science', chapter: 'selva', mechanic: 'bridge', title: 'Las plantas' }, ids)
    expect(content.items).toHaveLength(1)
    const messages = checkChallenge(content).map((problem) => problem.message)
    expect(messages).toContain('Escribe la pregunta.')
    expect(messages).toContain('Marca cuál es la respuesta correcta.')
  })

  it('cada tipo nuevo nace con el mínimo de partes que pide el juego', () => {
    for (const type of ['multiple_choice', 'multi_select', 'true_false', 'ordering', 'matching', 'classification', 'numeric'] as const) {
      const question = newQuestion(type, ids)
      const problems = checkChallenge({ ...sample(), items: [question] })
      expect(problems.every((problem) => !/Agrega al menos \d|Usa como máximo/.test(problem.message)), type).toBe(true)
    }
  })
})

describe('vista previa con las reglas del juego (RF-40)', () => {
  it('suma estrellas: todo bien al primer intento son tres', () => {
    const session = new PreviewSession(sample())
    expect(session.total).toBe(4)
    expect(session.intro[0]).toBe('¡Hola! Hoy repartimos lo que se vende en la feria.')
    const answers: unknown[] = ['a', '3/4', { s1: true, s2: false, s3: true }, { 1: 'numerador', 2: 'denominador' }]
    for (const answer of answers) {
      expect(session.answer(answer)?.evaluation.correct).toBe(true)
      session.next()
    }
    expect(session.over).toBe(true)
    expect(session.summary()).toEqual({ stars: 3, validHits: 4, total: 4, livesLost: 0, percent: 100 })
  })

  it('un error resta al medidor; en 0 se pierde una vida y la pregunta vuelve al final (RN-13, RF-29)', () => {
    const session = new PreviewSession(sample())
    const first = session.answer('b')!
    expect(first.feedback).toBe('5 son los trozos que quedaron, no el total.')
    expect(session.snapshot.meter.value).toBe(1)
    session.next()
    const second = session.answer('1/3')!
    expect(second.caught).toBe(true)
    expect(session.snapshot.lives).toBe(2)
    expect(session.snapshot.meter.value).toBe(2)
    expect(session.hintOffered).toBe(true)
    session.next()
    expect(session.snapshot.steps).toHaveLength(6)
    session.answer({ s1: true, s2: false, s3: true })
    session.next()
    session.answer({ 1: 'numerador', 2: 'denominador' })
    session.next()
    expect(session.current?.retry).toBe(true)
    const last = session.answer('a')!
    expect(last.evaluation.correct).toBe(true)
    session.next()
    const lastChance = session.answer('2')!
    expect(lastChance.solution).toBe('3/4 kg'.replace('3/4', '0,75'))
    session.next()
    expect(session.over).toBe(true)
    expect(session.summary()).toMatchObject({ stars: 1, validHits: 2, livesLost: 1 })
  })

  it('con tres vidas perdidas termina, pero primero muestra la última retroalimentación (RN-14)', () => {
    const content = sample()
    content.items = Array.from({ length: 8 }, (_v, index) => ({ ...structuredClone(SAMPLE_CHALLENGES.math.items[0]!), id: `q${index}` }))
    const session = new PreviewSession(content)
    let rounds = 0
    while (!session.snapshot.gameOver && rounds < 20) {
      session.answer('b')
      if (!session.snapshot.gameOver) session.next()
      rounds += 1
    }
    expect(session.snapshot.lives).toBe(0)
    expect(session.over).toBe(false)
    expect(session.current).not.toBeNull()
    session.next()
    expect(session.over).toBe(true)
    expect(session.summary().stars).toBe(0)
  })
})

describe('cliente de la API', () => {
  const respond = (status: number, body?: unknown) => async () =>
    new Response(body === undefined ? null : JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

  it('devuelve null sin sesión y lanza errores con el mensaje de la API', async () => {
    expect(await new HttpPanelApi('', respond(401, { error: { code: 'session_expired', message: 'x' } })).me()).toBeNull()
    const api = new HttpPanelApi('', respond(400, { error: { code: 'invalid_fields', message: 'Revisa los datos marcados.', details: { fields: { email: 'Revisa tu correo.' } } } }))
    const error = await api.login('a', 'b').catch((failure: unknown) => failure)
    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).fields).toEqual({ email: 'Revisa tu correo.' })
  })

  it('sin conexión, avisa con un mensaje claro', async () => {
    const api = new HttpPanelApi('', async () => {
      throw new TypeError('Failed to fetch')
    })
    const error = (await api.listChallenges().catch((failure: unknown) => failure)) as ApiError
    expect(error.code).toBe('offline')
    expect(error.message).toContain('No hay conexión')
  })

  it('manda el contenido como JSON y arma la dirección de descarga', async () => {
    let sent: RequestInit | undefined
    const api = new HttpPanelApi('https://api.edukids.pe', async (_url, init) => {
      sent = init
      return new Response(JSON.stringify({ challenge: { id: '1' } }), { status: 201 })
    })
    await api.createChallenge(sample())
    expect(sent?.method).toBe('POST')
    expect(sent?.credentials).toBe('include')
    expect(JSON.parse(String(sent?.body)).content.title).toBe('Fracciones en la feria')
    expect(api.downloadUrl('/v1/packages/x/1.0.0/download')).toBe('https://api.edukids.pe/v1/packages/x/1.0.0/download')
  })
})
