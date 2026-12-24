import { ArrowLeft, Check, CircleSlash, X } from 'lucide-react'
import { useNavigate, useParams } from 'react-router-dom'
import { TopicChart } from '../../components/charts'
import { PassBadge } from '../../components/lists'
import RecommendationCard from '../../components/RecommendationCard'
import { Await, Badge, Button, Card, CodeText, PageHeader } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { useApi } from '../../hooks/useApi'
import { dateTime, percent } from '../../services/format'

function ReviewedQuestion({ question, number, who }) {
  return (
    <li className="py-6 first:pt-0 last:pb-0">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span className="font-semibold">Question {number}</span>
        <Badge>{question.topic_name}</Badge>
        <Badge tone={question.is_correct ? 'green' : 'red'}>
          {question.is_correct ? 'Correct' : question.selected_option_id ? 'Incorrect' : 'Not answered'}
        </Badge>
      </div>
      <p className="font-semibold text-navy-900"><CodeText>{question.text}</CodeText></p>
      <ul className="mt-3 space-y-2">
        {question.options.map((option) => {
          const chosen = option.id === question.selected_option_id
          const style = option.is_correct ? 'border-emerald-300 bg-emerald-50' : chosen ? 'border-red-300 bg-red-50' : 'border-slate-200'
          return (
            <li key={option.id} className={`flex items-center gap-3 rounded-xl border px-4 py-2.5 text-sm ${style}`}>
              {option.is_correct ? <Check className="size-4 shrink-0 text-emerald-700" aria-hidden="true" /> : chosen ? <X className="size-4 shrink-0 text-red-700" aria-hidden="true" /> : <span className="size-4 shrink-0" />}
              <span className="flex-1 break-words">{option.text}</span>
              {option.is_correct && <span className="text-xs font-semibold text-emerald-700">Correct answer</span>}
              {chosen && !option.is_correct && <span className="text-xs font-semibold text-red-700">{who} answer</span>}
            </li>
          )
        })}
      </ul>
      {question.explanation && <p className="mt-3 rounded-xl bg-brand-50 px-4 py-3 text-sm text-navy-900"><span className="font-semibold">Why: </span><CodeText>{question.explanation}</CodeText></p>}
    </li>
  )
}

/** The marked paper. Students, instructors and admins all use this page. */
export default function ResultDetail() {
  const { attemptId } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const isStudent = user.role === 'student'
  const request = useApi(isStudent ? `/student/results/${attemptId}` : `/reports/results/${attemptId}`)

  return (
    <>
      <Button variant="ghost" size="sm" icon={ArrowLeft} className="mb-3 -ml-3" onClick={() => navigate(-1)}>Back</Button>
      <Await request={request}>
        {({ result, topics, questions, recommendations }) => (
          <>
            <PageHeader title={result.assessment_title} subtitle={`${isStudent ? '' : `${result.student_name}, `}${result.course_title}, submitted ${dateTime(result.submitted_at)}`} />
            <div className="grid items-start gap-6 xl:grid-cols-[1fr_1.6fr]">
              <div className="space-y-6">
                <Card>
                  <div className="flex items-start justify-between">
                    <div>
                      <p className="text-sm font-semibold text-slate-500">Score</p>
                      <p className="mt-1 text-5xl font-extrabold tracking-tight text-navy-900">{percent(result.percentage)}</p>
                    </div>
                    <PassBadge passed={result.passed} />
                  </div>
                  <p className="mt-3 text-sm">{result.score} of {result.total_marks} marks</p>
                  {result.status === 'expired' && <p className="mt-3 flex items-center gap-2 text-sm text-amber-800"><CircleSlash className="size-4" aria-hidden="true" /> Submitted automatically when time ran out</p>}
                </Card>
                <Card title="Score by topic"><TopicChart topics={topics} /></Card>
                {recommendations.length > 0 && (
                  <Card title="What to study next" subtitle="Topics below 50% in this assessment">
                    <div className="space-y-4">{recommendations.map((item) => <RecommendationCard key={item.id} item={item} compact />)}</div>
                  </Card>
                )}
              </div>
              <Card title="Answers and explanations">
                <ol className="divide-y divide-slate-100">
                  {questions.map((question, index) => <ReviewedQuestion key={question.id} question={question} number={index + 1} who={isStudent ? 'Your' : 'Student’s'} />)}
                </ol>
              </Card>
            </div>
          </>
        )}
      </Await>
    </>
  )
}
