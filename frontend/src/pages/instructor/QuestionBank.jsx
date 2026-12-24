import { Library, PenLine, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import QuestionReview from '../../components/QuestionReview'
import { Await, Button, Card, Empty, FilterBar, FilterSelect, PageHeader, SearchInput } from '../../components/ui'
import { useFeedback } from '../../context/FeedbackContext'
import { useApi } from '../../hooks/useApi'
import { useFilters } from '../../hooks/useFilters'
import { useMyTopics } from '../../hooks/useMyTopics'
import QuestionForm from './QuestionForm'

export default function QuestionBank() {
  const [address] = useSearchParams() // lets the dashboard link straight to drafts
  const { filters, params, set } = useFilters({ q: '', topic_id: '', status: address.get('status') ?? '', difficulty: '', source: '' })
  const questions = useApi('/instructor/questions', params)
  const { topics } = useMyTopics()
  const { success } = useFeedback()
  const [writing, setWriting] = useState(false)

  return (
    <>
      <PageHeader title="Question bank" subtitle="Review drafts, approve good questions and keep everything in one place.">
        <Button variant="secondary" icon={PenLine} disabled={!topics.length} onClick={() => setWriting(true)}>Write a question</Button>
        <Button icon={Sparkles} to="/instructor/generate">Generate</Button>
      </PageHeader>
      <FilterBar>
        <SearchInput value={filters.q} onChange={(value) => set('q', value)} placeholder="Search questions" />
        <FilterSelect label="Topic" value={filters.topic_id} onChange={(value) => set('topic_id', value)} options={[['', 'All topics'], ...topics.map((topic) => [topic.id, topic.name])]} />
        <FilterSelect label="Status" value={filters.status} onChange={(value) => set('status', value)} options={[['', 'Any status'], ['draft', 'Draft'], ['approved', 'Approved'], ['rejected', 'Rejected']]} />
        <FilterSelect label="Difficulty" value={filters.difficulty} onChange={(value) => set('difficulty', value)} options={[['', 'Any difficulty'], ['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard']]} />
        <FilterSelect label="Source" value={filters.source} onChange={(value) => set('source', value)} options={[['', 'Any source'], ['gemini', 'Gemini AI'], ['demo_bank', 'Demo questions'], ['manual', 'Written by hand']]} />
      </FilterBar>
      <Await request={questions}>
        {(rows) => rows.length ? <QuestionReview questions={rows} topics={topics} onChanged={questions.reload} /> : <Card><Empty icon={Library} title="No questions found" message="Change the filters, or generate new questions." /></Card>}
      </Await>
      {writing && (
        <QuestionForm
          topics={topics}
          onClose={() => setWriting(false)}
          onSaved={() => {
            setWriting(false)
            success('Question saved as a draft.')
            questions.reload()
          }}
        />
      )}
    </>
  )
}
