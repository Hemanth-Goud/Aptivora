import { ArrowLeft } from 'lucide-react'
import { useParams } from 'react-router-dom'
import PerformanceView from '../../components/PerformanceView'
import RecommendationCard from '../../components/RecommendationCard'
import { Await, Button, Card, PageHeader } from '../../components/ui'
import { useApi } from '../../hooks/useApi'
import { percent } from '../../services/format'

export default function StudentProfile() {
  const { studentId } = useParams()
  const request = useApi(`/instructor/students/${studentId}`)
  return (
    <>
      <Button variant="ghost" size="sm" icon={ArrowLeft} className="mb-3 -ml-3" to="/instructor/students">Students</Button>
      <Await request={request}>
        {({ student, analytics, history, recommendations }) => (
          <>
            <PageHeader title={student.full_name} subtitle={`${student.email}. ${student.courses.join(', ')}.`}>
              <div className="text-right"><p className="text-3xl font-extrabold text-navy-900">{percent(student.average)}</p><p className="text-xs text-slate-500">average in your courses</p></div>
            </PageHeader>
            <div className="space-y-6">
              <PerformanceView analytics={analytics} history={history} base="/instructor" />
              {recommendations.length > 0 && (
                <Card title="Recommendations for this student" subtitle="Created automatically for each topic below 50%">
                  <div className="grid gap-4 md:grid-cols-2">{recommendations.map((item) => <RecommendationCard key={item.id} item={item} compact />)}</div>
                </Card>
              )}
            </div>
          </>
        )}
      </Await>
    </>
  )
}
