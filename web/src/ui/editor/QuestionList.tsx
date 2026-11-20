import { ITEM_TYPES, type ChallengeContent, type ChallengeProblem, type ItemType } from '@edukids/shared'
import { useEffect, useRef, useState } from 'react'
import type { Selection } from '../../application/challenge-editing.ts'
import { Icon } from '../components/art.tsx'
import { ITEM_TYPES_INFO } from '../labels.ts'

/** Elegir el tipo de una pregunta nueva: nombre y para qué sirve cada uno. */
export function TypePicker({ onPick, onClose, allowReading = true }: { onPick: (type: ItemType) => void; onClose: () => void; allowReading?: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    root.current?.querySelector('button')?.focus()
    const outside = (event: MouseEvent) => !root.current?.contains(event.target as Node) && onClose()
    const key = (event: KeyboardEvent) => event.key === 'Escape' && onClose()
    document.addEventListener('mousedown', outside)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('keydown', key)
    }
  }, [onClose])
  return (
    <div className="type-picker" ref={root} role="menu">
      <p className="type-picker-title">¿Qué tipo de pregunta?</p>
      <div className="type-grid">
        {ITEM_TYPES.filter((type) => allowReading || type !== 'reading_unit').map((type) => (
          <button key={type} type="button" role="menuitem" className={`type-option type-${type}`} onClick={() => onPick(type)}>
            <span className="type-glyph">{ITEM_TYPES_INFO[type].glyph}</span>
            <span>
              <strong>{ITEM_TYPES_INFO[type].label}</strong>
              <small>{ITEM_TYPES_INFO[type].description}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}

type ListProps = {
  content: ChallengeContent
  problems: readonly ChallengeProblem[]
  selection: Selection
  onSelect: (selection: Selection) => void
  onAdd: (type: ItemType) => void
  onMove: (from: number, to: number) => void
  onDuplicate: (index: number) => void
  onRemove: (index: number) => void
  canAdd: boolean
}

/** Las preguntas del reto como nudos de una cuerda: se eligen, se ordenan, se copian y se quitan. */
export function QuestionList({ content, problems, selection, onSelect, onAdd, onMove, onDuplicate, onRemove, canAdd }: ListProps) {
  const [picking, setPicking] = useState(false)
  const count = (item: number, question: number | null) =>
    problems.filter((problem) => problem.item === item && (question === null || problem.question === question)).length
  let number = 0
  return (
    <nav className="question-list" aria-label="Preguntas del reto">
      <ol>
        {content.items.map((item, index) => {
          const own = count(index, null)
          const selected = selection.item === index && selection.question === null
          number += item.type === 'reading_unit' ? 0 : 1
          return (
            <li key={item.id} className={`question-entry ${selected ? 'selected' : ''}`}>
              <div className="entry-row">
                <button type="button" className="entry-main" onClick={() => onSelect({ item: index, question: null })} aria-current={selected}>
                  <span className={`entry-knot ${own > 0 ? 'warn' : ''}`}>{item.type === 'reading_unit' ? '¶' : number}</span>
                  <span className="entry-text">
                    <strong>{item.type === 'reading_unit' ? item.stimulus.title || 'Lectura' : item.prompt || 'Pregunta sin escribir'}</strong>
                    <small>
                      {ITEM_TYPES_INFO[item.type].label}
                      {own > 0 && <span className="entry-warn"> · {own} por revisar</span>}
                    </small>
                  </span>
                </button>
                <span className="entry-tools">
                  <button type="button" aria-label="Subir" disabled={index === 0} onClick={() => onMove(index, index - 1)}>
                    <Icon name="chevron_left" size={14} className="up" />
                  </button>
                  <button type="button" aria-label="Bajar" disabled={index === content.items.length - 1} onClick={() => onMove(index, index + 1)}>
                    <Icon name="chevron_right" size={14} className="down" />
                  </button>
                  <button type="button" aria-label="Duplicar" disabled={!canAdd} onClick={() => onDuplicate(index)}>
                    <Icon name="plus" size={14} />
                  </button>
                  <button type="button" aria-label="Quitar" onClick={() => onRemove(index)}>
                    <Icon name="erase" size={14} />
                  </button>
                </span>
              </div>
              {item.type === 'reading_unit' && (
                <ol className="sub-questions">
                  {item.items.map((question, questionIndex) => {
                    number += 1
                    const active = selection.item === index && selection.question === questionIndex
                    const warn = problems.some((problem) => problem.item === index && problem.question === questionIndex)
                    return (
                      <li key={question.id}>
                        <button type="button" className={`entry-main sub ${active ? 'selected' : ''}`} onClick={() => onSelect({ item: index, question: questionIndex })} aria-current={active}>
                          <span className={`entry-knot small ${warn ? 'warn' : ''}`}>{number}</span>
                          <span className="entry-text">
                            <strong>{question.prompt || 'Pregunta sin escribir'}</strong>
                            <small>{ITEM_TYPES_INFO[question.type].label}</small>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ol>
              )}
            </li>
          )
        })}
      </ol>
      <div className="add-anchor">
        <button type="button" className="btn btn-block add-question" onClick={() => setPicking(true)} disabled={!canAdd}>
          <Icon name="plus" /> Agregar pregunta
        </button>
        {picking && (
          <TypePicker
            onClose={() => setPicking(false)}
            onPick={(type) => {
              setPicking(false)
              onAdd(type)
            }}
          />
        )}
      </div>
      {!canAdd && <p className="field-hint">Un reto tiene como máximo 20 preguntas.</p>}
    </nav>
  )
}
