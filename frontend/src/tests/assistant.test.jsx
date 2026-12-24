import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import Assistant from '../pages/shared/Assistant'
import { api, tokenStore } from '../services/api'

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 1, role: 'student' } }) }))

beforeEach(() => tokenStore.set('token'))
afterEach(() => {
  cleanup()
  tokenStore.clear()
  vi.restoreAllMocks()
})

test('a typed question gets the answer, and the next one sends the conversation', async () => {
  const post = vi.spyOn(api, 'post').mockResolvedValue({ data: { reply: 'A **loop** repeats work. <img src=x onerror=alert(1)>' } })
  render(<Assistant />)
  await userEvent.type(screen.getByLabelText('Your question'), 'What is a loop?{Enter}')
  expect((await screen.findByText('loop')).tagName).toBe('STRONG')
  expect(document.querySelector('img')).toBeNull() // HTML from the AI is never run
  await userEvent.type(screen.getByLabelText('Your question'), 'Show an example{Enter}')
  expect(post.mock.calls[1][1].messages.map((message) => message.sender)).toEqual(['user', 'assistant', 'user'])
})

test('a failure keeps the question and can be tried again', async () => {
  const post = vi.spyOn(api, 'post').mockRejectedValueOnce({ response: { status: 503, data: { detail: 'The AI is busy.' } } }).mockResolvedValueOnce({ data: { reply: 'Here you go.' } })
  render(<Assistant />)
  await userEvent.type(screen.getByLabelText('Your question'), 'Hello{Enter}')
  await userEvent.click(await screen.findByRole('button', { name: 'Try again' }))
  expect(await screen.findByText('Here you go.')).toBeTruthy()
  expect(post.mock.calls[1][1].messages).toEqual([{ sender: 'user', text: 'Hello' }])
})

test('logging out clears the chat', () => {
  sessionStorage.setItem('aptivora_chat', '[{"sender":"user","text":"secret"}]')
  tokenStore.clear()
  expect(sessionStorage.getItem('aptivora_chat')).toBeNull()
})
