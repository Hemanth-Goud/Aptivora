import { Download, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { useFeedback } from '../context/FeedbackContext'
import { useApi } from '../hooks/useApi'
import { downloadFile } from '../services/api'
import { fileSize } from '../services/format'
import Modal from './Modal'
import { Await, Button } from './ui'

/** Opens a note, a web link or a file inside the app. */
export default function MaterialViewer({ materialId, onClose }) {
  const request = useApi(`/materials/${materialId}`)
  const { failure } = useFeedback()
  const [busy, setBusy] = useState(false)

  async function download(material) {
    setBusy(true)
    await downloadFile(`/materials/${material.id}/download`, material.file_name).catch(failure)
    setBusy(false)
  }

  return (
    <Modal title={request.data?.title ?? 'Study material'} onClose={onClose} size="lg">
      <Await request={request}>
        {(material) => (
          <>
            <p className="-mt-3 mb-4 text-sm text-slate-500">{material.course_title}, {material.topic_name}</p>
            {material.description && <p className="mb-4 text-sm">{material.description}</p>}
            {material.kind === 'note' && <div className="rounded-xl bg-surface p-5 text-sm leading-relaxed break-words whitespace-pre-wrap text-navy-900">{material.text_content}</div>}
            {material.kind === 'link' && (
              <a href={material.url} target="_blank" rel="noopener noreferrer" className="inline-flex h-11 items-center gap-2 rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700">
                <ExternalLink className="size-4" aria-hidden="true" /> Open website
              </a>
            )}
            {material.kind === 'file' && (
              <Button icon={Download} busy={busy} onClick={() => download(material)}>Download file ({fileSize(material.file_size)})</Button>
            )}
          </>
        )}
      </Await>
    </Modal>
  )
}
