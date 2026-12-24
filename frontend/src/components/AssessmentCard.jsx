import { CalendarClock, Clock, FileQuestion, Target } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useFeedback } from '../context/FeedbackContext'
import { api, errorMessage } from '../services/api'
import { dateTime, percent } from '../services/format'
import Modal from './Modal'
import { Badge, Button } from './ui'

// The backend sends one "state" word. Each one decides the badge and the button.
const STATES = {
  available: ['green', 'Open'],
  in_progress: ['amber', 'In progress'],
  upcoming: ['gray', 'Not open yet'],
  awaiting_results: ['indigo', 'Waiting for results'],
  completed: ['green', 'Completed'],
  missed: ['gray', 'Closed'],
}

export default function AssessmentCard({ assessment }) {
  const navigate = useNavigate()
  const { failure } = useFeedback()
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [tone, label] = STATES[assessment.state]

  async function start() {
    setBusy(true)
    setError('')
    try {
      const { data } = await api.post(`/student/assessments/${assessment.id}/start`)
      navigate(`/student/exam/${data.attempt_id}`)
    } catch (problem) {
      setBusy(false)
      if (asking) setError(errorMessage(problem))
      else failure(problem)
    }
  }

  return (
    <article className="flex flex-col rounded-2xl border border-slate-200/80 bg-white p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-bold">{assessment.title}</h3>
          <p className="text-xs text-slate-500">{assessment.course_title}</p>
        </div>
        <Badge tone={tone}>{label}</Badge>
      </div>
      {assessment.description && <p className="mt-3 text-sm text-slate-600">{assessment.description}</p>}
      <ul className="mt-4 mb-5 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-600">
        <li className="flex items-center gap-1.5"><FileQuestion className="size-4 text-slate-400" aria-hidden="true" />{assessment.question_count} questions</li>
        <li className="flex items-center gap-1.5"><Clock className="size-4 text-slate-400" aria-hidden="true" />{assessment.duration_minutes} minutes</li>
        <li className="flex items-center gap-1.5"><Target className="size-4 text-slate-400" aria-hidden="true" />Pass: {assessment.passing_marks} of {assessment.total_marks}</li>
        {assessment.state === 'upcoming' && <li className="flex items-center gap-1.5"><CalendarClock className="size-4 text-slate-400" aria-hidden="true" />Opens {dateTime(assessment.available_from)}</li>}
        {assessment.state === 'available' && assessment.available_until && <li className="flex items-center gap-1.5"><CalendarClock className="size-4 text-slate-400" aria-hidden="true" />Closes {dateTime(assessment.available_until)}</li>}
      </ul>
      <div className="mt-auto">
        {assessment.state === 'available' && <Button size="sm" onClick={() => setAsking(true)}>Start assessment</Button>}
        {assessment.state === 'in_progress' && <Button size="sm" busy={busy} onClick={start}>Continue</Button>}
        {assessment.state === 'completed' && <Button size="sm" variant="secondary" to={`/student/results/${assessment.attempt_id}`}>View result ({percent(assessment.percentage)})</Button>}
        {assessment.state === 'awaiting_results' && <p className="text-sm text-slate-500">Your instructor has not released the results yet.</p>}
        {assessment.state === 'missed' && <p className="text-sm text-slate-500">This assessment closed before you took it.</p>}
      </div>
      {asking && (
        <Modal title={assessment.title} onClose={() => setAsking(false)}>
          <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed">
            <li>You have <strong>{assessment.duration_minutes} minutes</strong> for {assessment.question_count} questions.</li>
            <li>The timer starts now and keeps running if you refresh or close the page.</li>
            <li>Each answer is saved as soon as you choose it.</li>
            <li>When time runs out, your answers are submitted automatically.</li>
            <li>You can take this assessment only once.</li>
          </ul>
          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => setAsking(false)}>Not now</Button>
            <Button busy={busy} onClick={start}>Start now</Button>
          </div>
        </Modal>
      )}
    </article>
  )
}
