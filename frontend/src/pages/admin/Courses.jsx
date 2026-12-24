import { Archive, ArchiveRestore, BookOpen, Pencil, Plus, UserMinus, Users } from 'lucide-react'
import { useState } from 'react'
import DataTable from '../../components/DataTable'
import Modal from '../../components/Modal'
import { Await, Badge, Button, Empty, Field, FilterBar, FilterSelect, IconButton, PageHeader, SearchInput } from '../../components/ui'
import { useFeedback } from '../../context/FeedbackContext'
import { useApi } from '../../hooks/useApi'
import { useFilters } from '../../hooks/useFilters'
import { api, errorMessage } from '../../services/api'

function CourseForm({ course, instructors, onClose, onSaved }) {
  const [form, setForm] = useState({
    code: course?.code ?? '', title: course?.title ?? '', description: course?.description ?? '', instructor_id: course?.instructor_id ?? '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value })

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const body = { ...form, instructor_id: form.instructor_id ? Number(form.instructor_id) : null }
    try {
      if (course) await api.patch(`/admin/courses/${course.id}`, body)
      else await api.post('/admin/courses', body)
      onSaved(`${form.title} was saved.`)
    } catch (problem) {
      setError(errorMessage(problem))
      setBusy(false)
    }
  }

  return (
    <Modal title={course ? 'Edit course' : 'Create course'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
        <div className="grid gap-4 sm:grid-cols-[9rem_1fr]">
          <Field label="Course code" name="code" required pattern="[A-Za-z0-9\-]{2,20}" title="2 to 20 letters, numbers or dashes" placeholder="PY101" value={form.code} onChange={change} />
          <Field label="Title" name="title" required minLength={2} maxLength={150} value={form.title} onChange={change} />
        </div>
        <Field label="Description" as="textarea" name="description" maxLength={5000} value={form.description} onChange={change} />
        <Field label="Instructor" as="select" name="instructor_id" value={form.instructor_id} onChange={change} hint="Only active instructors are listed.">
          <option value="">Not assigned yet</option>
          {instructors.filter((person) => person.is_active || person.id === course?.instructor_id).map((person) => (
            <option key={person.id} value={person.id}>{person.full_name}</option>
          ))}
        </Field>
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={busy}>Save</Button>
        </div>
      </form>
    </Modal>
  )
}

function EnrollmentManager({ course, onClose }) {
  const { success, failure } = useFeedback()
  const path = `/admin/courses/${course.id}/enrollments`
  const enrolled = useApi(path)
  const students = useApi('/admin/users', { role: 'student', is_active: true })
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState([])
  const [busy, setBusy] = useState(false)

  const enrolledIds = new Set((enrolled.data ?? []).map((row) => row.student_id))
  const available = (students.data ?? []).filter(
    (person) => !enrolledIds.has(person.id) && `${person.full_name} ${person.email}`.toLowerCase().includes(search.trim().toLowerCase()),
  )

  async function run(action) {
    setBusy(true)
    try {
      const { data } = await action()
      success(data.message)
      setChosen([])
      enrolled.reload()
    } catch (error) {
      failure(error)
    } finally {
      setBusy(false)
    }
  }

  const toggle = (id) => setChosen((ids) => (ids.includes(id) ? ids.filter((item) => item !== id) : [...ids, id]))

  return (
    <Modal title={`Students in ${course.title}`} onClose={onClose} size="lg">
      <div className="grid gap-8 md:grid-cols-2">
        <section>
          <h3 className="mb-3 text-sm font-bold">Enrolled ({enrolledIds.size})</h3>
          <Await request={enrolled}>
            {(rows) => rows.length === 0 ? <p className="text-sm text-slate-500">No students yet. Choose some from the list.</p> : (
              <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                {rows.map((row) => (
                  <li key={row.id} className="flex items-center justify-between gap-2 py-2 text-sm">
                    <span className="min-w-0"><span className="block font-semibold text-navy-900">{row.student_name}</span><span className="block truncate text-slate-500">{row.student_email}</span></span>
                    <IconButton icon={UserMinus} danger disabled={busy} label={`Remove ${row.student_name}`} onClick={() => run(() => api.delete(`/admin/enrollments/${row.id}`))} />
                  </li>
                ))}
              </ul>
            )}
          </Await>
        </section>
        <section>
          <h3 className="mb-3 text-sm font-bold">Add students</h3>
          <SearchInput value={search} onChange={setSearch} placeholder="Search students" />
          <ul className="mt-3 max-h-60 overflow-y-auto">
            {available.map((person) => (
              <li key={person.id}>
                <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-sm hover:bg-slate-50">
                  <input type="checkbox" className="size-4 accent-brand-600" checked={chosen.includes(person.id)} onChange={() => toggle(person.id)} />
                  <span className="min-w-0"><span className="block font-semibold text-navy-900">{person.full_name}</span><span className="block truncate text-slate-500">{person.email}</span></span>
                </label>
              </li>
            ))}
            {students.data && available.length === 0 && <li className="py-3 text-sm text-slate-500">No more students to add.</li>}
          </ul>
          <Button className="mt-4 w-full" busy={busy} disabled={!chosen.length} onClick={() => run(() => api.post(path, { student_ids: chosen }))}>
            Enroll {chosen.length || ''} selected
          </Button>
        </section>
      </div>
    </Modal>
  )
}

export default function AdminCourses() {
  const { success, failure, confirm } = useFeedback()
  const { filters, params, set } = useFilters({ q: '', instructor_id: '', is_active: '' })
  const courses = useApi('/admin/courses', params)
  const instructors = useApi('/admin/users', { role: 'instructor' })
  const [editing, setEditing] = useState(null)
  const [enrolling, setEnrolling] = useState(null)

  async function toggleActive(course) {
    if (course.is_active) {
      const sure = await confirm({
        title: `Deactivate ${course.title}?`,
        message: 'Students will no longer see this course. All materials and results are kept, and you can activate it again.',
        action: 'Deactivate',
        danger: true,
      })
      if (!sure) return
    }
    try {
      await api.patch(`/admin/courses/${course.id}`, { is_active: !course.is_active })
      success(`${course.title} is now ${course.is_active ? 'inactive' : 'active'}.`)
      courses.reload()
    } catch (error) {
      failure(error)
    }
  }

  const columns = [
    { header: 'Course', primary: true, cell: (course) => <span><span className="font-semibold text-navy-900">{course.title}</span><span className="block text-slate-500">{course.code}</span></span> },
    { header: 'Instructor', cell: (course) => course.instructor_name ?? <Badge tone="amber">Not assigned</Badge> },
    { header: 'Students', cell: (course) => course.student_count },
    { header: 'Topics', cell: (course) => course.topic_count },
    { header: 'Assessments', cell: (course) => course.assessment_count },
    { header: 'Status', cell: (course) => <Badge tone={course.is_active ? 'green' : 'gray'}>{course.is_active ? 'Active' : 'Inactive'}</Badge> },
  ]

  return (
    <>
      <PageHeader title="Courses" subtitle="Create courses, assign instructors and enroll students.">
        <Button icon={Plus} onClick={() => setEditing({})}>Create course</Button>
      </PageHeader>
      <FilterBar>
        <SearchInput value={filters.q} onChange={(value) => set('q', value)} placeholder="Search by title, code or instructor" />
        <FilterSelect label="Instructor" value={filters.instructor_id} onChange={(value) => set('instructor_id', value)} options={[['', 'All instructors'], ...(instructors.data ?? []).map((person) => [person.id, person.full_name])]} />
        <FilterSelect label="Status" value={filters.is_active} onChange={(value) => set('is_active', value)} options={[['', 'Any status'], ['true', 'Active'], ['false', 'Inactive']]} />
      </FilterBar>
      <Await request={courses}>
        {(rows) => (
          <DataTable
            columns={columns}
            rows={rows}
            empty={<Empty icon={BookOpen} title="No courses found" message="Change the filters, or create a course." />}
            actions={(course) => (
              <>
                <IconButton icon={Users} label={`Manage students in ${course.title}`} onClick={() => setEnrolling(course)} />
                <IconButton icon={Pencil} label={`Edit ${course.title}`} onClick={() => setEditing(course)} />
                <IconButton icon={course.is_active ? Archive : ArchiveRestore} label={`${course.is_active ? 'Deactivate' : 'Activate'} ${course.title}`} onClick={() => toggleActive(course)} />
              </>
            )}
          />
        )}
      </Await>
      {editing && (
        <CourseForm
          course={editing.id ? editing : null}
          instructors={instructors.data ?? []}
          onClose={() => setEditing(null)}
          onSaved={(message) => {
            setEditing(null)
            success(message)
            courses.reload()
          }}
        />
      )}
      {enrolling && (
        <EnrollmentManager
          course={enrolling}
          onClose={() => {
            setEnrolling(null)
            courses.reload()
          }}
        />
      )}
    </>
  )
}
