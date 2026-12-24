import CourseGrid from '../../components/CourseGrid'
import { Await, FilterBar, PageHeader, SearchInput } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { useFilters } from '../../hooks/useFilters'

export default function StudentCourses() {
  const { filters, params, set } = useFilters({ q: '' })
  const courses = useApi('/student/courses', params)
  return (
    <>
      <PageHeader title="My courses" subtitle="Courses you are enrolled in." />
      <FilterBar><SearchInput value={filters.q} onChange={(value) => set('q', value)} placeholder="Search your courses" /></FilterBar>
      <Await request={courses}>
        {(rows) => <CourseGrid courses={rows} base="/student" emptyMessage="An administrator adds students to courses." />}
      </Await>
    </>
  )
}
