import type { Area, Chapter, ItemType, Mechanic } from '@edukids/shared'

/** Nombres y dibujos que ve el docente (los mismos del juego). */

export const AREAS_INFO: Record<Area, { label: string; icon: string; short: string }> = {
  math: { label: 'Matemática', icon: 'area_math', short: 'MAT' },
  language: { label: 'Comunicación', icon: 'area_language', short: 'COM' },
  science: { label: 'Ciencia y Tecnología', icon: 'area_science', short: 'CYT' },
}

export const MECHANICS_INFO: Record<Mechanic, { label: string; description: string; scene: string; icon: string; guide: string }> = {
  chase: {
    label: 'Persecución',
    description: 'Cada acierto aleja a Atoq; cada error lo acerca.',
    scene: '/art/scenes/mechanic-chase.webp',
    icon: 'mech_chase',
    guide: 'Atoq, el zorro, persigue al estudiante por el valle.',
  },
  bridge: {
    label: 'Puente colgante',
    description: 'Cada acierto pone una tabla del puente.',
    scene: '/art/scenes/mechanic-bridge.webp',
    icon: 'mech_bridge',
    guide: 'Con cada respuesta correcta el puente crece; Kuntur rescata a quien cae.',
  },
  caiman: {
    label: 'Coco, el caimán',
    description: 'Cada acierto es una fruta para Coco.',
    scene: '/art/scenes/mechanic-caiman.webp',
    icon: 'mech_caiman',
    guide: 'Coco salta por cada fruta y lleva al estudiante a la otra orilla.',
  },
  classic: {
    label: 'Clásica',
    description: 'Preguntas tranquilas, sin carrera.',
    scene: '/art/scenes/mechanic-classic.webp',
    icon: 'mech_classic',
    guide: 'Quwi acompaña cada pregunta, sin apuro.',
  },
}

export const CHAPTERS_INFO: Record<Chapter, { label: string; place: string; scene: string; guide: string }> = {
  sierra: { label: 'Sierra', place: 'Huamanga y sus alrededores', scene: '/art/scenes/chapter-sierra.webp', guide: 'Quwi' },
  selva: { label: 'Selva', place: 'Los bosques de la Selva', scene: '/art/scenes/chapter-selva.webp', guide: 'Tunki' },
  costa: { label: 'Costa', place: 'El mar y los desiertos', scene: '/art/scenes/chapter-costa.webp', guide: 'Humbi' },
}

export const ITEM_TYPES_INFO: Record<ItemType, { label: string; description: string; glyph: string }> = {
  multiple_choice: { label: 'Opción múltiple', description: 'Una sola respuesta correcta', glyph: 'A·B·C' },
  multi_select: { label: 'Selección múltiple', description: 'Varias respuestas correctas', glyph: '☑ ☑' },
  true_false: { label: 'Verdadero o falso', description: 'Afirmaciones para juzgar', glyph: 'V / F' },
  ordering: { label: 'Ordenar', description: 'Pasos o sucesos en orden', glyph: '1·2·3' },
  matching: { label: 'Emparejar', description: 'Une cada par', glyph: '⇄' },
  classification: { label: 'Clasificar', description: 'Lleva cada uno a su canasta', glyph: '◧ ◨' },
  fill_blank: { label: 'Completar', description: 'Las palabras que faltan', glyph: 'a _ c' },
  numeric: { label: 'Respuesta numérica', description: 'Un número como respuesta', glyph: '123' },
  reading_unit: { label: 'Lectura', description: 'Un texto o una tabla con preguntas', glyph: '¶' },
}

/** El mundo donde se juega (sin personajes): el puente y el caimán tienen el suyo; los demás, el del capítulo. */
export function worldFor(mechanic: Mechanic, chapter: Chapter): string {
  if (mechanic === 'bridge') return '/art/scenes/world-canyon.webp'
  if (mechanic === 'caiman') return '/art/scenes/world-lagoon.webp'
  return { sierra: '/art/scenes/world-valley.webp', selva: '/art/scenes/world-jungle.webp', costa: '/art/scenes/world-coast.webp' }[chapter]
}

export const COMPETENCY_LABELS: Record<string, string> = {
  'MAT.CANTIDAD': 'Cantidad',
  'MAT.REGULARIDAD': 'Regularidad, equivalencia y cambio',
  'MAT.FORMA': 'Forma, movimiento y localización',
  'MAT.DATOS': 'Gestión de datos e incertidumbre',
  'COM.LEE': 'Lee diversos tipos de textos',
  'COM.ESCRIBE': 'Escribe diversos tipos de textos',
  'COM.ORAL': 'Se comunica oralmente',
  'CYT.INDAGA': 'Indaga con métodos científicos',
  'CYT.EXPLICA': 'Explica el mundo físico',
  'CYT.DISENA': 'Diseña y construye soluciones',
}

/** «hace 5 minutos», «ayer», «el 12 de noviembre». */
export function whenText(iso: string, now = new Date()): string {
  const date = new Date(iso)
  const minutes = Math.round((now.getTime() - date.getTime()) / 60_000)
  if (minutes < 1) return 'hace un momento'
  if (minutes < 60) return `hace ${minutes} ${minutes === 1 ? 'minuto' : 'minutos'}`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `hace ${hours} ${hours === 1 ? 'hora' : 'horas'}`
  const days = Math.round(hours / 24)
  if (days === 1) return 'ayer'
  if (days < 7) return `hace ${days} días`
  return `el ${date.toLocaleDateString('es-PE', { day: 'numeric', month: 'long' })}`
}

export function sizeText(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`
}

export const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`
