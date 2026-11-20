import { checkChallenge, type ChallengeContent, type ItemDraft, type ItemType, type QuestionDraft } from '@edukids/shared'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import {
  addItem,
  addReadingQuestion,
  canAddItem,
  clampSelection,
  duplicateItem,
  moveItem,
  removeItem,
  removeReadingQuestion,
  replaceSelected,
  selectedQuestion,
  type Selection,
} from '../../application/challenge-editing.ts'
import { ApiError, type ChallengeView } from '../../application/ports.ts'
import { Character, Icon } from '../components/art.tsx'
import { Modal, useToast } from '../components/overlays.tsx'
import { GrowingText } from '../components/forms.tsx'
import { PublishDialog } from '../editor/PublishDialog.tsx'
import { GuideFeedback, problemsOf, SpecificEditor } from '../editor/QuestionEditors.tsx'
import { QuestionList, TypePicker } from '../editor/QuestionList.tsx'
import { ReadingEditor } from '../editor/ReadingEditor.tsx'
import { SettingsPanel } from '../editor/SettingsPanel.tsx'
import { AREAS_INFO, ITEM_TYPES_INFO, MECHANICS_INFO, plural } from '../labels.ts'
import { LivePreview } from '../preview/QuestionCard.tsx'
import { useSession } from '../session.tsx'
import { Status } from './ChallengesPage.tsx'

type SaveState = 'saved' | 'pending' | 'saving' | 'error'
type Pane = 'list' | 'edit' | 'preview'

/** El editor del reto: lista de preguntas, la pregunta elegida y su vista previa, con guardado automático. */
export function EditorPage() {
  const { id = '' } = useParams()
  const { api, expire } = useSession()
  const toast = useToast()
  const navigate = useNavigate()
  const [view, setView] = useState<ChallengeView | null>(null)
  const [content, setContent] = useState<ChallengeContent | null>(null)
  const [selection, setSelection] = useState<Selection>({ item: 0, question: null })
  const [saveState, setSaveState] = useState<SaveState>('saved')
  const [settings, setSettings] = useState(false)
  const [publishing, setPublishing] = useState(false)
  const [removing, setRemoving] = useState<number | null>(null)
  const [pickingReading, setPickingReading] = useState(false)
  const [pane, setPane] = useState<Pane>('edit')
  const [failed, setFailed] = useState('')
  const latest = useRef<ChallengeContent | null>(null)
  const timer = useRef<number | undefined>(undefined)
  const inFlight = useRef<Promise<void> | null>(null)

  const handle = useCallback(
    (error: unknown) => {
      if (error instanceof ApiError && error.status === 401) return expire()
      toast(error instanceof Error ? error.message : 'Algo salió mal.', 'error')
    },
    [expire, toast],
  )

  useEffect(() => {
    api
      .getChallenge(id)
      .then((loaded) => {
        setView(loaded)
        setContent(loaded.content)
        latest.current = loaded.content
        if (loaded.content.items.length === 0) setSettings(true)
      })
      .catch((error: unknown) => {
        if (error instanceof ApiError && error.status === 401) return expire()
        setFailed(error instanceof Error ? error.message : 'No pudimos abrir el reto.')
      })
  }, [api, id, expire])

  /** Guarda ya lo último que se escribió (y espera a que termine). */
  const saveNow = useCallback(async (): Promise<void> => {
    window.clearTimeout(timer.current)
    if (inFlight.current) await inFlight.current
    const pending = latest.current
    if (!pending) return
    setSaveState('saving')
    const run = api
      .saveChallenge(id, pending)
      .then((saved) => {
        setView(saved)
        setSaveState(latest.current === pending ? 'saved' : 'pending')
      })
      .catch((error: unknown) => {
        setSaveState('error')
        handle(error)
        throw error
      })
      .finally(() => {
        inFlight.current = null
      })
    inFlight.current = run
    await run
  }, [api, id, handle])

  const change = useCallback(
    (next: ChallengeContent) => {
      setContent(next)
      latest.current = next
      setSaveState('pending')
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void saveNow().catch(() => undefined), 900)
    },
    [saveNow],
  )

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (saveState === 'pending' || saveState === 'saving' || saveState === 'error') event.preventDefault()
    }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [saveState])

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const problems = useMemo(() => (content ? checkChallenge(content) : []), [content])

  if (failed) {
    return (
      <main className="page">
        <div className="empty card">
          <Character pose="quwi-ups" size={120} />
          <h2>{failed}</h2>
          <Link to="/" className="btn btn-primary">
            Volver a mis retos
          </Link>
        </div>
      </main>
    )
  }
  if (!view || !content) {
    return (
      <div className="loading-screen">
        <div className="knot-spinner" />
        Abriendo el reto…
      </div>
    )
  }

  const current = selectedQuestion(content, selection)
  const parent = content.items[selection.item]
  const own = problems.filter((problem) => problem.item === selection.item && problem.question === selection.question)
  const lookup = problemsOf(own)
  const shown = new Set(['prompt', 'feedback.correct', 'feedback.incorrect', 'correct', 'options', 'statements', 'elements', 'pairs', 'right', 'groups', 'text', 'answer', 'tolerance', 'stimulus', 'items'])
  const loose = own.filter((problem) => !shown.has(problem.field.split('.')[0] ?? '') && !/^(options|statements|elements|pairs|right|groups|blanks)\./.test(problem.field))
  const numberOf = (selected: Selection) => {
    let number = 0
    for (const [index, item] of content.items.entries()) {
      if (item.type === 'reading_unit') {
        for (const [q] of item.items.entries()) {
          number += 1
          if (index === selected.item && q === selected.question) return number
        }
      } else {
        number += 1
        if (index === selected.item) return number
      }
    }
    return number
  }
  const total = content.items.reduce((sum, item) => sum + (item.type === 'reading_unit' ? item.items.length : 1), 0)

  const select = (next: Selection) => {
    setSelection(next)
    setPane('edit')
  }

  const add = (type: ItemType) => {
    const next = addItem(content, type, selection.item + 1)
    change(next)
    select({ item: Math.min(selection.item + 1, next.items.length - 1), question: null })
  }

  const goToFirstProblem = () => {
    const first = problems.find((problem) => problem.item !== null)
    if (first?.item !== null && first?.item !== undefined) select({ item: first.item, question: first.question })
    else setSettings(true)
    toast(problems[0]?.message ?? 'Revisa el reto.', 'error')
  }

  const publishable = problems.length === 0
  const publishLabel = view.status === 'published' && !view.hasChanges ? 'Publicado' : view.status === 'published' ? 'Publicar cambios' : 'Publicar'

  return (
    <main className={`editor area-${content.area}`} data-pane={pane}>
      <header className="editor-bar">
        <Link to="/" className="btn btn-ghost btn-icon" aria-label="Volver a mis retos" onClick={() => void saveNow().catch(() => undefined)}>
          <Icon name="chevron_left" />
        </Link>
        <div className="editor-title">
          <input
            className="title-inline"
            value={content.title}
            onChange={(event) => change({ ...content, title: event.target.value })}
            placeholder="Nombre del reto"
            maxLength={60}
            aria-label="Nombre del reto"
          />
          <div className="editor-meta">
            <button type="button" className={`meta-chip area-chip-solid`} onClick={() => setSettings(!settings)}>
              <Icon name={AREAS_INFO[content.area].icon} size={15} /> {AREAS_INFO[content.area].label}
            </button>
            <button type="button" className="meta-chip" onClick={() => setSettings(!settings)}>
              <Icon name={MECHANICS_INFO[content.mechanic].icon} size={15} /> {MECHANICS_INFO[content.mechanic].label}
            </button>
            <button type="button" className={`meta-chip ${settings ? 'open' : ''}`} onClick={() => setSettings(!settings)} aria-expanded={settings}>
              <Icon name="settings" size={15} /> Ajustes
            </button>
            <Status challenge={{ ...view, ready: publishable, problemCount: problems.length, hasChanges: view.status === 'published' && (view.hasChanges || saveState !== 'saved') }} />
          </div>
        </div>
        <span className={`save-state ${saveState}`} role="status">
          {saveState === 'saved' && (
            <>
              <Icon name="check" size={15} /> Guardado
            </>
          )}
          {(saveState === 'pending' || saveState === 'saving') && 'Guardando…'}
          {saveState === 'error' && (
            <button type="button" className="link-button" onClick={() => void saveNow().catch(() => undefined)}>
              Sin guardar · reintentar
            </button>
          )}
        </span>
        <button
          type="button"
          className="btn"
          onClick={async () => {
            await saveNow().catch(() => undefined)
            navigate(`/retos/${id}/probar`)
          }}
        >
          <Icon name="play" /> Probar
        </button>
        <button
          type="button"
          className={`btn ${publishable ? 'btn-primary' : ''}`}
          disabled={view.status === 'published' && !view.hasChanges && saveState === 'saved'}
          onClick={() => (publishable ? setPublishing(true) : goToFirstProblem())}
        >
          <Icon name={publishable ? 'packages' : 'hint'} /> {publishLabel}
          {!publishable && <span className="count">{problems.length}</span>}
        </button>
      </header>

      {settings && (
        <section className="settings-drawer">
          <SettingsPanel content={content} onChange={change} problems={problems} />
          <button type="button" className="btn btn-small" onClick={() => setSettings(false)}>
            Listo
          </button>
        </section>
      )}

      <nav className="editor-tabs" aria-label="Partes del editor">
        {(
          [
            ['list', `Preguntas (${total})`],
            ['edit', 'Editar'],
            ['preview', 'Vista previa'],
          ] as const
        ).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={pane === key} onClick={() => setPane(key)}>
            {label}
          </button>
        ))}
      </nav>

      <div className="editor-grid">
        <aside className="editor-list">
          <QuestionList
            content={content}
            problems={problems}
            selection={selection}
            onSelect={select}
            onAdd={add}
            canAdd={canAddItem(content)}
            onMove={(from, to) => {
              change(moveItem(content, from, to))
              if (selection.item === from) setSelection({ item: to, question: null })
            }}
            onDuplicate={(index) => {
              change(duplicateItem(content, index))
              select({ item: index + 1, question: null })
            }}
            onRemove={(index) => setRemoving(index)}
          />
        </aside>

        <section className="editor-main">
          {!current || !parent ? (
            <div className="empty card">
              <Character pose="quwi-asombro" size={120} />
              <h3>Agrega la primera pregunta</h3>
              <p className="soft">Elige el tipo de pregunta en la lista de la izquierda.</p>
            </div>
          ) : (
            <article className="question-editor card" key={`${selection.item}-${selection.question}-${current.id}`}>
              <header className="question-editor-head">
                {selection.question !== null && (
                  <button type="button" className="btn btn-ghost btn-small" onClick={() => select({ item: selection.item, question: null })}>
                    <Icon name="chevron_left" size={16} /> Lectura
                  </button>
                )}
                <span className="type-badge">
                  <span className="type-glyph">{ITEM_TYPES_INFO[current.type].glyph}</span> {ITEM_TYPES_INFO[current.type].label}
                </span>
                <span className="muted">{current.type === 'reading_unit' ? plural(current.items.length, 'pregunta', 'preguntas') : `Pregunta ${numberOf(selection)} de ${total}`}</span>
                {selection.question !== null && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-small push-right"
                    onClick={() => {
                      const next = removeReadingQuestion(content, selection.item, selection.question!)
                      change(next)
                      setSelection(clampSelection(next, { item: selection.item, question: null }))
                    }}
                  >
                    <Icon name="erase" size={16} /> Quitar
                  </button>
                )}
              </header>
              {loose.map((problem) => (
                <p key={problem.field + problem.message} className="problem">
                  {problem.message}
                </p>
              ))}
              <div className="field">
                <label className="field-label" htmlFor="prompt">
                  {current.type === 'reading_unit' ? 'Indicación' : 'Pregunta'}
                </label>
                <GrowingText
                  id="prompt"
                  className={`prompt-input ${lookup('prompt') ? 'invalid' : ''}`}
                  value={current.prompt}
                  onChange={(event) => change(replaceSelected(content, selection, { ...current, prompt: event.target.value } as ItemDraft))}
                  placeholder={current.type === 'reading_unit' ? 'Lee el texto y responde.' : 'Escribe la pregunta como se la harías a tus estudiantes.'}
                  maxLength={600}
                />
                {lookup('prompt') && <p className="problem">{lookup('prompt')}</p>}
              </div>
              {current.type === 'reading_unit' ? (
                <>
                  <ReadingEditor
                    item={current}
                    onChange={(item) => change(replaceSelected(content, selection, item))}
                    problems={lookup}
                    onOpenQuestion={(question) => select({ item: selection.item, question })}
                    onAddQuestion={() => setPickingReading(true)}
                  />
                  {pickingReading && (
                    <div className="add-anchor inline">
                      <TypePicker
                        allowReading={false}
                        onClose={() => setPickingReading(false)}
                        onPick={(type) => {
                          setPickingReading(false)
                          const next = addReadingQuestion(content, selection.item, type as Exclude<ItemType, 'reading_unit'>)
                          change(next)
                          const unit = next.items[selection.item]
                          if (unit?.type === 'reading_unit') select({ item: selection.item, question: unit.items.length - 1 })
                        }}
                      />
                    </div>
                  )}
                </>
              ) : (
                <>
                  <SpecificEditor
                    item={current}
                    onChange={(item) => change(replaceSelected(content, selection, item))}
                    problems={lookup}
                  />
                  <GuideFeedback
                    item={current}
                    onChange={(item) => change(replaceSelected(content, selection, item as QuestionDraft))}
                    problems={lookup}
                    chapter={content.chapter}
                  />
                </>
              )}
            </article>
          )}
        </section>

        <aside className="editor-preview">
          <LivePreview draft={current} chapter={content.chapter} mechanic={content.mechanic} />
        </aside>
      </div>

      {removing !== null && (
        <Modal title="¿Quitar esta pregunta?" onClose={() => setRemoving(null)} labelledBy="remove-question">
          <p className="soft">«{content.items[removing]?.prompt || 'Pregunta sin escribir'}» se quitará del reto.</p>
          <div className="modal-actions">
            <button type="button" className="btn" onClick={() => setRemoving(null)}>
              Cancelar
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => {
                const next = removeItem(content, removing)
                change(next)
                setSelection(clampSelection(next, { item: removing, question: null }))
                setRemoving(null)
              }}
            >
              Quitar
            </button>
          </div>
        </Modal>
      )}

      {publishing && (
        <PublishDialog
          view={view}
          content={content}
          beforePublish={saveNow}
          onPublished={(publication) => setView(publication.challenge)}
          onClose={() => setPublishing(false)}
        />
      )}
    </main>
  )
}
