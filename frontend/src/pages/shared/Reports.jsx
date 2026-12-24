import { BarChart3, Download, Eye } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CourseChart, TopicChart, TrendChart } from '../../components/charts'
import DataTable from '../../components/DataTable'
import { PassBadge } from '../../components/lists'
import { Await, Button, Card, Empty, FilterBar, FilterSelect, IconButton, PageHeader, SearchInput } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useFeedback } from '../../context/FeedbackContext'
import { useApi } from '../../hooks/useApi'
import { useFilters } from '../../hooks/useFilters'
import { downloadFile } from '../../services/api'
import { dateTime, percent } from '../../services/format'

const COLUMNS = [
  { header: 'Student', primary: true, cell: (row) => <span><span className="font-semibold text-navy-900">{row.student_name}</span><span className="block text-slate-500">{row.student_email}</span></span> },
  { header: 'Assessment', cell: (row) => <span>{row.assessment_title}<span className="block text-xs text-slate-500">{row.course_title}</span></span> },
  { header: 'Score', cell: (row) => <span className="whitespace-nowrap">{row.score} of {row.total_marks} <span className="font-semibold text-navy-900">({percent(row.percentage)})</span></span> },
  { header: 'Result', cell: (row) => <PassBadge passed={row.passed} /> },
  { header: 'Submitted', cell: (row) => dateTime(row.submitted_at) },
]

/** Admins see every result here. Instructors see results from their own courses. The backend decides. */
export default function Reports() {
  const { user } = useAuth()
  const { failure } = useFeedback()
  const navigate = useNavigate()
  const { filters, params, set } = useFilters({ q: '', course_id: '', passed: '' })
  const results = useApi('/reports/results', params)
  const analytics = useApi('/reports/analytics', params)
  const courses = useApi(`/${user.role}/courses`)
  const [busy, setBusy] = useState(false)

  async function exportCsv() {
    setBusy(true)
    const active = Object.fromEntries(Object.entries(filters).filter(([, value]) => value !== ''))
    await downloadFile('/reports/results/export', 'aptivora-results.csv', active).catch(failure)
    setBusy(false)
  }

  return (
    <>
      <PageHeader title="Results and reports" subtitle="Search, filter and export assessment results. The charts follow your filters.">
        <Button variant="secondary" icon={Download} busy={busy} disabled={!results.data?.length} onClick={exportCsv}>Export CSV</Button>
      </PageHeader>
      <FilterBar>
        <SearchInput value={filters.q} onChange={(value) => set('q', value)} placeholder="Search by student or assessment" />
        <FilterSelect label="Course" value={filters.course_id} onChange={(value) => set('course_id', value)} options={[['', 'All courses'], ...(courses.data ?? []).map((course) => [course.id, course.title])]} />
        <FilterSelect label="Result" value={filters.passed} onChange={(value) => set('passed', value)} options={[['', 'Any result'], ['true', 'Passed'], ['false', 'Not passed']]} />
      </FilterBar>
      <Await request={analytics}>
        {({ summary, topics, courses: scores, trend }) => (
          <div className="mb-6 grid items-start gap-6 xl:grid-cols-2">
            <Card title="Score trend" subtitle={`${summary.result_count} results, ${percent(summary.average)} average, ${percent(summary.pass_rate)} pass rate`}>
              <TrendChart points={trend} />
              {scores.length > 1 && <div className="mt-6 border-t border-slate-100 pt-5"><h3 className="mb-4 text-sm font-bold">Average by course</h3><CourseChart courses={scores} /></div>}
            </Card>
            <Card title="Performance by topic" subtitle="Weakest topics first"><TopicChart topics={topics} /></Card>
          </div>
        )}
      </Await>
      <Await request={results}>
        {(rows) => (
          <DataTable
            columns={COLUMNS}
            rows={rows}
            rowKey={(row) => row.attempt_id}
            empty={<Empty icon={BarChart3} title="No results found" message="Try a different search or filter." />}
            actions={(row) => <IconButton icon={Eye} label={`View ${row.student_name}'s answers`} onClick={() => navigate(`/${user.role}/results/${row.attempt_id}`)} />}
          />
        )}
      </Await>
    </>
  )
}
