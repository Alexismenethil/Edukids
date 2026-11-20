import {
  DANGER_MAX,
  DANGER_START,
  DEFAULT_INTRO,
  DEFAULT_LIVES,
  evaluate,
  feedbackFor,
  meterHit,
  meterMiss,
  newDangerMeter,
  parseItem,
  questionsOf,
  solutionText,
  starsFor,
  type Answer,
  type ChallengeContent,
  type DangerMeter,
  type Evaluation,
  type ParsedItem,
  type ParsedQuestion,
} from '@edukids/shared'

/**
 * La vista previa del reto (RF-40) con las mismas reglas del juego: corrección por tipo, medidor de
 * peligro (RN-13), vidas y fin del juego (RN-14), pista que no suma acierto válido, pista ofrecida tras
 * dos errores seguidos (RF-26), pregunta fallada que vuelve una vez al final (RF-29) y estrellas (RN-11).
 * Las preguntas de una lectura se presentan una por una con el texto a la vista (RF-28).
 */
export type PreviewStep = {
  question: ParsedQuestion
  /** La lectura a la que pertenece, para mostrar el texto. */
  unit: Extract<ParsedItem, { type: 'reading_unit' }> | null
  /** Es el repaso de una pregunta fallada. */
  retry: boolean
}

export type AnswerResult = {
  evaluation: Evaluation
  feedback: string
  /** La respuesta correcta, cuando ya no habrá otra oportunidad. */
  solution: string
  /** Atoq alcanzó al avatar: se perdió una vida. */
  caught: boolean
}

export type PreviewState = {
  steps: PreviewStep[]
  position: number
  meter: DangerMeter
  lives: number
  livesLost: number
  hintShown: boolean
  missesInRow: number
  /** Primer intento de cada pregunta: ¿correcto y sin pista? */
  first: Record<string, { correct: boolean; hint: boolean }>
  answered: AnswerResult | null
  gameOver: boolean
  finished: boolean
}

export type PreviewSummary = { stars: number; validHits: number; total: number; livesLost: number; percent: number }

export class PreviewSession {
  readonly intro: string[]
  private state: PreviewState

  constructor(
    content: ChallengeContent,
    private readonly lives = DEFAULT_LIVES,
  ) {
    const lines = content.guideIntro.map((line) => line.trim()).filter(Boolean)
    this.intro = lines.length > 0 ? lines : DEFAULT_INTRO[content.mechanic]
    const steps: PreviewStep[] = []
    for (const draft of content.items) {
      const parsed = parseItem(draft)
      if (!parsed.ok) continue
      const unit = parsed.value.type === 'reading_unit' ? parsed.value : null
      for (const question of questionsOf(parsed.value)) steps.push({ question, unit, retry: false })
    }
    this.state = {
      steps,
      position: 0,
      meter: newDangerMeter(DANGER_START, DANGER_MAX),
      lives,
      livesLost: 0,
      hintShown: false,
      missesInRow: 0,
      first: {},
      answered: null,
      gameOver: false,
      finished: steps.length === 0,
    }
  }

  get snapshot(): Readonly<PreviewState> {
    return this.state
  }

  /** Preguntas que se pueden jugar (las que tienen problemas se saltan). */
  get total(): number {
    return this.state.steps.filter((step) => !step.retry).length
  }

  get current(): PreviewStep | null {
    // Tras perder la última vida se ve la retroalimentación de esa respuesta antes del final.
    if (this.state.finished || (this.state.gameOver && !this.state.answered)) return null
    return this.state.steps[this.state.position] ?? null
  }

  /** Terminó: completó el nivel o se quedó sin vidas (y ya vio la última retroalimentación). */
  get over(): boolean {
    return this.state.finished || (this.state.gameOver && !this.state.answered)
  }

  /** El guía ofrece la pista tras dos errores seguidos (RF-26). */
  get hintOffered(): boolean {
    return this.state.missesInRow >= 2 && !this.state.hintShown && (this.current?.question.hint ?? '') !== ''
  }

  showHint(): string {
    this.state = { ...this.state, hintShown: true }
    return this.current?.question.hint ?? ''
  }

  answer(answer: Answer): AnswerResult | null {
    const step = this.current
    if (!step || this.state.answered || this.state.gameOver) return null
    const evaluation = evaluate(step.question, answer)
    if (!evaluation.complete) return null
    let { meter, lives, livesLost, missesInRow, steps } = this.state
    const first = { ...this.state.first }
    let caught = false
    if (!step.retry) first[step.question.id] = { correct: evaluation.correct, hint: this.state.hintShown }
    if (evaluation.correct) {
      meter = meterHit(meter)
      missesInRow = 0
    } else {
      missesInRow += 1
      const missed = meterMiss(meter)
      meter = missed.meter
      caught = missed.caught
      if (caught) {
        lives -= 1
        livesLost += 1
      }
      // RF-29: la pregunta fallada vuelve una vez al final.
      if (!step.retry) steps = [...steps, { ...step, retry: true }]
    }
    const lastChance = !evaluation.correct && step.retry
    const result: AnswerResult = {
      evaluation,
      feedback: feedbackFor(step.question, evaluation),
      solution: lastChance ? solutionText(step.question) : '',
      caught,
    }
    this.state = { ...this.state, meter, lives, livesLost, missesInRow, steps, first, answered: result, gameOver: lives <= 0 }
    return result
  }

  /** Pasa a la pregunta siguiente después de leer la retroalimentación. */
  next(): void {
    if (!this.state.answered) return
    const position = this.state.position + 1
    this.state = {
      ...this.state,
      position,
      answered: null,
      hintShown: false,
      finished: position >= this.state.steps.length,
    }
  }

  summary(): PreviewSummary {
    const total = this.total
    const validHits = Object.values(this.state.first).filter((entry) => entry.correct && !entry.hint).length
    return {
      stars: starsFor(validHits, total, this.state.livesLost, this.state.finished && !this.state.gameOver),
      validHits,
      total,
      livesLost: this.state.livesLost,
      percent: total === 0 ? 0 : Math.round((validHits * 100) / total),
    }
  }
}
