import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate } from 'react-router'
import { ApiError, type ModuleView } from '../../application/ports.ts'
import { Character, Icon } from '../components/art.tsx'
import { useToast } from '../components/overlays.tsx'
import { AREAS_INFO, sizeText, whenText } from '../labels.ts'
import { useSession, useTeacher } from '../session.tsx'

/** Módulos oficiales (RF-44 y CU-10): el equipo de contenidos sube versiones nuevas como ZIP del formato v1. */
export function ModulesPage() {
  const teacher = useTeacher()
  const { api, expire } = useSession()
  const toast = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [modules, setModules] = useState<ModuleView[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const load = useCallback(() => {
    api
      .listModules()
      .then(setModules)
      .catch((failure: unknown) => {
        if (failure instanceof ApiError && failure.status === 401) return expire()
        setError(failure instanceof Error ? failure.message : 'No pudimos cargar los módulos.')
      })
  }, [api, expire])

  useEffect(() => {
    if (teacher.role === 'editor') load()
  }, [load, teacher.role])

  if (teacher.role !== 'editor') return <Navigate to="/" replace />

  const upload = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    setError('')
    try {
      const module = await api.uploadModule(file)
      toast(`Publicado: ${module.title} · v${module.versions[0]?.version ?? ''}`)
      load()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'No se pudo publicar el módulo.')
    } finally {
      setBusy(false)
      if (input.current) input.current.value = ''
    }
  }

  return (
    <main className="page modules">
      <section className="modules-head">
        <div>
          <h1>Módulos oficiales</h1>
          <p className="soft">Sube el ZIP de una versión nueva. Se revisa con las mismas reglas que la tablet antes de publicarlo.</p>
        </div>
        <label className={`btn btn-primary btn-big ${busy ? 'is-busy' : ''}`}>
          <Icon name="packages" /> {busy ? 'Revisando…' : 'Subir módulo (.zip)'}
          <input ref={input} type="file" accept=".zip,application/zip" className="visually-hidden" disabled={busy} onChange={(event) => upload(event.target.files?.[0])} />
        </label>
      </section>
      {error && <p className="auth-alert">{error}</p>}
      {modules === null && !error && <div className="knot-spinner" />}
      {modules?.length === 0 && (
        <div className="empty card">
          <Character pose="sisa" size={120} />
          <h3>Todavía no hay módulos publicados</h3>
          <p className="soft">Los módulos que trae el juego no hace falta subirlos; aquí van las versiones nuevas y los módulos 2 a 9.</p>
        </div>
      )}
      <div className="module-list">
        {modules?.map((module) => (
          <article key={module.packageId} className={`card module-card area-${module.area}`}>
            <span className="module-disc">
              <Icon name={AREAS_INFO[module.area as keyof typeof AREAS_INFO]?.icon ?? 'packages'} size={28} />
            </span>
            <div className="module-body">
              <h3>{module.title}</h3>
              <p className="soft">
                {module.packageId} · {module.grade}.° grado · módulo {module.number} · {module.chapter}
                {module.stop ? ` · ${module.stop}` : ''}
              </p>
              <ul className="versions">
                {module.versions.map((version, index) => (
                  <li key={version.version}>
                    <span className={`pill ${index === 0 ? 'pill-published' : 'pill-plain'}`}>v{version.version}</span>
                    <span className="muted">
                      {sizeText(version.sizeBytes)} · {whenText(version.publishedAt)}
                    </span>
                    <a href={api.downloadUrl(version.path)} download>
                      Descargar
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </article>
        ))}
      </div>
    </main>
  )
}
