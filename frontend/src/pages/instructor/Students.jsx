import { Eye, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import DataTable from '../../components/DataTable'
import { Await, Badge, Empty, FilterBar, FilterSelect, IconButton, PageHeader, SearchInput } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { useFilters } from '../../hooks/useFilters'
import { percent } from '../../services/format'

export default function Students() {
  const navigate = useNavigate()
  const { filters, params, set } = useFilters({ q: '', course_id: '' })
  const students = useApi('/instructor/students', params)
  const courses = useApi('/instructor/courses')
  const columns = [
    { header: 'Student', primary: true, cell: (row) => <span><span className="font-semibold text-navy-900">{row.full_name}</span><span className="block text-slate-500">{row.email}</span></span> },
    { header: 'Courses', cell: (row) => row.courses.join(', ') },
    { header: 'Results', cell: (row) => row.result_count },
    { header: 'Average', cell: (row) => <span className="inline-flex flex-wrap items-center justify-end gap-2"><span className="font-semibold text-navy-900">{percent(row.average)}</span>{row.average !== null && row.average < 50 && <Badge tone="amber">Needs help</Badge>}</span> },
  ]
  return (
    <>
      <PageHeader title="Students" subtitle="Everyone enrolled in your courses. Averages include only your assessments." />
      <FilterBar>
        <SearchInput value={filters.q} onChange={(value) => set('q', value)} placeholder="Search by name or email" />
        <FilterSelect label="Course" value={filters.course_id} onChange={(value) => set('course_id', value)} options={[['', 'All my courses'], ...(courses.data ?? []).map((course) => [course.id, course.title])]} />
      </FilterBar>
      <Await request={students}>
        {(rows) => (
          <DataTable
            columns={columns}
            rows={rows}
            empty={<Empty icon={Users} title="No students found" message="An administrator enrolls students in courses." />}
            actions={(row) => <IconButton icon={Eye} label={`View ${row.full_name}`} onClick={() => navigate(`/instructor/students/${row.id}`)} />}
          />
        )}
      </Await>
    </>
  )
}
