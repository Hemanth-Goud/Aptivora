import { BookOpen, ClipboardList, GraduationCap, Percent, UserCog } from 'lucide-react'
import { CourseChart, TopicChart, TrendChart } from '../../components/charts'
import { ActivityList } from '../../components/lists'
import StatCard from '../../components/StatCard'
import { Await, Button, Card, PageHeader } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { percent } from '../../services/format'

export default function AdminDashboard() {
  const request = useApi('/admin/dashboard')
  return (
    <>
      <PageHeader title="Platform overview" subtitle="People, courses and performance across Aptivora.">
        <Button variant="secondary" to="/admin/reports">View reports</Button>
      </PageHeader>
      <Await request={request}>
        {(data) => (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
              <StatCard icon={GraduationCap} label="Students" value={data.student_count} to="/admin/students" />
              <StatCard icon={UserCog} label="Instructors" value={data.instructor_count} to="/admin/instructors" />
              <StatCard icon={BookOpen} label="Courses" value={data.course_count} to="/admin/courses" />
              <StatCard icon={ClipboardList} label="Assessments" value={data.assessment_count} to="/admin/assessments" />
              <div className="col-span-2 xl:col-span-1">
                <StatCard icon={Percent} label="Average score" value={percent(data.analytics.summary.average)} note={`${percent(data.analytics.summary.pass_rate)} pass rate, ${data.analytics.summary.result_count} results`} />
              </div>
            </div>
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <div className="min-w-0 space-y-6">
                <Card title="Score trend" subtitle="Average score on each day with results"><TrendChart points={data.analytics.trend} /></Card>
                <Card title="Recent activity"><ActivityList items={data.activity} /></Card>
              </div>
              <div className="min-w-0 space-y-6">
                <Card title="Performance by topic" subtitle="Weakest topics first"><TopicChart topics={data.analytics.topics} /></Card>
                <Card title="Average by course"><CourseChart courses={data.analytics.courses} /></Card>
              </div>
            </div>
          </div>
        )}
      </Await>
    </>
  )
}
