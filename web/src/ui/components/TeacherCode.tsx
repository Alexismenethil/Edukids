import { useState } from 'react'
import { Icon } from './art.tsx'
import { useToast } from './overlays.tsx'

/** El código de docente en fichas grandes, fácil de leer y de copiar en la tablet (ADR-012). */
export function TeacherCode({ code, size = 'big' }: { code: string; size?: 'big' | 'small' }) {
  const toast = useToast()
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code)
      setCopied(true)
      toast('Código copiado')
      window.setTimeout(() => setCopied(false), 1800)
    } catch {
      toast('No se pudo copiar: escríbelo tal cual se ve.', 'error')
    }
  }
  return (
    <div className={`teacher-code teacher-code-${size}`}>
      <div className="code-tiles" aria-label={`Código de docente: ${code.split('').join(' ')}`} role="img">
        {code.split('').map((character, index) => (
          <span key={index} className="code-tile" style={{ animationDelay: `${index * 0.06}s` }} aria-hidden="true">
            {character}
          </span>
        ))}
      </div>
      <button type="button" className={`btn btn-small ${copied ? 'btn-primary' : ''}`} onClick={copy}>
        <Icon name={copied ? 'check' : 'packages'} size={16} />
        {copied ? 'Copiado' : 'Copiar'}
      </button>
    </div>
  )
}
