import { FileText } from 'lucide-react'
import MaterialList from '../../components/MaterialList'
import { Await, Card, Empty, FilterBar, FilterSelect, PageHeader, SearchInput } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { useFilters } from '../../hooks/useFilters'

export default function StudentMaterials() {
  const { filters, params, set } = useFilters({ q: '', course_id: '', kind: '' })
  const materials = useApi('/student/materials', params)
  const courses = useApi('/student/courses')
  return (
    <>
      <PageHeader title="Study materials" subtitle="Search notes, links and files from all your courses." />
      <FilterBar>
        <SearchInput value={filters.q} onChange={(value) => set('q', value)} placeholder="Search by title, description or topic" />
        <FilterSelect label="Course" value={filters.course_id} onChange={(value) => set('course_id', value)} options={[['', 'All courses'], ...(courses.data ?? []).map((course) => [course.id, course.title])]} />
        <FilterSelect label="Type" value={filters.kind} onChange={(value) => set('kind', value)} options={[['', 'Any type'], ['note', 'Notes'], ['link', 'Web links'], ['file', 'Files']]} />
      </FilterBar>
      <Await request={materials}>
        {(rows) => <Card>{rows.length ? <MaterialList materials={rows} showTopic /> : <Empty icon={FileText} title="No materials found" message="Try a different search or filter." />}</Card>}
      </Await>
    </>
  )
}
