import { describe, expect, it } from 'vitest'
import { normalizeText, parseNumber, sameNumber, spokenNumber, textMatches } from '../src/index.ts'

// Los mismos casos que android/tests/unit/domain/answers_test.gd: el panel corrige igual que el juego.
describe('respuestas escritas', () => {
  it('ignora mayúsculas, tildes y signos', () => {
    expect(normalizeText('  ¡Pero!  ')).toBe('pero')
    expect(normalizeText('ÁRBOL  Grande.')).toBe('arbol grande')
    expect(normalizeText('Ñandú')).toBe('nandu')
    expect(textMatches('Porqué', ['porque'])).toBe(true)
    expect(textMatches('pues', ['porque'])).toBe(false)
    expect(textMatches('   ', ['porque'])).toBe(false)
  })
})

describe('respuestas numéricas', () => {
  const value = (text: string) => {
    const parsed = parseNumber(text)
    if (!parsed.ok) throw new Error(parsed.message)
    return parsed.value
  }

  it('lee enteros y decimales con coma o punto', () => {
    expect(value('1440').value).toBe(1440)
    expect(value('1 440').value).toBe(1440)
    expect(value('0,5').value).toBe(0.5)
    expect(value('0.5').value).toBe(0.5)
    expect(value(',25').value).toBe(0.25)
    expect(value('-3,5').value).toBe(-3.5)
    expect(value('12').format).toBe('decimal')
  })

  it('lee fracciones y números mixtos', () => {
    expect(value('1/2')).toEqual({ value: 0.5, format: 'fraction' })
    expect(value('1 1/2').value).toBe(1.5)
    expect(value('3 / 4').value).toBe(0.75)
  })

  it('rechaza lo que no es un número', () => {
    for (const text of ['', 'abc', '1,2,3', '5,', '1/0', '1/', '/2', '2/3/4', '1 2']) {
      expect(parseNumber(text).ok, text).toBe(false)
    }
  })

  it('escribe los números como en los libros del Perú', () => {
    expect(spokenNumber(1440)).toBe('1 440')
    expect(spokenNumber(1254300)).toBe('1 254 300')
    expect(spokenNumber(480)).toBe('480')
    expect(spokenNumber(0.5)).toBe('0,5')
    expect(spokenNumber(-12.25)).toBe('-12,25')
  })

  it('compara con tolerancia', () => {
    expect(sameNumber(0.1 + 0.2, 0.3)).toBe(true)
    expect(sameNumber(3.2, 3.0, 0.25)).toBe(true)
    expect(sameNumber(3.3, 3.0, 0.25)).toBe(false)
  })
})
