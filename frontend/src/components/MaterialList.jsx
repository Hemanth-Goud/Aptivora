import { FileDown, Link2, NotebookText } from 'lucide-react'
import { useState } from 'react'
import { fileSize } from '../services/format'
import MaterialViewer from './MaterialViewer'

const KINDS = { note: [NotebookText, 'Note'], link: [Link2, 'Web link'], file: [FileDown, 'File'] }

/** A list of materials. Click one to open it. "actions" adds edit and delete buttons for instructors. */
export default function MaterialList({ materials, actions, showTopic = false }) {
  const [open, setOpen] = useState(null)
  return (
    <>
      <ul className="divide-y divide-slate-100">
        {materials.map((material) => {
          const [Icon, kind] = KINDS[material.kind]
          return (
            <li key={material.id} className="flex items-center gap-2 py-1">
              <button type="button" onClick={() => setOpen(material.id)} className="flex min-w-0 flex-1 items-center gap-4 rounded-xl px-2 py-2.5 text-left transition hover:bg-slate-50">
                <Icon className="size-5 shrink-0 text-brand-600" aria-hidden="true" />
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-navy-900">{material.title}</span>
                  <span className="block text-xs text-slate-500">
                    {kind}{material.file_size ? `, ${fileSize(material.file_size)}` : ''}{showTopic && ` in ${material.course_title}, ${material.topic_name}`}
                  </span>
                  {material.description && <span className="mt-0.5 block text-xs text-slate-600">{material.description}</span>}
                </span>
              </button>
              {actions && <span className="flex shrink-0">{actions(material)}</span>}
            </li>
          )
        })}
      </ul>
      {open && <MaterialViewer materialId={open} onClose={() => setOpen(null)} />}
    </>
  )
}
