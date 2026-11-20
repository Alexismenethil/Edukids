import type {
  ChallengeRepository,
  Clock,
  ContentSettings,
  IdGenerator,
  PackageArchiver,
  PackageRepository,
  PackageStorage,
  PasswordHasher,
  RandomSource,
  SessionRepository,
  TeacherRepository,
  TokenService,
} from '../application/ports/index.ts'
import { Authenticate, Login, Logout, RegisterTeacher, UpdateProfile } from '../application/use-cases/auth/teacher-auth.ts'
import { GetPackageDownload, ListCatalog } from '../application/use-cases/catalog/catalog-cases.ts'
import {
  ArchiveChallenge,
  CreateChallenge,
  DuplicateChallenge,
  GetChallenge,
  ListChallenges,
  PublishChallenge,
  UpdateChallenge,
} from '../application/use-cases/challenges/challenge-cases.ts'
import { ListModules, PublishOfficialModule } from '../application/use-cases/modules/module-cases.ts'
import type { UseCases } from '../interfaces/http/app.ts'

/** Los adaptadores concretos que usa la API; la raíz de composición es el único lugar que los elige. */
export type Adapters = {
  teachers: TeacherRepository
  sessions: SessionRepository
  challenges: ChallengeRepository
  packages: PackageRepository
  storage: PackageStorage
  archiver: PackageArchiver
  hasher: PasswordHasher
  tokens: TokenService
  clock: Clock
  ids: IdGenerator
  random: RandomSource
  settings: ContentSettings
}

export function composeUseCases(adapters: Adapters): UseCases {
  const auth = adapters
  const challengeDeps = adapters
  return {
    register: new RegisterTeacher(auth),
    login: new Login(auth),
    authenticate: new Authenticate(auth),
    logout: new Logout(auth),
    updateProfile: new UpdateProfile(auth),
    listChallenges: new ListChallenges(challengeDeps),
    getChallenge: new GetChallenge(challengeDeps),
    createChallenge: new CreateChallenge(challengeDeps),
    updateChallenge: new UpdateChallenge(challengeDeps),
    duplicateChallenge: new DuplicateChallenge(challengeDeps),
    archiveChallenge: new ArchiveChallenge(challengeDeps),
    publishChallenge: new PublishChallenge(challengeDeps),
    listCatalog: new ListCatalog(adapters.packages),
    getPackageDownload: new GetPackageDownload(adapters.packages, adapters.storage),
    publishModule: new PublishOfficialModule(adapters),
    listModules: new ListModules(adapters),
  }
}
