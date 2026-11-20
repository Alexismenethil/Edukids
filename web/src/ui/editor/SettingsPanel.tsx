import { AREAS, CHAPTERS, COMPETENCIES, DEFAULT_INTRO, MECHANICS, type ChallengeContent, type ChallengeProblem } from '@edukids/shared'
import { Character, Icon } from '../components/art.tsx'
import { AREAS_INFO, CHAPTERS_INFO, COMPETENCY_LABELS, MECHANICS_INFO } from '../labels.ts'
import { guidePose } from '../preview/QuestionCard.tsx'

/** Cómo es el reto: área, forma de juego, capítulo, competencias y el saludo del guía. */
export function SettingsPanel({
  content,
  onChange,
  problems,
}: {
  content: ChallengeContent
  onChange: (content: ChallengeContent) => void
  problems: readonly ChallengeProblem[]
}) {
  const general = (field: string) => problems.find((problem) => problem.item === null && problem.field === field)?.message
  const intro = content.guideIntro.length > 0 ? content.guideIntro : ['', '']
  return (
    <div className="settings-panel">
      <div className="settings-group">
        <span className="settings-label">Área</span>
        <div className="chips">
          {AREAS.map((area) => (
            <button
              key={area}
              type="button"
              className={`chip area-chip area-${area}`}
              aria-pressed={content.area === area}
              onClick={() => onChange({ ...content, area, competencies: content.competencies.filter((code) => COMPETENCIES[area].includes(code)) })}
            >
              <Icon name={AREAS_INFO[area].icon} size={16} /> {AREAS_INFO[area].label}
            </button>
          ))}
        </div>
      </div>
      <div className="settings-group">
        <span className="settings-label">Cómo se juega</span>
        <div className="mechanic-mini">
          {MECHANICS.map((mechanic) => (
            <button key={mechanic} type="button" aria-pressed={content.mechanic === mechanic} onClick={() => onChange({ ...content, mechanic })}>
              <img src={MECHANICS_INFO[mechanic].scene} alt="" />
              <span>{MECHANICS_INFO[mechanic].label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="settings-group">
        <span className="settings-label">Capítulo</span>
        <div className="chips">
          {CHAPTERS.map((chapter) => (
            <button key={chapter} type="button" className="chip" aria-pressed={content.chapter === chapter} onClick={() => onChange({ ...content, chapter })}>
              {CHAPTERS_INFO[chapter].label}
            </button>
          ))}
        </div>
      </div>
      <div className="settings-group">
        <span className="settings-label">
          Competencias <small>opcional</small>
        </span>
        <div className="chips">
          {COMPETENCIES[content.area].map((code) => (
            <button
              key={code}
              type="button"
              className="chip chip-small"
              aria-pressed={content.competencies.includes(code)}
              onClick={() =>
                onChange({
                  ...content,
                  competencies: content.competencies.includes(code) ? content.competencies.filter((c) => c !== code) : [...content.competencies, code],
                })
              }
            >
              {COMPETENCY_LABELS[code] ?? code}
            </button>
          ))}
        </div>
      </div>
      <div className="settings-group intro-group">
        <span className="settings-label">
          Saludo de {CHAPTERS_INFO[content.chapter].guide} al empezar <small>opcional</small>
        </span>
        <div className="intro-editor">
          <Character pose={guidePose(content.chapter, 'happy')} size={64} />
          <div className="intro-lines">
            {intro.slice(0, 2).map((line, index) => (
              <input
                key={index}
                className="input"
                value={line}
                maxLength={160}
                placeholder={DEFAULT_INTRO[content.mechanic][index] ?? ''}
                onChange={(event) => {
                  const lines = [...intro.slice(0, 2)]
                  lines[index] = event.target.value
                  onChange({ ...content, guideIntro: lines.some((l) => l.trim() !== '') ? lines : [] })
                }}
              />
            ))}
          </div>
        </div>
        {general('guideIntro') && <p className="problem">{general('guideIntro')}</p>}
      </div>
    </div>
  )
}
