import { ClipboardCheck, Eye } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import DataTable from '../../components/DataTable'
import { PassBadge } from '../../components/lists'
import { Await, Empty, FilterBar, FilterSelect, IconButton, PageHeader, SearchInput } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { useFilters } from '../../hooks/useFilters'
import { dateTime, percent } from '../../services/format'

const COLUMNS = [
  { header: 'Assessment', primary: true, cell: (row) => <span><span className="font-semibold text-navy-900">{row.assessment_title}</span><span className="block text-slate-500">{row.course_title}</span></span> },
  { header: 'Score', cell: (row) => `${row.score} of ${row.total_marks}` },
  { header: 'Percentage', cell: (row) => <span className="font-semibold text-navy-900">{percent(row.percentage)}</span> },
  { header: 'Result', cell: (row) => <PassBadge passed={row.passed} /> },
  { header: 'Submitted', cell: (row) => dateTime(row.submitted_at) },
]

export default function StudentResults() {
  const navigate = useNavigate()
  const { filters, params, set } = useFilters({ q: '', course_id: '', passed: '' })
  const results = useApi('/student/results', params)
  const courses = useApi('/student/courses')
  return (
    <>
      <PageHeader title="Results" subtitle="Results appear here after your instructor releases them." />
      <FilterBar>
        <SearchInput value={filters.q} onChange={(value) => set('q', value)} placeholder="Search results" />
        <FilterSelect label="Course" value={filters.course_id} onChange={(value) => set('course_id', value)} options={[['', 'All courses'], ...(courses.data ?? []).map((course) => [course.id, course.title])]} />
        <FilterSelect label="Result" value={filters.passed} onChange={(value) => set('passed', value)} options={[['', 'Any result'], ['true', 'Passed'], ['false', 'Not passed']]} />
      </FilterBar>
      <Await request={results}>
        {(rows) => (
          <DataTable
            columns={COLUMNS}
            rows={rows}
            rowKey={(row) => row.attempt_id}
            empty={<Empty icon={ClipboardCheck} title="No results found" message="Finish an assessment, or change the filters." />}
            actions={(row) => <IconButton icon={Eye} label={`View ${row.assessment_title}`} onClick={() => navigate(`/student/results/${row.attempt_id}`)} />}
          />
        )}
      </Await>
    </>
  )
}
