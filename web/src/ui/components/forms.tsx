import { useId, useLayoutEffect, useRef, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from 'react'

type FieldProps = {
  label: ReactNode
  error?: string | undefined
  hint?: ReactNode
  aside?: ReactNode
  children: (id: string, describedBy: string | undefined) => ReactNode
}

/** Etiqueta, control, ayuda y error, enlazados para los lectores de pantalla. */
export function Field({ label, error, hint, aside, children }: FieldProps) {
  const id = useId()
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        <span>{label}</span>
        {aside && <small>{aside}</small>}
      </label>
      {children(id, describedBy)}
      {error ? (
        <p className="field-error" id={`${id}-error`} role="alert">
          {error}
        </p>
      ) : (
        hint && (
          <p className="field-hint" id={`${id}-hint`}>
            {hint}
          </p>
        )
      )}
    </div>
  )
}

type TextFieldProps = Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> & { label: ReactNode; error?: string | undefined; hint?: ReactNode; aside?: ReactNode }

export function TextField({ label, error, hint, aside, className = '', ...input }: TextFieldProps) {
  return (
    <Field label={label} error={error} hint={hint} aside={aside}>
      {(id, describedBy) => (
        <input id={id} aria-describedby={describedBy} aria-invalid={error ? true : undefined} className={`input ${error ? 'invalid' : ''} ${className}`} {...input} />
      )}
    </Field>
  )
}

export function PasswordField({ label, error, hint, ...input }: TextFieldProps) {
  const [visible, setVisible] = useState(false)
  return (
    <Field label={label} error={error} hint={hint}>
      {(id, describedBy) => (
        <div className="password">
          <input
            id={id}
            type={visible ? 'text' : 'password'}
            aria-describedby={describedBy}
            aria-invalid={error ? true : undefined}
            className={`input ${error ? 'invalid' : ''}`}
            {...input}
          />
          <button type="button" className="reveal" onClick={() => setVisible(!visible)} aria-pressed={visible}>
            {visible ? 'Ocultar' : 'Mostrar'}
          </button>
        </div>
      )}
    </Field>
  )
}

/** Un área de texto que crece con lo que se escribe. */
export function GrowingText({ className = '', value, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    const element = ref.current
    if (!element) return
    element.style.height = 'auto'
    element.style.height = `${element.scrollHeight + 4}px`
  }, [value])
  return <textarea ref={ref} rows={1} className={`input ${className}`} value={value} {...rest} />
}
