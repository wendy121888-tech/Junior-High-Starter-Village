import type { IncomingMessage, ServerResponse } from 'node:http'

// School deployment: keep this entry point independent of the research runtime.
// No environment flag can opt this deployment into the separate research handler.
export default async function handler(_req: IncomingMessage, res: ServerResponse) {
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json')
  res.statusCode = 503
  res.end(JSON.stringify({ code: 'external_ai_disabled' }))
}
