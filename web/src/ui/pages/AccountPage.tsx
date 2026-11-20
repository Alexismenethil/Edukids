import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ApiError } from '../../application/ports.ts'
import { Character, Icon } from '../components/art.tsx'
import { TextField } from '../components/forms.tsx'
import { useToast } from '../components/overlays.tsx'
import { TeacherCode } from '../components/TeacherCode.tsx'
import { useSession, useTeacher } from '../session.tsx'

/** Datos del docente y su código para la tablet. */
export function AccountPage() {
  const teacher = useTeacher()
  const { api, signIn, expire } = useSession()
  const toast = useToast()
  const [form, setForm] = useState({ name: teacher.name, institutionName: teacher.institutionName, grade: teacher.grade })
  const [fields, setFields] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setBusy(true)
    try {
      signIn(await api.updateProfile(form))
      setFields({})
      toast('Datos guardados')
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return expire()
      if (error instanceof ApiError) setFields(error.fields)
      toast(error instanceof Error ? error.message : 'No se pudo guardar.', 'error')
    } finally {
      setBusy(false)
    }
  }

  return (
    <main className="page account">
      <Link to="/" className="back-link">
        <Icon name="chevron_left" size={18} /> Mis retos
      </Link>
      <div className="account-grid">
        <section className="card account-card rise">
          <h1>Mi cuenta</h1>
          <form onSubmit={save} className="account-form">
            <TextField label="Nombre" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={fields.name} />
            <TextField label="Correo" value={teacher.email} disabled hint="Para cambiar el correo, escribe al equipo de EduKids." />
            <TextField
              label="Institución educativa"
              value={form.institutionName}
              onChange={(e) => setForm({ ...form, institutionName: e.target.value })}
              error={fields.institutionName}
            />
            <div className="field">
              <span className="field-label">Grado que enseñas</span>
              <div className="chips grade-chips" role="group" aria-label="Grado que enseñas">
                {[1, 2, 3, 4, 5, 6].map((grade) => (
                  <button key={grade} type="button" className="chip" aria-pressed={form.grade === grade} onClick={() => setForm({ ...form, grade })}>
                    {grade}.°
                  </button>
                ))}
              </div>
              <p className="field-hint">Tus retos aparecen en el catálogo de las tablets de este grado.</p>
            </div>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Guardando…' : 'Guardar'}
            </button>
          </form>
        </section>
        <aside className="card account-code rise" style={{ animationDelay: '0.08s' }}>
          <Character pose="quwi-feliz" size={96} />
          <h2>Tu código de docente</h2>
          <TeacherCode code={teacher.teacherCode} />
          <p className="soft">
            Es público y no es una contraseña: sirve para que la tablet encuentre tus retos. Escríbelo en <strong>Modo docente → Paquetes → Catálogo en línea</strong>.
          </p>
        </aside>
      </div>
    </main>
  )
}
