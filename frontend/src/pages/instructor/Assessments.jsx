import { ClipboardList, Eye, Lock, Pencil, Plus, Send, Trash2, Undo2, Unlock } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import DataTable from '../../components/DataTable'
import { AssessmentStatus } from '../../components/lists'
import { Await, Button, Empty, FilterBar, FilterSelect, IconButton, PageHeader, SearchInput } from '../../components/ui'
import { useFeedback } from '../../context/FeedbackContext'
import { useApi } from '../../hooks/useApi'
import { useFilters } from '../../hooks/useFilters'
import { api } from '../../services/api'
import { percent } from '../../services/format'

// What each action asks before it runs, and what it says afterwards.
const ACTIONS = {
  publish: { title: 'Publish this assessment?', message: 'Enrolled students will be able to take it. Its questions can no longer be edited.', action: 'Publish', done: 'Assessment published.' },
  unpublish: { title: 'Move back to draft?', message: 'Students will no longer see it. This works only if nobody has started.', action: 'Unpublish', done: 'Assessment moved back to draft.' },
  close: { title: 'Close this assessment?', message: 'No new student can start it. Students who already started can finish.', action: 'Close', done: 'Assessment closed.' },
  release: { title: 'Release the results?', message: 'Students will see their scores, the correct answers and their recommendations. The assessment will close, and this cannot be undone.', action: 'Release results', done: 'Results released to students.' },
}

export default function InstructorAssessments() {
  const navigate = useNavigate()
  const { success, failure, confirm } = useFeedback()
  const { filters, params, set } = useFilters({ q: '', course_id: '', status: '' })
  const assessments = useApi('/instructor/assessments', params)
  const courses = useApi('/instructor/courses')

  async function run(assessment, name) {
    const { done, ...question } = ACTIONS[name]
    if (!(await confirm(question))) return
    try {
      await api.post(`/instructor/assessments/${assessment.id}/${name}`)
      success(done)
    } catch (error) {
      failure(error)
    }
    assessments.reload()
  }

  async function remove(assessment) {
    if (!(await confirm({ title: `Delete “${assessment.title}”?`, message: 'The questions stay in your question bank.', action: 'Delete', danger: true }))) return
    try {
      await api.delete(`/instructor/assessments/${assessment.id}`)
      success('Assessment deleted.')
      assessments.reload()
    } catch (error) {
      failure(error)
    }
  }

  const columns = [
    { header: 'Assessment', primary: true, cell: (row) => <span><span className="font-semibold text-navy-900">{row.title}</span><span className="block text-slate-500">{row.course_title}{row.instant_results && ', practice quiz'}</span></span> },
    { header: 'Questions', cell: (row) => (row.selected_count === row.question_count ? row.question_count : `${row.selected_count} of ${row.question_count}`) },
    { header: 'Duration', cell: (row) => `${row.duration_minutes} min` },
    { header: 'Attempts', cell: (row) => row.attempt_count },
    { header: 'Average', cell: (row) => percent(row.average) },
    { header: 'Status', cell: (row) => <AssessmentStatus assessment={row} /> },
  ]

  return (
    <>
      <PageHeader title="Assessments" subtitle="Build an assessment from approved questions, publish it, then release the results.">
        <Button icon={Plus} to="/instructor/assessments/new">New assessment</Button>
      </PageHeader>
      <FilterBar>
        <SearchInput value={filters.q} onChange={(value) => set('q', value)} placeholder="Search assessments" />
        <FilterSelect label="Course" value={filters.course_id} onChange={(value) => set('course_id', value)} options={[['', 'All courses'], ...(courses.data ?? []).map((course) => [course.id, course.title])]} />
        <FilterSelect label="Status" value={filters.status} onChange={(value) => set('status', value)} options={[['', 'Any status'], ['draft', 'Draft'], ['published', 'Published'], ['closed', 'Closed']]} />
      </FilterBar>
      <Await request={assessments}>
        {(rows) => (
          <DataTable
            columns={columns}
            rows={rows}
            empty={<Empty icon={ClipboardList} title="No assessments found" message="Create one from your approved questions." />}
            actions={(row) => {
              const needsRelease = row.status !== 'draft' && !row.instant_results && !row.results_released_at && row.attempt_count > 0
              return (
                <>
                  <IconButton icon={row.status === 'draft' ? Pencil : Eye} label={`${row.status === 'draft' ? 'Edit' : 'View'} ${row.title}`} onClick={() => navigate(`/instructor/assessments/${row.id}`)} />
                  {row.status === 'draft' && <IconButton icon={Send} label={`Publish ${row.title}`} onClick={() => run(row, 'publish')} />}
                  {row.status === 'draft' && <IconButton icon={Trash2} danger label={`Delete ${row.title}`} onClick={() => remove(row)} />}
                  {row.status === 'published' && row.attempt_count === 0 && <IconButton icon={Undo2} label={`Unpublish ${row.title}`} onClick={() => run(row, 'unpublish')} />}
                  {row.status === 'published' && <IconButton icon={Lock} label={`Close ${row.title}`} onClick={() => run(row, 'close')} />}
                  {needsRelease && <Button size="sm" variant="secondary" icon={Unlock} onClick={() => run(row, 'release')}>Release results</Button>}
                </>
              )
            }}
          />
        )}
      </Await>
    </>
  )
}
