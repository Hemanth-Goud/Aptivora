import { CheckCircle2, Info, X, XCircle } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import Modal from '../components/Modal'
import { Button } from '../components/ui'
import { errorMessage } from '../services/api'

const FeedbackContext = createContext(null)

/**
 * Pop-up messages and "Are you sure?" dialogs for the whole app.
 *   const { success, failure, confirm } = useFeedback()
 *   if (await confirm({ title: 'Delete topic?', ... })) { ... }
 */
export const useFeedback = () => useContext(FeedbackContext)

const STYLES = {
  success: [CheckCircle2, 'text-emerald-600'],
  error: [XCircle, 'text-red-600'],
  info: [Info, 'text-brand-600'],
}

export function FeedbackProvider({ children }) {
  const [toasts, setToasts] = useState([])
  const [question, setQuestion] = useState(null)
  const nextId = useRef(0)
  const toastBox = useRef(null)

  // A "popover" is drawn above everything, even above an open dialog.
  useEffect(() => {
    if (!toastBox.current?.showPopover) return
    if (toastBox.current.matches(':popover-open')) toastBox.current.hidePopover()
    if (toasts.length) toastBox.current.showPopover()
  }, [toasts])

  const dismiss = useCallback((id) => setToasts((list) => list.filter((toast) => toast.id !== id)), [])
  const show = useCallback(
    (type, text) => {
      const id = nextId.current++
      setToasts((list) => [...list.slice(-2), { id, type, text }])
      setTimeout(() => dismiss(id), type === 'error' ? 8000 : 5000)
    },
    [dismiss],
  )

  const value = useMemo(
    () => ({
      success: (text) => show('success', text),
      info: (text) => show('info', text),
      failure: (error) => show('error', typeof error === 'string' ? error : errorMessage(error)),
      confirm: (options) => new Promise((resolve) => setQuestion({ ...options, resolve })),
    }),
    [show],
  )

  const answer = (choice) => {
    question.resolve(choice)
    setQuestion(null)
  }

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      {question && (
        <Modal title={question.title} onClose={() => answer(false)} size="sm">
          <p className="text-sm leading-relaxed text-slate-600">{question.message}</p>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="secondary" onClick={() => answer(false)}>
              Cancel
            </Button>
            <Button variant={question.danger ? 'danger' : 'primary'} onClick={() => answer(true)}>
              {question.action}
            </Button>
          </div>
        </Modal>
      )}
      <div ref={toastBox} popover="manual" className="fixed inset-auto right-4 bottom-4 m-0 w-[calc(100%-2rem)] space-y-2 overflow-visible bg-transparent sm:w-96" aria-live="polite">
        {toasts.map(({ id, type, text }) => {
          const [Icon, color] = STYLES[type]
          return (
            <div key={id} role="status" className="flex w-full items-start gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-lift">
              <Icon className={`mt-0.5 size-5 shrink-0 ${color}`} aria-hidden="true" />
              <p className="flex-1 text-sm text-slate-700">{text}</p>
              <button onClick={() => dismiss(id)} aria-label="Dismiss message" className="text-slate-400 hover:text-slate-600">
                <X className="size-4" />
              </button>
            </div>
          )
        })}
      </div>
    </FeedbackContext.Provider>
  )
}
