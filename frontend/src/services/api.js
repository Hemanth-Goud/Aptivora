import axios from 'axios'

const TOKEN_KEY = 'aptivora_token'
const CHAT_KEY = 'aptivora_chat'

// sessionStorage survives a page refresh but is separate for each browser tab.
// That is safer than localStorage, and lets you demo three roles in three tabs.
export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY),
  set: (token) => sessionStorage.setItem(TOKEN_KEY, token),
  clear: () => {
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(CHAT_KEY) // the next person must not see this chat
  },
}

/** Keeps the AI chat while you visit other pages or refresh. */
export const chatStore = {
  get: () => JSON.parse(sessionStorage.getItem(CHAT_KEY) ?? '[]'),
  set: (messages) => tokenStore.get() && sessionStorage.setItem(CHAT_KEY, JSON.stringify(messages)),
}

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:8000/api' : '/api'),
  timeout: 100_000, // a sleeping free server needs about a minute to wake up
})

// Before every request: attach the login token.
api.interceptors.request.use((config) => {
  const token = tokenStore.get()
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// After every response: if the server says the session is over, tell the app.
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && tokenStore.get()) {
      tokenStore.clear()
      window.dispatchEvent(new Event('aptivora:session-ended'))
    }
    return Promise.reject(error)
  },
)

/** Turn any failed request into one sentence a person can understand. */
export function errorMessage(error) {
  const detail = error.response?.data?.detail
  if (typeof detail === 'string') return detail
  if (error.response) return 'Something went wrong. Please try again.'
  if (error.request) return 'Could not reach the server. Check your connection and try again.'
  return 'Something went wrong. Please refresh the page.'
}

/** Download a protected file. A plain link cannot send the login token, so we fetch it first. */
export async function downloadFile(path, fileName, params) {
  const { data } = await api.get(path, { params, responseType: 'blob' })
  const url = URL.createObjectURL(data)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
