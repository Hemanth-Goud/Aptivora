import { Check, Lock, Pencil, RotateCcw, ThumbsDown, ThumbsUp, Trash2 } from 'lucide-react'
import { DifficultyBadge } from './lists'
import { Badge, CodeText, IconButton } from './ui'

const STATUS = { draft: ['amber', 'Draft'], approved: ['green', 'Approved'], rejected: ['red', 'Rejected'] }
const SOURCE = { gemini: ['indigo', 'Gemini AI'], demo_bank: ['gray', 'Demo question, not live AI'], manual: ['gray', 'Written by hand'] }

/** One question with its answer, for instructors only. */
export default function QuestionCard({ question, selected, onSelect, onStatus, onEdit, onDelete }) {
  const [statusTone, statusText] = STATUS[question.status]
  const [sourceTone, sourceText] = SOURCE[question.source]
  return (
    <article className={`rounded-2xl border bg-white p-5 shadow-card ${selected ? 'border-brand-500' : 'border-slate-200/70'}`}>
      <div className="flex flex-wrap items-center gap-2">
        {onSelect && <input type="checkbox" checked={selected} onChange={onSelect} aria-label={`Select question: ${question.text}`} className="mr-1 size-4.5 accent-brand-600" />}
        <Badge tone={statusTone}>{statusText}</Badge>
        <DifficultyBadge level={question.difficulty} />
        <Badge tone={sourceTone}>{sourceText}</Badge>
        {question.is_locked && <Badge><Lock className="size-3" aria-hidden="true" /> In a published assessment</Badge>}
        <span className="ml-auto flex">
          {!question.is_locked && (
            <>
              {question.status !== 'approved' && <IconButton icon={ThumbsUp} label="Approve" onClick={() => onStatus('approved')} />}
              {question.status === 'draft' && <IconButton icon={ThumbsDown} label="Reject" onClick={() => onStatus('rejected')} />}
              {question.status !== 'draft' && <IconButton icon={RotateCcw} label="Move back to draft" onClick={() => onStatus('draft')} />}
              <IconButton icon={Pencil} label="Edit" onClick={onEdit} />
              <IconButton icon={Trash2} danger label="Delete" onClick={onDelete} />
            </>
          )}
        </span>
      </div>
      <p className="mt-3 font-semibold text-navy-900"><CodeText>{question.text}</CodeText></p>
      <ol className="mt-3 grid gap-2 sm:grid-cols-2">
        {question.options.map((option, index) => (
          <li key={option.id} className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-sm ${option.is_correct ? 'border-emerald-300 bg-emerald-50 text-emerald-900' : 'border-slate-200'}`}>
            <span className="font-bold">{'ABCD'[index]}</span>
            <span className="min-w-0 flex-1 break-words">{option.text}</span>
            {option.is_correct && <Check className="size-4 shrink-0 text-emerald-700" aria-label="Correct answer" />}
          </li>
        ))}
      </ol>
      <p className="mt-3 text-sm text-slate-600"><span className="font-semibold text-navy-900">Explanation: </span><CodeText>{question.explanation}</CodeText></p>
      <p className="mt-2 text-xs text-slate-500">{question.course_title}, {question.topic_name}{question.ai_model && `, ${question.ai_model}`}</p>
    </article>
  )
}
