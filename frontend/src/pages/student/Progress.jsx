import PerformanceView from '../../components/PerformanceView'
import { Await, FilterSelect, PageHeader } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { useFilters } from '../../hooks/useFilters'
import { percent } from '../../services/format'

export default function Progress() {
  const { filters, params, set } = useFilters({ course_id: '' })
  const request = useApi('/student/progress', params)
  const courses = useApi('/student/courses')
  const summary = request.data?.analytics.summary
  return (
    <>
      <PageHeader title="My progress" subtitle={summary ? `Average ${percent(summary.average)}, pass rate ${percent(summary.pass_rate)}, from ${summary.result_count} released results.` : 'Loading your results.'}>
        <FilterSelect label="Course" value={filters.course_id} onChange={(value) => set('course_id', value)} options={[['', 'All courses'], ...(courses.data ?? []).map((course) => [course.id, course.title])]} />
      </PageHeader>
      <Await request={request}>{(data) => <PerformanceView analytics={data.analytics} history={data.history} base="/student" />}</Await>
    </>
  )
}
