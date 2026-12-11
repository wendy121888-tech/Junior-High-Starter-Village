import { GoogleGenAI, Type } from '@google/genai';

// Release lock. Reopening requires server-side access, quota and privacy controls.
const PAID_API_ENABLED = false;

const MODEL = 'gemini-2.5-flash';
const MAX_TEXT_LENGTH = 60;
const ALLOWED_ABILITIES = new Set([
  'time',
  'comprehension',
  'homework',
  'resilience',
  'social',
]);

const ABILITY_LABELS = {
  time: '時間掌控力',
  comprehension: '觀念理解度',
  homework: '作業穩定度',
  resilience: '情緒韌性',
  social: '社交探索力',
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

function isObviouslyInvalid(text) {
  const trimmed = text.trim();
  if (!trimmed) return true;
  if (/^\d+$/.test(trimmed)) return true;
  if (/^[\p{P}\p{S}\s]+$/u.test(trimmed)) return true;
  if (/^(.)\1{2,}$/u.test(trimmed)) return true; // same char repeated
  if (/^[a-zA-Z]{1,3}$/u.test(trimmed)) return true;
  const lowValue = ['無', '沒有', '沒', '不知道', '隨便', '哈哈', '呵呵', 'test', 'aaa', 'abc', 'qwer', 'asdf'];
  if (lowValue.includes(trimmed.toLowerCase())) return true;
  return false;
}

function buildPrompt(text) {
  return `你是「國中新手村」審核員。判斷國一學生輸入是否為真實、具體、與學習/生活成長相關的小進步，並分類能力。

能力 key（只能選一個）：
- time：時間掌控力
- comprehension：觀念理解度
- homework：作業穩定度
- resilience：情緒韌性
- social：社交探索力

規則：
- 亂碼/純數字/敷衍/無關/太空泛 => 無效。
- 無效：valid=false, ability="none", points=0, feedback 用 1 句溫暖引導（20字內）。
- 有效：valid=true, ability=最適合key, points=4, feedback 用 1 句簡短肯定（20字內，繁體中文）。

學生輸入：「${text}」`;
}

function normalizeResult(parsed) {
  const valid = Boolean(parsed?.valid);
  const ability = typeof parsed?.ability === 'string' ? parsed.ability.trim() : 'none';
  const feedback =
    typeof parsed?.feedback === 'string' && parsed.feedback.trim()
      ? parsed.feedback.trim()
      : valid
        ? '有看見你願意踏出這一步，這樣就很棒。'
        : '可以再寫具體一點你做了什麼小行動，我會幫你記錄。';

  if (!valid) {
    return { valid: false, ability: 'none', points: 0, feedback };
  }

  if (!ALLOWED_ABILITIES.has(ability)) {
    // fallback: if model says valid but unknown ability, treat as invalid to avoid wrong scoring
    return {
      valid: false,
      ability: 'none',
      points: 0,
      feedback: '我有看到你的輸入，但還不確定它屬於哪個能力。可以再描述得更具體一點嗎？',
    };
  }

  return { valid: true, ability, points: 4, feedback };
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

  const text = typeof body.text === 'string' ? body.text.trim() : '';
  if (!text) {
    sendJson(res, 400, { error: '請輸入你今天的一小步。' });
    return;
  }
  if (text.length > MAX_TEXT_LENGTH) {
    sendJson(res, 400, { error: `內容不可超過 ${MAX_TEXT_LENGTH} 字。` });
    return;
  }

  // Fast local guardrail to reduce obvious spam scoring attempts.
  if (isObviouslyInvalid(text)) {
    sendJson(res, 200, {
      valid: false,
      ability: 'none',
      points: 0,
      feedback: '這次輸入看起來有點太簡短或不夠具體。試試寫下你實際做的一個小行動，例如「整理了書包」或「複習 10 分鐘英文」。',
    });
    return;
  }

  try {
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: MODEL,
      contents: [{ role: 'user', parts: [{ text: buildPrompt(text) }] }],
      config: {
        temperature: 0.2,
        maxOutputTokens: 256,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            valid: { type: Type.BOOLEAN },
            ability: {
              type: Type.STRING,
              description: 'one of: time, comprehension, homework, resilience, social, none',
            },
            points: { type: Type.INTEGER },
            feedback: { type: Type.STRING },
          },
          required: ['valid', 'ability', 'points', 'feedback'],
        },
      },
    });

    const raw = (response.text ?? '').trim();
    if (!raw) {
      sendJson(res, 502, { error: 'AI 沒有回傳結果，請再試一次。' });
      return;
    }

    let parsed;
    try {
      parsed = JSON.parse(raw);
    } catch {
      sendJson(res, 502, { error: 'AI 回傳格式異常，請再試一次。' });
      return;
    }

    const result = normalizeResult(parsed);
    // Final safety clamp: valid entries always award exactly 4 points.
    if (result.valid) result.points = 4;
    sendJson(res, 200, result);
  } catch {
    console.error('[api/classify-step] Model request failed.');
    sendJson(res, 502, { error: 'AI 服務暫時無法辨識，請稍後再試。' });
  }
}
