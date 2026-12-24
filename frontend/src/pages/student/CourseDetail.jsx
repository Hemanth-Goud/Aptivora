import { ArrowLeft, ClipboardList } from 'lucide-react'
import { useParams } from 'react-router-dom'
import AssessmentCard from '../../components/AssessmentCard'
import MaterialList from '../../components/MaterialList'
import { Await, Button, Card, Empty, PageHeader } from '../../components/ui'
import { useApi } from '../../hooks/useApi'

export default function StudentCourse() {
  const { courseId } = useParams()
  const course = useApi(`/student/courses/${courseId}`)
  const materials = useApi('/student/materials', { course_id: courseId })
  const assessments = useApi('/student/assessments', { course_id: courseId })
  return (
    <>
      <Button variant="ghost" size="sm" icon={ArrowLeft} className="mb-3 -ml-3" to="/student/courses">My courses</Button>
      <Await request={course}>
        {(data) => (
          <>
            <PageHeader title={data.title} subtitle={data.description} />
            <div className="grid items-start gap-6 xl:grid-cols-[1.4fr_1fr]">
              <Await request={materials}>
                {(rows) => (
                  <div className="space-y-5">
                    {data.topics.length === 0 && <Card><Empty title="No topics yet" message="Your instructor has not added any topics." /></Card>}
                    {data.topics.map((topic) => {
                      const items = rows.filter((material) => material.topic_id === topic.id)
                      return (
                        <Card key={topic.id} title={topic.name}>
                          {items.length ? <MaterialList materials={items} /> : <p className="text-sm text-slate-500">No materials in this topic yet.</p>}
                        </Card>
                      )
                    })}
                  </div>
                )}
              </Await>
              <Card title="Assessments">
                <Await request={assessments}>
                  {(rows) => rows.length ? <div className="space-y-4">{rows.map((item) => <AssessmentCard key={item.id} assessment={item} />)}</div> : <Empty icon={ClipboardList} title="No assessments yet" />}
                </Await>
              </Card>
            </div>
          </>
        )}
      </Await>
    </>
  )
}
