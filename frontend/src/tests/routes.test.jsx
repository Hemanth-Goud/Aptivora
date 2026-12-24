import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App'
import { AuthProvider } from '../context/AuthContext'
import { FeedbackProvider } from '../context/FeedbackContext'
import { api, errorMessage, tokenStore } from '../services/api'
import { clock } from '../services/format'

const student = { id: 1, full_name: 'Sara Student', email: 's@test.com', role: 'student', is_demo: false }
const open = (path) => render(<MemoryRouter initialEntries={[path]}><AuthProvider><FeedbackProvider><App /></FeedbackProvider></AuthProvider></MemoryRouter>)

beforeEach(() => {
  window.scrollTo = () => {}
  vi.spyOn(api, 'get').mockImplementation((path) => (path === '/auth/me' ? Promise.resolve({ data: student }) : new Promise(() => {})))
})
afterEach(() => {
  cleanup()
  tokenStore.clear()
  vi.restoreAllMocks()
})

test('a visitor who opens a dashboard address is sent to login', async () => {
  open('/admin')
  expect(await screen.findByText('Welcome back')).toBeTruthy()
})

test('a student who types the admin address lands on the student dashboard', async () => {
  tokenStore.set('token')
  open('/admin/students')
  expect(await screen.findByText('Welcome back, Sara', {}, { timeout: 4000 })).toBeTruthy()
  expect(api.get.mock.calls.some(([path]) => path.startsWith('/admin'))).toBe(false)
})

test('clock shows minutes and seconds', () => {
  expect(clock(125)).toBe('02:05')
  expect(clock(3661)).toBe('1:01:01')
  expect(clock(-5)).toBe('00:00')
})

test('server messages are shown and technical errors are hidden', () => {
  expect(errorMessage({ response: { data: { detail: 'Email already used.' } } })).toBe('Email already used.')
  expect(errorMessage({ response: { data: '<html>' } })).toBe('Something went wrong. Please try again.')
})
