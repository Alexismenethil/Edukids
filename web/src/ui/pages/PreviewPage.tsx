import type { Answer, Chapter, Mechanic } from '@edukids/shared'
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { Link, useParams } from 'react-router'
import { ApiError, type ChallengeView } from '../../application/ports.ts'
import { PreviewSession } from '../../application/preview-session.ts'
import { Character, Icon } from '../components/art.tsx'
import { MECHANICS_INFO, plural, worldFor } from '../labels.ts'
import { initialAnswer } from '../preview/AnswerWidgets.tsx'
import { guidePose, QuestionCard, type Mood } from '../preview/QuestionCard.tsx'
import { useSession } from '../session.tsx'

/**
 * «Probar»: el reto completo como lo juega el estudiante (RF-40), con vidas, el medidor de peligro, la
 * pregunta fallada que vuelve al final y las estrellas, con las mismas reglas del juego. Arriba, una
 * franja del mundo con los personajes, como la cámara del juego mientras se responde.
 */
export function PreviewPage() {
  const { id = '' } = useParams()
  const { api, expire } = useSession()
  const [view, setView] = useState<ChallengeView | null>(null)
  const [failed, setFailed] = useState('')
  const [round, setRound] = useState(0)

  useEffect(() => {
    api
      .getChallenge(id)
      .then(setView)
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) return expire()
        setFailed(error instanceof Error ? error.message : 'No pudimos abrir el reto.')
      })
  }, [api, id, expire])

  if (failed) {
    return (
      <div className="loading-screen">
        <Character pose="quwi-ups" size={110} />
        {failed}
        <Link to="/" className="btn btn-primary">
          Volver
        </Link>
      </div>
    )
  }
  if (!view) {
    return (
      <div className="loading-screen">
        <div className="knot-spinner" /> Preparando la vista previa…
      </div>
    )
  }
  return <Player key={round} view={view} onRestart={() => setRound(round + 1)} />
}

/** Los personajes de la franja: el guía y, según la mecánica, Atoq, Kuntur o Coco. */
function Cast({ mechanic, chapter, mood, safety, caught }: { mechanic: Mechanic; chapter: Chapter; mood: Mood; safety: number; caught: boolean }) {
  // `safety` va de 0 (Atoq encima) a 1 (lejos), como el medidor de peligro del juego (RN-13).
  const guide = <Character pose={guidePose(chapter, mood)} size={150} className={`cast-guide mood-${mood}`} />
  if (mechanic === 'bridge') {
    return (
      <div className="band-cast cast-bridge">
        <span className="cast-slot" style={{ left: '17%' }}>
          {guide}
        </span>
        <span className="cast-slot cast-sky" style={{ left: '62%' }}>
          <Character pose="kuntur" size={170} className="cast-kuntur" />
        </span>
      </div>
    )
  }
  if (mechanic === 'caiman') {
    return (
      <div className="band-cast cast-caiman">
        <span className="cast-slot" style={{ left: '18%' }}>
          {guide}
        </span>
        <span className="cast-slot cast-water" style={{ left: '66%' }}>
          <Character pose={mood === 'happy' ? 'coco-asombro' : 'coco'} size={250} className={`cast-coco ${mood === 'happy' ? 'jump' : ''}`} />
        </span>
      </div>
    )
  }
  const near = mechanic === 'classic' ? -2 + safety * 12 : 34 + safety * 18
  return (
    <div className={`band-cast cast-${mechanic}`}>
      <span className="cast-slot" style={{ left: '66%' }}>
        {guide}
      </span>
      <span className={`cast-slot cast-atoq ${caught ? 'pounce' : ''}`} style={{ left: `${66 - near}%`, '--lean': safety < 0.4 ? 1 : 0 } as CSSProperties}>
        <Character pose={caught || safety < 0.4 ? 'atoq-risa' : 'atoq'} size={190} />
      </span>
    </div>
  )
}

function Player({ view, onRestart }: { view: ChallengeView; onRestart: () => void }) {
  const session = useMemo(() => new PreviewSession(view.content), [view])
  const [started, setStarted] = useState(false)
  const [, setTick] = useState(0)
  const [answer, setAnswer] = useState<Answer>(undefined)
  const [caught, setCaught] = useState(false)
  const card = useRef<HTMLDivElement>(null)
  const refresh = () => setTick((tick) => tick + 1)
  const state = session.snapshot
  const step = session.current
  const { chapter, mechanic } = view.content
  const skipped = view.problems.filter((problem) => problem.item !== null).length

  useEffect(() => {
    setAnswer(step ? initialAnswer(step.question, `${step.question.id}-${state.position}`) : undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.position])

  const check = () => {
    const result = session.answer(answer)
    if (!result) return
    if (result.caught) {
      setCaught(true)
      card.current?.animate(
        [{ transform: 'translateX(0)' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }],
        { duration: 380 },
      )
      window.setTimeout(() => setCaught(false), 2400)
    }
    refresh()
  }

  const summary = session.summary()
  const done = session.over
  const meter = state.meter
  const answered = state.answered
  const mood: Mood = done ? (state.gameOver ? 'oops' : 'happy') : answered ? (answered.evaluation.correct ? 'happy' : 'oops') : started ? 'idle' : 'happy'

  return (
    <main className="player">
      <section className="player-band" style={{ backgroundImage: `url(${worldFor(mechanic, chapter)})` }}>
        <header className="player-hud">
          <Link to={`/retos/${view.id}`} className="btn btn-small hud-exit">
            <Icon name="chevron_left" size={16} /> Seguir editando
          </Link>
          <div className="hud-lives" aria-label={`Vidas: ${state.lives}`}>
            {Array.from({ length: 3 }, (_, index) => (
              <span key={index} className={`life ${index < state.lives ? '' : 'lost'}`} />
            ))}
          </div>
          <div className="hud-meter" aria-label={`Medidor de peligro: ${meter.value} de ${meter.maximum}`}>
            <img src="/art/characters/atoq.svg" alt="" className="meter-atoq" />
            <span className="meter-track">
              {Array.from({ length: meter.maximum }, (_, index) => (
                <span key={index} className={index < meter.value ? 'on' : ''} />
              ))}
            </span>
            <img src={`/art/characters/${guidePose(chapter, 'idle')}.svg`} alt="" className="meter-guide" />
          </div>
          <div className="hud-progress" aria-label={`Pregunta ${Math.min(state.position + 1, state.steps.length)} de ${state.steps.length}`}>
            {state.steps.map((entry, index) => {
              const first = state.first[entry.question.id]
              const status = entry.retry ? 'retry' : first ? (first.correct ? 'right' : 'wrong') : ''
              return <span key={`${entry.question.id}-${index}`} className={`bead ${status} ${index === state.position && !done ? 'now' : ''}`} />
            })}
          </div>
        </header>
        <Cast mechanic={mechanic} chapter={chapter} mood={mood} safety={meter.value / meter.maximum} caught={caught} />
        {caught && (
          <div className="caught-banner" role="alert">
            ¡Atoq te alcanzó! Pierdes una vida.
          </div>
        )}
      </section>

      <div className="player-stage">
        {!started ? (
          <div className="player-intro card">
            <Character pose={guidePose(chapter, 'happy')} size={110} className="intro-guide" />
            <div className="intro-bubbles">
              {session.intro.map((line, index) => (
                <p key={index} className="bubble tail-left" style={{ animationDelay: `${0.2 + index * 0.4}s` }}>
                  {line}
                </p>
              ))}
            </div>
            <div className="intro-start">
              <h1>{view.content.title}</h1>
              <p className="soft">
                {plural(session.total, 'pregunta', 'preguntas')} · {MECHANICS_INFO[mechanic].label}
                {skipped > 0 && <span className="muted"> · se saltan las que están incompletas</span>}
              </p>
              <button type="button" className="btn btn-gold btn-big" onClick={() => setStarted(true)} disabled={session.total === 0}>
                <Icon name="play" /> ¡A jugar!
              </button>
            </div>
          </div>
        ) : done ? (
          <div className="player-results card">
            {state.gameOver ? (
              <>
                <Character pose="atoq-risa" size={170} />
                <h2>¡Atoq te alcanzó tres veces!</h2>
                <p className="soft">En la tablet, el estudiante puede volver a intentarlo de inmediato (RN-14).</p>
              </>
            ) : (
              <>
                <div className="stars" aria-label={`${summary.stars} de 3 estrellas`}>
                  {[1, 2, 3].map((star) => (
                    <span key={star} className={`star ${star <= summary.stars ? 'won' : ''}`} style={{ animationDelay: `${0.2 + star * 0.22}s` }} />
                  ))}
                </div>
                <h2>{summary.stars === 3 ? '¡Perfecto!' : summary.stars === 2 ? '¡Muy bien!' : '¡Completado!'}</h2>
                <p className="soft">
                  {summary.validHits} de {summary.total} al primer intento y sin pista ({summary.percent} %)
                  {summary.livesLost > 0 ? ` · ${plural(summary.livesLost, 'vida perdida', 'vidas perdidas')}` : ''}.
                </p>
                <p className="field-hint">★★ con 70 % de aciertos válidos; ★★★ con 90 % y sin perder vidas (RN-11).</p>
              </>
            )}
            <div className="modal-actions centered">
              <button type="button" className="btn" onClick={onRestart}>
                <Icon name="replay" /> Jugar otra vez
              </button>
              <Link to={`/retos/${view.id}`} className="btn btn-primary">
                <Icon name="edit" /> Seguir editando
              </Link>
            </div>
          </div>
        ) : step ? (
          <div ref={card} className="player-card">
            {step.retry && <p className="retry-note">Esta pregunta vuelve para que la intentes otra vez.</p>}
            <QuestionCard
              question={step.question}
              unit={step.unit}
              answer={answer}
              onAnswer={setAnswer}
              result={answered?.evaluation ?? null}
              feedback={answered?.feedback ?? ''}
              solution={answered?.solution}
              chapter={chapter}
              onCheck={check}
              onContinue={() => {
                session.next()
                // La respuesta de la pregunta siguiente se prepara en el mismo paso: nunca se ve la anterior.
                const next = session.current
                setAnswer(next ? initialAnswer(next.question, `${next.question.id}-${session.snapshot.position}`) : undefined)
                refresh()
              }}
              continueLabel={state.gameOver ? 'Ver el final' : state.position + 1 >= state.steps.length ? 'Terminar' : 'Continuar'}
              hint={{
                text: step.question.hint,
                shown: state.hintShown,
                offered: session.hintOffered,
                onShow: () => {
                  session.showHint()
                  refresh()
                },
              }}
            />
          </div>
        ) : null}
      </div>
    </main>
  )
}
