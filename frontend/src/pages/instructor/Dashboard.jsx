import { BookOpen, ClipboardList, FileQuestion, Percent, Sparkles, Users } from 'lucide-react'
import { CourseChart, TopicChart, TrendChart } from '../../components/charts'
import { ActivityList, ResultList } from '../../components/lists'
import StatCard from '../../components/StatCard'
import { Await, Button, Card, PageHeader } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useApi } from '../../hooks/useApi'
import { percent } from '../../services/format'

export default function InstructorDashboard() {
  const { user } = useAuth()
  const request = useApi('/instructor/dashboard')
  return (
    <>
      <PageHeader title={`Hello, ${user.full_name.split(' ')[0]}`} subtitle="Here is how your courses are doing.">
        <Button variant="secondary" to="/instructor/assessments/new" icon={ClipboardList}>New assessment</Button>
        <Button to="/instructor/generate" icon={Sparkles}>Generate questions</Button>
      </PageHeader>
      <Await request={request}>
        {(data) => (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 xl:grid-cols-5">
              <StatCard icon={BookOpen} label="My courses" value={data.course_count} to="/instructor/courses" />
              <StatCard icon={Users} label="Students" value={data.student_count} to="/instructor/students" />
              <StatCard icon={ClipboardList} label="Assessments" value={data.assessment_count} to="/instructor/assessments" />
              <StatCard icon={FileQuestion} label="To review" value={data.draft_question_count} note="Draft questions" to="/instructor/questions?status=draft" />
              <div className="col-span-2 xl:col-span-1">
                <StatCard icon={Percent} label="Average score" value={percent(data.analytics.summary.average)} note={`${percent(data.analytics.summary.pass_rate)} pass rate`} to="/instructor/reports" />
              </div>
            </div>
            <div className="grid items-start gap-6 xl:grid-cols-2">
              <Card title="Average by course">
                <CourseChart courses={data.analytics.courses} />
                <h3 className="mt-7 mb-4 text-base font-bold">Score trend</h3>
                <TrendChart points={data.analytics.trend} />
              </Card>
              <Card title="Performance by topic" subtitle="Weakest topics first"><TopicChart topics={data.analytics.topics} /></Card>
            </div>
            <div className="grid items-start gap-6 xl:grid-cols-3">
              <Card title="Recent results" className="xl:col-span-2" action={<Button variant="ghost" size="sm" to="/instructor/reports">View all</Button>}>
                <ResultList results={data.recent_results} base="/instructor" showStudent />
              </Card>
              <Card title="Course activity"><ActivityList items={data.activity.slice(0, 6)} /></Card>
            </div>
          </div>
        )}
      </Await>
    </>
  )
}
