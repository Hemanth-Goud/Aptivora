import { CheckCircle2, FileText, ListChecks, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import { useFeedback } from '../context/FeedbackContext'
import { api } from '../services/api'
import { percent } from '../services/format'
import MaterialViewer from './MaterialViewer'
import { Badge, Button } from './ui'

/** One weak topic: the score, the advice, the materials and an optional study plan. */
export default function RecommendationCard({ item, onChange, compact = false }) {
  const { failure } = useFeedback()
  const [busy, setBusy] = useState('')
  const [open, setOpen] = useState(null)

  async function run(name, request) {
    setBusy(name)
    try {
      onChange((await request()).data)
    } catch (error) {
      failure(error)
    } finally {
      setBusy('')
    }
  }

  return (
    <article className={`rounded-2xl border p-5 ${item.is_completed ? 'border-slate-200 bg-slate-50' : 'border-amber-200 bg-amber-50/40'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-bold">{item.topic_name}</h3>
          <p className="text-xs text-slate-500">{item.course_title}, {item.assessment_title}</p>
        </div>
        {item.is_completed ? <Badge tone="green">Revised</Badge> : <Badge tone="amber">{percent(item.topic_percentage)} score</Badge>}
      </div>
      <p className="mt-3 text-sm leading-relaxed">{item.message}</p>

      {item.materials.length > 0 && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {item.materials.map((material) => (
            <li key={material.id}>
              <button type="button" onClick={() => setOpen(material.id)} className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-left text-xs font-semibold text-navy-900 transition hover:border-brand-500">
                <FileText className="size-3.5 shrink-0 text-brand-600" aria-hidden="true" />{material.title}
              </button>
            </li>
          ))}
        </ul>
      )}

      {!compact && item.study_plan.length > 0 && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-4">
          <p className="mb-2 text-sm font-bold text-navy-900">Study plan</p>
          <ol className="list-decimal space-y-1.5 pl-5 text-sm">{item.study_plan.map((step) => <li key={step}>{step}</li>)}</ol>
          <p className="mt-3 text-xs text-slate-500">{item.study_plan_source === 'gemini' ? 'Written by Gemini AI. Check it with your instructor if unsure.' : 'Built from a standard template, not written by AI.'}</p>
        </div>
      )}

      {onChange && !compact && (
        <div className="mt-4 flex flex-wrap gap-2">
          {item.study_plan.length === 0 && (
            <Button size="sm" variant="secondary" icon={ListChecks} busy={busy === 'plan'} onClick={() => run('plan', () => api.post(`/student/recommendations/${item.id}/study-plan`))}>Make a study plan</Button>
          )}
          <Button size="sm" variant="ghost" icon={item.is_completed ? RotateCcw : CheckCircle2} busy={busy === 'done'} onClick={() => run('done', () => api.patch(`/student/recommendations/${item.id}`, { is_completed: !item.is_completed }))}>
            {item.is_completed ? 'Revise again' : 'Mark as revised'}
          </Button>
        </div>
      )}
      {open && <MaterialViewer materialId={open} onClose={() => setOpen(null)} />}
    </article>
  )
}
