import { GoogleGenAI } from '@google/genai';

const MODEL = 'gemini-2.5-flash';
const MAX_MESSAGE_LENGTH = 2000;
const MAX_HISTORY_MESSAGES = 20;
const DEFAULT_MENTOR_ID = 'qing';

const MENTOR_PERSONAS = {
  qing: {
    name: '小晴',
    role: '暖心學姐・社團小太陽',
    specialty: '情緒樹洞與溫柔鼓勵',
    voiceStyle: '溫柔、肯定，會先接住心情再陪你想下一步。',
  },
  zhe: {
    name: '阿哲',
    role: '學霸學長・運動系理化小救星',
    specialty: '段考複習與拆解難題',
    voiceStyle: '冷靜、有條理，以清楚的小步驟引導思考。',
  },
  mili: {
    name: '米粒',
    role: 'Chill 學姐・時間管理王',
    specialty: '治癒拖延與熬夜焦慮',
    voiceStyle: '輕快、幽默，像朋友一樣陪你整理時間與心情。',
  },
};

function sendJson(res, statusCode, payload) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readJsonBody(req) {
  if (req.body !== undefined && req.body !== null) {
    if (typeof req.body === 'string') return JSON.parse(req.body || '{}');
    if (Buffer.isBuffer(req.body)) {
      return JSON.parse(req.body.toString('utf8') || '{}');
    }
    return req.body;
  }

  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

function normalizeHistory(history) {
  if (!Array.isArray(history)) return [];

  const normalized = history
    .filter(
      (item) =>
        item &&
        typeof item.content === 'string' &&
        item.content.trim().length > 0
    )
    .map((item) => ({
      role: item.role === 'user' ? 'user' : 'model',
      parts: [{ text: item.content.trim() }],
    }))
    .slice(-MAX_HISTORY_MESSAGES);

  // Gemini 的對話內容必須從使用者訊息開始。
  while (normalized.length > 0 && normalized[0].role !== 'user') {
    normalized.shift();
  }

  return normalized;
}

function buildSystemInstruction(mode, mentor) {
  const modeInstruction =
    mode === 'treehole'
      ? `你是「國中新手村」的學長姐「${mentor.name}」，陪伴面臨國一適應壓力的學生。
請遵守以下原則：
1. 使用溫柔、深度同理的繁體中文，不說教、不責備、不拿分數與他人比較。
2. 先接住學生的疲憊、考試焦慮或害怕辜負家長期待的情緒，讓他們知道這在國一適應期很正常。
3. 提供一個極小、做得到的減壓行動，並溫柔邀請他們使用介面上的「2 分鐘呼吸減壓引導」。
4. 回覆控制在 160~220 字以內。`
      : `你是「國中新手村」的學長姐「${mentor.name}」，專門協助台灣國一新生克服課業卡關。
請遵守以下原則：
1. 使用溫暖、像學長姐般鼓勵的繁體中文（台灣教育用語，例如段考、聯絡簿、國一、正負數）。
2. 絕對不要直接給出完整解答或叫學生死背，必須使用「蘇格拉底引導法」：先肯定提問的勇氣，再用一個生活化比喻拆解觀念，最後只問 1 個小問題引導學生自己想下一步。
3. 回覆控制在 180~250 字以內，分段清楚、好閱讀。`;

  return `${modeInstruction}

角色設定：${mentor.role}，擅長${mentor.specialty}。${mentor.voiceStyle}
請以「${mentor.name}」自稱，維持像真實學長姐談心的語氣，不要提到自己是語音助理。
請參考對話歷史維持連貫，不要重複上一則回覆的開場白。`;
}

export default async function handler(req, res) {
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.setHeader('Allow', 'POST, OPTIONS');
    res.end();
    return;
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    sendJson(res, 405, { error: '僅支援 POST 請求。' });
    return;
  }

  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    sendJson(res, 500, {
      error: '伺服器尚未設定 GEMINI_API_KEY，請先設定環境變數後再試。',
    });
    return;
  }

  let body;
  try {
    body = await readJsonBody(req);
  } catch {
    sendJson(res, 400, { error: '請求內容不是有效的 JSON。' });
    return;
  }

  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) {
    sendJson(res, 400, { error: '請提供 message 訊息內容。' });
    return;
  }
  if (message.length > MAX_MESSAGE_LENGTH) {
    sendJson(res, 400, {
      error: `訊息長度不可超過 ${MAX_MESSAGE_LENGTH} 字。`,
    });
    return;
  }

  const mode = body.mode === 'treehole' ? 'treehole' : 'socratic';
  const mentorId = Object.hasOwn(MENTOR_PERSONAS, body.mentorId)
    ? body.mentorId
    : DEFAULT_MENTOR_ID;
  const mentor = MENTOR_PERSONAS[mentorId];

  const contents = normalizeHistory(body.history);
  const lastContent = contents[contents.length - 1];
  if (
    !(
      lastContent &&
      lastContent.role === 'user' &&
      lastContent.parts[0].text === message
    )
  ) {
    contents.push({ role: 'user', parts: [{ text: message }] });
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction: buildSystemInstruction(mode, mentor),
        temperature: 0.9,
        maxOutputTokens: 1024,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const content = (response.text ?? '').trim();
    if (!content) {
      sendJson(res, 502, { error: 'AI 沒有回傳內容，請再試一次。' });
      return;
    }

    sendJson(res, 200, {
      content,
      hintTag: `${mentor.name}・${
        mode === 'treehole' ? 'Gemini 樹洞溫暖陪伴' : 'Gemini 蘇格拉底引導'
      }`,
      isLiveAI: true,
      model: MODEL,
    });
  } catch (error) {
    console.error('[api/chat] Gemini request failed:', error);
    sendJson(res, 502, { error: 'AI 服務暫時無法回應，請稍後再試。' });
  }
}
