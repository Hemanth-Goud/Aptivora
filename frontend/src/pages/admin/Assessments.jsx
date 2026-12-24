import { ClipboardList } from 'lucide-react'
import DataTable from '../../components/DataTable'
import { AssessmentStatus } from '../../components/lists'
import { Await, Empty, FilterBar, FilterSelect, PageHeader, SearchInput } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { useFilters } from '../../hooks/useFilters'
import { percent } from '../../services/format'

const COLUMNS = [
  { header: 'Assessment', primary: true, cell: (row) => <span><span className="font-semibold text-navy-900">{row.title}</span><span className="block text-slate-500">{row.course_title}</span></span> },
  { header: 'Questions', cell: (row) => row.question_count },
  { header: 'Duration', cell: (row) => `${row.duration_minutes} min` },
  { header: 'Pass mark', cell: (row) => `${row.passing_marks} of ${row.total_marks}` },
  { header: 'Attempts', cell: (row) => row.attempt_count },
  { header: 'Average', cell: (row) => percent(row.average) },
  { header: 'Status', cell: (row) => <AssessmentStatus assessment={row} /> },
]

/** Admins can see every assessment. Creating them is the instructor's job. */
export default function AdminAssessments() {
  const { filters, params, set } = useFilters({ q: '', course_id: '', status: '' })
  const assessments = useApi('/reports/assessments', params)
  const courses = useApi('/admin/courses')
  return (
    <>
      <PageHeader title="Assessments" subtitle="Every assessment on the platform. Instructors create and publish them." />
      <FilterBar>
        <SearchInput value={filters.q} onChange={(value) => set('q', value)} placeholder="Search assessments" />
        <FilterSelect label="Course" value={filters.course_id} onChange={(value) => set('course_id', value)} options={[['', 'All courses'], ...(courses.data ?? []).map((course) => [course.id, course.title])]} />
        <FilterSelect label="Status" value={filters.status} onChange={(value) => set('status', value)} options={[['', 'Any status'], ['draft', 'Draft'], ['published', 'Published'], ['closed', 'Closed']]} />
      </FilterBar>
      <Await request={assessments}>
        {(rows) => <DataTable columns={COLUMNS} rows={rows} empty={<Empty icon={ClipboardList} title="No assessments found" message="Try a different search or filter." />} />}
      </Await>
    </>
  )
}
