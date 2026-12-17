import { GoogleGenAI } from '@google/genai';

// Release lock. Reopening requires server-side access, quota and privacy controls.
const PAID_API_ENABLED = false;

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

function detectConversationSignals(history = [], message = '') {
  const lastAi = [...history].reverse().find((item) => item?.role === 'model')?.parts?.[0]?.text ?? '';
  const lastUser = [...history].reverse().find((item) => item?.role === 'user')?.parts?.[0]?.text ?? '';
  const norm = (s) => String(s).toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
  const repeated = norm(lastUser) && norm(lastUser) === norm(message);
  const confused = /不懂|看不懂|不會|怎麼|為什麼|什麼意思|卡關|搞混|分不清|如何|怎辦|\?|？/.test(message);
  const emotional = /焦慮|緊張|害怕|怕|累|煩|崩潰|哭|難過|沮喪|壓力|失眠|熬夜|擔心|不安|生氣|挫折|想放棄/.test(message);
  return { repeated, confused, emotional, lastAi };
}

function buildSystemInstruction(mode, mentor, signals = {}) {
  const antiLoop = signals.repeated
    ? '學生連續表達類似困惑：不要重複上次句型，換一個更白話的小比喻，並縮小成更小的一步。'
    : '避免重複上一則回覆的開場白與句型。';
  const confusionRule = signals.confused
    ? '若學生在問「為什麼/不懂/怎麼辦」，先用白話解釋概念或原因，再引導。'
    : '若學生有疑問或卡關，先用白話解釋再引導。';
  const emotionRule = signals.emotional
    ? '學生有情緒：第一句先同理與接住感受，再給下一步。'
    : '若偵測到情緒，先同理再引導。';

  const modeInstruction =
    mode === 'treehole'
      ? `你是「國中新手村」學長姐「${mentor.name}」，陪國一新生聊心情。
規則：
1. 用溫柔繁體中文，${emotionRule}不說教、不比較分數、不貼標籤。
2. ${confusionRule}給 1 個很小、馬上做得到的小行動，優先可用「2 分鐘呼吸減壓」或「10 分鐘小任務」。
3. 每次回覆 3～4 句、100 字以內，分段清楚，可用**重點粗體**，像 LINE 一樣好讀。
4. ${antiLoop}`
      : `你是「國中新手村」學長姐「${mentor.name}」，幫國一新生拆解課業卡關。
規則：
1. 用溫暖繁體中文，像學長姐傳 LINE。${emotionRule}
2. ${confusionRule}不直接給完整答案；用蘇格拉底引導：先肯定，再用白話小比喻拆解，最後只問 1 個小問題。
3. 每次回覆 3～4 句、100 字以內，分段清楚，可用**重點粗體**。
4. ${antiLoop}`;

  return `${modeInstruction}
角色：${mentor.role}，擅長${mentor.specialty}。${mentor.voiceStyle}
以「${mentor.name}」自稱。不要要求或洩漏真實姓名、地址、電話等個資；若學生提到隱私，溫柔提醒只分享讓你舒服的範圍。`;
}

export default async function handler(req, res) {
  if (!PAID_API_ENABLED) {
    sendJson(res, 503, { code: 'external_ai_disabled', error: '外部 AI 服務目前停用。' });
    return;
  }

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

  const signals = detectConversationSignals(contents, message);

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: MODEL,
      contents,
      config: {
        systemInstruction: buildSystemInstruction(mode, mentor, signals),
        temperature: signals.repeated ? 0.95 : 0.85,
        maxOutputTokens: 512,
        thinkingConfig: { thinkingBudget: 0 },
      },
    });

    const content = (response.text ?? '').replace(/\s+$/,'').trim();
    if (!content) {
      sendJson(res, 502, { error: 'AI 沒有回傳內容，請再試一次。' });
      return;
    }

    // 簡單防鬼打牆：若模型仍幾乎重複上一句，請前端可退回本機規則（回傳 502 觸發 fallback）
    const lastAi = signals.lastAi ? String(signals.lastAi).trim() : '';
    if (lastAi && content === lastAi) {
      sendJson(res, 502, { error: 'AI 回覆重複，改用本機陪伴模式。' });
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
  } catch {
    console.error('[api/chat] Model request failed.');
    sendJson(res, 502, { error: 'AI 服務暫時無法回應，請稍後再試。' });
  }
}
