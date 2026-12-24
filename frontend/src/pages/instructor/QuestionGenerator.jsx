import { Info, Library, RotateCcw, Sparkles } from 'lucide-react'
import { useState } from 'react'
import QuestionReview from '../../components/QuestionReview'
import { Button, Card, Empty, Field, Loading, PageHeader } from '../../components/ui'
import { useFeedback } from '../../context/FeedbackContext'
import { useApi } from '../../hooks/useApi'
import { useMyTopics } from '../../hooks/useMyTopics'
import { api, errorMessage } from '../../services/api'
import { capitalize } from '../../services/format'

export default function QuestionGenerator() {
  const { courses, topics, loading } = useMyTopics()
  const { failure } = useFeedback()
  const health = useApi('/health')
  const [form, setForm] = useState({ course_id: '', topic_id: '', difficulty: 'easy', count: 5, material_id: '', instructions: '' })
  const [problem, setProblem] = useState('') // why live AI failed
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const materials = useApi(form.course_id ? '/instructor/materials' : null, { course_id: form.course_id })
  const set = (changes) => setForm({ ...form, ...changes })

  async function generate(allowDemo) {
    setBusy(true)
    setProblem('')
    setResult(null)
    try {
      const { data } = await api.post('/instructor/questions/generate', {
        topic_id: Number(form.topic_id),
        difficulty: form.difficulty,
        count: Number(form.count),
        question_type: 'mcq',
        material_id: form.material_id ? Number(form.material_id) : null,
        instructions: form.instructions,
        allow_demo: allowDemo,
      })
      setResult(data)
    } catch (error) {
      if (error.response?.status === 503) setProblem(errorMessage(error))
      else failure(error)
    } finally {
      setBusy(false)
    }
  }

  // After an approve or edit, load the same questions again to show their new status.
  async function refresh() {
    try {
      const { data } = await api.get('/instructor/questions', { params: { topic_id: form.topic_id } })
      const ids = result.questions.map((question) => question.id)
      setResult({ ...result, questions: data.filter((question) => ids.includes(question.id)) })
    } catch (error) {
      failure(error)
    }
  }

  if (loading) return <Loading />
  const live = health.data?.ai_mode === 'gemini'
  const readable = (materials.data ?? []).filter((item) => item.kind === 'note' || /\.(pdf|docx|txt|md)$/i.test(item.file_name ?? ''))

  return (
    <>
      <PageHeader title="AI question generator" subtitle="Create draft questions, review them, then approve the ones you want to use.">
        <Button variant="secondary" icon={Library} to="/instructor/questions">Question bank</Button>
      </PageHeader>
      <div className="grid items-start gap-6 xl:grid-cols-[22rem_1fr]">
        <Card className="xl:sticky xl:top-6">
          <form onSubmit={(event) => { event.preventDefault(); generate(false) }} className="space-y-4">
            <Field label="Course" as="select" required value={form.course_id} onChange={(event) => set({ course_id: event.target.value, topic_id: '', material_id: '' })}>
              <option value="">Choose a course</option>
              {courses.map((course) => <option key={course.id} value={course.id}>{course.title}</option>)}
            </Field>
            <Field label="Topic" as="select" required disabled={!form.course_id} value={form.topic_id} onChange={(event) => set({ topic_id: event.target.value })}>
              <option value="">Choose a topic</option>
              {topics.filter((topic) => String(topic.course_id) === form.course_id).map((topic) => <option key={topic.id} value={topic.id}>{topic.name}</option>)}
            </Field>
            <Field label="Learning material (optional)" as="select" disabled={!form.course_id} value={form.material_id} onChange={(event) => set({ material_id: event.target.value })} hint={live ? 'The AI will use only this material.' : 'Used only when live AI is available.'}>
              <option value="">Use the topic only</option>
              {readable.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
            </Field>
            <Field label="Tell the AI what you want (optional)" as="textarea" maxLength={500} placeholder="Example: use cricket scores in the questions" value={form.instructions} onChange={(event) => set({ instructions: event.target.value })} hint={live ? undefined : 'Used only when live AI is available.'} />
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold text-navy-900">Difficulty</legend>
              <div className="grid grid-cols-3 gap-2">
                {['easy', 'medium', 'hard'].map((level) => (
                  <label key={level} className="flex h-11 cursor-pointer items-center justify-center rounded-xl border border-slate-200 text-sm font-semibold transition has-checked:border-brand-600 has-checked:bg-brand-50 has-checked:text-brand-700 has-focus-visible:outline-2 has-focus-visible:outline-brand-500">
                    <input type="radio" name="difficulty" className="sr-only" checked={form.difficulty === level} onChange={() => set({ difficulty: level })} />
                    {capitalize(level)}
                  </label>
                ))}
              </div>
            </fieldset>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Questions" type="number" min={1} max={20} required value={form.count} onChange={(event) => set({ count: event.target.value })} />
              <Field label="Type" as="select" value="mcq" onChange={() => {}}><option value="mcq">MCQ</option></Field>
            </div>
            <Button type="submit" icon={Sparkles} busy={busy} className="w-full">{busy ? 'Generating' : 'Generate questions'}</Button>
            {health.data && (
              <p className="flex gap-2 text-xs leading-relaxed text-slate-500">
                <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                {live ? 'Live AI is on. Google Gemini writes new questions each time.' : 'Live AI is off because this server has no AI key. You will get pre-written demo questions, clearly labelled.'}
              </p>
            )}
          </form>
        </Card>

        <div>
          {busy && <Card><Loading label="Writing and checking questions" /></Card>}
          {!busy && problem && (
            <Card>
              <Empty icon={Info} title="Live AI is not available right now" message={problem}>
                <div className="flex flex-wrap justify-center gap-3">
                  <Button icon={RotateCcw} onClick={() => generate(false)}>Try again</Button>
                  <Button variant="secondary" onClick={() => generate(true)}>Use stored demo questions</Button>
                </div>
              </Empty>
            </Card>
          )}
          {!busy && !result && !problem && (
            <Card><Empty icon={Sparkles} title="Your draft questions will appear here" message="Nothing is shown to students until you approve the questions and publish an assessment." /></Card>
          )}
          {!busy && result && (
            <>
              <div role="status" className={`mb-4 flex gap-3 rounded-2xl border p-4 text-sm ${result.source === 'gemini' ? 'border-brand-200 bg-brand-50 text-navy-900' : 'border-amber-200 bg-amber-50 text-amber-900'}`}>
                <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />{result.notice}
              </div>
              {result.questions.length ? <QuestionReview questions={result.questions} topics={topics} onChanged={refresh} /> : <Card><Empty title="No questions left here" message="Generate a new set whenever you are ready." /></Card>}
            </>
          )}
        </div>
      </div>
    </>
  )
}
