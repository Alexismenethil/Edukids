import type { ChallengeContent } from '@edukids/shared'
import {
  ApiError,
  type ChallengeSummary,
  type ChallengeView,
  type ModuleView,
  type PanelApi,
  type Profile,
  type Publication,
  type Registration,
  type Teacher,
} from '../application/ports.ts'

const OFFLINE = 'No hay conexión con EduKids. Revisa el internet y vuelve a intentarlo.'

/**
 * Cliente de la API de contenidos con fetch. La sesión viaja en una cookie httpOnly que el navegador
 * manda solo: el panel nunca ve el token.
 */
export class HttpPanelApi implements PanelApi {
  constructor(
    private readonly baseUrl = '',
    private readonly fetcher: typeof fetch = (...args) => fetch(...args),
  ) {}

  async me(): Promise<Teacher | null> {
    try {
      return (await this.request<{ teacher: Teacher }>('GET', '/v1/auth/me')).teacher
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return null
      throw error
    }
  }

  async login(email: string, password: string) {
    return (await this.request<{ teacher: Teacher }>('POST', '/v1/auth/login', { email, password })).teacher
  }

  async register(registration: Registration) {
    return (await this.request<{ teacher: Teacher }>('POST', '/v1/auth/register', registration)).teacher
  }

  async logout() {
    await this.request('POST', '/v1/auth/logout', {})
  }

  async updateProfile(profile: Profile) {
    return (await this.request<{ teacher: Teacher }>('PUT', '/v1/auth/me', profile)).teacher
  }

  async listChallenges() {
    return (await this.request<{ challenges: ChallengeSummary[] }>('GET', '/v1/challenges')).challenges
  }

  async getChallenge(id: string) {
    return (await this.request<{ challenge: ChallengeView }>('GET', `/v1/challenges/${id}`)).challenge
  }

  async createChallenge(content: ChallengeContent) {
    return (await this.request<{ challenge: ChallengeView }>('POST', '/v1/challenges', { content })).challenge
  }

  async saveChallenge(id: string, content: ChallengeContent) {
    return (await this.request<{ challenge: ChallengeView }>('PUT', `/v1/challenges/${id}`, { content })).challenge
  }

  async duplicateChallenge(id: string) {
    return (await this.request<{ challenge: ChallengeView }>('POST', `/v1/challenges/${id}/duplicate`, {})).challenge
  }

  async deleteChallenge(id: string) {
    await this.request('DELETE', `/v1/challenges/${id}`)
  }

  async publishChallenge(id: string, confirmNoPersonalData: boolean) {
    return (
      await this.request<{ publication: Publication }>('POST', `/v1/challenges/${id}/publish`, { confirmNoPersonalData })
    ).publication
  }

  async listModules() {
    return (await this.request<{ modules: ModuleView[] }>('GET', '/v1/modules')).modules
  }

  async uploadModule(file: Blob) {
    return (await this.request<{ module: ModuleView }>('POST', '/v1/modules', file, 'application/zip')).module
  }

  downloadUrl(path: string): string {
    return `${this.baseUrl}${path}`
  }

  private async request<T = unknown>(method: string, path: string, body?: unknown, type = 'application/json'): Promise<T> {
    let response: Response
    try {
      response = await this.fetcher(`${this.baseUrl}${path}`, {
        method,
        credentials: 'include',
        headers: body === undefined ? {} : { 'Content-Type': type },
        body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body),
      })
    } catch {
      throw new ApiError(0, 'offline', OFFLINE)
    }
    if (response.status === 204) return undefined as T
    const payload = (await response.json().catch(() => null)) as
      | (T & { error?: { code: string; message: string; details?: ApiError['details'] } })
      | null
    if (!response.ok) {
      const error = payload?.error
      throw new ApiError(
        response.status,
        error?.code ?? 'unknown',
        error?.message ?? 'Algo salió mal. Vuelve a intentarlo en un momento.',
        error?.details,
      )
    }
    return payload as T
  }
}
