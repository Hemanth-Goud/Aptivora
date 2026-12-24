import { BookOpen, ClipboardCheck, ClipboardList, Lightbulb, Percent } from 'lucide-react'
import AssessmentCard from '../../components/AssessmentCard'
import { CourseChart, TrendChart } from '../../components/charts'
import { ResultList } from '../../components/lists'
import RecommendationCard from '../../components/RecommendationCard'
import StatCard from '../../components/StatCard'
import { Await, Button, Card, Empty, PageHeader } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useApi } from '../../hooks/useApi'
import { percent } from '../../services/format'

export default function StudentDashboard() {
  const { user } = useAuth()
  const request = useApi('/student/dashboard')
  return (
    <>
      <PageHeader title={`Welcome back, ${user.full_name.split(' ')[0]}`} subtitle="Pick up where you left off." />
      <Await request={request}>
        {(data) =>
          data.course_count === 0 ? (
            <Card>
              <Empty icon={BookOpen} title="You are not enrolled in a course yet" message="Your account is ready. An administrator will add you to your courses, and they will appear here." />
            </Card>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
                <StatCard icon={BookOpen} label="Courses" value={data.course_count} to="/student/courses" />
                <StatCard icon={ClipboardList} label="Open now" value={data.available_count} note="Assessments to take" to="/student/assessments" />
                <StatCard icon={ClipboardCheck} label="Completed" value={data.completed_count} note="Assessments submitted" to="/student/results" />
                <StatCard
                  icon={Percent}
                  label="Average score"
                  value={percent(data.analytics.summary.average)}
                  note={`${data.analytics.summary.result_count} released results`}
                  to="/student/progress"
                />
              </div>
              <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
                <div className="min-w-0 space-y-6">
                  <Card
                    title="Score trend"
                    subtitle="Your average on each day with results"
                    action={
                      <Button variant="ghost" size="sm" to="/student/progress">
                        Full progress
                      </Button>
                    }
                  >
                    <TrendChart points={data.analytics.trend} />
                  </Card>
                  <Card title="Open assessments">
                    {data.assessments.length ? (
                      <div className="grid gap-4 md:grid-cols-2">
                        {data.assessments.map((item) => (
                          <AssessmentCard key={item.id} assessment={item} />
                        ))}
                      </div>
                    ) : (
                      <Empty icon={ClipboardList} title="No open assessments" message="New assessments from your instructors will appear here." />
                    )}
                  </Card>
                </div>
                <Card
                  title="What to study next"
                  subtitle="Topics where you scored below 50%"
                  action={
                    <Button variant="ghost" size="sm" to="/student/recommendations">
                      View all
                    </Button>
                  }
                >
                  {data.recommendations.length ? (
                    <div className="space-y-4">
                      {data.recommendations.slice(0, 2).map((item) => (
                        <RecommendationCard key={item.id} item={item} compact />
                      ))}
                    </div>
                  ) : (
                    <Empty icon={Lightbulb} title="Nothing to revise" message="You have no open recommendations right now." />
                  )}
                </Card>
              </div>
              <div className="grid items-start gap-6 xl:grid-cols-2">
                <Card title="Recent results">
                  <ResultList results={data.history} base="/student" />
                </Card>
                <Card title="Average by course">
                  <CourseChart courses={data.analytics.courses} />
                </Card>
              </div>
            </div>
          )
        }
      </Await>
    </>
  )
}
