import { useState } from 'react'
import Modal from '../../components/Modal'
import { Button, Field } from '../../components/ui'
import { api, errorMessage } from '../../services/api'

const KINDS = [['note', 'Written note'], ['link', 'Web link'], ['file', 'File upload']]
const ACCEPT = '.pdf,.docx,.pptx,.txt,.md,.png,.jpg,.jpeg'
const MAX_MB = 5

/** Adds a material, or edits an existing one (its kind and file cannot change). */
export default function MaterialForm({ topics, material, topicId, onClose, onSaved }) {
  const [form, setForm] = useState({
    topic_id: material?.topic_id ?? topicId, title: material?.title ?? '', description: material?.description ?? '',
    kind: material?.kind ?? 'note', text_content: material?.text_content ?? '', url: material?.url ?? '',
  })
  const [file, setFile] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const change = (event) => setForm({ ...form, [event.target.name]: event.target.value })

  async function save(event) {
    event.preventDefault()
    setError('')
    if (file && file.size > MAX_MB * 1024 * 1024) return setError(`The file is too large. The limit is ${MAX_MB} MB.`)
    setBusy(true)
    try {
      if (material) {
        const { topic_id, title, description, text_content, url } = form
        const extra = material.kind === 'note' ? { text_content } : material.kind === 'link' ? { url } : {}
        await api.patch(`/instructor/materials/${material.id}`, { topic_id: Number(topic_id), title, description, ...extra })
      } else {
        const body = new FormData() // FormData can carry a file, JSON cannot
        Object.entries(form).forEach(([name, value]) => body.append(name, value))
        if (form.kind === 'file' && file) body.append('file', file)
        await api.post('/instructor/materials', body)
      }
      onSaved(`“${form.title}” was saved.`)
    } catch (problem) {
      setError(errorMessage(problem))
      setBusy(false)
    }
  }

  return (
    <Modal title={material ? 'Edit material' : 'Add learning material'} onClose={onClose} size="lg">
      <form onSubmit={save} className="space-y-4">
        {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{error}</p>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Topic" as="select" name="topic_id" value={form.topic_id} onChange={change}>
            {topics.map((topic) => <option key={topic.id} value={topic.id}>{topic.name}</option>)}
          </Field>
          <Field label="Type" as="select" name="kind" value={form.kind} disabled={Boolean(material)} onChange={change}>
            {KINDS.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </Field>
        </div>
        <Field label="Title" name="title" required minLength={2} maxLength={150} value={form.title} onChange={change} />
        <Field label="Description" name="description" maxLength={500} value={form.description} onChange={change} hint="Tell students what they will learn from this." />
        {form.kind === 'note' && <Field label="Note" as="textarea" name="text_content" rows={9} required maxLength={50000} value={form.text_content} onChange={change} />}
        {form.kind === 'link' && <Field label="Web address" name="url" type="url" required placeholder="https://" value={form.url} onChange={change} />}
        {form.kind === 'file' && !material && (
          <Field label="File" type="file" accept={ACCEPT} required className="[&_input]:py-2.5" onChange={(event) => setFile(event.target.files[0])} hint={`PDF, DOCX, PPTX, TXT, MD, PNG or JPG. Up to ${MAX_MB} MB.`} />
        )}
        {form.kind === 'file' && material && <p className="text-sm text-slate-500">To replace the file, delete this material and upload a new one.</p>}
        <div className="flex justify-end gap-3 pt-2">
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button type="submit" busy={busy}>Save</Button>
        </div>
      </form>
    </Modal>
  )
}
