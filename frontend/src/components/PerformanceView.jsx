import { shortDate } from '../services/format'
import { CourseChart, TopicChart, TrendChart } from './charts'
import { ResultList } from './lists'
import { Card } from './ui'

/** One student's charts and history. The student and the instructor both use it. */
export default function PerformanceView({ analytics, history, base }) {
  // The API sends the newest result first, but a trend reads from old to new.
  const points = [...history].reverse().map((row) => ({ label: shortDate(row.submitted_at), average: row.percentage, note: row.assessment_title }))
  return (
    <div className="grid items-start gap-6 xl:grid-cols-2">
      <Card title="Score trend" subtitle="Each point is one assessment"><TrendChart points={points} /></Card>
      <Card title="Performance by topic" subtitle="Weakest topics first"><TopicChart topics={analytics.topics} /></Card>
      <Card title="Average by course"><CourseChart courses={analytics.courses} /></Card>
      <Card title="Assessment history"><ResultList results={history} base={base} /></Card>
    </div>
  )
}
