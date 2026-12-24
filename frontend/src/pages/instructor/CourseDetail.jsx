import { ArrowLeft, FolderPlus, Pencil, Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import MaterialList from '../../components/MaterialList'
import Modal from '../../components/Modal'
import { Await, Button, Card, Empty, Field, IconButton, PageHeader } from '../../components/ui'
import { useFeedback } from '../../context/FeedbackContext'
import { useApi } from '../../hooks/useApi'
import { api, errorMessage } from '../../services/api'
import MaterialForm from './MaterialForm'

function TopicForm({ courseId, topic, onClose, onSaved }) {
  const [form, setForm] = useState({ name: topic?.name ?? '', revision_advice: topic?.revision_advice ?? '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function save(event) {
    event.preventDefault()
    setBusy(true)
    try {
      if (topic) await api.patch(`/instructor/topics/${topic.id}`, form)
      else await api.post(`/instructor/courses/${courseId}/topics`, form)
      onSaved(`Topic “${form.name}” was saved.`)
    } catch (problem) {
      setError(errorMessage(problem))
      setBusy(false)
    }
  }

  return (
    <Modal title={topic ? 'Edit topic' : 'Add topic'} onClose={onClose}>
      <form onSubmit={save} className="space-y-4">
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
        <Field label="Topic name" required minLength={2} maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
        <Field label="Revision advice" as="textarea" maxLength={5000} value={form.revision_advice} onChange={(event) => setForm({ ...form, revision_advice: event.target.value })} placeholder="Revise for-loops and while-loops, then practise basic loop exercises." hint="Students who score below 50% in this topic will see this advice." />
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={busy}>Save</Button>
        </div>
      </form>
    </Modal>
  )
}

export default function InstructorCourse() {
  const { courseId } = useParams()
  const course = useApi(`/instructor/courses/${courseId}`)
  const materials = useApi('/instructor/materials', { course_id: courseId })
  const { success, failure, confirm } = useFeedback()
  const [topicForm, setTopicForm] = useState(null)
  const [materialForm, setMaterialForm] = useState(null)

  const reload = () => {
    course.reload()
    materials.reload()
  }
  const saved = (message) => {
    setTopicForm(null)
    setMaterialForm(null)
    success(message)
    reload()
  }

  async function remove(path, name) {
    if (!(await confirm({ title: `Delete “${name}”?`, message: 'This cannot be undone.', action: 'Delete', danger: true }))) return
    try {
      await api.delete(path)
      success(`“${name}” was deleted.`)
      reload()
    } catch (error) {
      failure(error)
    }
  }

  async function editMaterial(material) {
    try {
      const { data } = await api.get(`/materials/${material.id}`) // the list does not include the full note
      setMaterialForm({ material: data })
    } catch (error) {
      failure(error)
    }
  }

  return (
    <>
      <Button variant="ghost" size="sm" icon={ArrowLeft} className="mb-3 -ml-3" to="/instructor/courses">My courses</Button>
      <Await request={course}>
        {(data) => (
          <>
            <PageHeader title={data.title} subtitle={data.description}>
              <Button variant="secondary" icon={FolderPlus} onClick={() => setTopicForm({})}>Add topic</Button>
              <Button icon={Plus} disabled={!data.topics.length} onClick={() => setMaterialForm({ topicId: data.topics[0].id })}>Add material</Button>
            </PageHeader>
            {data.topics.length === 0 && (
              <Card><Empty icon={FolderPlus} title="Start with a topic" message="Topics organise your materials and questions, and make topic-wise analysis possible."><Button onClick={() => setTopicForm({})}>Add topic</Button></Empty></Card>
            )}
            <Await request={materials}>
              {(rows) => (
                <div className="space-y-5">
                  {data.topics.map((topic) => {
                    const items = rows.filter((material) => material.topic_id === topic.id)
                    return (
                      <Card
                        key={topic.id}
                        title={topic.name}
                        subtitle={topic.revision_advice || 'No revision advice yet. Add some for students who score below 50%.'}
                        action={
                          <span className="flex">
                            <IconButton icon={Plus} label={`Add material to ${topic.name}`} onClick={() => setMaterialForm({ topicId: topic.id })} />
                            <IconButton icon={Pencil} label={`Edit ${topic.name}`} onClick={() => setTopicForm(topic)} />
                            <IconButton icon={Trash2} danger label={`Delete ${topic.name}`} onClick={() => remove(`/instructor/topics/${topic.id}`, topic.name)} />
                          </span>
                        }
                      >
                        {items.length === 0 ? <p className="text-sm text-slate-500">No materials in this topic yet.</p> : (
                          <MaterialList
                            materials={items}
                            actions={(material) => (
                              <>
                                <IconButton icon={Pencil} label={`Edit ${material.title}`} onClick={() => editMaterial(material)} />
                                <IconButton icon={Trash2} danger label={`Delete ${material.title}`} onClick={() => remove(`/instructor/materials/${material.id}`, material.title)} />
                              </>
                            )}
                          />
                        )}
                      </Card>
                    )
                  })}
                </div>
              )}
            </Await>
            {topicForm && <TopicForm courseId={courseId} topic={topicForm.id ? topicForm : null} onClose={() => setTopicForm(null)} onSaved={saved} />}
            {materialForm && <MaterialForm topics={data.topics} {...materialForm} onClose={() => setMaterialForm(null)} onSaved={saved} />}
          </>
        )}
      </Await>
    </>
  )
}
