import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { PanelApi, Teacher } from '../application/ports.ts'

/** La sesión del docente y la API, al alcance de todas las pantallas (la raíz de composición los crea). */
type Session = {
  api: PanelApi
  teacher: Teacher | null
  checking: boolean
  signIn: (teacher: Teacher) => void
  signOut: () => Promise<void>
  /** La sesión venció (401): vuelve a pedir el ingreso. */
  expire: () => void
}

const SessionContext = createContext<Session | null>(null)

export function SessionProvider({ api, children }: { api: PanelApi; children: ReactNode }) {
  const [teacher, setTeacher] = useState<Teacher | null>(null)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let alive = true
    api
      .me()
      .then((found) => alive && setTeacher(found))
      .catch(() => alive && setTeacher(null))
      .finally(() => alive && setChecking(false))
    return () => {
      alive = false
    }
  }, [api])

  const signOut = useCallback(async () => {
    await api.logout().catch(() => undefined)
    setTeacher(null)
  }, [api])

  const value = useMemo<Session>(
    () => ({ api, teacher, checking, signIn: setTeacher, signOut, expire: () => setTeacher(null) }),
    [api, teacher, checking, signOut],
  )
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
}

export function useSession(): Session {
  const session = useContext(SessionContext)
  if (!session) throw new Error('useSession fuera de SessionProvider')
  return session
}

/** El docente con sesión (solo en pantallas protegidas). */
export function useTeacher(): Teacher {
  const { teacher } = useSession()
  if (!teacher) throw new Error('Pantalla protegida sin sesión')
  return teacher
}
