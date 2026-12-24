import { Lightbulb } from 'lucide-react'
import RecommendationCard from '../../components/RecommendationCard'
import { Await, Card, Empty, PageHeader } from '../../components/ui'
import { useApi } from '../../hooks/useApi'

export default function Recommendations() {
  const request = useApi('/student/recommendations')
  const replace = (changed) => request.setData(request.data.map((item) => (item.id === changed.id ? changed : item)))
  return (
    <>
      <PageHeader title="Recommendations" subtitle="You get one for every topic where you scored below 50%. The materials come from your own courses." />
      <Await request={request}>
        {(items) => items.length ? (
          <div className="grid items-start gap-5 lg:grid-cols-2">{items.map((item) => <RecommendationCard key={item.id} item={item} onChange={replace} />)}</div>
        ) : (
          <Card><Empty icon={Lightbulb} title="No recommendations" message="You have no released topic scores below 50%." /></Card>
        )}
      </Await>
    </>
  )
}
