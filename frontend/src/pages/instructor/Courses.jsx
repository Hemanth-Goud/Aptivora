import CourseGrid from '../../components/CourseGrid'
import { Await, FilterBar, PageHeader, SearchInput } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { useFilters } from '../../hooks/useFilters'

export default function InstructorCourses() {
  const { filters, params, set } = useFilters({ q: '' })
  const courses = useApi('/instructor/courses', params)
  return (
    <>
      <PageHeader title="My courses" subtitle="Open a course to manage its topics and learning materials." />
      <FilterBar><SearchInput value={filters.q} onChange={(value) => set('q', value)} placeholder="Search your courses" /></FilterBar>
      <Await request={courses}>
        {(rows) => <CourseGrid courses={rows} base="/instructor" emptyMessage="An administrator assigns courses to instructors." />}
      </Await>
    </>
  )
}
