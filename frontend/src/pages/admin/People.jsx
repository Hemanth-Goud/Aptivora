import { Pencil, Plus, Trash2, UserCheck, UserX, Users } from 'lucide-react'
import { useState } from 'react'
import DataTable from '../../components/DataTable'
import Modal from '../../components/Modal'
import { Await, Badge, Button, Empty, Field, FilterBar, FilterSelect, IconButton, PageHeader, SearchInput } from '../../components/ui'
import { useFeedback } from '../../context/FeedbackContext'
import { useApi } from '../../hooks/useApi'
import { useFilters } from '../../hooks/useFilters'
import { api, errorMessage } from '../../services/api'
import { shortDate } from '../../services/format'

/** One form for adding (no person) and editing (with a person). */
function PersonForm({ role, person, onClose, onSaved }) {
  const [form, setForm] = useState({ full_name: person?.full_name ?? '', email: person?.email ?? '', password: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value })

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const { password, ...details } = form
    const body = password ? form : details // an empty password box means "keep the old one"
    try {
      if (person) await api.patch(`/admin/users/${person.id}`, body)
      else await api.post('/admin/users', { ...form, role })
      onSaved(person ? `${form.full_name} was updated.` : `${form.full_name} was added.`)
    } catch (problem) {
      setError(errorMessage(problem))
      setBusy(false)
    }
  }

  return (
    <Modal title={person ? `Edit ${role}` : `Add ${role}`} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
        <Field label="Full name" name="full_name" required minLength={2} value={form.full_name} onChange={change} />
        <Field label="Email" name="email" type="email" required value={form.email} onChange={change} />
        <Field label={person ? 'New password (optional)' : 'Temporary password'} name="password" type="text" autoComplete="off" minLength={8} required={!person} value={form.password} onChange={change} hint="At least 8 characters, mixing letters with numbers or symbols." />
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={busy}>Save</Button>
        </div>
      </form>
    </Modal>
  )
}

/** Used twice: once for students and once for instructors. */
export default function People({ role }) {
  const { success, failure, confirm } = useFeedback()
  const { filters, params, set } = useFilters({ q: '', is_active: '', course_id: '' })
  const people = useApi('/admin/users', { role, ...params })
  const courses = useApi('/admin/courses')
  const [editing, setEditing] = useState(null) // null = closed, {} = new person

  async function run(action, message) {
    try {
      await action()
      success(message)
      people.reload()
    } catch (error) {
      failure(error)
    }
  }

  async function toggleActive(person) {
    if (person.is_active) {
      const sure = await confirm({
        title: `Deactivate ${person.full_name}?`,
        message: 'They will be logged out and cannot log in again until you reactivate the account. Their records are kept.',
        action: 'Deactivate',
        danger: true,
      })
      if (!sure) return
    }
    run(() => api.patch(`/admin/users/${person.id}`, { is_active: !person.is_active }), `${person.full_name} is now ${person.is_active ? 'inactive' : 'active'}.`)
  }

  async function remove(person) {
    const sure = await confirm({
      title: `Delete ${person.full_name}?`,
      message: 'This cannot be undone. Accounts with courses or results are protected and can only be deactivated.',
      action: 'Delete',
      danger: true,
    })
    if (sure) run(() => api.delete(`/admin/users/${person.id}`), `${person.full_name} was deleted.`)
  }

  const plural = role === 'student' ? 'Students' : 'Instructors'
  const columns = [
    {
      header: 'Name',
      primary: true,
      cell: (person) => (
        <span className="block min-w-0">
          <span className="font-semibold text-navy-900">{person.full_name}</span>
          {person.is_demo && <span className="ml-2 text-xs text-slate-500">Demo</span>}
          <span className="block truncate text-slate-500">{person.email}</span>
        </span>
      ),
    },
    { header: role === 'student' ? 'Enrolled courses' : 'Assigned courses', cell: (person) => person.course_count },
    { header: 'Joined', cell: (person) => shortDate(person.created_at) },
    { header: 'Status', cell: (person) => <Badge tone={person.is_active ? 'green' : 'gray'}>{person.is_active ? 'Active' : 'Inactive'}</Badge> },
  ]

  return (
    <>
      <PageHeader title={plural} subtitle={role === 'student' ? 'Add students and manage their accounts.' : 'Add instructors, then assign them to courses.'}>
        <Button icon={Plus} onClick={() => setEditing({})}>Add {role}</Button>
      </PageHeader>
      <FilterBar>
        <SearchInput value={filters.q} onChange={(value) => set('q', value)} placeholder="Search by name or email" />
        <FilterSelect label="Course" value={filters.course_id} onChange={(value) => set('course_id', value)} options={[['', 'All courses'], ...(courses.data ?? []).map((course) => [course.id, course.title])]} />
        <FilterSelect label="Status" value={filters.is_active} onChange={(value) => set('is_active', value)} options={[['', 'Any status'], ['true', 'Active'], ['false', 'Inactive']]} />
      </FilterBar>
      <Await request={people}>
        {(rows) => (
          <DataTable
            columns={columns}
            rows={rows}
            empty={<Empty icon={Users} title={`No ${plural.toLowerCase()} found`} message="Try a different search, or add someone new." />}
            actions={(person) => (
              <>
                <IconButton icon={Pencil} label={`Edit ${person.full_name}`} onClick={() => setEditing(person)} />
                <IconButton icon={person.is_active ? UserX : UserCheck} label={`${person.is_active ? 'Deactivate' : 'Activate'} ${person.full_name}`} onClick={() => toggleActive(person)} />
                <IconButton icon={Trash2} danger label={`Delete ${person.full_name}`} onClick={() => remove(person)} />
              </>
            )}
          />
        )}
      </Await>
      {editing && (
        <PersonForm
          role={role}
          person={editing.id ? editing : null}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null)
            success(message)
            people.reload()
          }}
        />
      )}
    </>
  )
}
