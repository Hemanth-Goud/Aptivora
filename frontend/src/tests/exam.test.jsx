import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { FeedbackProvider } from '../context/FeedbackContext'
import { ExamPaper } from '../pages/student/Exam'
import { api } from '../services/api'

const option = (id) => ({ id, text: `Option ${id}` })
const makeExam = (seconds) => ({
  attempt_id: 7,
  title: 'Loops test',
  course_title: 'Python',
  marks_per_question: 1,
  deadline: Date.now() + seconds * 1000,
  questions: [
    { id: 1, text: 'First question?', options: [10, 11, 12, 13].map(option), selected_option_id: null },
    { id: 2, text: 'Second question?', options: [20, 21, 22, 23].map(option), selected_option_id: 21 },
  ],
})

const show = (exam) => render(<MemoryRouter><FeedbackProvider><ExamPaper exam={exam} /></FeedbackProvider></MemoryRouter>)
const wait = (milliseconds) => act(() => vi.advanceTimersByTimeAsync(milliseconds))

beforeEach(() => {
  vi.useFakeTimers()
  vi.spyOn(api, 'put').mockResolvedValue({ data: {} })
  vi.spyOn(api, 'post').mockResolvedValue({ data: { attempt_id: 7, results_visible: false, message: 'Submitted.' } })
})
afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

test('restores saved answers and counts them', () => {
  show(makeExam(600))
  expect(screen.getByRole('button', { name: 'Question 1, unanswered' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Question 2, answered' })).toBeTruthy()
})

test('saves each answer as it is chosen', async () => {
  show(makeExam(600))
  fireEvent.click(screen.getByRole('radio', { name: /Option 12/ }))
  await wait(0)
  expect(api.put).toHaveBeenCalledWith('/student/attempts/7/answer', { question_id: 1, option_id: 12 })
  expect(screen.getByRole('button', { name: 'Question 1, answered' })).toBeTruthy()
})

test('warns when an answer could not be saved', async () => {
  api.put.mockRejectedValue(new Error('offline'))
  show(makeExam(600))
  fireEvent.click(screen.getByRole('radio', { name: /Option 12/ }))
  await wait(0)
  expect(screen.getByText(/1 answer is not saved yet/)).toBeTruthy()
})

test('asks before submitting and submits only once', async () => {
  show(makeExam(600))
  fireEvent.click(screen.getByRole('button', { name: 'Submit assessment' }))
  expect(screen.getByText(/You have 1 unanswered question\./)).toBeTruthy()
  expect(api.post).not.toHaveBeenCalled()
  const yes = screen.getByText('Submit', { selector: 'dialog button' })
  fireEvent.click(yes)
  await wait(0)
  expect(api.post).toHaveBeenCalledTimes(1)
})

test('submits automatically when time runs out', async () => {
  show(makeExam(2))
  expect(screen.getByRole('timer').textContent).toBe('00:02')
  await wait(3000)
  expect(api.post).toHaveBeenCalledTimes(1)
  expect(api.post.mock.calls[0][0]).toBe('/student/attempts/7/submit')
  await wait(5000)
  expect(api.post).toHaveBeenCalledTimes(1)
})
