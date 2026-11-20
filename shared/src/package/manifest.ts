import {
  CHAPTERS,
  FORMAT_VERSION,
  isSafePath,
  LEVEL_KINDS,
  MAX_LEVEL_ITEMS,
  MAX_LIVES,
  MECHANICS,
  PACKAGE_KINDS,
  AREAS,
  type Area,
  type Chapter,
  type LevelKind,
  type Mechanic,
  type PackageKind,
} from '../package-format.ts'
import { fail, ok, type Result } from '../result.ts'
import { asText, parseItem, questionsOf, type ParsedItem } from '../items/parse-item.ts'
import { DANGER_MAX, DANGER_START, DEFAULT_LIVES } from '../rules/level-rules.ts'
import { parseVersion } from '../semantic-version.ts'

/**
 * Manifiesto y niveles de un paquete, leídos con las mismas reglas que la tablet
 * (ContentPackage, LevelEntry y Level en android/src/domain/entities).
 */
export type LevelEntry = {
  id: string
  kind: LevelKind
  mechanic: Mechanic
  file: string
  position: number
  estimatedMinutes: number
  lives: number
  dangerStart: number
  dangerMax: number
  maxAttempts: number
}

export type Manifest = {
  id: string
  kind: PackageKind
  title: string
  area: Area
  grade: number
  number: number
  chapter: Chapter
  stop: string
  version: string
  minAppVersion: string
  teacherCode: string
  levels: LevelEntry[]
}

export type ParsedLevel = { id: string; title: string; guideIntro: string[]; items: ParsedItem[] }

type Raw = Record<string, unknown>
const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value)
const integer = (value: unknown, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value) ? Math.trunc(value) : fallback

export function parseManifest(raw: unknown): Result<Manifest> {
  if (!isObject(raw)) return fail('manifest_invalid', 'El manifiesto debe ser un objeto JSON.')
  const format = asText(raw.format_version)
  if (format.split('.')[0] !== FORMAT_VERSION.split('.')[0]) {
    return fail('manifest_format', `El paquete usa un formato que esta versión no conoce (${format}).`)
  }
  const author = isObject(raw.author) ? raw.author : {}
  const manifest = {
    id: asText(raw.id).trim(),
    kind: asText(raw.kind) as PackageKind,
    title: asText(raw.title).trim(),
    area: asText(raw.area) as Area,
    grade: integer(raw.grade, 0),
    number: integer(raw.number, 0),
    chapter: asText(raw.chapter) as Chapter,
    stop: asText(raw.stop).trim(),
    version: asText(raw.version).trim(),
    minAppVersion: asText(raw.min_app_version).trim(),
    teacherCode: asText(author.teacher_code).trim().toUpperCase(),
    levels: [] as LevelEntry[],
  }
  if (manifest.id === '' || manifest.title === '' || manifest.version === '') {
    return fail('manifest_invalid', 'Al manifiesto le falta «id», «title» o «version».')
  }
  if (!PACKAGE_KINDS.includes(manifest.kind) || !AREAS.includes(manifest.area) || !CHAPTERS.includes(manifest.chapter)) {
    return fail('manifest_invalid', `${manifest.id}: tipo, área o capítulo desconocidos.`)
  }
  const version = parseVersion(manifest.version)
  if (!version.ok) return fail('manifest_invalid', `${manifest.id}: ${version.message}`)
  if (!Array.isArray(raw.levels) || raw.levels.length === 0) {
    return fail('manifest_invalid', `${manifest.id}: el paquete no tiene niveles.`)
  }
  for (const [index, rawLevel] of raw.levels.entries()) {
    const entry = parseLevelEntry(rawLevel, index + 1)
    if (!entry.ok) return entry
    if (manifest.levels.some((level) => level.id === entry.value.id)) {
      return fail('manifest_invalid', `${manifest.id}: el nivel ${entry.value.id} está repetido.`)
    }
    manifest.levels.push(entry.value)
  }
  return ok(manifest)
}

export function parseLevelEntry(raw: unknown, position: number): Result<LevelEntry> {
  if (!isObject(raw)) return fail('manifest_invalid', 'Cada nivel del manifiesto debe ser un objeto.')
  const danger = isObject(raw.danger) ? raw.danger : {}
  const entry: LevelEntry = {
    id: asText(raw.id).trim(),
    kind: asText(raw.kind) as LevelKind,
    mechanic: asText(raw.mechanic) as Mechanic,
    file: asText(raw.file).trim(),
    position,
    estimatedMinutes: integer(raw.estimated_minutes, 0),
    lives: integer(raw.lives, DEFAULT_LIVES),
    dangerStart: integer(danger.start, DANGER_START),
    dangerMax: integer(danger.max, DANGER_MAX),
    maxAttempts: integer(raw.max_attempts, 2),
  }
  if (entry.id === '') return fail('manifest_invalid', 'Hay un nivel sin «id».')
  if (!LEVEL_KINDS.includes(entry.kind) || !MECHANICS.includes(entry.mechanic)) {
    return fail('manifest_invalid', `El nivel ${entry.id} tiene un tipo o una mecánica desconocidos.`)
  }
  if (!isSafePath(entry.file) || !entry.file.endsWith('.json')) {
    return fail('manifest_invalid', `El archivo del nivel ${entry.id} no es válido.`)
  }
  if (entry.kind === 'final' && entry.mechanic !== 'classic') {
    return fail('manifest_invalid', `El desafío final ${entry.id} debe usar la mecánica clásica (RN-10).`)
  }
  if (entry.lives < 1 || entry.lives > MAX_LIVES) {
    return fail('manifest_invalid', `El nivel ${entry.id} debe tener entre 1 y ${MAX_LIVES} vidas.`)
  }
  if (entry.dangerMax < 1 || entry.dangerStart < 1 || entry.dangerStart > entry.dangerMax) {
    return fail('manifest_invalid', `El medidor de peligro del nivel ${entry.id} no es válido.`)
  }
  if (entry.maxAttempts < 1) return fail('manifest_invalid', `El desafío final ${entry.id} necesita al menos un intento.`)
  return ok(entry)
}

/** Lee el archivo de un nivel: el mismo id del manifiesto, título y de 1 a 20 ítems válidos sin ids repetidos. */
export function parseLevel(raw: unknown, entry: LevelEntry): Result<ParsedLevel> {
  if (!isObject(raw)) return fail('level_invalid', `El nivel ${entry.id} no es un objeto JSON.`)
  if (asText(raw.id) !== entry.id) return fail('level_invalid', `El archivo ${entry.file} no corresponde al nivel ${entry.id}.`)
  const title = asText(raw.title).trim()
  if (title === '') return fail('level_invalid', `El nivel ${entry.id} no tiene título.`)
  const guideIntro = Array.isArray(raw.guide_intro)
    ? raw.guide_intro.map((line) => asText(line).trim()).filter((line) => line !== '')
    : []
  const rawItems = raw.items
  if (!Array.isArray(rawItems) || rawItems.length === 0 || rawItems.length > MAX_LEVEL_ITEMS) {
    return fail('level_invalid', `El nivel ${entry.id} debe tener de 1 a ${MAX_LEVEL_ITEMS} ítems.`)
  }
  const seen = new Set<string>()
  const items: ParsedItem[] = []
  for (const rawItem of rawItems) {
    const parsed = parseItem(rawItem)
    if (!parsed.ok) return parsed
    for (const id of [parsed.value.id, ...(parsed.value.type === 'reading_unit' ? questionsOf(parsed.value).map((q) => q.id) : [])]) {
      if (seen.has(id)) return fail('level_invalid', `El ítem ${id} está repetido.`)
      seen.add(id)
    }
    items.push(parsed.value)
  }
  return ok({ id: entry.id, title, guideIntro, items })
}
