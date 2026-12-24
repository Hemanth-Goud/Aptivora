import { ArrowLeft, Lock, Save, Send, Wand2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { DifficultyBadge } from '../../components/lists'
import { Await, Button, Card, CodeText, Empty, Field, FilterSelect, Loading, PageHeader, SearchInput } from '../../components/ui'
import { useFeedback } from '../../context/FeedbackContext'
import { useApi } from '../../hooks/useApi'
import { api, errorMessage } from '../../services/api'
import { fromInputTime, toInputTime } from '../../services/format'

const BLANK = {
  course_id: '', title: '', description: '', difficulty: 'mixed', question_count: 5, marks_per_question: 1, passing_marks: 3,
  duration_minutes: 15, available_from: '', available_until: '', instant_results: false,
}

/** Create, edit or view one assessment. Only drafts can be edited. */
export default function AssessmentEditor() {
  const { assessmentId } = useParams()
  const navigate = useNavigate()
  const { success, failure, confirm } = useFeedback()
  const courses = useApi('/instructor/courses')
  const existing = useApi(assessmentId ? `/instructor/assessments/${assessmentId}` : null)
  const [form, setForm] = useState(BLANK)
  const [chosen, setChosen] = useState([])
  const [filter, setFilter] = useState({ q: '', topic: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const questions = useApi(form.course_id ? '/instructor/questions' : null, { course_id: form.course_id, status: 'approved' })

  useEffect(() => {
    if (!existing.data) return
    const { question_ids, available_from, available_until, ...rest } = existing.data
    setForm({ ...Object.fromEntries(Object.keys(BLANK).map((name) => [name, rest[name]])), available_from: toInputTime(available_from), available_until: toInputTime(available_until) })
    setChosen(question_ids)
  }, [existing.data])

  const readOnly = Boolean(existing.data && existing.data.status !== 'draft')
  const total = form.question_count * form.marks_per_question || 0
  const suitable = useMemo(
    () => (questions.data ?? []).filter((question) => form.difficulty === 'mixed' || question.difficulty === form.difficulty),
    [questions.data, form.difficulty],
  )
  const suitableIds = suitable.map((question) => question.id)
  // A question may have gone back to draft since it was chosen. Do not send it again.
  const selected = readOnly ? chosen : chosen.filter((id) => !questions.data || suitableIds.includes(id))
  const topics = [...new Set(suitable.map((question) => question.topic_name))]
  const visible = suitable.filter(
    (question) => (!readOnly || selected.includes(question.id)) && (!filter.topic || question.topic_name === filter.topic) && question.text.toLowerCase().includes(filter.q.trim().toLowerCase()),
  )

  const set = (name, value) => setForm({ ...form, [name]: value })
  const bind = (name) => ({ name, value: form[name], disabled: readOnly, onChange: (event) => set(name, event.target.value) })

  function toggle(id) {
    if (selected.includes(id)) setChosen(selected.filter((item) => item !== id))
    else if (selected.length >= Number(form.question_count)) failure(`You already have ${form.question_count} questions. Raise the number of questions or remove one.`)
    else setChosen([...selected, id])
  }

  /** Fill the empty places, taking one question from each topic in turn. */
  function pickAutomatically() {
    const groups = topics.map((topic) => suitable.filter((question) => question.topic_name === topic && !selected.includes(question.id)).map((question) => question.id))
    const picked = [...selected]
    while (picked.length < Number(form.question_count) && groups.some((group) => group.length)) {
      for (const group of groups) {
        if (group.length && picked.length < Number(form.question_count)) picked.push(group.shift())
      }
    }
    setChosen(picked)
    if (picked.length < Number(form.question_count)) failure(`Only ${picked.length} approved questions match. Approve more, or lower the number of questions.`)
  }

  async function save(publish) {
    setError('')
    if (publish) {
      const sure = await confirm({ title: 'Publish this assessment?', message: 'Enrolled students will be able to take it. Its questions can no longer be edited.', action: 'Publish' })
      if (!sure) return
    }
    setBusy(publish ? 'publish' : 'save')
    const body = {
      ...form,
      course_id: Number(form.course_id),
      question_count: Number(form.question_count),
      marks_per_question: Number(form.marks_per_question),
      passing_marks: Number(form.passing_marks),
      duration_minutes: Number(form.duration_minutes),
      available_from: fromInputTime(form.available_from),
      available_until: fromInputTime(form.available_until),
      question_ids: selected,
    }
    let id = assessmentId
    try {
      const { data } = id ? await api.put(`/instructor/assessments/${id}`, body) : await api.post('/instructor/assessments', body)
      id = data.id
      if (publish) await api.post(`/instructor/assessments/${id}/publish`)
      success(publish ? 'Assessment published.' : 'Draft saved.')
      navigate('/instructor/assessments')
    } catch (problem) {
      setError(errorMessage(problem))
      setBusy('')
      window.scrollTo({ top: 0, behavior: 'smooth' })
      // The draft itself may have been saved, so keep editing that one instead of creating a copy.
      if (id && !assessmentId) navigate(`/instructor/assessments/${id}`, { replace: true })
    }
  }

  if (existing.error) return <Await request={existing} />
  if (assessmentId && !existing.data) return <Loading />

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault()
        save(event.nativeEvent.submitter?.value === 'publish')
      }}
    >
      <Button variant="ghost" size="sm" icon={ArrowLeft} className="mb-3 -ml-3" to="/instructor/assessments">Assessments</Button>
      <PageHeader title={readOnly ? form.title : assessmentId ? 'Edit assessment' : 'New assessment'} subtitle={readOnly ? 'Published assessments cannot be changed.' : 'Only approved questions can be selected.'}>
        {readOnly ? <span className="flex items-center gap-2 text-sm font-semibold text-slate-500"><Lock className="size-4" aria-hidden="true" /> View only</span> : (
          <>
            <Button type="submit" value="save" variant="secondary" icon={Save} busy={busy === 'save'} disabled={Boolean(busy)}>Save draft</Button>
            <Button type="submit" value="publish" icon={Send} busy={busy === 'publish'} disabled={Boolean(busy)}>Save and publish</Button>
          </>
        )}
      </PageHeader>
      {error && <p role="alert" className="mb-5 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}

      <div className="grid items-start gap-6 xl:grid-cols-[26rem_1fr]">
        <Card title="Settings">
          <div className="space-y-4">
            <Field
              label="Course" as="select" required {...bind('course_id')}
              onChange={(event) => {
                set('course_id', event.target.value)
                setChosen([])
              }}
            >
              <option value="">Choose a course</option>
              {(courses.data ?? []).map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
            </Field>
            <Field label="Title" required minLength={2} maxLength={150} {...bind('title')} />
            <Field label="Instructions for students" as="textarea" maxLength={5000} {...bind('description')} />
            <div className="grid grid-cols-2 gap-4">
              <Field label="Number of questions" type="number" min={1} max={100} required {...bind('question_count')} />
              <Field label="Difficulty" as="select" {...bind('difficulty')}>
                <option value="mixed">Mixed</option><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
              </Field>
              <Field label="Marks per question" type="number" min={1} max={20} required {...bind('marks_per_question')} />
              <Field label="Passing marks" type="number" min={1} max={total || 1} required {...bind('passing_marks')} hint={`Out of ${total}`} />
              <Field label="Duration (minutes)" type="number" min={1} max={300} required className="col-span-2" {...bind('duration_minutes')} />
              <Field label="Opens (optional)" type="datetime-local" className="col-span-2" {...bind('available_from')} />
              <Field label="Closes (optional)" type="datetime-local" className="col-span-2" {...bind('available_until')} hint="A student who starts late gets only the time that is left." />
            </div>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-4 text-sm">
              <input type="checkbox" className="mt-0.5 size-4.5 accent-brand-600" disabled={readOnly} checked={form.instant_results} onChange={(event) => set('instant_results', event.target.checked)} />
              <span>
                <span className="font-semibold text-navy-900">Practice quiz</span>
                <span className="mt-0.5 block text-xs text-slate-500">Each student sees the result and answers right after submitting. Leave this off for exams, so you decide when to release results.</span>
              </span>
            </label>
          </div>
        </Card>

        <Card
          title={`Questions (${selected.length} of ${form.question_count || 0})`}
          action={!readOnly && form.course_id && <Button size="sm" variant="secondary" icon={Wand2} onClick={pickAutomatically}>Pick for me</Button>}
        >
          {!form.course_id ? <Empty title="Choose a course first" message="Its approved questions will appear here." /> : (
            <Await request={questions}>
              {() => (
                <>
                  <div className="mb-4 flex flex-wrap gap-3">
                    <SearchInput value={filter.q} onChange={(q) => setFilter({ ...filter, q })} placeholder="Search approved questions" />
                    <FilterSelect label="Topic" value={filter.topic} onChange={(topic) => setFilter({ ...filter, topic })} options={[['', 'All topics'], ...topics.map((topic) => [topic, topic])]} />
                  </div>
                  {visible.length === 0 && <Empty title="No approved questions here" message="Approve questions in the question bank, or change the difficulty."><Button size="sm" to="/instructor/questions?status=draft">Review drafts</Button></Empty>}
                  <ul className="divide-y divide-slate-100">
                    {visible.map((question) => (
                      <li key={question.id}>
                        <label className={`flex items-start gap-3 rounded-lg px-2 py-3 ${readOnly ? '' : 'cursor-pointer hover:bg-slate-50'}`}>
                          <input type="checkbox" className="mt-0.5 size-4.5 accent-brand-600" disabled={readOnly} checked={selected.includes(question.id)} onChange={() => toggle(question.id)} />
                          <span className="min-w-0 flex-1 text-sm"><span className="font-medium break-words text-navy-900"><CodeText>{question.text}</CodeText></span><span className="block text-xs text-slate-500">{question.topic_name}</span></span>
                          <DifficultyBadge level={question.difficulty} />
                        </label>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </Await>
          )}
        </Card>
      </div>
    </form>
  )
}
