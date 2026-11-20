import { splitBlankText, withUnit, type Evaluation, type ParsedQuestion } from '@edukids/shared'
import { useMemo, useState } from 'react'
import { Icon } from '../components/art.tsx'

/**
 * Cómo responde el estudiante cada tipo de pregunta, con la misma forma de respuesta que corrige el
 * juego. `result` marca lo respondido como correcto o no, sin revelar la solución.
 */
type Props = {
  question: ParsedQuestion
  answer: unknown
  onChange: (answer: unknown) => void
  result: Evaluation | null
}

const shuffle = <T,>(items: readonly T[], seed: string): T[] => {
  let state = [...seed].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7)
  const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 2 ** 32)
  const copy = [...items]
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    ;[copy[i], copy[j]] = [copy[j]!, copy[i]!]
  }
  return copy
}

/** Respuesta inicial: para ordenar, los elementos mezclados (nunca ya resueltos, como en el juego). */
export function initialAnswer(question: ParsedQuestion, seed = question.id): unknown {
  if (question.type !== 'ordering') return undefined
  const ids = question.elements.map((element) => element.id)
  let order = shuffle(ids, seed)
  if (order.join() === question.correctOrder.join()) order = [...order.slice(1), order[0]!]
  return order
}

/** La respuesta con la forma que espera cada control (al cambiar de pregunta puede llegar otra). */
const asList = (value: unknown): string[] => (Array.isArray(value) ? (value as string[]) : [])
const asRecord = <T,>(value: unknown): Record<string, T> =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, T>) : {}

const mark = (result: Evaluation | null, id: string): '' | 'right' | 'wrong' =>
  result && id in result.parts ? (result.parts[id] ? 'right' : 'wrong') : ''

export function AnswerWidget(props: Props) {
  switch (props.question.type) {
    case 'multiple_choice':
    case 'multi_select':
      return <Choices {...props} />
    case 'true_false':
      return <TrueFalse {...props} />
    case 'ordering':
      return <Ordering {...props} />
    case 'matching':
      return <Matching {...props} />
    case 'classification':
      return <Classification {...props} />
    case 'fill_blank':
      return <FillBlank {...props} />
    case 'numeric':
      return <NumericAnswer {...props} />
  }
}

function Choices({ question, answer, onChange, result }: Props) {
  if (question.type !== 'multiple_choice' && question.type !== 'multi_select') return null
  const multi = question.type === 'multi_select'
  const chosen = multi ? asList(answer) : answer
  return (
    <div className="answer-options" role={multi ? 'group' : 'radiogroup'}>
      {multi && <p className="answer-tip">Marca todas las correctas.</p>}
      {question.options.map((option, index) => {
        const selected = multi ? (chosen as string[]).includes(option.id) : chosen === option.id
        return (
          <button
            key={option.id}
            type="button"
            role={multi ? 'checkbox' : 'radio'}
            aria-checked={selected}
            className={`answer-option ${selected ? 'selected' : ''} ${mark(result, option.id)}`}
            disabled={result !== null}
            onClick={() =>
              onChange(
                multi
                  ? selected
                    ? (chosen as string[]).filter((id) => id !== option.id)
                    : [...(chosen as string[]), option.id]
                  : option.id,
              )
            }
          >
            <span className="option-letter">{String.fromCharCode(65 + index)}</span>
            <span>{option.text}</span>
          </button>
        )
      })}
    </div>
  )
}

function TrueFalse({ question, answer, onChange, result }: Props) {
  if (question.type !== 'true_false') return null
  const values = asRecord<boolean>(answer)
  return (
    <div className="answer-statements">
      {question.statements.map((statement) => (
        <div key={statement.id} className={`statement ${mark(result, statement.id)}`}>
          <span>{statement.text}</span>
          <div className="segmented" role="radiogroup" aria-label={statement.text}>
            {[true, false].map((value) => (
              <button
                key={String(value)}
                type="button"
                role="radio"
                aria-checked={values[statement.id] === value}
                disabled={result !== null}
                onClick={() => onChange({ ...values, [statement.id]: value })}
              >
                {value ? 'Verdadero' : 'Falso'}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

function Ordering({ question, answer, onChange, result }: Props) {
  if (question.type !== 'ordering') return null
  const given = asList(answer)
  const order = given.length === question.elements.length ? given : question.elements.map((element) => element.id)
  const move = (from: number, to: number) => {
    if (to < 0 || to >= order.length) return
    const next = [...order]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item!)
    onChange(next)
  }
  return (
    <ol className="answer-ordering">
      {order.map((id, index) => (
        <li key={id} className={mark(result, id)}>
          <span className="order-number">{index + 1}</span>
          <span className="order-text">{question.elements.find((element) => element.id === id)?.text}</span>
          <span className="order-moves">
            <button type="button" aria-label="Subir" disabled={result !== null || index === 0} onClick={() => move(index, index - 1)}>
              <Icon name="chevron_left" size={16} className="up" />
            </button>
            <button type="button" aria-label="Bajar" disabled={result !== null || index === order.length - 1} onClick={() => move(index, index + 1)}>
              <Icon name="chevron_right" size={16} className="down" />
            </button>
          </span>
        </li>
      ))}
    </ol>
  )
}

function Matching({ question, answer, onChange, result }: Props) {
  const right = useMemo(() => (question.type === 'matching' ? shuffle(question.right, question.id) : []), [question])
  if (question.type !== 'matching') return null
  const pairs = asRecord<string>(answer)
  return (
    <div className="answer-matching">
      {question.left.map((left) => (
        <label key={left.id} className={`match-row ${mark(result, left.id)}`}>
          <span className="match-left">{left.text}</span>
          <Icon name="next" size={16} className="match-arrow" />
          <select
            className="input"
            value={pairs[left.id] ?? ''}
            disabled={result !== null}
            onChange={(event) => onChange({ ...pairs, [left.id]: event.target.value })}
          >
            <option value="" disabled>
              Elige…
            </option>
            {right.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {entry.text}
              </option>
            ))}
          </select>
        </label>
      ))}
    </div>
  )
}

function Classification({ question, answer, onChange, result }: Props) {
  const [picked, setPicked] = useState<string | null>(null)
  const elements = useMemo(() => (question.type === 'classification' ? shuffle(question.elements, question.id) : []), [question])
  if (question.type !== 'classification') return null
  const placed = asRecord<string>(answer)
  const loose = elements.filter((element) => !placed[element.id])
  const drop = (group: string) => {
    if (!picked || result) return
    onChange({ ...placed, [picked]: group })
    setPicked(null)
  }
  return (
    <div className="answer-classification">
      <p className="answer-tip">{loose.length > 0 ? 'Toca una tarjeta y después su canasta.' : 'Puedes tocar una tarjeta para cambiarla de canasta.'}</p>
      <div className="loose-cards">
        {loose.map((element) => (
          <button key={element.id} type="button" className={`card-chip ${picked === element.id ? 'picked' : ''}`} onClick={() => setPicked(picked === element.id ? null : element.id)} disabled={result !== null}>
            {element.text}
          </button>
        ))}
      </div>
      <div className="baskets" style={{ gridTemplateColumns: `repeat(${question.groups.length}, minmax(0, 1fr))` }}>
        {question.groups.map((group) => (
          <div key={group.id} className={`basket ${picked ? 'ready' : ''}`} onClick={() => drop(group.id)} role="button" tabIndex={0} onKeyDown={(event) => event.key === 'Enter' && drop(group.id)}>
            <strong>{group.text}</strong>
            <div className="basket-cards">
              {elements
                .filter((element) => placed[element.id] === group.id)
                .map((element) => (
                  <button
                    key={element.id}
                    type="button"
                    className={`card-chip in-basket ${picked === element.id ? 'picked' : ''} ${mark(result, element.id)}`}
                    disabled={result !== null}
                    onClick={(event) => {
                      event.stopPropagation()
                      setPicked(picked === element.id ? null : element.id)
                    }}
                  >
                    {element.text}
                  </button>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

function FillBlank({ question, answer, onChange, result }: Props) {
  const bank = useMemo(
    () => (question.type === 'fill_blank' ? shuffle([...new Set(question.blanks.flatMap((blank) => blank.options))], question.id) : []),
    [question],
  )
  if (question.type !== 'fill_blank') return null
  const values = asRecord<string>(answer)
  return (
    <p className="answer-fill">
      {splitBlankText(question.text).map((token, index) => {
        if (!('blank' in token)) return <span key={index}>{token.text}</span>
        const blank = question.blanks.find((entry) => entry.id === token.blank)
        if (!blank) return null
        const className = `blank ${mark(result, blank.id)}`
        return bank.length > 0 ? (
          <select key={index} className={className} value={values[blank.id] ?? ''} disabled={result !== null} onChange={(event) => onChange({ ...values, [blank.id]: event.target.value })} aria-label={`Espacio ${blank.id}`}>
            <option value="" disabled>
              ……
            </option>
            {bank.map((word) => (
              <option key={word} value={word}>
                {word}
              </option>
            ))}
          </select>
        ) : (
          <input key={index} className={className} value={values[blank.id] ?? ''} disabled={result !== null} onChange={(event) => onChange({ ...values, [blank.id]: event.target.value })} aria-label={`Espacio ${blank.id}`} size={Math.max(6, (blank.accepted[0] ?? '').length + 2)} />
        )
      })}
    </p>
  )
}

function NumericAnswer({ question, answer, onChange, result }: Props) {
  if (question.type !== 'numeric') return null
  const prefix = withUnit('#', question.unit).startsWith('#') ? '' : question.unit
  const suffix = prefix ? '' : question.unit
  return (
    <div className={`answer-numeric ${mark(result, 'value')}`}>
      {prefix && <span className="unit">{prefix}</span>}
      <input
        className="input"
        inputMode="decimal"
        value={typeof answer === 'string' ? answer : ''}
        disabled={result !== null}
        onChange={(event) => onChange(event.target.value)}
        placeholder={question.formats.includes('fraction') && !question.formats.includes('decimal') ? 'Ej.: 3/4' : 'Escribe el número'}
        aria-label="Tu respuesta"
      />
      {suffix && <span className="unit">{suffix}</span>}
      {question.formats.includes('fraction') && <small className="answer-tip">Puedes escribir una fracción, como 3/4.</small>}
    </div>
  )
}
