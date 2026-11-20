import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { ApiError } from '../../application/ports.ts'
import { Character, Logo } from '../components/art.tsx'
import { PasswordField, TextField } from '../components/forms.tsx'
import { Valley } from '../components/Valley.tsx'
import { useSession } from '../session.tsx'

/** Ingreso y registro del docente (RF-02), sobre el valle de Huamanga del juego. */
export function AuthPage({ mode }: { mode: 'login' | 'register' }) {
  const { api, signIn } = useSession()
  const navigate = useNavigate()
  const location = useLocation()
  const [form, setForm] = useState({ name: '', email: '', password: '', institutionName: '', grade: 6 })
  const [fields, setFields] = useState<Record<string, string>>({})
  const [alert, setAlert] = useState('')
  const [busy, setBusy] = useState(false)
  const expired = (location.state as { expired?: boolean } | null)?.expired === true
  const set = (key: keyof typeof form) => (value: string | number) => {
    setForm({ ...form, [key]: value })
    if (fields[key]) setFields({ ...fields, [key]: '' })
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setAlert('')
    try {
      const teacher =
        mode === 'login' ? await api.login(form.email, form.password) : await api.register({ ...form, institutionName: form.institutionName })
      signIn(teacher)
      navigate(mode === 'register' ? '/?bienvenida=1' : ((location.state as { from?: string } | null)?.from ?? '/'), { replace: true })
    } catch (error) {
      if (error instanceof ApiError) {
        setFields(error.fields)
        if (Object.keys(error.fields).length === 0 || error.code === 'email_taken') setAlert(error.message)
      } else {
        setAlert('Algo salió mal. Vuelve a intentarlo.')
      }
    } finally {
      setBusy(false)
    }
  }

  const login = mode === 'login'
  return (
    <main className="auth">
      <Valley />
      <section className="auth-hello">
        <Logo height={58} dance subtitle="Panel docente" />
        <h1>Retos para tus estudiantes, en su propia aventura.</h1>
        <p>Escribe preguntas sobre lo que trabajas en clase. Llegan a la tablet desde la Dirección y se juegan sin internet.</p>
        <ol className="auth-steps">
          <li>
            <span className="knot" style={{ ['--knot' as string]: 'var(--math)' }}>1</span>Crea el reto
          </li>
          <li>
            <span className="knot" style={{ ['--knot' as string]: 'var(--language)' }}>2</span>Pruébalo como tu estudiante
          </li>
          <li>
            <span className="knot" style={{ ['--knot' as string]: 'var(--science)' }}>3</span>Publícalo para la tablet
          </li>
        </ol>
      </section>

      <section className="auth-card" aria-labelledby="auth-title">
        <Character pose={login ? 'quwi' : 'quwi-feliz'} size={112} className="auth-quwi" />
        <div>
          <h2 id="auth-title">{login ? '¡Hola de nuevo, profe!' : 'Crea tu cuenta'}</h2>
          <p className="soft">{login ? 'Ingresa para ver tus retos.' : 'Es gratis y solo para docentes. Tus estudiantes no necesitan cuenta.'}</p>
        </div>
        {expired && !alert && <p className="auth-alert">Tu sesión terminó. Vuelve a ingresar.</p>}
        {alert && <p className="auth-alert" role="alert">{alert}</p>}
        <form onSubmit={submit} noValidate>
          {!login && (
            <TextField label="Tu nombre" autoComplete="name" value={form.name} onChange={(e) => set('name')(e.target.value)} error={fields.name} placeholder="Rosa Quispe" required />
          )}
          <TextField label="Correo" type="email" autoComplete="email" inputMode="email" value={form.email} onChange={(e) => set('email')(e.target.value)} error={fields.email} placeholder="tu.correo@ejemplo.pe" required />
          <PasswordField
            label="Contraseña"
            autoComplete={login ? 'current-password' : 'new-password'}
            value={form.password}
            onChange={(e) => set('password')(e.target.value)}
            error={fields.password}
            hint={login ? undefined : 'Al menos 8 caracteres. Una frase corta es fácil de recordar.'}
            required
          />
          {!login && (
            <>
              <TextField
                label="Institución educativa"
                aside="opcional"
                autoComplete="organization"
                value={form.institutionName}
                onChange={(e) => set('institutionName')(e.target.value)}
                error={fields.institutionName}
                placeholder="I.E. N.° 38984-22"
              />
              <div className="field">
                <span className="field-label">Grado que enseñas</span>
                <div className="chips grade-chips" role="group" aria-label="Grado que enseñas">
                  {[1, 2, 3, 4, 5, 6].map((grade) => (
                    <button key={grade} type="button" className="chip" aria-pressed={form.grade === grade} onClick={() => set('grade')(grade)}>
                      {grade}.°
                    </button>
                  ))}
                </div>
                {fields.grade && <p className="field-error">{fields.grade}</p>}
              </div>
            </>
          )}
          <button type="submit" className="btn btn-primary btn-big btn-block" disabled={busy}>
            {busy ? 'Un momento…' : login ? 'Ingresar' : 'Crear mi cuenta'}
          </button>
        </form>
        <p className="auth-switch">
          {login ? (
            <>
              ¿Primera vez? <Link to="/crear-cuenta">Crea tu cuenta</Link>
            </>
          ) : (
            <>
              ¿Ya tienes cuenta? <Link to="/ingresar">Ingresa</Link>
            </>
          )}
        </p>
        <p className="auth-note">Los datos de tus estudiantes nunca salen de la tablet.</p>
      </section>
    </main>
  )
}
