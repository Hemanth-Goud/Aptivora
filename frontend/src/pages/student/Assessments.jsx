import { ClipboardList } from 'lucide-react'
import AssessmentCard from '../../components/AssessmentCard'
import { Await, Card, Empty, FilterBar, FilterSelect, PageHeader, SearchInput } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { useFilters } from '../../hooks/useFilters'

const VIEWS = {
  all: () => true,
  open: (item) => ['available', 'in_progress', 'upcoming'].includes(item.state),
  done: (item) => ['completed', 'awaiting_results'].includes(item.state),
  missed: (item) => item.state === 'missed',
}
const ORDER = ['in_progress', 'available', 'upcoming', 'awaiting_results', 'completed', 'missed']

export default function StudentAssessments() {
  const { filters, params, set } = useFilters({ q: '', course_id: '', view: 'all' })
  const assessments = useApi('/student/assessments', { q: params.q, course_id: params.course_id })
  const courses = useApi('/student/courses')
  return (
    <>
      <PageHeader title="Assessments" subtitle="Take open assessments and look back at finished ones." />
      <FilterBar>
        <SearchInput value={filters.q} onChange={(value) => set('q', value)} placeholder="Search assessments" />
        <FilterSelect label="Course" value={filters.course_id} onChange={(value) => set('course_id', value)} options={[['', 'All courses'], ...(courses.data ?? []).map((course) => [course.id, course.title])]} />
        <FilterSelect label="Status" value={filters.view} onChange={(value) => set('view', value)} options={[['all', 'Any status'], ['open', 'To do'], ['done', 'Submitted'], ['missed', 'Missed']]} />
      </FilterBar>
      <Await request={assessments}>
        {(rows) => {
          const visible = rows.filter(VIEWS[filters.view]).sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state))
          if (!visible.length) return <Card><Empty icon={ClipboardList} title="No assessments found" message="Published assessments from your courses will appear here." /></Card>
          return <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">{visible.map((item) => <AssessmentCard key={item.id} assessment={item} />)}</div>
        }}
      </Await>
    </>
  )
}
