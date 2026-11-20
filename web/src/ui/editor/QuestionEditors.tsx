import {
  blanksToBrackets,
  bracketsToBlanks,
  ITEM_LIMITS,
  letter,
  parseNumber,
  spokenNumber,
  type ChallengeProblem,
  type Chapter,
  type ClassificationDraft,
  type FillBlankDraft,
  type MatchingDraft,
  type MultipleChoiceDraft,
  type MultiSelectDraft,
  type NumericDraft,
  type OrderingDraft,
  type QuestionDraft,
  type TrueFalseDraft,
} from '@edukids/shared'
import { useEffect, useState, type ReactNode } from 'react'
import { nextLetter, nextPartId } from '../../domain/item-factory.ts'
import { Character, Icon } from '../components/art.tsx'
import { GrowingText } from '../components/forms.tsx'
import { CHAPTERS_INFO } from '../labels.ts'
import { guidePose } from '../preview/QuestionCard.tsx'

/** Lo que falta en una parte de la pregunta: el mensaje exacto del campo o de alguna de sus partes. */
export type Problems = (field: string, prefix?: boolean) => string | undefined

export const problemsOf =
  (problems: readonly ChallengeProblem[]): Problems =>
  (field, prefix = false) =>
    problems.find((problem) => problem.field === field || (prefix && problem.field.startsWith(`${field}.`)))?.message

type EditorProps<T> = { item: T; onChange: (item: T) => void; problems: Problems }

function Problem({ text }: { text: string | undefined }) {
  return text ? <p className="problem">{text}</p> : null
}

function RemoveButton({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="btn btn-ghost btn-icon part-remove" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <Icon name="cross" size={16} />
    </button>
  )
}

function AddButton({ children, onClick, disabled }: { children: ReactNode; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" className="btn btn-small part-add" onClick={onClick} disabled={disabled}>
      <Icon name="plus" size={16} /> {children}
    </button>
  )
}

/** Retroalimentación para la opción equivocada: se abre solo si el docente la quiere escribir. */
function OptionFeedback({ value, onChange, placeholder }: { value: string | undefined; onChange: (text: string) => void; placeholder: string }) {
  const [open, setOpen] = useState((value ?? '') !== '')
  if (!open) {
    return (
      <button type="button" className="link-button" onClick={() => setOpen(true)}>
        + Explicación si la elige
      </button>
    )
  }
  return (
    <input className="input input-small part-feedback" value={value ?? ''} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} maxLength={300} />
  )
}

export function ChoiceEditor({ item, onChange, problems }: EditorProps<MultipleChoiceDraft | MultiSelectDraft>) {
  const multi = item.type === 'multi_select'
  const limits = ITEM_LIMITS[item.type]
  const setOption = (index: number, change: Partial<MultipleChoiceDraft['options'][number]>) =>
    onChange({ ...item, options: item.options.map((option, i) => (i === index ? { ...option, ...change } : option)) })
  const markCorrect = (index: number) =>
    onChange({
      ...item,
      options: item.options.map((option, i) =>
        multi ? (i === index ? { ...option, correct: !option.correct } : option) : { ...option, correct: i === index },
      ),
    })
  return (
    <div className="parts">
      <p className="parts-title">
        Opciones <small>{multi ? 'Marca todas las correctas.' : 'Marca la correcta.'}</small>
      </p>
      {item.options.map((option, index) => (
        <div key={option.id} className={`part-row ${option.correct ? 'is-correct' : ''}`}>
          <button
            type="button"
            className={`correct-toggle ${multi ? 'square' : ''}`}
            aria-pressed={option.correct === true}
            aria-label={`Marcar la opción ${letter(index)} como correcta`}
            onClick={() => markCorrect(index)}
          >
            {option.correct ? <Icon name="check" size={18} /> : letter(index)}
          </button>
          <div className="part-fields">
            <input
              className={`input ${problems(`options.${index}.text`) ? 'invalid' : ''}`}
              value={option.text}
              onChange={(event) => setOption(index, { text: event.target.value })}
              placeholder={`Opción ${letter(index)}`}
              maxLength={200}
            />
            {!option.correct && (
              <OptionFeedback value={option.feedback} onChange={(feedback) => setOption(index, { feedback })} placeholder="Por qué no es esta (se la dice el guía)" />
            )}
          </div>
          <RemoveButton
            label={`Quitar la opción ${letter(index)}`}
            disabled={item.options.length <= limits.min}
            onClick={() => onChange({ ...item, options: item.options.filter((_o, i) => i !== index) })}
          />
        </div>
      ))}
      <Problem text={problems('correct') ?? problems('options')} />
      <AddButton
        disabled={item.options.length >= limits.max}
        onClick={() => onChange({ ...item, options: [...item.options, { id: nextLetter(item.options.map((o) => o.id)), text: '' }] })}
      >
        Agregar opción
      </AddButton>
    </div>
  )
}

export function TrueFalseEditor({ item, onChange, problems }: EditorProps<TrueFalseDraft>) {
  const set = (index: number, change: Partial<TrueFalseDraft['statements'][number]>) =>
    onChange({ ...item, statements: item.statements.map((statement, i) => (i === index ? { ...statement, ...change } : statement)) })
  return (
    <div className="parts">
      <p className="parts-title">Afirmaciones</p>
      {item.statements.map((statement, index) => (
        <div key={statement.id} className="part-row">
          <span className="part-number">{index + 1}</span>
          <div className="part-fields">
            <input
              className={`input ${problems(`statements.${index}.text`) ? 'invalid' : ''}`}
              value={statement.text}
              onChange={(event) => set(index, { text: event.target.value })}
              placeholder="Escribe una afirmación"
              maxLength={300}
            />
            <OptionFeedback value={statement.feedback} onChange={(feedback) => set(index, { feedback })} placeholder="Explicación si se equivoca" />
          </div>
          <div className="segmented small" role="radiogroup" aria-label={`La afirmación ${index + 1} es`}>
            {[true, false].map((value) => (
              <button key={String(value)} type="button" role="radio" aria-checked={statement.answer === value} onClick={() => set(index, { answer: value })}>
                {value ? 'Verdadera' : 'Falsa'}
              </button>
            ))}
          </div>
          <RemoveButton
            label={`Quitar la afirmación ${index + 1}`}
            disabled={item.statements.length <= ITEM_LIMITS.true_false.min}
            onClick={() => onChange({ ...item, statements: item.statements.filter((_s, i) => i !== index) })}
          />
        </div>
      ))}
      <Problem text={problems('statements')} />
      <AddButton
        disabled={item.statements.length >= ITEM_LIMITS.true_false.max}
        onClick={() =>
          onChange({ ...item, statements: [...item.statements, { id: nextPartId('s', item.statements.map((s) => s.id)), text: '', answer: true }] })
        }
      >
        Agregar afirmación
      </AddButton>
    </div>
  )
}

export function OrderingEditor({ item, onChange, problems }: EditorProps<OrderingDraft>) {
  const update = (elements: OrderingDraft['elements']) => onChange({ ...item, elements, correct_order: elements.map((element) => element.id) })
  const move = (from: number, to: number) => {
    if (to < 0 || to >= item.elements.length) return
    const elements = [...item.elements]
    const [moved] = elements.splice(from, 1)
    elements.splice(to, 0, moved!)
    update(elements)
  }
  return (
    <div className="parts">
      <p className="parts-title">
        Pasos en el orden correcto <small>En la tablet aparecen mezclados.</small>
      </p>
      {item.elements.map((element, index) => (
        <div key={element.id} className="part-row">
          <span className="part-number">{index + 1}</span>
          <input
            className={`input ${problems(`elements.${index}.text`) ? 'invalid' : ''}`}
            value={element.text}
            onChange={(event) => update(item.elements.map((e, i) => (i === index ? { ...e, text: event.target.value } : e)))}
            placeholder={`Paso ${index + 1}`}
            maxLength={200}
          />
          <span className="part-moves">
            <button type="button" className="btn btn-ghost btn-icon" aria-label="Subir" disabled={index === 0} onClick={() => move(index, index - 1)}>
              <Icon name="chevron_left" size={16} className="up" />
            </button>
            <button type="button" className="btn btn-ghost btn-icon" aria-label="Bajar" disabled={index === item.elements.length - 1} onClick={() => move(index, index + 1)}>
              <Icon name="chevron_right" size={16} className="down" />
            </button>
          </span>
          <RemoveButton
            label={`Quitar el paso ${index + 1}`}
            disabled={item.elements.length <= ITEM_LIMITS.ordering.min}
            onClick={() => update(item.elements.filter((_e, i) => i !== index))}
          />
        </div>
      ))}
      <Problem text={problems('elements')} />
      <AddButton
        disabled={item.elements.length >= ITEM_LIMITS.ordering.max}
        onClick={() => update([...item.elements, { id: nextPartId('e', item.elements.map((e) => e.id)), text: '' }])}
      >
        Agregar paso
      </AddButton>
    </div>
  )
}

export function MatchingEditor({ item, onChange, problems }: EditorProps<MatchingDraft>) {
  const partnerOf = (leftId: string) => item.pairs.find((pair) => pair.left === leftId)?.right ?? ''
  const paired = new Set(item.pairs.map((pair) => pair.right))
  const extras = item.right.filter((entry) => !paired.has(entry.id))
  const setText = (side: 'left' | 'right', id: string, text: string) =>
    onChange({ ...item, [side]: item[side].map((entry) => (entry.id === id ? { ...entry, text } : entry)) })
  const addPair = () => {
    const left = nextPartId('l', item.left.map((e) => e.id))
    const right = nextPartId('r', item.right.map((e) => e.id))
    onChange({ ...item, left: [...item.left, { id: left, text: '' }], right: [...item.right, { id: right, text: '' }], pairs: [...item.pairs, { left, right }] })
  }
  const removePair = (leftId: string) => {
    const right = partnerOf(leftId)
    onChange({
      ...item,
      left: item.left.filter((entry) => entry.id !== leftId),
      right: item.right.filter((entry) => entry.id !== right),
      pairs: item.pairs.filter((pair) => pair.left !== leftId),
    })
  }
  return (
    <div className="parts">
      <p className="parts-title">
        Parejas <small>La columna derecha se mezcla en la tablet.</small>
      </p>
      {item.left.map((left, index) => {
        const rightId = partnerOf(left.id)
        const right = item.right.find((entry) => entry.id === rightId)
        return (
          <div key={left.id} className={`part-row pair-row ${problems(`pairs.${index}`) ? 'has-problem' : ''}`}>
            <span className="part-number">{index + 1}</span>
            <input className="input" value={left.text} onChange={(event) => setText('left', left.id, event.target.value)} placeholder="Izquierda" maxLength={200} />
            <Icon name="next" size={18} className="pair-arrow" />
            <input className="input" value={right?.text ?? ''} onChange={(event) => setText('right', rightId, event.target.value)} placeholder="Derecha" maxLength={200} />
            <RemoveButton label={`Quitar la pareja ${index + 1}`} disabled={item.left.length <= ITEM_LIMITS.matching.min} onClick={() => removePair(left.id)} />
          </div>
        )
      })}
      <Problem text={problems('pairs', true)} />
      <AddButton disabled={item.left.length >= ITEM_LIMITS.matching.max} onClick={addPair}>
        Agregar pareja
      </AddButton>
      <div className="extras">
        <p className="parts-title">
          Opciones sobrantes <small>Para que no se resuelva por descarte (hasta 2).</small>
        </p>
        {extras.map((entry) => (
          <div key={entry.id} className="part-row">
            <span className="part-number ghost">+</span>
            <input className="input" value={entry.text} onChange={(event) => setText('right', entry.id, event.target.value)} placeholder="Opción que no va con ninguna" maxLength={200} />
            <RemoveButton label="Quitar la opción sobrante" onClick={() => onChange({ ...item, right: item.right.filter((other) => other.id !== entry.id) })} />
          </div>
        ))}
        <Problem text={problems('right', true)} />
        {extras.length < ITEM_LIMITS.matching.extraRight && (
          <AddButton onClick={() => onChange({ ...item, right: [...item.right, { id: nextPartId('r', item.right.map((e) => e.id)), text: '' }] })}>
            Agregar opción sobrante
          </AddButton>
        )}
      </div>
    </div>
  )
}

export function ClassificationEditor({ item, onChange, problems }: EditorProps<ClassificationDraft>) {
  const limits = ITEM_LIMITS.classification
  const setGroup = (id: string, label: string) => onChange({ ...item, groups: item.groups.map((group) => (group.id === id ? { ...group, label } : group)) })
  const setElement = (id: string, change: Partial<ClassificationDraft['elements'][number]>) =>
    onChange({ ...item, elements: item.elements.map((element) => (element.id === id ? { ...element, ...change } : element)) })
  return (
    <div className="parts">
      <p className="parts-title">
        Canastas y tarjetas <small>Cada tarjeta va a una canasta. En la tablet se mezclan.</small>
      </p>
      <div className="basket-columns" style={{ gridTemplateColumns: `repeat(${item.groups.length}, minmax(0, 1fr))` }}>
        {item.groups.map((group, groupIndex) => (
          <div key={group.id} className="basket-column">
            <div className="basket-head">
              <input
                className={`input ${problems(`groups.${groupIndex}.label`) ? 'invalid' : ''}`}
                value={group.label}
                onChange={(event) => setGroup(group.id, event.target.value)}
                placeholder={`Canasta ${groupIndex + 1}`}
                maxLength={60}
              />
              <RemoveButton
                label={`Quitar la canasta ${groupIndex + 1}`}
                disabled={item.groups.length <= limits.minGroups}
                onClick={() =>
                  onChange({
                    ...item,
                    groups: item.groups.filter((g) => g.id !== group.id),
                    elements: item.elements.filter((element) => element.group !== group.id),
                  })
                }
              />
            </div>
            {item.elements
              .filter((element) => element.group === group.id)
              .map((element) => (
                <div key={element.id} className="basket-card">
                  <input
                    className={`input input-small ${problems(`elements.${item.elements.indexOf(element)}.text`) ? 'invalid' : ''}`}
                    value={element.text}
                    onChange={(event) => setElement(element.id, { text: event.target.value })}
                    placeholder="Tarjeta"
                    maxLength={200}
                  />
                  {item.groups.length > 1 && (
                    <select className="move-select" value={element.group} onChange={(event) => setElement(element.id, { group: event.target.value })} aria-label="Mover a otra canasta">
                      {item.groups.map((target, index) => (
                        <option key={target.id} value={target.id}>
                          → {target.label || `Canasta ${index + 1}`}
                        </option>
                      ))}
                    </select>
                  )}
                  <RemoveButton label="Quitar la tarjeta" onClick={() => onChange({ ...item, elements: item.elements.filter((other) => other.id !== element.id) })} />
                </div>
              ))}
            <button
              type="button"
              className="link-button"
              disabled={item.elements.length >= limits.max}
              onClick={() => onChange({ ...item, elements: [...item.elements, { id: nextPartId('x', item.elements.map((e) => e.id)), text: '', group: group.id }] })}
            >
              + Tarjeta
            </button>
          </div>
        ))}
      </div>
      <Problem text={problems('groups') ?? problems('elements')} />
      <AddButton
        disabled={item.groups.length >= limits.maxGroups}
        onClick={() => onChange({ ...item, groups: [...item.groups, { id: nextPartId('g', item.groups.map((g) => g.id)), label: '' }] })}
      >
        Agregar canasta
      </AddButton>
    </div>
  )
}

export function FillBlankEditor({ item, onChange, problems }: EditorProps<FillBlankDraft>) {
  const [written, setWritten] = useState(() => blanksToBrackets(item.text, item.blanks))
  const bankOn = item.blanks.some((blank) => (blank.options ?? []).length > 0)
  const distractors = (item.blanks[0]?.options ?? []).filter((word) => !item.blanks.some((blank) => blank.accepted[0] === word))
  useEffect(() => {
    // Si la pregunta cambia desde afuera (otra selección), se vuelve a escribir con corchetes.
    setWritten(blanksToBrackets(item.text, item.blanks))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id])
  const withBank = (blanks: FillBlankDraft['blanks'], on: boolean, extra: string[]) =>
    blanks.map((blank, index) => {
      const { options: _old, ...rest } = blank
      if (!on) return rest
      const main = blank.accepted[0] ?? ''
      return { ...rest, options: index === 0 ? [main, ...extra] : [main] }
    })
  const write = (text: string) => {
    setWritten(text)
    const parsed = bracketsToBlanks(text, item.blanks)
    onChange({ ...item, text: parsed.text, blanks: withBank(parsed.blanks, bankOn, distractors) })
  }
  return (
    <div className="parts">
      <p className="parts-title">
        Texto para completar <small>Pon entre [corchetes] lo que el estudiante debe escribir.</small>
      </p>
      <GrowingText
        className={problems('text') ? 'invalid' : ''}
        value={written}
        onChange={(event) => write(event.target.value)}
        placeholder="El Perú tiene [tres] regiones naturales: costa, sierra y [selva]."
        maxLength={600}
      />
      <Problem text={problems('text')} />
      {item.blanks.length > 0 && (
        <div className="blank-list">
          {item.blanks.map((blank, index) => (
            <div key={blank.id} className="blank-row">
              <span className="blank-chip">{blank.accepted[0] || '…'}</span>
              <input
                className="input input-small"
                value={blank.accepted.slice(1).join(', ')}
                onChange={(event) => {
                  const others = event.target.value.split(',').map((word) => word.trimStart())
                  const blanks = item.blanks.map((b, i) => (i === index ? { ...b, accepted: [b.accepted[0] ?? '', ...others] } : b))
                  onChange({ ...item, blanks: withBank(blanks, bankOn, distractors) })
                }}
                placeholder="Otras respuestas válidas, separadas por comas (opcional)"
              />
              <Problem text={problems(`blanks.${index}`, true)} />
            </div>
          ))}
          <label className="switch-row">
            <input type="checkbox" checked={bankOn} onChange={(event) => onChange({ ...item, blanks: withBank(item.blanks, event.target.checked, distractors) })} />
            <span>
              <strong>Banco de palabras</strong>
              <small>El estudiante elige de una lista en vez de escribir.</small>
            </span>
          </label>
          {bankOn && (
            <input
              className="input input-small"
              value={distractors.join(', ')}
              onChange={(event) =>
                onChange({
                  ...item,
                  blanks: withBank(
                    item.blanks,
                    true,
                    event.target.value.split(',').map((word) => word.trimStart()),
                  ),
                })
              }
              placeholder="Palabras de más para despistar, separadas por comas"
            />
          )}
        </div>
      )}
    </div>
  )
}

const UNITS = ['', 'S/', 'kg', 'g', 'L', 'mL', 'm', 'cm', 'km', 'h', 'min', '%', '°C', 'm²']

export function NumericEditor({ item, onChange, problems }: EditorProps<NumericDraft>) {
  const [text, setText] = useState(() => (typeof item.answer === 'number' ? spokenNumber(item.answer) : ''))
  useEffect(() => {
    setText(typeof item.answer === 'number' ? spokenNumber(item.answer) : '')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item.id])
  const formats = item.accepted_formats ?? ['decimal']
  const toggle = (format: 'decimal' | 'fraction') => {
    const next = formats.includes(format) ? formats.filter((f) => f !== format) : [...formats, format]
    if (next.length > 0) onChange({ ...item, accepted_formats: next })
  }
  return (
    <div className="parts">
      <p className="parts-title">Respuesta correcta</p>
      <div className="numeric-row">
        <input
          className={`input numeric-input ${problems('answer') ? 'invalid' : ''}`}
          inputMode="decimal"
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            const parsed = parseNumber(event.target.value)
            onChange({ ...item, answer: parsed.ok ? parsed.value.value : (null as unknown as number) })
          }}
          placeholder="Ej.: 1 440 o 3/4"
          aria-label="Respuesta correcta"
        />
        <select className="input unit-select" value={item.unit ?? ''} onChange={(event) => onChange({ ...item, unit: event.target.value })} aria-label="Unidad">
          {UNITS.map((unit) => (
            <option key={unit} value={unit}>
              {unit === '' ? 'Sin unidad' : unit}
            </option>
          ))}
        </select>
      </div>
      <Problem text={problems('answer')} />
      <div className="chips">
        <button type="button" className="chip" aria-pressed={formats.includes('decimal')} onClick={() => toggle('decimal')}>
          Acepta enteros y decimales (0,75)
        </button>
        <button type="button" className="chip" aria-pressed={formats.includes('fraction')} onClick={() => toggle('fraction')}>
          Acepta fracciones (3/4)
        </button>
      </div>
      <label className="tolerance">
        <span>Margen de error</span>
        <input
          className="input input-small"
          type="number"
          min={0}
          step="any"
          value={item.tolerance ?? 0}
          onChange={(event) => onChange({ ...item, tolerance: Math.max(0, Number(event.target.value) || 0) })}
        />
        <small>0 = la respuesta exacta.</small>
      </label>
    </div>
  )
}

/** Lo que dice el guía al acertar y al equivocarse, y la pista (RF-39 y RF-26). */
export function GuideFeedback({ item, onChange, problems, chapter }: EditorProps<QuestionDraft> & { chapter: Chapter }) {
  const guide = CHAPTERS_INFO[chapter].guide
  const set = (key: 'correct' | 'incorrect', text: string) => onChange({ ...item, feedback: { ...item.feedback, [key]: text } })
  return (
    <div className="guide-feedback">
      <p className="parts-title">Lo que dice {guide}</p>
      <div className="feedback-row right">
        <Character pose={guidePose(chapter, 'happy')} size={52} />
        <div className="field">
          <label className="field-label">Si acierta</label>
          <GrowingText
            className={problems('feedback.correct') ? 'invalid' : ''}
            value={item.feedback.correct}
            onChange={(event) => set('correct', event.target.value)}
            placeholder="¡Bien! Explica por qué es correcta."
            maxLength={300}
          />
          <Problem text={problems('feedback.correct')} />
        </div>
      </div>
      <div className="feedback-row wrong">
        <Character pose={guidePose(chapter, 'oops')} size={52} />
        <div className="field">
          <label className="field-label">Si se equivoca</label>
          <GrowingText
            className={problems('feedback.incorrect') ? 'invalid' : ''}
            value={item.feedback.incorrect}
            onChange={(event) => set('incorrect', event.target.value)}
            placeholder="Una ayuda para pensarlo otra vez, sin dar la respuesta."
            maxLength={300}
          />
          <Problem text={problems('feedback.incorrect')} />
        </div>
      </div>
      <div className="feedback-row hint">
        <span className="hint-disc">
          <Icon name="hint" size={24} />
        </span>
        <div className="field">
          <label className="field-label">
            Pista <small>opcional</small>
          </label>
          <input className="input" value={item.hint ?? ''} onChange={(event) => onChange({ ...item, hint: event.target.value })} placeholder="Orienta sin decir la respuesta" maxLength={300} />
        </div>
      </div>
    </div>
  )
}

/** El editor que corresponde al tipo de la pregunta. */
export function SpecificEditor({ item, onChange, problems }: EditorProps<QuestionDraft>) {
  switch (item.type) {
    case 'multiple_choice':
    case 'multi_select':
      return <ChoiceEditor item={item} onChange={onChange} problems={problems} />
    case 'true_false':
      return <TrueFalseEditor item={item} onChange={onChange} problems={problems} />
    case 'ordering':
      return <OrderingEditor item={item} onChange={onChange} problems={problems} />
    case 'matching':
      return <MatchingEditor item={item} onChange={onChange} problems={problems} />
    case 'classification':
      return <ClassificationEditor item={item} onChange={onChange} problems={problems} />
    case 'fill_blank':
      return <FillBlankEditor item={item} onChange={onChange} problems={problems} />
    case 'numeric':
      return <NumericEditor item={item} onChange={onChange} problems={problems} />
  }
}
