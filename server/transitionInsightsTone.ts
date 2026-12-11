import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { pathToFileURL } from 'node:url';
import {
  readTransitionToneRequest, readTransitionToneResponse, transitionToneOptions,
  transitionToneHost, transitionToneOrigin, transitionTonePath, transitionTonePort, type TransitionTone,
} from '../src/services/transitionInsights/toneContract.ts';

const bodyLimit = 2048;

export const systemInstruction = [
  '你協助調整國一學生會讀到的既有回饋。使用自然、簡潔、尊重且具同理心的繁體中文。',
  '只從各欄的候選句逐字擇一。語意不明時選原句，保留學生的自主選擇。',
  '不責備、比較或貼標籤，不做心理診斷，不新增學生事實、成長成果、教育成效、行動建議、理論或引用。',
  '維持原有的支持策略、安全判斷及分享權限，不要求提供私密資料。',
  '只回傳 empathyOpening 與 reflectionPrompt 兩個字串欄位的 JSON，不輸出 Markdown、HTML 或其他格式。',
].join('\n');

type Generate = (input: TransitionTone, signal: AbortSignal) => Promise<string | undefined>;

async function readPayload(req: IncomingMessage) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    const bytes = Buffer.from(chunk);
    size += bytes.length;
    if (size > bodyLimit) {
      req.resume();
      return { tooLarge: true } as const;
    }
    chunks.push(bytes);
  }
  try {
    return { payload: readTransitionToneRequest(JSON.parse(Buffer.concat(chunks).toString('utf8'))) };
  } catch {
    return {};
  }
}

function reply(res: ServerResponse, status: number, body?: TransitionTone) {
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = status;
  if (!body) return res.end();
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

export function createLocalToneHandler({
  mode, generate, timeoutMs = 3500,
}: { mode: 'mock' | 'gemini'; generate?: Generate; timeoutMs?: number }) {
  let liveCalls = 0;
  let nextAllowed = 0;
  let inFlight = false;
  return async (req: IncomingMessage, res: ServerResponse) => {
    if (req.headers.host !== transitionToneHost + ':' + transitionTonePort ||
        req.headers.origin !== transitionToneOrigin) return reply(res, 403);
    if (req.url !== transitionTonePath) return reply(res, 404);
    res.setHeader('Access-Control-Allow-Origin', transitionToneOrigin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Expose-Headers', 'X-Transition-Mode');
    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'POST');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
      return reply(res, 204);
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'POST, OPTIONS');
      return reply(res, 405);
    }
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json') return reply(res, 415);
    if (Number(req.headers['content-length']) > bodyLimit) {
      req.resume();
      return reply(res, 413);
    }

    try {
      const decoded = await readPayload(req);
      if (decoded.tooLarge) return reply(res, 413);
      if (!decoded.payload) return reply(res, 400);
      const payload = decoded.payload;
      let tone: TransitionTone | undefined;
      if (mode === 'mock') {
        const options = transitionToneOptions(payload);
        tone = { empathyOpening: options.empathyOpening[1], reflectionPrompt: options.reflectionPrompt[1] };
      } else {
        if (!generate) return reply(res, 503);
        if (inFlight || liveCalls >= 6 || Date.now() < nextAllowed) return reply(res, 429);
        liveCalls += 1;
        inFlight = true;
        nextAllowed = Date.now() + 10_000;
        const controller = new AbortController();
        const abort = () => controller.abort();
        res.once('close', abort);
        const timer = setTimeout(abort, timeoutMs);
        try {
          const raw = await generate(payload, controller.signal);
          if (controller.signal.aborted) return reply(res, 504);
          tone = raw && raw.length <= bodyLimit ? readTransitionToneResponse(JSON.parse(raw), payload) : undefined;
        } finally {
          clearTimeout(timer);
          res.off('close', abort);
          inFlight = false;
        }
      }
      if (!tone) return reply(res, 502);
      res.setHeader('X-Transition-Mode', mode);
      return reply(res, 200, tone);
    } catch {
      return reply(res, 502);
    }
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  // This release only ships the local simulation entry point.
  const server = createServer({ requestTimeout: 8000, headersTimeout: 4000 }, createLocalToneHandler({ mode: 'mock' }));
  server.listen(transitionTonePort, transitionToneHost);
}
