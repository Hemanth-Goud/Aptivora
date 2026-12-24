import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  // Fail early with a clear message instead of deploying a site that cannot reach its API.
  if (process.env.VERCEL && !env.VITE_API_URL) {
    throw new Error('Set VITE_API_URL in Vercel, for example https://your-api.onrender.com/api')
  }
  return {
    plugins: [react(), tailwindcss()],
    server: { port: 5173 },
    test: { environment: 'jsdom', globals: true },
  }
})
