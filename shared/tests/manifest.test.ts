import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  challengePackageFiles,
  checksumsFile,
  parseLevel,
  parseManifest,
  SAMPLE_CHALLENGES,
  verifyPackage,
  type PackageEntries,
} from '../src/index.ts'

const sha256 = (bytes: Uint8Array) => createHash('sha256').update(bytes).digest('hex')
const encode = (text: string) => new TextEncoder().encode(text)
const PACKAGES = join(import.meta.dirname, '..', '..', 'android', 'content', 'packages')

/** Arma los archivos de un paquete con su checksums.sha256, como la API. */
function withChecksums(files: Record<string, string>): Record<string, Uint8Array> {
  const entries: Record<string, Uint8Array> = Object.fromEntries(Object.entries(files).map(([path, text]) => [path, encode(text)]))
  entries['checksums.sha256'] = encode(
    checksumsFile(Object.entries(entries).map(([path, bytes]) => ({ path, sha256: sha256(bytes) }))),
  )
  return entries
}

const challengeFiles = (): Record<string, Uint8Array> =>
  withChecksums(
    Object.fromEntries(
      challengePackageFiles({
        teacherCode: 'K7M3QX',
        grade: 6,
        number: 1,
        version: '1.0.0',
        createdAt: '2026-11-17T12:00:00.000Z',
        minAppVersion: '0.2.0',
        content: SAMPLE_CHALLENGES.language,
      }).map((file) => [file.path, file.text]),
    ),
  )

describe('manifiestos del juego', () => {
  const packs = existsSync(PACKAGES) ? readdirSync(PACKAGES) : []
  it.each(packs)('%s se lee con sus niveles', (pack) => {
    const manifest = parseManifest(JSON.parse(readFileSync(join(PACKAGES, pack, 'manifest.json'), 'utf8')))
    if (!manifest.ok) throw new Error(manifest.message)
    for (const entry of manifest.value.levels) {
      const level = parseLevel(JSON.parse(readFileSync(join(PACKAGES, pack, entry.file), 'utf8')), entry)
      if (!level.ok) throw new Error(level.message)
    }
  })
})

describe('revisión del paquete antes de publicar', () => {
  it('acepta el paquete de un reto', () => {
    const result = verifyPackage(challengeFiles(), sha256)
    expect(result).toMatchObject({ ok: true, value: { id: 'chl-K7M3QX-0001', kind: 'challenge', teacherCode: 'K7M3QX' } })
  })

  it('rechaza un archivo dañado, código o un archivo sin lista', () => {
    const damaged: Record<string, Uint8Array> = { ...challengeFiles(), 'levels/l01.json': encode('{}') }
    expect(verifyPackage(damaged, sha256)).toMatchObject({ ok: false, code: 'checksum_mismatch' })
    const withCode: PackageEntries = { ...challengeFiles(), 'scripts/run.gd': encode('extends Node') }
    expect(verifyPackage(withCode, sha256)).toMatchObject({ ok: false, code: 'forbidden_content' })
    const { 'checksums.sha256': _removed, ...withoutList } = challengeFiles()
    expect(verifyPackage(withoutList, sha256)).toMatchObject({ ok: false, code: 'checksums_missing' })
  })

  it('rechaza un nivel que no se puede jugar', () => {
    const broken = withChecksums({
      'manifest.json': new TextDecoder().decode(challengeFiles()['manifest.json']),
      'levels/l01.json': JSON.stringify({ id: 'L01', title: 'Vacío', items: [] }),
    })
    expect(verifyPackage(broken, sha256)).toMatchObject({ ok: false, code: 'level_invalid' })
  })
})
