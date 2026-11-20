import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { evaluate, parseItem, questionsOf, solutionText, type ParsedItem } from '../src/index.ts'
import { correctAnswer } from './support/correct-answer.ts'

/**
 * Paridad con el juego: todos los niveles de los paquetes que trae la tablet
 * (android/content/packages) se leen con las mismas reglas y su respuesta correcta se corrige bien.
 */
const PACKAGES = join(import.meta.dirname, '..', '..', 'android', 'content', 'packages')

const levelFiles = existsSync(PACKAGES)
  ? readdirSync(PACKAGES).flatMap((pack) => {
      const folder = join(PACKAGES, pack, 'levels')
      return existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.json')).map((name) => join(folder, name)) : []
    })
  : []

describe('contenido del juego', () => {
  it('encuentra los niveles de los paquetes del juego', () => {
    expect(levelFiles.length).toBeGreaterThanOrEqual(15)
  })

  it.each(levelFiles.map((file) => [file.slice(PACKAGES.length + 1), file]))('%s se lee y se corrige igual', (_name, file) => {
    const level = JSON.parse(readFileSync(file, 'utf8')) as { items: unknown[] }
    expect(level.items.length).toBeGreaterThan(0)
    for (const raw of level.items) {
      const parsed = parseItem(raw)
      if (!parsed.ok) throw new Error(parsed.message)
      const item: ParsedItem = parsed.value
      const result = evaluate(item, correctAnswer(item))
      expect(result.complete, item.id).toBe(true)
      expect(result.correct, item.id).toBe(true)
      expect(solutionText(item), item.id).not.toBe('')
      for (const question of questionsOf(item)) {
        expect(evaluate(question, correctAnswer(question)).correct, question.id).toBe(true)
      }
    }
  })
})
