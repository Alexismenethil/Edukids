import type { ChallengeContent, ChallengeProblem, PersonalDataWarning } from '@edukids/shared'

/** Lo que el panel necesita de la API de contenidos (lo implementa infrastructure/http-panel-api.ts). */

export type Teacher = {
  id: string
  name: string
  email: string
  institutionName: string
  grade: number
  teacherCode: string
  role: 'teacher' | 'editor'
}

export type ChallengeStatus = 'draft' | 'published' | 'archived'

export type ChallengeSummary = {
  id: string
  number: number
  packageId: string
  title: string
  area: ChallengeContent['area']
  chapter: ChallengeContent['chapter']
  mechanic: ChallengeContent['mechanic']
  status: ChallengeStatus
  questionCount: number
  estimatedMinutes: number
  currentVersion: string | null
  hasChanges: boolean
  ready: boolean
  problemCount: number
  updatedAt: string
  publishedAt: string | null
}

export type Download = { version: string; sizeBytes: number; sha256: string; path: string; publishedAt: string }

export type ChallengeView = ChallengeSummary & {
  content: ChallengeContent
  problems: ChallengeProblem[]
  warnings: PersonalDataWarning[]
  download: Download | null
}

export type Publication = {
  packageId: string
  version: string
  sizeBytes: number
  sha256: string
  downloadPath: string
  unchanged: boolean
  challenge: ChallengeView
}

export type ModuleView = {
  packageId: string
  title: string
  area: string
  grade: number
  number: number | null
  chapter: string
  stop: string | null
  versions: Download[]
}

export type Registration = { name: string; email: string; password: string; institutionName: string; grade: number }
export type Profile = { name: string; institutionName: string; grade: number }

/** Error de la API con el mensaje para el docente y, si aplica, los campos a revisar. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: { fields?: Record<string, string>; problems?: ChallengeProblem[]; warnings?: PersonalDataWarning[] },
  ) {
    super(message)
    this.name = 'ApiError'
  }

  get fields(): Record<string, string> {
    return this.details?.fields ?? {}
  }
}

export interface PanelApi {
  me(): Promise<Teacher | null>
  login(email: string, password: string): Promise<Teacher>
  register(registration: Registration): Promise<Teacher>
  logout(): Promise<void>
  updateProfile(profile: Profile): Promise<Teacher>
  listChallenges(): Promise<ChallengeSummary[]>
  getChallenge(id: string): Promise<ChallengeView>
  createChallenge(content: ChallengeContent): Promise<ChallengeView>
  saveChallenge(id: string, content: ChallengeContent): Promise<ChallengeView>
  duplicateChallenge(id: string): Promise<ChallengeView>
  deleteChallenge(id: string): Promise<void>
  publishChallenge(id: string, confirmNoPersonalData: boolean): Promise<Publication>
  listModules(): Promise<ModuleView[]>
  uploadModule(file: Blob): Promise<ModuleView>
  /** Dirección completa de una descarga (para el enlace «Descargar para USB»). */
  downloadUrl(path: string): string
}
