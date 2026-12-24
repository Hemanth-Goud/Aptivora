import { ChevronLeft, ChevronRight, CloudOff, Clock, Send } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import Logo from '../../components/Logo'
import { Button, CodeText, ErrorState, Loading } from '../../components/ui'
import { useFeedback } from '../../context/FeedbackContext'
import { useCountdown } from '../../hooks/useCountdown'
import { api, errorMessage } from '../../services/api'
import { clock } from '../../services/format'

/** Loads the running attempt. After a refresh this gets the saved answers and the real time left. */
export default function Exam() {
  const { attemptId } = useParams()
  const navigate = useNavigate()
  const { info } = useFeedback()
  const [exam, setExam] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    api
      .get(`/student/attempts/${attemptId}`)
      .then(({ data }) => active && setExam({ ...data, deadline: Date.now() + data.seconds_remaining * 1000 }))
      .catch((problem) => {
        if (!active) return
        if (problem.response?.status === 409) {
          info(errorMessage(problem))
          navigate('/student/assessments', { replace: true })
        } else setError(errorMessage(problem))
      })
    return () => {
      active = false
    }
  }, [attemptId, navigate, info])

  if (error) return <ErrorState message={error} onRetry={() => window.location.reload()} />
  if (!exam) return <Loading label="Opening your assessment" />
  return <ExamPaper exam={exam} />
}

export function ExamPaper({ exam }) {
  const navigate = useNavigate()
  const { success, info, failure, confirm } = useFeedback()
  const { questions } = exam
  const [current, setCurrent] = useState(0)
  const [answers, setAnswers] = useState(() => Object.fromEntries(questions.map((question) => [question.id, question.selected_option_id])))
  const [unsaved, setUnsaved] = useState([]) // questions whose last save failed
  const [submitting, setSubmitting] = useState(false)
  const [timeUp, setTimeUp] = useState(false)
  const sent = useRef(false)
  const saving = useRef(Promise.resolve())

  const seconds = useCountdown(exam.deadline, () => {
    setTimeUp(true)
    submit()
  })
  const answered = Object.values(answers).filter((option) => option !== null).length
  const question = questions[current]
  const isLast = current === questions.length - 1

  function choose(optionId) {
    const questionId = question.id
    setAnswers((old) => ({ ...old, [questionId]: optionId }))
    // Saves run one after another, so an older click can never overwrite a newer one.
    saving.current = saving.current.then(() =>
      api
        .put(`/student/attempts/${exam.attempt_id}/answer`, { question_id: questionId, option_id: optionId })
        .then(() => setUnsaved((list) => list.filter((id) => id !== questionId)))
        .catch(() => setUnsaved((list) => [...new Set([...list, questionId])])),
    )
  }

  async function submit() {
    if (sent.current) return // a double click sends one request
    sent.current = true
    setSubmitting(true)
    const body = { answers: Object.entries(answers).map(([questionId, optionId]) => ({ question_id: Number(questionId), option_id: optionId })) }
    try {
      const { data } = await api.post(`/student/attempts/${exam.attempt_id}/submit`, body)
      success(data.message)
      navigate(data.results_visible ? `/student/results/${data.attempt_id}` : '/student/assessments', { replace: true })
    } catch (error) {
      if (error.response?.status === 409) {
        info(errorMessage(error))
        navigate('/student/assessments', { replace: true })
        return
      }
      sent.current = false
      setSubmitting(false)
      failure(error)
    }
  }

  async function askThenSubmit() {
    const left = questions.length - answered
    const sure = await confirm({
      title: 'Submit your assessment?',
      message: `${left ? `You have ${left} unanswered question${left === 1 ? '' : 's'}.` : 'You answered every question.'} You cannot change your answers after submitting.`,
      action: 'Submit',
    })
    if (sure) submit()
  }

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex h-18 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <span className="hidden sm:block"><Logo /></span>
          <div className="min-w-0 sm:text-center">
            <h1 className="truncate text-base font-bold">{exam.title}</h1>
            <p className="truncate text-xs text-slate-500">{exam.course_title}</p>
          </div>
          <div role="timer" aria-label="Time left" className={`flex items-center gap-2 rounded-xl px-4 py-2 text-lg font-extrabold tabular-nums ${seconds < 60 ? 'bg-red-50 text-red-700' : 'bg-brand-50 text-brand-700'}`}>
            <Clock className="size-5" aria-hidden="true" />{clock(seconds)}
          </div>
        </div>
      </header>

      {unsaved.length > 0 && !submitting && (
        <p role="alert" className="flex items-center justify-center gap-2 bg-amber-100 px-4 py-2.5 text-center text-sm font-semibold text-amber-900">
          <CloudOff className="size-4 shrink-0" aria-hidden="true" /> {unsaved.length} answer{unsaved.length === 1 ? ' is' : 's are'} not saved yet. Check your connection. We will send {unsaved.length === 1 ? 'it' : 'them'} again when you submit.
        </p>
      )}
      {timeUp && (
        <p role="alert" className="bg-red-50 px-4 py-2.5 text-center text-sm font-semibold text-red-700">
          Time is up. {submitting ? 'Submitting your answers…' : 'We could not reach the server. Your saved answers will still be graded.'}
        </p>
      )}

      <div className="mx-auto grid max-w-6xl items-start gap-6 px-4 py-7 sm:px-6 lg:grid-cols-[1fr_18rem]">
        <main className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-card sm:p-8">
          <p className="text-sm font-semibold text-slate-500">Question {current + 1} of {questions.length}, {exam.marks_per_question} mark{exam.marks_per_question === 1 ? '' : 's'}</p>
          <fieldset className="mt-3" disabled={submitting || timeUp}>
            <legend className="text-lg leading-relaxed font-bold break-words text-navy-900 sm:text-xl"><CodeText>{question.text}</CodeText></legend>
            <div className="mt-6 space-y-3">
              {question.options.map((option, index) => (
                <label key={option.id} className="flex cursor-pointer items-center gap-4 rounded-xl border border-slate-200 px-4 py-3.5 transition hover:border-brand-200 hover:bg-slate-50 has-checked:border-brand-600 has-checked:bg-brand-50 has-focus-visible:outline-2 has-focus-visible:outline-brand-500">
                  <input type="radio" className="sr-only" name={`question-${question.id}`} checked={answers[question.id] === option.id} onChange={() => choose(option.id)} />
                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-lg text-sm font-bold ${answers[question.id] === option.id ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600'}`} aria-hidden="true">{'ABCD'[index]}</span>
                  <span className="min-w-0 break-words text-navy-900">{option.text}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-8 flex items-center justify-between gap-3">
            <Button variant="secondary" icon={ChevronLeft} disabled={current === 0} onClick={() => setCurrent(current - 1)}>Previous</Button>
            {isLast ? <Button icon={Send} busy={submitting} onClick={askThenSubmit}>Submit</Button> : <Button onClick={() => setCurrent(current + 1)}>Next <ChevronRight className="size-4" aria-hidden="true" /></Button>}
          </div>
        </main>

        <aside className="rounded-2xl border border-slate-200/70 bg-white p-5 shadow-card lg:sticky lg:top-24">
          <h2 className="text-sm font-bold">Questions</h2>
          <p className="mt-1 text-sm text-slate-500"><strong className="text-navy-900">{answered}</strong> answered, <strong className="text-navy-900">{questions.length - answered}</strong> unanswered</p>
          <nav className="mt-4 grid grid-cols-6 gap-2 lg:grid-cols-5" aria-label="Question navigation">
            {questions.map((item, index) => {
              const done = answers[item.id] !== null
              return (
                <button key={item.id} type="button" onClick={() => setCurrent(index)} aria-current={index === current} aria-label={`Question ${index + 1}, ${done ? 'answered' : 'unanswered'}`} className={`h-10 rounded-lg text-sm font-bold transition ${done ? 'bg-brand-600 text-white hover:bg-brand-700' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'} ${index === current ? 'ring-2 ring-navy-900 ring-offset-2' : ''}`}>
                  {index + 1}
                </button>
              )
            })}
          </nav>
          <Button variant="dark" icon={Send} busy={submitting} className="mt-6 w-full" onClick={askThenSubmit}>Submit assessment</Button>
        </aside>
      </div>
    </div>
  )
}
