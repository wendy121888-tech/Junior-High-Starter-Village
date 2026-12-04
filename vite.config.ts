import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', ['VITE_', 'VERCEL'])
  const base =
    env.VITE_BASE_PATH || (env.VERCEL ? '/' : '/Junior-High-Starter-Village/')

  return {
    plugins: [react(), tailwindcss()],
    base,
  }
})
