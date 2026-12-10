import { resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { pathToFileURL } from 'node:url'
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

type ChatHandler = (
  req: IncomingMessage,
  res: ServerResponse
) => Promise<void> | void

/**
 * 讓 `npm run dev` / `npm run preview` 也能直接使用 `api/chat.js`。
 * 部署到 Vercel 時，Vercel 會自動把 api/ 目錄變成 Serverless Function。
 */
function localChatApiPlugin(geminiApiKey?: string): Plugin {
  const attach = (middlewares: Connect.Server) => {
    middlewares.use('/api/chat', (req, res) => {
      if (geminiApiKey && !process.env.GEMINI_API_KEY) {
        process.env.GEMINI_API_KEY = geminiApiKey
      }

      const moduleUrl = pathToFileURL(
        resolve(process.cwd(), 'api/chat.js')
      ).href

      void import(moduleUrl)
        .then((module: { default: ChatHandler }) => module.default(req, res))
        .catch((error) => {
          console.error('[api/chat] local handler failed:', error)
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
          }
          res.end(JSON.stringify({ error: '伺服器無法處理聊天請求。' }))
        })
    })
  }

  return {
    name: 'local-chat-api',
    configureServer(server) {
      attach(server.middlewares)
    },
    configurePreviewServer(server) {
      attach(server.middlewares)
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', ['VITE_', 'VERCEL', 'GEMINI_'])
  const base =
    env.VITE_BASE_PATH || (env.VERCEL ? '/' : '/Junior-High-Starter-Village/')

  return {
    plugins: [
      react(),
      tailwindcss(),
      localChatApiPlugin(env.GEMINI_API_KEY),
    ],
    base,
  }
})
