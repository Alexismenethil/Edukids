import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HttpPanelApi } from './infrastructure/http-panel-api.ts'
import { App } from './ui/App.tsx'
import './ui/styles/tokens.css'
import './ui/styles/base.css'
import './ui/styles/controls.css'
import './ui/styles/auth.css'
import './ui/styles/panel.css'
import './ui/styles/composer.css'
import './ui/styles/editor.css'
import './ui/styles/preview.css'

/** Raíz de composición del panel: el único lugar que elige el adaptador concreto de la API. */
const api = new HttpPanelApi(import.meta.env.VITE_API_URL ?? '')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App api={api} />
  </StrictMode>,
)
