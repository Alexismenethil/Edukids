import { evaluate, feedbackFor, parseItem, questionsOf, type Chapter, type Evaluation, type ItemDraft, type ParsedItem, type ParsedQuestion } from '@edukids/shared'
import { useEffect, useState } from 'react'
import { Character, Icon, type Pose } from '../components/art.tsx'
import { CHAPTERS_INFO, type MECHANICS_INFO, worldFor } from '../labels.ts'
import { AnswerWidget, initialAnswer } from './AnswerWidgets.tsx'

export type Mood = 'idle' | 'happy' | 'oops' | 'wow'

/** El guía del capítulo con la cara que corresponde. */
export function guidePose(chapter: Chapter, mood: Mood): Pose {
  if (chapter === 'selva') return 'tunki'
  if (chapter === 'costa') return 'humbi'
  return ({ idle: 'quwi', happy: 'quwi-feliz', oops: 'quwi-ups', wow: 'quwi-asombro' } as const)[mood]
}

type Unit = Extract<ParsedItem, { type: 'reading_unit' }>

/** El texto o la tabla de una lectura, siempre a la vista (RF-28). */
export function Stimulus({ unit }: { unit: Unit }) {
  const { stimulus } = unit
  return (
    <section className="stimulus">
      {stimulus.title && <h4>{stimulus.title}</h4>}
      {stimulus.type === 'text' && stimulus.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
      {stimulus.type === 'table' && (
        <div className="stimulus-table">
          <table>
            <thead>
              <tr>
                {stimulus.columns.map((column, index) => (
                  <th key={index}>{column}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {stimulus.rows.map((row, index) => (
                <tr key={index}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>{cell}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {stimulus.note && <p className="muted">{stimulus.note}</p>}
        </div>
      )}
    </section>
  )
}

type CardProps = {
  question: ParsedQuestion
  unit: Unit | null
  answer: unknown
  onAnswer: (answer: unknown) => void
  result: Evaluation | null
  feedback: string
  solution?: string
  chapter: Chapter
  onCheck: () => void
  onContinue: () => void
  continueLabel: string
  hint?: { text: string; shown: boolean; offered: boolean; onShow: () => void }
}

/** La tarjeta de la pregunta con su respuesta y lo que dice el guía al comprobar. */
export function QuestionCard({ question, unit, answer, onAnswer, result, feedback, solution, chapter, onCheck, onContinue, continueLabel, hint }: CardProps) {
  const complete = evaluate(question, answer).complete
  return (
    <div className={`question-card ${unit ? 'with-stimulus' : ''}`}>
      {unit && <Stimulus unit={unit} />}
      <div className="question-main">
        {question.image === '' ? null : <p className="muted">(Imagen del paquete)</p>}
        <h3 className="question-prompt">{question.prompt}</h3>
        <AnswerWidget question={question} answer={answer} onChange={onAnswer} result={result} />
        {hint && hint.text && !result && (
          <div className={`hint-row ${hint.offered ? 'offered' : ''}`}>
            {hint.shown ? (
              <p className="hint-text">
                <Icon name="hint" size={18} /> {hint.text}
              </p>
            ) : (
              <button type="button" className="btn btn-small btn-ghost" onClick={hint.onShow}>
                <Icon name="hint" size={16} /> {hint.offered ? '¿Quieres una pista?' : 'Ver pista'}
              </button>
            )}
          </div>
        )}
        {result ? (
          <div className={`guide-says ${result.correct ? 'right' : 'wrong'}`} role="status">
            <Character pose={guidePose(chapter, result.correct ? 'happy' : 'oops')} size={84} className="guide-face" />
            <div>
              <strong>{result.correct ? '¡Correcto!' : 'Casi…'}</strong>
              <p>{feedback}</p>
              {solution && (
                <p className="solution">
                  Respuesta: <strong>{solution}</strong>
                </p>
              )}
            </div>
            <button type="button" className="btn btn-primary" onClick={onContinue}>
              {continueLabel} <Icon name="next" size={18} />
            </button>
          </div>
        ) : (
          <button type="button" className="btn btn-primary btn-big check-button" disabled={!complete} onClick={onCheck}>
            <Icon name="check" /> Comprobar
          </button>
        )}
      </div>
    </div>
  )
}

/**
 * Vista previa de una sola pregunta mientras se escribe (RF-40): se puede responder y comprobar con las
 * mismas reglas del juego, y volver a intentar.
 */
export function LivePreview({ draft, chapter, mechanic }: { draft: ItemDraft | null; chapter: Chapter; mechanic: keyof typeof MECHANICS_INFO }) {
  const parsed = draft ? parseItem(draft, draft.type === 'reading_unit') : null
  const item = parsed?.ok ? parsed.value : null
  const questions = item ? questionsOf(item) : []
  const [index, setIndex] = useState(0)
  const [answer, setAnswer] = useState<unknown>(undefined)
  const [result, setResult] = useState<Evaluation | null>(null)
  const [hintShown, setHintShown] = useState(false)
  const key = draft ? JSON.stringify(draft) : ''
  const question = questions[Math.min(index, questions.length - 1)] ?? null

  useEffect(() => {
    setResult(null)
    setHintShown(false)
    setAnswer(question ? initialAnswer(question) : undefined)
    // Cada cambio en la pregunta reinicia la vista previa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, index])

  return (
    <div className="live-preview">
      <div className="tablet">
        <div className="tablet-screen" style={{ backgroundImage: `url(${worldFor(mechanic, chapter)})` }}>
          {!question ? (
            <div className="preview-empty">
              <Character pose={guidePose(chapter, 'wow')} size={110} />
              <p>{draft ? 'Completa la pregunta y aquí verás cómo la juega tu estudiante.' : 'Elige una pregunta para verla.'}</p>
              {parsed && !parsed.ok && <small className="muted">{parsed.message.replace(/^[^:]+: /, '')}</small>}
            </div>
          ) : (
            <QuestionCard
              question={question}
              unit={item?.type === 'reading_unit' ? item : null}
              answer={answer}
              onAnswer={setAnswer}
              result={result}
              feedback={result ? feedbackFor(question, result) : ''}
              chapter={chapter}
              onCheck={() => setResult(evaluate(question, answer))}
              onContinue={() => {
                setHintShown(false)
                if (questions.length > 1 && index < questions.length - 1) setIndex(index + 1)
                else {
                  setResult(null)
                  setAnswer(initialAnswer(question, `${question.id}-${Date.now()}`))
                  setIndex(questions.length > 1 ? 0 : index)
                }
              }}
              continueLabel={questions.length > 1 && index < questions.length - 1 ? 'Siguiente' : 'Otra vez'}
              hint={question.hint ? { text: question.hint, shown: hintShown, offered: false, onShow: () => setHintShown(true) } : undefined}
            />
          )}
        </div>
      </div>
      <p className="preview-caption">
        <Icon name="play" size={14} /> Así lo verá tu estudiante en el capítulo {CHAPTERS_INFO[chapter].label}.
      </p>
    </div>
  )
}
