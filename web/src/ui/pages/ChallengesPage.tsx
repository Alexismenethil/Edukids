import { SAMPLE_CHALLENGES, spacedTeacherCode, type Area } from '@edukids/shared'
import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ApiError, type ChallengeSummary } from '../../application/ports.ts'
import { Character, Icon } from '../components/art.tsx'
import { Menu, Modal, useToast } from '../components/overlays.tsx'
import { TeacherCode } from '../components/TeacherCode.tsx'
import { AREAS_INFO, CHAPTERS_INFO, MECHANICS_INFO, plural, whenText } from '../labels.ts'
import { useSession, useTeacher } from '../session.tsx'

type Filter = 'all' | 'draft' | 'published'

/** «Mis retos»: el código para la tablet y los retos del docente con su estado. */
export function ChallengesPage() {
  const teacher = useTeacher()
  const { api, expire } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [challenges, setChallenges] = useState<ChallengeSummary[] | null>(null)
  const [failed, setFailed] = useState('')
  const [filter, setFilter] = useState<Filter>('all')
  const [removing, setRemoving] = useState<ChallengeSummary | null>(null)
  const [creating, setCreating] = useState<Area | null>(null)
  const welcome = params.get('bienvenida') === '1'

  const fail = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) return expire()
      toast(error instanceof Error ? error.message : 'Algo salió mal.', 'error')
    },
    [expire, toast],
  )

  const load = useCallback(() => {
    setFailed('')
    api
      .listChallenges()
      .then(setChallenges)
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) return expire()
        setFailed(error instanceof Error ? error.message : 'No pudimos cargar tus retos.')
      })
  }, [api, expire])

  useEffect(load, [load])

  const fromSample = async (area: Area) => {
    setCreating(area)
    try {
      const created = await api.createChallenge(structuredClone(SAMPLE_CHALLENGES[area]))
      navigate(`/retos/${created.id}`)
    } catch (error) {
      fail(error)
      setCreating(null)
    }
  }

  const duplicate = async (challenge: ChallengeSummary) => {
    try {
      const copy = await api.duplicateChallenge(challenge.id)
      toast(`Copia creada: «${copy.title}»`)
      load()
    } catch (error) {
      fail(error)
    }
  }

  const remove = async () => {
    if (!removing) return
    try {
      await api.deleteChallenge(removing.id)
      toast('Reto eliminado')
      setChallenges((current) => current?.filter((challenge) => challenge.id !== removing.id) ?? null)
    } catch (error) {
      fail(error)
    } finally {
      setRemoving(null)
    }
  }

  const visible = (challenges ?? []).filter((challenge) => filter === 'all' || challenge.status === filter)
  const counts = {
    all: challenges?.length ?? 0,
    draft: challenges?.filter((c) => c.status === 'draft').length ?? 0,
    published: challenges?.filter((c) => c.status === 'published').length ?? 0,
  }
  const firstName = teacher.name.split(' ')[0]

  return (
    <main className="page dashboard">
      <section className="hero-row">
        <div className="greeting rise">
          <Character pose="quwi-feliz" size={96} className="greeting-quwi" />
          <div>
            <h1>¡Hola, {firstName}!</h1>
            <p className="soft">Crea un reto, pruébalo como lo verán tus estudiantes y publícalo para la tablet.</p>
          </div>
        </div>
        <aside className="code-card card rise" style={{ animationDelay: '0.08s' }}>
          <div className="code-card-head">
            <Icon name="key" size={20} />
            <h2>Tu código de docente</h2>
          </div>
          <TeacherCode code={teacher.teacherCode} />
          <p className="code-help">
            En la tablet: <strong>Modo docente → Paquetes → Catálogo en línea</strong>. Con este código, el catálogo le muestra tus retos.
          </p>
        </aside>
      </section>

      <section className="challenges">
        <div className="section-head">
          <div>
            <h2>Mis retos</h2>
            {challenges && challenges.length > 0 && (
              <div className="chips filters" role="group" aria-label="Mostrar">
                {(
                  [
                    ['all', 'Todos'],
                    ['draft', 'Borradores'],
                    ['published', 'Publicados'],
                  ] as const
                ).map(([key, label]) => (
                  <button key={key} type="button" className="chip" aria-pressed={filter === key} onClick={() => setFilter(key)}>
                    {label} <span className="chip-count">{counts[key]}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Link to="/retos/nuevo" className="btn btn-primary btn-big">
            <Icon name="plus" /> Nuevo reto
          </Link>
        </div>

        {failed && (
          <div className="empty card">
            <Character pose="quwi-ups" size={120} />
            <h3>{failed}</h3>
            <button type="button" className="btn btn-primary" onClick={load}>
              <Icon name="replay" /> Volver a intentar
            </button>
          </div>
        )}

        {!failed && challenges === null && (
          <div className="challenge-grid">
            {[0, 1, 2].map((key) => (
              <div key={key} className="challenge-card skeleton" />
            ))}
          </div>
        )}

        {challenges && challenges.length === 0 && (
          <div className="empty card rise">
            <Character pose="quwi-asombro" size={130} />
            <h3>Todavía no tienes retos</h3>
            <p className="soft">Empieza en blanco o con un ejemplo listo que puedes cambiar a tu gusto.</p>
            <Link to="/retos/nuevo" className="btn btn-primary btn-big">
              <Icon name="plus" /> Crear mi primer reto
            </Link>
            <div className="samples">
              {(Object.keys(SAMPLE_CHALLENGES) as Area[]).map((area) => {
                const sample = SAMPLE_CHALLENGES[area]
                return (
                  <button key={area} type="button" className={`sample area-${area}`} onClick={() => fromSample(area)} disabled={creating !== null}>
                    <img src={MECHANICS_INFO[sample.mechanic].scene} alt="" />
                    <span className="sample-area">
                      <Icon name={AREAS_INFO[area].icon} size={16} /> {AREAS_INFO[area].label}
                    </span>
                    <strong>{creating === area ? 'Preparando…' : sample.title}</strong>
                    <small>{plural(sample.items.length, 'pregunta', 'preguntas')} · {MECHANICS_INFO[sample.mechanic].label}</small>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {visible.length > 0 && (
          <div className="challenge-grid">
            {visible.map((challenge, index) => (
              <article key={challenge.id} className={`challenge-card card area-${challenge.area} rise`} style={{ animationDelay: `${index * 0.05}s` }}>
                <Link to={`/retos/${challenge.id}`} className="challenge-scene" aria-label={`Editar «${challenge.title}»`}>
                  <img src={MECHANICS_INFO[challenge.mechanic].scene} alt="" loading="lazy" />
                  <span className="area-badge">
                    <Icon name={AREAS_INFO[challenge.area].icon} size={16} />
                    {AREAS_INFO[challenge.area].label}
                  </span>
                </Link>
                <div className="challenge-body">
                  <Status challenge={challenge} />
                  <h3>{challenge.title || 'Reto sin nombre'}</h3>
                  <p className="challenge-meta">
                    {plural(challenge.questionCount, 'pregunta', 'preguntas')} · {challenge.estimatedMinutes} min · {MECHANICS_INFO[challenge.mechanic].label} ·{' '}
                    {CHAPTERS_INFO[challenge.chapter].label}
                  </p>
                  <p className="challenge-when">Editado {whenText(challenge.updatedAt)}</p>
                </div>
                <footer className="challenge-actions">
                  <Link to={`/retos/${challenge.id}`} className="btn btn-small btn-primary">
                    <Icon name="edit" size={16} /> Editar
                  </Link>
                  <Link to={`/retos/${challenge.id}/probar`} className="btn btn-small">
                    <Icon name="play" size={16} /> Probar
                  </Link>
                  <Menu label={`Más opciones de «${challenge.title}»`} icon="dots">
                    {(close) => (
                      <>
                        {challenge.currentVersion && (
                          <a
                            role="menuitem"
                            href={api.downloadUrl(`/v1/packages/${challenge.packageId}/${challenge.currentVersion}/download`)}
                            onClick={close}
                            download
                          >
                            <Icon name="packages" /> Descargar para USB
                          </a>
                        )}
                        <button type="button" role="menuitem" onClick={() => (close(), duplicate(challenge))}>
                          <Icon name="plus" /> Duplicar
                        </button>
                        <hr />
                        <button type="button" role="menuitem" className="danger" onClick={() => (close(), setRemoving(challenge))}>
                          <Icon name="erase" /> Eliminar
                        </button>
                      </>
                    )}
                  </Menu>
                </footer>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="journey card">
        <h2>Cómo llega un reto a la tablet</h2>
        <ol>
          <li>
            <span className="knot" style={{ ['--knot' as string]: 'var(--math)' }}>1</span>
            <div>
              <strong>Publica el reto aquí.</strong>
              <p className="soft">Se guarda en el catálogo con tu código: {spacedTeacherCode(teacher.teacherCode)}.</p>
            </div>
          </li>
          <li>
            <span className="knot" style={{ ['--knot' as string]: 'var(--language)' }}>2</span>
            <div>
              <strong>Descárgalo en la Dirección.</strong>
              <p className="soft">En la tablet: Modo docente → Paquetes → Catálogo en línea → Descargar.</p>
            </div>
          </li>
          <li>
            <span className="knot" style={{ ['--knot' as string]: 'var(--science)' }}>3</span>
            <div>
              <strong>Habilítalo para tu sección.</strong>
              <p className="soft">Aparece en el mapa, en «Retos de tu profe», y se juega sin internet.</p>
            </div>
          </li>
        </ol>
        <p className="journey-usb">
          <Icon name="packages" size={18} /> ¿Sin internet en la Dirección? Usa «Descargar para USB» y cópialo a la carpeta <strong>Download/EduKids</strong> de la tablet.
        </p>
      </section>

      {removing && (
        <Modal title={`¿Eliminar «${removing.title}»?`} onClose={() => setRemoving(null)} labelledBy="remove-title">
          <p className="soft">
            {removing.status === 'published'
              ? 'Se quita del catálogo y del panel. Las tablets que ya lo descargaron lo conservan.'
              : 'El borrador se borra del panel.'}
          </p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setRemoving(null)}>
              Cancelar
            </button>
            <button type="button" className="btn btn-danger" onClick={remove}>
              Eliminar
            </button>
          </div>
        </Modal>
      )}

      {welcome && (
        <Modal title={`¡Te damos la bienvenida, ${firstName}!`} onClose={() => setParams({})} labelledBy="welcome-title">
          <div className="welcome">
            <Character pose="quwi-feliz" size={120} />
            <p>Este es tu código de docente. Escríbelo en la tablet para que tus retos aparezcan en su catálogo.</p>
            <TeacherCode code={teacher.teacherCode} />
            <p className="muted">Siempre lo encuentras arriba, en «Mis retos».</p>
          </div>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setParams({})}>
              Ver el panel
            </button>
            <Link to="/retos/nuevo" className="btn btn-primary">
              <Icon name="plus" /> Crear mi primer reto
            </Link>
          </div>
        </Modal>
      )}
    </main>
  )
}

export function Status({ challenge }: { challenge: Pick<ChallengeSummary, 'status' | 'hasChanges' | 'ready' | 'problemCount' | 'currentVersion'> }) {
  if (challenge.status === 'published' && !challenge.hasChanges) {
    return <span className="pill pill-published">Publicado · v{challenge.currentVersion}</span>
  }
  if (challenge.status === 'published') return <span className="pill pill-changes">Cambios sin publicar</span>
  if (!challenge.ready) return <span className="pill pill-problems">{plural(challenge.problemCount, 'detalle por revisar', 'detalles por revisar')}</span>
  return <span className="pill">Borrador listo para publicar</span>
}
