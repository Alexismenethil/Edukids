import { personalDataWarnings, questionCount, estimatedMinutes, type ChallengeContent } from '@edukids/shared'
import { useState } from 'react'
import { ApiError, type ChallengeView, type Publication } from '../../application/ports.ts'
import { Character, Icon } from '../components/art.tsx'
import { Modal } from '../components/overlays.tsx'
import { TeacherCode } from '../components/TeacherCode.tsx'
import { AREAS_INFO, MECHANICS_INFO, plural, sizeText } from '../labels.ts'
import { useSession, useTeacher } from '../session.tsx'

const KIND: Record<string, string> = { email: 'un correo', phone: 'un celular', dni: 'un DNI' }

/**
 * Publicar (RF-41): resumen, aviso de datos personales (RN-19) y, al terminar, cómo llevarlo a la tablet
 * por el catálogo o por USB (RF-43).
 */
export function PublishDialog({
  view,
  content,
  beforePublish,
  onPublished,
  onClose,
}: {
  view: ChallengeView
  content: ChallengeContent
  beforePublish: () => Promise<void>
  onPublished: (publication: Publication) => void
  onClose: () => void
}) {
  const { api } = useSession()
  const teacher = useTeacher()
  const [confirmed, setConfirmed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState<Publication | null>(null)
  const warnings = personalDataWarnings(content)
  const first = view.currentVersion === null

  const publish = async () => {
    setBusy(true)
    setError('')
    try {
      await beforePublish()
      const publication = await api.publishChallenge(view.id, confirmed)
      setDone(publication)
      onPublished(publication)
    } catch (failure) {
      setError(failure instanceof ApiError ? failure.message : 'No se pudo publicar. Vuelve a intentarlo.')
    } finally {
      setBusy(false)
    }
  }

  if (done) {
    return (
      <Modal onClose={onClose} wide labelledBy="published-title">
        <div className="published">
          <div className="published-burst" aria-hidden="true">
            {Array.from({ length: 14 }, (_, index) => (
              <span key={index} style={{ ['--i' as string]: index }} />
            ))}
          </div>
          <Character pose="quwi-feliz" size={130} className="published-quwi" />
          <h2 id="published-title">{done.unchanged ? 'Ya estaba publicado' : '¡Reto publicado!'}</h2>
          <p className="soft">
            «{content.title}» · versión {done.version} · {sizeText(done.sizeBytes)}
          </p>
          <ol className="to-tablet">
            <li>
              <span className="knot" style={{ ['--knot' as string]: 'var(--math)' }}>1</span>
              <div>
                <strong>En la Dirección, abre EduKids en la tablet.</strong>
                <p className="soft">Modo docente → Paquetes → Catálogo en línea. Debe tener tu código:</p>
                <TeacherCode code={teacher.teacherCode} size="small" />
              </div>
            </li>
            <li>
              <span className="knot" style={{ ['--knot' as string]: 'var(--language)' }}>2</span>
              <div>
                <strong>Toca «Descargar» en «{content.title}».</strong>
                <p className="soft">Si la conexión se corta, la descarga sigue desde donde quedó.</p>
              </div>
            </li>
            <li>
              <span className="knot" style={{ ['--knot' as string]: 'var(--science)' }}>3</span>
              <div>
                <strong>Habilítalo para tu sección.</strong>
                <p className="soft">Tus estudiantes lo encuentran en el mapa, en «Retos de tu profe».</p>
              </div>
            </li>
          </ol>
          <div className="modal-actions centered">
            <a className="btn" href={api.downloadUrl(done.downloadPath)} download>
              <Icon name="packages" /> Descargar para USB
            </a>
            <button type="button" className="btn btn-primary" onClick={onClose}>
              Listo
            </button>
          </div>
          <p className="field-hint">El archivo para USB se copia en la carpeta Download/EduKids de la tablet y se instala con «Importar paquete».</p>
        </div>
      </Modal>
    )
  }

  return (
    <Modal title={first ? 'Publicar el reto' : 'Publicar los cambios'} onClose={onClose} labelledBy="publish-title">
      <div className={`publish-summary area-${content.area}`}>
        <img src={MECHANICS_INFO[content.mechanic].scene} alt="" />
        <div>
          <strong>{content.title}</strong>
          <span>
            {AREAS_INFO[content.area].label} · {plural(questionCount(content.items), 'pregunta', 'preguntas')} · {estimatedMinutes(content.items)} min
          </span>
          <span className="muted">{first ? 'Será la versión 1.0.0.' : `Ahora está la versión ${view.currentVersion}; se publicará una nueva.`}</span>
        </div>
      </div>
      {warnings.length > 0 && (
        <div className="privacy-warning">
          <strong>Revisa antes de publicar:</strong>
          <ul>
            {warnings.map((warning) => (
              <li key={warning.excerpt}>
                «{warning.excerpt}» parece {KIND[warning.kind]}
                {warning.item !== null ? ` (pregunta ${warning.item + 1})` : ''}.
              </li>
            ))}
          </ul>
        </div>
      )}
      <label className="confirm-row">
        <input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} />
        <span>Confirmo que el reto no tiene nombres ni datos personales de mis estudiantes.</span>
      </label>
      <p className="field-hint">Cualquier tablet con tu código puede descargar tus retos (RN-19).</p>
      {error && <p className="auth-alert">{error}</p>}
      <div className="modal-actions">
        <button type="button" className="btn" onClick={onClose}>
          Todavía no
        </button>
        <button type="button" className="btn btn-primary" disabled={!confirmed || busy} onClick={publish}>
          <Icon name="packages" /> {busy ? 'Publicando…' : 'Publicar'}
        </button>
      </div>
    </Modal>
  )
}
