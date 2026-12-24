/** Small lists and badges that several dashboards share. */
import { ChevronRight, History } from 'lucide-react'
import { Link } from 'react-router-dom'
import { capitalize, dateTime, percent, timeAgo } from '../services/format'
import { Badge, Empty } from './ui'

export const PassBadge = ({ passed }) => <Badge tone={passed ? 'green' : 'red'}>{passed ? 'Passed' : 'Not passed'}</Badge>

const DIFFICULTY = { easy: 'green', medium: 'amber', hard: 'red', mixed: 'indigo' }
export const DifficultyBadge = ({ level }) => <Badge tone={DIFFICULTY[level]}>{capitalize(level)}</Badge>

const ASSESSMENT = { draft: ['gray', 'Draft'], published: ['green', 'Published'], closed: ['amber', 'Closed'] }
export function AssessmentStatus({ assessment }) {
  if (assessment.results_released_at) return <Badge tone="indigo">Results released</Badge>
  const [tone, text] = ASSESSMENT[assessment.status]
  return <Badge tone={tone}>{text}</Badge>
}

export function ActivityList({ items }) {
  if (!items.length) return <Empty icon={History} title="No activity yet" message="Actions in the platform will appear here." />
  return (
    <ul className="space-y-4">
      {items.map((item, index) => (
        <li key={index} className="flex gap-3 text-sm">
          <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" aria-hidden="true" />
          <span>
            <span className="text-slate-700">{item.message}</span>
            <span className="block text-xs text-slate-500">{item.user_name && `${item.user_name}, `}{timeAgo(item.created_at)}</span>
          </span>
        </li>
      ))}
    </ul>
  )
}

/** Recent results as links. base is '/student' or '/instructor'. */
export function ResultList({ results, base, showStudent = false }) {
  if (!results.length) return <Empty title="No results yet" message="Graded assessments will appear here." />
  return (
    <ul className="-mx-2 divide-y divide-slate-100">
      {results.map((row) => (
        <li key={row.attempt_id}>
          <Link to={`${base}/results/${row.attempt_id}`} className="flex items-center gap-4 rounded-lg px-2 py-3 transition hover:bg-slate-50">
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-navy-900">{showStudent ? row.student_name : row.assessment_title}</span>
              <span className="block truncate text-xs text-slate-500">{showStudent ? row.assessment_title : row.course_title}, {dateTime(row.submitted_at)}</span>
            </span>
            <span className="text-right">
              <span className="block text-sm font-bold text-navy-900">{percent(row.percentage)}</span>
              <span className={`text-xs font-semibold ${row.passed ? 'text-emerald-700' : 'text-red-700'}`}>{row.passed ? 'Passed' : 'Not passed'}</span>
            </span>
            <ChevronRight className="size-4 shrink-0 text-slate-400" aria-hidden="true" />
          </Link>
        </li>
      ))}
    </ul>
  )
}
