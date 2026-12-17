import { resolve } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { pathToFileURL } from 'node:url'
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

type ApiHandler = (
  req: IncomingMessage,
  res: ServerResponse
) => Promise<void> | void

/**
 * 讓 `npm run dev` / `npm run preview` 也能直接使用 api/ 下的 Serverless Functions。
 * 部署到 Vercel 時，Vercel 會自動把 api/ 目錄變成 Serverless Function。
 */
function localApiPlugin(geminiApiKey?: string): Plugin {
  const attachHandler = (
    middlewares: Connect.Server,
    route: string,
    fileName: string
  ) => {
    middlewares.use(route, (req, res) => {
      if (geminiApiKey && !process.env.GEMINI_API_KEY) {
        process.env.GEMINI_API_KEY = geminiApiKey
      }

      const moduleUrl = pathToFileURL(resolve(process.cwd(), `api/${fileName}`)).href

      void import(moduleUrl)
        .then((module: { default: ApiHandler }) => module.default(req, res))
        .catch((error) => {
          console.error(`[${route}] local handler failed:`, error)
          if (!res.headersSent) {
            res.statusCode = 500
            res.setHeader('Content-Type', 'application/json; charset=utf-8')
          }
          res.end(JSON.stringify({ error: '伺服器無法處理請求。' }))
        })
    })
  }

  const attach = (middlewares: Connect.Server) => {
    attachHandler(middlewares, '/api/chat', 'chat.js')
    attachHandler(middlewares, '/api/classify-step', 'classify-step.js')
  }

  return {
    name: 'local-api',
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
    plugins: [react(), tailwindcss(), localApiPlugin(env.GEMINI_API_KEY), {
      name: 'dev-hmr',
      apply: 'serve',
      transformIndexHtml(html) {
        return html.replace("connect-src 'self';", "connect-src 'self' ws://localhost:* ws://127.0.0.1:*;")
      },
    }],
    base,
  }
})
