import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import type { PanelApi } from '../application/ports.ts'
import { AppShell } from './components/AppShell.tsx'
import { Character } from './components/art.tsx'
import { ToastProvider } from './components/overlays.tsx'
import { AccountPage } from './pages/AccountPage.tsx'
import { AuthPage } from './pages/AuthPage.tsx'
import { ChallengesPage } from './pages/ChallengesPage.tsx'
import { EditorPage } from './pages/EditorPage.tsx'
import { ModulesPage } from './pages/ModulesPage.tsx'
import { NewChallengePage } from './pages/NewChallengePage.tsx'
import { PreviewPage } from './pages/PreviewPage.tsx'
import { SessionProvider, useSession } from './session.tsx'

function Waiting() {
  return (
    <div className="loading-screen">
      <Character pose="quwi" size={96} className="waiting-quwi" />
      <div className="knot-spinner" />
    </div>
  )
}

/** Solo con sesión; si vence, vuelve al ingreso y después regresa a donde estaba. */
function Protected({ children }: { children: ReactNode }) {
  const { teacher, checking } = useSession()
  const location = useLocation()
  if (checking) return <Waiting />
  if (!teacher) return <Navigate to="/ingresar" replace state={{ from: location.pathname, expired: location.pathname !== '/' }} />
  return children
}

function Public({ children }: { children: ReactNode }) {
  const { teacher, checking } = useSession()
  if (checking) return <Waiting />
  return teacher ? <Navigate to="/" replace /> : children
}

export function App({ api }: { api: PanelApi }) {
  return (
    <SessionProvider api={api}>
      <ToastProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/ingresar" element={<Public><AuthPage mode="login" /></Public>} />
            <Route path="/crear-cuenta" element={<Public><AuthPage mode="register" /></Public>} />
            <Route path="/retos/:id/probar" element={<Protected><PreviewPage /></Protected>} />
            <Route element={<Protected><AppShell /></Protected>}>
              <Route index element={<ChallengesPage />} />
              <Route path="/retos/nuevo" element={<NewChallengePage />} />
              <Route path="/retos/:id" element={<EditorPage />} />
              <Route path="/cuenta" element={<AccountPage />} />
              <Route path="/modulos" element={<ModulesPage />} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </ToastProvider>
    </SessionProvider>
  )
}
