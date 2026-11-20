import { AREAS, CHAPTERS, MECHANICS, SAMPLE_CHALLENGES, type Area, type Chapter, type Mechanic } from '@edukids/shared'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { blankChallenge } from '../../application/challenge-editing.ts'
import { ApiError } from '../../application/ports.ts'
import { Character, Icon } from '../components/art.tsx'
import { useToast } from '../components/overlays.tsx'
import { AREAS_INFO, CHAPTERS_INFO, MECHANICS_INFO, plural } from '../labels.ts'
import { useSession } from '../session.tsx'

/** Crear un reto en pocos toques: área, forma de juego, capítulo y nombre (RF-39). */
export function NewChallengePage() {
  const { api, expire } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const [area, setArea] = useState<Area | null>(null)
  const [mechanic, setMechanic] = useState<Mechanic | null>(null)
  const [chapter, setChapter] = useState<Chapter>('sierra')
  const [title, setTitle] = useState('')
  const [start, setStart] = useState<'blank' | 'sample'>('blank')
  const [busy, setBusy] = useState(false)
  const ready = area !== null && mechanic !== null

  const create = async () => {
    if (!area || !mechanic) return
    setBusy(true)
    try {
      const base = { area, mechanic, chapter, title: title.trim() }
      const content =
        start === 'sample'
          ? { ...structuredClone(SAMPLE_CHALLENGES[area]), mechanic, chapter, title: base.title || SAMPLE_CHALLENGES[area].title, guideIntro: [] }
          : blankChallenge(base)
      const created = await api.createChallenge(content)
      navigate(`/retos/${created.id}`, { replace: true })
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return expire()
      toast(error instanceof Error ? error.message : 'No se pudo crear el reto.', 'error')
      setBusy(false)
    }
  }

  return (
    <main className="page composer">
      <Link to="/" className="back-link">
        <Icon name="chevron_left" size={18} /> Mis retos
      </Link>
      <header className="composer-head rise">
        <div>
          <h1>Nuevo reto</h1>
          <p className="soft">Elige cómo será y después escribe las preguntas. Puedes cambiar todo cuando quieras.</p>
        </div>
        <div className="composer-guide">
          <p className="bubble">Tus estudiantes lo jugarán con la misma aventura del juego. ¡Elige la que más les guste!</p>
          <Character pose="quwi-asombro" size={92} />
        </div>
      </header>

      <ol className="composer-steps">
        <li className={`composer-step ${area ? 'done' : 'current'}`}>
          <span className="step-knot">1</span>
          <div className="step-body">
            <h2>¿De qué área es?</h2>
            <div className="area-tiles">
              {AREAS.map((option) => (
                <button key={option} type="button" className={`area-tile area-${option}`} aria-pressed={area === option} onClick={() => setArea(option)}>
                  <span className="area-disc">
                    <Icon name={AREAS_INFO[option].icon} size={34} />
                  </span>
                  <strong>{AREAS_INFO[option].label}</strong>
                </button>
              ))}
            </div>
          </div>
        </li>

        <li className={`composer-step ${mechanic ? 'done' : area ? 'current' : ''}`}>
          <span className="step-knot">2</span>
          <div className="step-body">
            <h2>¿Cómo se juega?</h2>
            <div className="scene-options">
              {MECHANICS.map((option) => (
                <button key={option} type="button" className="scene-option" aria-pressed={mechanic === option} onClick={() => setMechanic(option)}>
                  <img src={MECHANICS_INFO[option].scene} alt="" />
                  <span className="scene-text">
                    <strong>
                      <Icon name={MECHANICS_INFO[option].icon} size={18} /> {MECHANICS_INFO[option].label}
                    </strong>
                    <small>{MECHANICS_INFO[option].description}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </li>

        <li className={`composer-step ${mechanic ? 'done' : ''}`}>
          <span className="step-knot">3</span>
          <div className="step-body">
            <h2>¿En qué capítulo ocurre?</h2>
            <div className="chapter-options">
              {CHAPTERS.map((option) => (
                <button key={option} type="button" className="chapter-option" aria-pressed={chapter === option} onClick={() => setChapter(option)}>
                  <img src={CHAPTERS_INFO[option].scene} alt="" />
                  <span>
                    <strong>{CHAPTERS_INFO[option].label}</strong>
                    <small>Con {CHAPTERS_INFO[option].guide}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </li>

        <li className={`composer-step ${title.trim() ? 'done' : ready ? 'current' : ''}`}>
          <span className="step-knot">4</span>
          <div className="step-body">
            <h2>Ponle un nombre</h2>
            <input
              className="input title-input"
              value={title}
              maxLength={60}
              onChange={(event) => setTitle(event.target.value)}
              placeholder={area ? `Por ejemplo: ${SAMPLE_CHALLENGES[area].title}` : 'Por ejemplo: Fracciones en la feria'}
              aria-label="Nombre del reto"
            />
            <div className="start-options" role="radiogroup" aria-label="Cómo empezar">
              <button type="button" role="radio" aria-checked={start === 'blank'} className="start-option" onClick={() => setStart('blank')}>
                <strong>Preguntas en blanco</strong>
                <small>Empiezas con una pregunta vacía.</small>
              </button>
              <button type="button" role="radio" aria-checked={start === 'sample'} className="start-option" onClick={() => setStart('sample')} disabled={!area}>
                <strong>Con un ejemplo</strong>
                <small>
                  {area
                    ? `${plural(SAMPLE_CHALLENGES[area].items.length, 'pregunta', 'preguntas')} de ${AREAS_INFO[area].label} para cambiar a tu gusto.`
                    : 'Elige primero el área.'}
                </small>
              </button>
            </div>
          </div>
        </li>
      </ol>

      <div className="composer-bar">
        <div className="composer-summary">
          {area ? (
            <span className={`pill pill-plain area-${area} summary-area`}>
              <Icon name={AREAS_INFO[area].icon} size={15} /> {AREAS_INFO[area].label}
            </span>
          ) : (
            <span className="muted">Elige el área y cómo se juega.</span>
          )}
          {mechanic && <span className="pill pill-plain">{MECHANICS_INFO[mechanic].label}</span>}
          {area && <span className="pill pill-plain">{CHAPTERS_INFO[chapter].label}</span>}
        </div>
        <button type="button" className="btn btn-primary btn-big" disabled={!ready || busy} onClick={create}>
          {busy ? 'Creando…' : 'Crear y escribir preguntas'} <Icon name="next" />
        </button>
      </div>
    </main>
  )
}
