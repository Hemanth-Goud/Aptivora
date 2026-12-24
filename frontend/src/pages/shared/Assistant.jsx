import { Bot, Eraser, Info, RotateCcw, SendHorizontal } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import Markdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Button, PageHeader } from '../../components/ui'
import { useAuth } from '../../context/AuthContext'
import { api, chatStore, errorMessage } from '../../services/api'

const IDEAS = {
  student: ['Explain Python loops with a simple example', 'What is the difference between WHERE and HAVING?', 'Ask me three practice questions about SQL joins', 'How can I plan my study week?'],
  instructor: ['Give me an idea for a lesson on functions', 'Write five practice questions about cloud computing', 'Explain database normalization in simple words', 'How can I help a student who scores below 50%?'],
  admin: ['Write a short welcome message for new students', 'Suggest three new computer science courses', 'What makes a good online course?', 'How should I plan a new term?'],
}

function Message({ sender, text }) {
  if (sender === 'user') {
    return <li className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-4 py-3 text-sm break-words whitespace-pre-wrap text-white"><span className="sr-only">You: </span>{text}</li>
  }
  return (
    <li className="flex max-w-full gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Bot className="size-4.5" aria-hidden="true" /></span>
      <div className="chat-answer min-w-0 flex-1 text-sm leading-relaxed text-navy-900">
        <span className="sr-only">Assistant: </span>
        {/* react-markdown shows formatting but never runs HTML from the AI, so an answer cannot attack the page. */}
        <Markdown remarkPlugins={[remarkGfm]} components={{ a: ({ node, ...props }) => <a {...props} target="_blank" rel="noopener noreferrer" />, img: () => null }}>{text}</Markdown>
      </div>
    </li>
  )
}

/** A chat with live AI. The conversation stays in this browser tab and is cleared at logout. */
export default function Assistant() {
  const { user } = useAuth()
  const [messages, setMessages] = useState(chatStore.get)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const end = useRef(null)
  const input = useRef(null)

  useEffect(() => {
    chatStore.set(messages)
    if (messages.length) end.current?.scrollIntoView?.({ block: 'end' })
  }, [messages, busy, error])

  /** Ask for an answer to the last message. If it fails, the question stays, so "Try again" can use it. */
  async function answer(conversation) {
    setMessages(conversation)
    setError('')
    setBusy(true)
    try {
      const recent = conversation.slice(-19) // an odd number, so it starts with a question
      const { data } = await api.post('/chat', { messages: recent })
      setMessages([...conversation, { sender: 'assistant', text: data.reply }])
    } catch (problem) {
      setError(errorMessage(problem))
    } finally {
      setBusy(false)
      input.current?.focus()
    }
  }

  function send(question) {
    const clean = question.trim()
    if (!clean || busy) return
    setText('')
    // After a failed question, a new one takes its place.
    const before = messages.at(-1)?.sender === 'user' ? messages.slice(0, -1) : messages
    answer([...before, { sender: 'user', text: clean }])
  }

  return (
    <div className="flex min-h-[calc(100dvh-8.5rem)] flex-col lg:min-h-[calc(100dvh-4.5rem)]">
      <PageHeader title="AI assistant" subtitle="Type any question and get a live answer from Google Gemini.">
        {messages.length > 0 && (
          <Button variant="secondary" icon={Eraser} disabled={busy} onClick={() => { setMessages([]); setError('') }}>New chat</Button>
        )}
      </PageHeader>

      <section className="flex flex-1 flex-col rounded-2xl border border-slate-200/70 bg-white shadow-card">
        <div className="flex-1 p-5 sm:p-6">
          {messages.length === 0 ? (
            <div className="mx-auto flex max-w-2xl flex-col items-center py-10 text-center">
              <span className="mb-4 flex size-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-600"><Bot className="size-7" aria-hidden="true" /></span>
              <h2 className="text-xl font-extrabold">How can I help you?</h2>
              <p className="mt-1 text-sm text-slate-500">Write your own question, or start with one of these.</p>
              <div className="mt-6 grid w-full gap-3 sm:grid-cols-2">
                {IDEAS[user.role].map((idea) => (
                  <button key={idea} type="button" onClick={() => send(idea)} className="rounded-xl border border-slate-200 px-4 py-3 text-left text-sm font-medium text-navy-900 transition hover:border-brand-200 hover:bg-brand-50">{idea}</button>
                ))}
              </div>
            </div>
          ) : (
            <ol className="mx-auto max-w-3xl space-y-6" aria-live="polite">
              {messages.map((message, index) => <Message key={index} {...message} />)}
            </ol>
          )}
          <div className="mx-auto mt-6 max-w-3xl">
            {busy && <p role="status" className="flex items-center gap-3 text-sm text-slate-500"><Bot className="size-5 animate-pulse text-brand-600" aria-hidden="true" />The AI is writing an answer…</p>}
            {error && (
              <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                {error}
                <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => answer(messages)}>Try again</Button>
              </div>
            )}
            <div ref={end} className="scroll-mb-40" />
          </div>
        </div>

        <form
          onSubmit={(event) => { event.preventDefault(); send(text) }}
          className="sticky bottom-0 rounded-b-2xl border-t border-slate-200 bg-white p-4"
        >
          <div className="mx-auto flex max-w-3xl items-end gap-3">
            <textarea
              ref={input} rows={Math.min(6, text.split('\n').length)} maxLength={4000} value={text} aria-label="Your question" placeholder="Type your question here"
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) { event.preventDefault(); send(text) }
              }}
              className="min-h-11 flex-1 resize-none rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-navy-900 placeholder:text-slate-400 focus:border-brand-500 focus:ring-3 focus:ring-brand-100 focus:outline-none"
            />
            <Button type="submit" icon={SendHorizontal} busy={busy} disabled={!text.trim()}>Send</Button>
          </div>
          <p className="mx-auto mt-2 flex max-w-3xl items-start gap-1.5 text-xs text-slate-500"><Info className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />AI can make mistakes, so check important answers. Do not type passwords or private details.</p>
        </form>
      </section>
    </div>
  )
}
