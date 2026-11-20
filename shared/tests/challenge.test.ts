import { describe, expect, it } from 'vitest'
import {
  blanksToBrackets,
  bracketsToBlanks,
  challengeLevel,
  challengeManifest,
  challengePackageFiles,
  challengePackageId,
  checkChallenge,
  checksumsFile,
  checkSums,
  evaluate,
  feedbackFor,
  isTeacherCode,
  newTeacherCode,
  parseChecksums,
  parseItem,
  parseVersion,
  pathProblem,
  personalDataWarnings,
  SAMPLE_CHALLENGES,
  bumpVersion,
  compareVersions,
  formatVersion,
  type ChallengeContent,
  type ChallengePackageSpec,
} from '../src/index.ts'
import { correctAnswer } from './support/correct-answer.ts'

const spec = (content: ChallengeContent): ChallengePackageSpec => ({
  teacherCode: 'K7M3QX',
  grade: 6,
  number: 7,
  version: '1.0.0',
  createdAt: '2026-11-17T12:00:00.000Z',
  minAppVersion: '0.2.0',
  content,
})

const copy = (content: ChallengeContent): ChallengeContent => structuredClone(content)

describe('retos de ejemplo', () => {
  it.each(Object.entries(SAMPLE_CHALLENGES))('%s se puede publicar y se corrige igual que en el juego', (_area, content) => {
    expect(checkChallenge(content)).toEqual([])
    const level = challengeLevel(spec(content)) as { items: unknown[] }
    for (const raw of level.items) {
      const parsed = parseItem(raw)
      if (!parsed.ok) throw new Error(parsed.message)
      expect(evaluate(parsed.value, correctAnswer(parsed.value)).correct).toBe(true)
    }
  })
})

describe('validación del reto (RF-39)', () => {
  it('no deja publicar sin respuesta correcta ni retroalimentación', () => {
    const content = copy(SAMPLE_CHALLENGES.math)
    const first = content.items[0]
    if (first?.type !== 'multiple_choice') throw new Error('se esperaba opción múltiple')
    first.options.forEach((option) => delete option.correct)
    first.feedback.incorrect = ' '
    const messages = checkChallenge(content).map((problem) => [problem.item, problem.field, problem.message])
    expect(messages).toContainEqual([0, 'correct', 'Marca cuál es la respuesta correcta.'])
    expect(messages).toContainEqual([0, 'feedback.incorrect', 'Escribe qué dice el guía cuando se equivoca.'])
  })

  it('pide nombre, al menos una pregunta y avisa de opciones repetidas', () => {
    const content: ChallengeContent = { ...copy(SAMPLE_CHALLENGES.math), title: '  ', items: [] }
    expect(checkChallenge(content).map((problem) => problem.message)).toEqual([
      'Ponle un nombre al reto.',
      'Agrega al menos una pregunta.',
    ])
    const repeated = copy(SAMPLE_CHALLENGES.math)
    const first = repeated.items[0]
    if (first?.type !== 'multiple_choice') throw new Error('se esperaba opción múltiple')
    first.options[1]!.text = ' 3/8 '
    expect(checkChallenge(repeated).map((problem) => problem.message)).toContain('Las opciones A y B dicen lo mismo.')
  })

  it('revisa las preguntas de una lectura una por una', () => {
    const content = copy(SAMPLE_CHALLENGES.language)
    const unit = content.items[0]
    if (unit?.type !== 'reading_unit') throw new Error('se esperaba una lectura')
    unit.items[1]!.prompt = ''
    expect(checkChallenge(content)).toContainEqual({ item: 0, question: 1, field: 'prompt', message: 'Escribe la pregunta.' })
  })

  it('detecta ids repetidos', () => {
    const content = copy(SAMPLE_CHALLENGES.science)
    content.items.push(structuredClone(content.items[0]!))
    expect(checkChallenge(content).some((problem) => problem.field === 'id')).toBe(true)
  })
})

describe('paquete del reto (RF-41)', () => {
  it('arma el manifiesto con el código del docente y un nivel', () => {
    const manifest = challengeManifest(spec(SAMPLE_CHALLENGES.math))
    expect(manifest).toMatchObject({
      format_version: '1.0',
      id: 'chl-K7M3QX-0007',
      kind: 'challenge',
      area: 'math',
      grade: 6,
      chapter: 'sierra',
      version: '1.0.0',
      min_app_version: '0.2.0',
      author: { type: 'teacher', teacher_code: 'K7M3QX' },
    })
    const levels = manifest.levels as Record<string, unknown>[]
    expect(levels).toHaveLength(1)
    expect(levels[0]).toMatchObject({ id: 'L01', mechanic: 'chase', file: 'levels/l01.json', lives: 3 })
    expect(challengePackageId('K7M3QX', 12)).toBe('chl-K7M3QX-0012')
  })

  it('usa solo rutas permitidas y quita los campos vacíos', () => {
    const files = challengePackageFiles(spec(SAMPLE_CHALLENGES.science))
    expect(files.map((file) => file.path)).toEqual(['manifest.json', 'levels/l01.json'])
    for (const file of files) expect(pathProblem(file.path)).toBe('')
    const level = JSON.parse(files[1]!.text) as { items: Record<string, unknown>[]; guide_intro: string[] }
    expect(level.guide_intro).toEqual(SAMPLE_CHALLENGES.science.guideIntro)
    expect(level.items[0]).not.toHaveProperty('image')
    expect(level.items[0]).toMatchObject({ metadata: { competency: 'CYT.EXPLICA' } })
  })

  it('usa el saludo de la mecánica si el docente no escribe uno', () => {
    const level = challengeLevel(spec({ ...SAMPLE_CHALLENGES.math, guideIntro: ['  '] }))
    expect(level.guide_intro).toEqual(['¡Hola! Tu profe preparó este reto para ti.', 'Cada respuesta correcta te aleja de Atoq. ¡Corre!'])
  })
})

describe('reglas del formato', () => {
  it('rechaza rutas con mayúsculas, código o fuera del paquete', () => {
    expect(pathProblem('levels/l01.json')).toBe('')
    expect(pathProblem('levels/')).toBe('')
    expect(pathProblem('Levels/L01.json')).toContain('mayúsculas')
    expect(pathProblem('../manifest.json')).toContain('no está permitida')
    expect(pathProblem('/etc/passwd.txt')).toContain('no es relativa')
    expect(pathProblem('scripts/hack.gd')).toContain('no está permitido')
  })

  it('escribe y lee checksums.sha256 como sha256sum', () => {
    const digest = 'a'.repeat(64)
    const text = checksumsFile([{ path: 'manifest.json', sha256: digest.toUpperCase() }])
    expect(text).toBe(`${digest}  manifest.json\n`)
    const parsed = parseChecksums(text)
    expect(parsed).toEqual({ ok: true, value: { 'manifest.json': digest } })
    expect(checkSums({ 'manifest.json': digest }, { 'manifest.json': digest, 'checksums.sha256': 'x' }).ok).toBe(true)
    expect(checkSums({ 'manifest.json': digest }, { 'manifest.json': 'b'.repeat(64) }).ok).toBe(false)
  })

  it('compara y sube versiones', () => {
    const version = parseVersion('1.2')
    if (!version.ok) throw new Error(version.message)
    expect(formatVersion(version.value)).toBe('1.2.0')
    expect(formatVersion(bumpVersion(version.value, 'patch'))).toBe('1.2.1')
    expect(formatVersion(bumpVersion(version.value, 'minor'))).toBe('1.3.0')
    expect(compareVersions(version.value, bumpVersion(version.value, 'major'))).toBe(-1)
    expect(parseVersion('1.x').ok).toBe(false)
  })

  it('crea códigos de docente sin letras que se confundan', () => {
    let seed = 0
    const code = newTeacherCode((size) => (seed += 7) % size)
    expect(isTeacherCode(code)).toBe(true)
    expect(/[01OI]/.test(code)).toBe(false)
    expect(isTeacherCode('k7m 3qx')).toBe(true)
    expect(isTeacherCode('K0M3QX')).toBe(false)
  })
})

describe('completar con corchetes', () => {
  it('convierte [respuestas] en espacios y vuelve', () => {
    const { text, blanks } = bracketsToBlanks('El Perú tiene [tres] regiones y su capital es [Lima].')
    expect(text).toBe('El Perú tiene {{1}} regiones y su capital es {{2}}.')
    expect(blanks).toEqual([
      { id: '1', accepted: ['tres'] },
      { id: '2', accepted: ['Lima'] },
    ])
    expect(blanksToBrackets(text, blanks)).toBe('El Perú tiene [tres] regiones y su capital es [Lima].')
    const again = bracketsToBlanks('Son [3] regiones.', [{ id: '1', accepted: ['tres', 'Tres'], options: ['tres', 'dos'] }])
    expect(again.blanks).toEqual([{ id: '1', accepted: ['3', 'Tres'], options: ['tres', 'dos'] }])
  })
})

describe('datos personales (RN-19)', () => {
  it('avisa de correos, celulares y DNI', () => {
    const content = copy(SAMPLE_CHALLENGES.math)
    content.title = 'Reto de rosa@correo.pe'
    const first = content.items[0]!
    first.prompt = 'Llama al 987 654 321 o revisa el DNI 45678912.'
    const kinds = personalDataWarnings(content).map((warning) => [warning.item, warning.kind])
    expect(kinds).toEqual([
      [null, 'email'],
      [0, 'phone'],
      [0, 'dni'],
    ])
    expect(personalDataWarnings(SAMPLE_CHALLENGES.language)).toEqual([])
  })
})

describe('retroalimentación', () => {
  it('usa la de la opción elegida o la general', () => {
    const parsed = parseItem(SAMPLE_CHALLENGES.math.items[0])
    if (!parsed.ok) throw new Error(parsed.message)
    expect(feedbackFor(parsed.value, evaluate(parsed.value, 'b'))).toBe('5 son los trozos que quedaron, no el total.')
    expect(feedbackFor(parsed.value, evaluate(parsed.value, 'a'))).toBe('¡Bien! Vendió 3 de 8 trozos: 3/8.')
    expect(evaluate(parsed.value, 'z').complete).toBe(false)
  })
})
