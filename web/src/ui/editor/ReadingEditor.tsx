import { ITEM_LIMITS, type ReadingUnitDraft, type TableStimulus } from '@edukids/shared'
import { Icon } from '../components/art.tsx'
import { GrowingText } from '../components/forms.tsx'
import { ITEM_TYPES_INFO } from '../labels.ts'
import type { Problems } from './QuestionEditors.tsx'

/**
 * La lectura (unidad de lectura, RF-28): un texto o una tabla que el estudiante tiene a la vista
 * mientras responde sus preguntas. Las preguntas se editan una por una desde la lista de la izquierda.
 */
export function ReadingEditor({
  item,
  onChange,
  problems,
  onOpenQuestion,
  onAddQuestion,
}: {
  item: ReadingUnitDraft
  onChange: (item: ReadingUnitDraft) => void
  problems: Problems
  onOpenQuestion: (index: number) => void
  onAddQuestion: () => void
}) {
  const stimulus = item.stimulus
  const setTable = (content: TableStimulus['content']) => onChange({ ...item, stimulus: { ...(stimulus as TableStimulus), content } })
  return (
    <div className="parts reading-editor">
      <div className="segmented" role="radiogroup" aria-label="Tipo de lectura">
        <button
          type="button"
          role="radio"
          aria-checked={stimulus.type === 'text'}
          onClick={() => stimulus.type !== 'text' && onChange({ ...item, stimulus: { type: 'text', title: stimulus.title, content: [''] } })}
        >
          Texto
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={stimulus.type === 'table'}
          onClick={() =>
            stimulus.type !== 'table' &&
            onChange({
              ...item,
              stimulus: { type: 'table', title: stimulus.title, content: { columns: ['', ''], rows: [['', ''], ['', '']] } },
            })
          }
        >
          Tabla
        </button>
      </div>
      <input
        className="input"
        value={stimulus.title}
        onChange={(event) => onChange({ ...item, stimulus: { ...stimulus, title: event.target.value } })}
        placeholder={stimulus.type === 'text' ? 'Título de la lectura (opcional)' : 'Título de la tabla (opcional)'}
        maxLength={120}
      />
      {stimulus.type === 'text' ? (
        <>
          <GrowingText
            className={`reading-text ${problems('stimulus') ? 'invalid' : ''}`}
            value={stimulus.content.join('\n\n')}
            onChange={(event) => onChange({ ...item, stimulus: { ...stimulus, content: event.target.value.split(/\n\s*\n/) } })}
            placeholder="Escribe o pega el texto. Deja una línea en blanco entre párrafos."
            maxLength={4000}
          />
          <p className="field-hint">{stimulus.content.join(' ').trim().split(/\s+/).filter(Boolean).length} palabras</p>
        </>
      ) : (
        <div className="table-editor">
          <table>
            <thead>
              <tr>
                {stimulus.content.columns.map((column, index) => (
                  <th key={index}>
                    <input
                      className="input input-small"
                      value={column}
                      placeholder={`Columna ${index + 1}`}
                      onChange={(event) =>
                        setTable({ ...stimulus.content, columns: stimulus.content.columns.map((c, i) => (i === index ? event.target.value : c)) })
                      }
                    />
                  </th>
                ))}
                <th className="table-tools">
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    aria-label="Agregar columna"
                    disabled={stimulus.content.columns.length >= 6}
                    onClick={() => setTable({ columns: [...stimulus.content.columns, ''], rows: stimulus.content.rows.map((row) => [...row, '']) })}
                  >
                    <Icon name="plus" size={16} />
                  </button>
                </th>
              </tr>
            </thead>
            <tbody>
              {stimulus.content.rows.map((row, rowIndex) => (
                <tr key={rowIndex}>
                  {row.map((cell, cellIndex) => (
                    <td key={cellIndex}>
                      <input
                        className="input input-small"
                        value={cell}
                        onChange={(event) =>
                          setTable({
                            ...stimulus.content,
                            rows: stimulus.content.rows.map((r, i) => (i === rowIndex ? r.map((c, j) => (j === cellIndex ? event.target.value : c)) : r)),
                          })
                        }
                      />
                    </td>
                  ))}
                  <td className="table-tools">
                    <button
                      type="button"
                      className="btn btn-ghost btn-icon"
                      aria-label="Quitar fila"
                      disabled={stimulus.content.rows.length <= 1}
                      onClick={() => setTable({ ...stimulus.content, rows: stimulus.content.rows.filter((_r, i) => i !== rowIndex) })}
                    >
                      <Icon name="cross" size={14} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <div className="table-actions">
            <button
              type="button"
              className="btn btn-small"
              disabled={stimulus.content.rows.length >= 15}
              onClick={() => setTable({ ...stimulus.content, rows: [...stimulus.content.rows, stimulus.content.columns.map(() => '')] })}
            >
              <Icon name="plus" size={16} /> Fila
            </button>
            {stimulus.content.columns.length > 2 && (
              <button
                type="button"
                className="btn btn-small btn-ghost"
                onClick={() =>
                  setTable({ columns: stimulus.content.columns.slice(0, -1), rows: stimulus.content.rows.map((row) => row.slice(0, -1)) })
                }
              >
                Quitar la última columna
              </button>
            )}
          </div>
        </div>
      )}
      {problems('stimulus') && <p className="problem">{problems('stimulus')}</p>}

      <div className="reading-questions">
        <p className="parts-title">
          Preguntas sobre la lectura <small>Se responden una por una con la lectura a la vista.</small>
        </p>
        {item.items.map((question, index) => (
          <button key={question.id} type="button" className="reading-question" onClick={() => onOpenQuestion(index)}>
            <span className="part-number">{index + 1}</span>
            <span className="reading-question-text">
              <strong>{question.prompt || 'Pregunta sin escribir'}</strong>
              <small>{ITEM_TYPES_INFO[question.type].label}</small>
            </span>
            <Icon name="edit" size={16} />
          </button>
        ))}
        {problems('items') && <p className="problem">{problems('items')}</p>}
        <button type="button" className="btn btn-small part-add" onClick={onAddQuestion} disabled={item.items.length >= ITEM_LIMITS.reading_unit.max}>
          <Icon name="plus" size={16} /> Pregunta sobre la lectura
        </button>
      </div>
    </div>
  )
}
