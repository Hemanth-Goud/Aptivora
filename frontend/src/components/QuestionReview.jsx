import { ThumbsDown, ThumbsUp } from 'lucide-react'
import { useState } from 'react'
import { useFeedback } from '../context/FeedbackContext'
import QuestionForm from '../pages/instructor/QuestionForm'
import { api } from '../services/api'
import QuestionCard from './QuestionCard'
import { Button } from './ui'

/** The review step: approve, reject, edit or delete questions, one at a time or many together. */
export default function QuestionReview({ questions, topics, onChanged }) {
  const { success, failure, confirm } = useFeedback()
  const [selected, setSelected] = useState([])
  const [editing, setEditing] = useState(null)

  // A selected question may disappear when the filters change, so count only visible ones.
  const selectable = questions.filter((question) => !question.is_locked).map((question) => question.id)
  const chosen = selected.filter((id) => selectable.includes(id))

  async function run(action, message) {
    try {
      await action()
      success(message)
      setSelected([])
      onChanged()
    } catch (error) {
      failure(error)
    }
  }

  const setStatus = (ids, status) =>
    run(() => api.post('/instructor/questions/status', { question_ids: ids, status }), `${ids.length} question${ids.length === 1 ? '' : 's'} moved to ${status}.`)

  async function remove(question) {
    if (await confirm({ title: 'Delete this question?', message: question.text, action: 'Delete', danger: true })) {
      run(() => api.delete(`/instructor/questions/${question.id}`), 'Question deleted.')
    }
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/70 bg-white px-5 py-3 text-sm shadow-card">
        <label className="flex cursor-pointer items-center gap-2.5 font-semibold text-navy-900">
          <input type="checkbox" className="size-4.5 accent-brand-600" checked={selectable.length > 0 && chosen.length === selectable.length} disabled={!selectable.length} onChange={(event) => setSelected(event.target.checked ? selectable : [])} />
          Select all
        </label>
        <span className="flex-1 text-slate-500">{chosen.length ? `${chosen.length} selected` : `${questions.length} question${questions.length === 1 ? '' : 's'}`}</span>
        <Button size="sm" variant="secondary" icon={ThumbsDown} disabled={!chosen.length} onClick={() => setStatus(chosen, 'rejected')}>Reject</Button>
        <Button size="sm" icon={ThumbsUp} disabled={!chosen.length} onClick={() => setStatus(chosen, 'approved')}>Approve</Button>
      </div>
      <div className="space-y-4">
        {questions.map((question) => (
          <QuestionCard
            key={question.id}
            question={question}
            selected={chosen.includes(question.id)}
            onSelect={question.is_locked ? undefined : () => setSelected(chosen.includes(question.id) ? chosen.filter((id) => id !== question.id) : [...chosen, question.id])}
            onStatus={(status) => setStatus([question.id], status)}
            onEdit={() => setEditing(question)}
            onDelete={() => remove(question)}
          />
        ))}
      </div>
      {editing && (
        <QuestionForm
          question={editing}
          topics={topics}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            success('Question saved as a draft. Approve it when you are happy with it.')
            onChanged()
          }}
        />
      )}
    </>
  )
}
