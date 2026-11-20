import { Link, NavLink, Outlet, useNavigate } from 'react-router'
import { useSession, useTeacher } from '../session.tsx'
import { Logo, Icon } from './art.tsx'
import { Menu } from './overlays.tsx'

const initials = (name: string) =>
  name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase())
    .join('')

/** Barra de arriba con la faja tejida, el logotipo y la cuenta del docente. */
export function AppShell() {
  const teacher = useTeacher()
  const { signOut } = useSession()
  const navigate = useNavigate()
  return (
    <div className="shell">
      <header className="topbar">
        <div className="aguayo" />
        <div className="topbar-inner">
          <Link to="/" className="topbar-brand" aria-label="EduKids, panel docente: inicio">
            <Logo height={30} />
            <span className="topbar-tag">Panel docente</span>
          </Link>
          <nav className="topbar-nav" aria-label="Secciones">
            <NavLink to="/" end>
              Mis retos
            </NavLink>
            {teacher.role === 'editor' && <NavLink to="/modulos">Módulos oficiales</NavLink>}
          </nav>
          <div className="topbar-user">
            <span className="user-name">
              <strong>{teacher.name.split(' ')[0]}</strong>
              <small>{teacher.institutionName || `${teacher.grade}.° grado`}</small>
            </span>
            <Menu label="Mi cuenta" icon="teacher">
              {(close) => (
                <>
                  <div className="menu-head">
                    <span className="avatar">{initials(teacher.name)}</span>
                    <span>
                      <strong>{teacher.name}</strong>
                      <small>{teacher.email}</small>
                    </span>
                  </div>
                  <hr />
                  <button type="button" role="menuitem" onClick={() => (close(), navigate('/cuenta'))}>
                    <Icon name="settings" /> Mi cuenta y mi código
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="danger"
                    onClick={async () => {
                      close()
                      await signOut()
                      navigate('/ingresar', { replace: true })
                    }}
                  >
                    <Icon name="exit" /> Cerrar sesión
                  </button>
                </>
              )}
            </Menu>
          </div>
        </div>
      </header>
      <Outlet />
    </div>
  )
}
