import { useState } from 'react'
import Modal from '../../components/Modal'
import { Button, Field } from '../../components/ui'
import { api, errorMessage } from '../../services/api'

/** Write a new question, or edit an existing one. topics: [{ id, name, course_title }] */
export default function QuestionForm({ question, topics, onClose, onSaved }) {
  const [form, setForm] = useState({
    topic_id: question?.topic_id ?? topics[0]?.id ?? '',
    difficulty: question?.difficulty ?? 'easy',
    text: question?.text ?? '',
    explanation: question?.explanation ?? '',
    options: question?.options.map((option) => option.text) ?? ['', '', '', ''],
    correct_index: Math.max(0, question?.options.findIndex((option) => option.is_correct) ?? 0),
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (name, value) => setForm({ ...form, [name]: value })

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    const body = { ...form, topic_id: Number(form.topic_id) }
    try {
      if (question) await api.put(`/instructor/questions/${question.id}`, body)
      else await api.post('/instructor/questions', body)
      onSaved()
    } catch (problem) {
      setError(errorMessage(problem))
      setBusy(false)
    }
  }

  return (
    <Modal title={question ? 'Edit question' : 'Write a question'} onClose={onClose} size="lg">
      <form onSubmit={save} className="space-y-4">
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
        <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
          <Field label="Topic" as="select" required value={form.topic_id} onChange={(event) => set('topic_id', event.target.value)}>
            {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.course_title}: {topic.name}</option>)}
          </Field>
          <Field label="Difficulty" as="select" value={form.difficulty} onChange={(event) => set('difficulty', event.target.value)}>
            <option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option>
          </Field>
        </div>
        <Field label="Question" as="textarea" required minLength={5} maxLength={1000} value={form.text} onChange={(event) => set('text', event.target.value)} />
        <fieldset>
          <legend className="mb-1.5 text-sm font-semibold text-navy-900">Options</legend>
          <p className="mb-3 text-xs text-slate-500">Select the circle beside the correct answer.</p>
          <div className="space-y-2.5">
            {form.options.map((option, index) => (
              <div key={index} className="flex items-center gap-3">
                <input type="radio" name="correct" checked={form.correct_index === index} onChange={() => set('correct_index', index)} aria-label={`Option ${'ABCD'[index]} is correct`} className="size-4.5 accent-emerald-600" />
                <input required maxLength={400} aria-label={`Option ${'ABCD'[index]}`} placeholder={`Option ${'ABCD'[index]}`} value={option} onChange={(event) => set('options', form.options.map((text, position) => (position === index ? event.target.value : text)))} className="h-11 flex-1 rounded-xl border border-slate-200 px-3.5 text-sm text-navy-900 focus:border-brand-500 focus:ring-3 focus:ring-brand-100 focus:outline-none" />
              </div>
            ))}
          </div>
        </fieldset>
        <Field label="Explanation" as="textarea" required minLength={3} maxLength={2000} value={form.explanation} onChange={(event) => set('explanation', event.target.value)} hint="Students see this after results are released." />
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={busy}>Save as draft</Button>
        </div>
      </form>
    </Modal>
  )
}
