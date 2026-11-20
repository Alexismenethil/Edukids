import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Icon } from './art.tsx'

/** Ventana con fondo oscuro: se cierra con Esc o tocando afuera, y devuelve el foco al salir. */
export function Modal({
  title,
  onClose,
  children,
  wide = false,
  labelledBy,
}: {
  title?: ReactNode
  onClose: () => void
  children: ReactNode
  wide?: boolean
  labelledBy?: string
}) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null
    const focusable = box.current?.querySelector<HTMLElement>('input, textarea, select, button:not(.modal-close)')
    ;(focusable ?? box.current)?.focus()
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', key)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', key)
      document.body.style.overflow = ''
      previous?.focus()
    }
  }, [onClose])
  return createPortal(
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-labelledby={labelledBy} ref={box} tabIndex={-1}>
        <button type="button" className="btn btn-ghost btn-icon modal-close" onClick={onClose} aria-label="Cerrar">
          <Icon name="cross" size={18} />
        </button>
        {title && <h2 id={labelledBy}>{title}</h2>}
        {children}
      </div>
    </div>,
    document.body,
  )
}

type Toast = { id: number; text: string; tone: 'ok' | 'error' }
const ToastContext = createContext<(text: string, tone?: Toast['tone']) => void>(() => undefined)

/** Avisos breves abajo de la pantalla («Reto guardado», «Copiado»). */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const show = useCallback((text: string, tone: Toast['tone'] = 'ok') => {
    const id = Date.now() + Math.random()
    setToasts((current) => [...current.slice(-2), { id, text, tone }])
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), tone === 'error' ? 5200 : 3200)
  }, [])
  return (
    <ToastContext.Provider value={show}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={`toast toast-${toast.tone}`}>
            <Icon name={toast.tone === 'ok' ? 'check' : 'cross'} size={18} />
            {toast.text}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export const useToast = () => useContext(ToastContext)

/** Menú de «más opciones» que se cierra al tocar afuera. */
export function Menu({ label, icon = 'settings', children }: { label: string; icon?: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const outside = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false)
    }
    const key = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    document.addEventListener('mousedown', outside)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('keydown', key)
    }
  }, [open])
  return (
    <div className="menu-anchor" ref={root}>
      <button type="button" className="btn btn-ghost btn-icon" aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        {icon === 'dots' ? <span className="dots" aria-hidden="true" /> : <Icon name={icon} />}
      </button>
      {open && (
        <div className="menu" role="menu">
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  )
}
