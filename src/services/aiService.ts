import { GoogleGenerativeAI } from '@google/generative-ai';
import { DIMENSION_MAP, DIMENSIONS } from '../data/initialData';
import { DEFAULT_MENTOR_ID, MENTORS, MentorId } from '../data/mentors';
import {
  ChatMessage,
  CompanionMode,
  MicroTask,
  ProgressLogEntry,
  RadarScores,
  WeeklyReportData,
} from '../types/village';
import { buildLocalCompanionReply } from './localCompanionEngine';

export interface CompanionReplyResult {
  content: string;
  hintTag: string;
  isLiveAI: boolean;
}

export interface VisionSceneResult {
  summary: string;
  caution: string;
  actions: string[];
  isLiveAI: boolean;
}

export type VisionSceneExample = 'schedule' | 'exam' | 'contact';

const GEMINI_MODEL = 'gemini-2.5-flash';

export async function getCompanionReply(
  mode: CompanionMode,
  userMessage: string,
  history: ChatMessage[],
  mentorId: MentorId = DEFAULT_MENTOR_ID
): Promise<CompanionReplyResult> {
  const localFallback = (reason?: string): CompanionReplyResult => {
    const local = buildLocalCompanionReply(mode, userMessage, history, mentorId);
    if (reason) {
      console.info('[companion] fallback to local rules:', reason);
    }
    return local;
  };

  // 雙軌式對話：離線時直接走本機規則，避免無效等待。
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return localFallback('offline');
  }

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode,
        mentorId,
        message: userMessage,
        history: history.map((message) => ({
          role: message.role,
          content: message.content,
        })),
      }),
    });

    const contentType = response.headers.get('content-type') ?? '';
    if (!response.ok) {
      const errorBody = contentType.includes('application/json')
        ? ((await response.json().catch(() => null)) as { error?: string } | null)
        : null;
      return localFallback(errorBody?.error ?? `http_${response.status}`);
    }

    if (!contentType.includes('application/json')) {
      return localFallback('non_json_response');
    }

    const data = (await response.json()) as Partial<CompanionReplyResult>;
    if (typeof data.content !== 'string' || !data.content.trim()) {
      return localFallback('invalid_payload');
    }

    return {
      content: data.content.trim(),
      hintTag:
        data.hintTag ??
        `${MENTORS[mentorId].name}・${
          mode === 'socratic' ? 'Gemini 蘇格拉底引導' : 'Gemini 樹洞溫暖陪伴'
        }`,
      isLiveAI: data.isLiveAI !== false,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'unknown_error';
    return localFallback(message);
  }
}

export function buildVisionMockReply(
  example: VisionSceneExample
): VisionSceneResult {
  if (example === 'exam') {
    return {
      isLiveAI: false,
      summary: '這張是段考／小考卷情境，重點是考試科目、考試範圍與本次必做題型。',
      caution: '不要只看分數；要特別留意錯題旁的老師批注、補考或訂正期限，也別把「範圍」和「複習進度」混在一起。',
      actions: [
        '把 3 題以上答錯或不熟的題型標記起來。',
        '確認考卷上的訂正頁數、繳交日期與老師要求。',
        '安排 20 分鐘重做一次，寫下每題的解題關鍵。',
      ],
    };
  }

  if (example === 'contact') {
    return {
      isLiveAI: false,
      summary: '這張是聯絡簿／通知單情境，重點是繳交事項、截止日期和需要家長確認的內容。',
      caution: '最容易漏掉的是「繳交日期、簽名欄、費用或附件」；通知單通常會同時寫實體繳交和線上回覆，別只看其中一種。',
      actions: [
        '確認通知上的截止日，並提前一天設定提醒。',
        '補齊家長簽名、回條或相關附件。',
        '把繳交方式和攜帶物品寫進每天的待辦清單。',
      ],
    };
  }

  return {
    isLiveAI: false,
    summary: '這張是國中新生課表情境，重點是每日科目、上課時間和需要提前準備的工具。',
    caution: '不要只記科目名稱；要特別看節次、特別教室、社團或午休調整，並確認隔天要帶哪些課本與用具。',
    actions: [
      '把明天的科目依節次抄成一行待辦。',
      '把需要的課本、作業與美術／自然用品放進書包。',
      '檢查特別教室或社團時間，提前 10 分鐘出門。',
    ],
  };
}

export async function getVisionSceneReply(
  example: VisionSceneExample,
  imageBase64?: string,
  mimeType?: string,
  apiKey?: string
): Promise<VisionSceneResult> {
  const trimmedKey = apiKey?.trim();

  if (!trimmedKey) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    return buildVisionMockReply(example);
  }

  try {
    const genAI = new GoogleGenerativeAI(trimmedKey);
    const model = genAI.getGenerativeModel({
      model: GEMINI_MODEL,
      generationConfig: { responseMimeType: 'application/json' },
    });
    const mentor = MENTORS[DEFAULT_MENTOR_ID];
    const prompt = `你是「國中新手村」國三學長姐「${mentor.name}」。請解析國一新生提供的課表/考卷/聯絡簿/通知單照片。

輸出純 JSON：
{
  "summary": "1句重點摘要（30字內）",
  "caution": "1句避坑提醒（30字內）",
  "actions": ["1~3個超短可做步驟，每項12字內"]
}

規則：繁體中文、像 LINE 提醒、不確定就寫「無法確認」。情境：${example === 'schedule' ? '課表' : example === 'exam' ? '考卷' : '聯絡簿／通知單'}。`;

    const parts: Array<string | { inlineData: { data: string; mimeType: string } }> = [
      prompt,
    ];
    if (imageBase64 && mimeType) {
      parts.push({ inlineData: { data: imageBase64, mimeType } });
    }

    const result = await model.generateContent(parts);
    const parsed = JSON.parse(result.response.text()) as {
      summary?: string;
      caution?: string;
      actions?: string[];
    };

    return {
      summary: parsed.summary?.trim() || '無法確認照片中的關鍵資訊。',
      caution: parsed.caution?.trim() || '請補拍清楚完整的畫面，再確認細節。',
      actions: Array.isArray(parsed.actions)
        ? parsed.actions.filter((action) => action.trim()).slice(0, 3)
        : ['確認照片中的日期、科目與繳交方式。'],
      isLiveAI: true,
    };
  } catch (error) {
    console.warn('Gemini vision scene fallback to mock:', error);
    return buildVisionMockReply(example);
  }
}

function buildMockWeeklyReport(
  scores: RadarScores,
  baseline: RadarScores,
  tasks: MicroTask[],
  logs: ProgressLogEntry[]
): WeeklyReportData {
  const completedTasks = tasks.filter((t) => t.completed);

  const deltas = DIMENSIONS.map((d) => ({
    meta: d,
    delta: scores[d.key] - baseline[d.key],
    score: scores[d.key],
  })).sort((a, b) => b.delta - a.delta);

  const topDim = deltas[0];
  const secondDim = deltas[1];
  const totalDelta = deltas.reduce((sum, d) => sum + Math.max(0, d.delta), 0);

  const conqueredChallenges = [
    ...completedTasks.slice(0, 3).map((t) => `✅ 完成「${t.title}」（${DIMENSION_MAP[t.dimension].shortLabel} +${t.points}）`),
    ...logs
      .filter((l) => l.source !== 'task')
      .slice(0, 2)
      .map((l) => `🌟 我有記下：${l.text}`),
  ];

  if (conqueredChallenges.length === 0) {
    conqueredChallenges.push('🌱 你已經踏進新手村，這就是很棒的開始！');
  }

  const badgeByDim: Record<string, { emoji: string; name: string }> = {
    time: { emoji: '⏳', name: '時間小達人徽章' },
    comprehension: { emoji: '🔍', name: '觀念破關徽章' },
    homework: { emoji: '📘', name: '作業穩穩徽章' },
    resilience: { emoji: '🌿', name: '情緒回血徽章' },
    social: { emoji: '🤝', name: '勇敢連結徽章' },
  };

  const badge = badgeByDim[topDim.meta.key] ?? { emoji: '✨', name: '新手村勇氣徽章' };

  const highlightPoints = [
    `📈 這週總成長 +${totalDelta} 點（只跟昨天比）。`,
    `🌟 最亮的是「${topDim.meta.label}」+${Math.max(0, topDim.delta)}。`,
    completedTasks.length > 0
      ? `🎯 你完成了 ${completedTasks.length} 個小任務，超有行動力。`
      : `🌱 你願意打開新手村看看自己，已經很棒。`,
  ];

  const encouragementTemplates: [string, string, string] = [
    `「我看到你在『${topDim.meta.label}』有進步，真的很努力。」`,
    `「我們先不比名次，你最想被肯定哪個小進步？」`,
    `「這週你很不容易，先休息也沒關係，我挺你。」`,
  ];

  const shareText = `【國中新手村｜本週小進步】
🌱 只跟昨天的自己比

✨ 本週徽章：${badge.emoji} ${badge.name}
📈 總成長：+${totalDelta} 點
🌟 最亮亮點：${topDim.meta.label} +${Math.max(0, topDim.delta)}
🎯 本週完成：${completedTasks.map((t) => t.title).join('、') || '還在暖身中'}

💬 給爸媽的 3 句話：
1. ${encouragementTemplates[0]}
2. ${encouragementTemplates[1]}
3. ${encouragementTemplates[2]}`;

  return {
    generatedAt: new Date().toLocaleTimeString('zh-TW', {
      hour: '2-digit',
      minute: '2-digit',
    }),
    isLiveAI: false,
    studentLetter: {
      title: '你這週有前進，超棒！',
      badgeEmoji: badge.emoji,
      badgeName: badge.name,
      narrative: `這週你真的有努力。你在「${topDim.meta.label}」有進步，總成長 +${totalDelta} 點。**不用跟別人比**，每天一小步就很厲害。下週也一起慢慢來！`,
      conqueredChallenges,
      nextWeekQuest: `🧭 下週小任務：花 10 分鐘練「${secondDim.meta.label}」就好。`,
    },
    parentBridge: {
      headline: '孩子有努力，我們幫你看見',
      effortTranslation: `孩子這週有穩穩前進，特別在「${topDim.meta.label}」更有進步。比起分數，更值得看見的是他願意一步步嘗試。`,
      highlightPoints,
      encouragementTemplates,
      shareText,
    },
  };
}

export async function generateWeeklyReport(
  scores: RadarScores,
  baseline: RadarScores,
  tasks: MicroTask[],
  logs: ProgressLogEntry[],
  apiKey?: string
): Promise<WeeklyReportData> {
  const trimmedKey = apiKey?.trim();
  const mockReport = buildMockWeeklyReport(scores, baseline, tasks, logs);

  if (!trimmedKey) {
    await new Promise((resolve) => setTimeout(resolve, 600));
    return mockReport;
  }

  try {
    const genAI = new GoogleGenerativeAI(trimmedKey);
    const model = genAI.getGenerativeModel({
      model: GEMINI_MODEL,
      generationConfig: { responseMimeType: 'application/json' },
    });

    const summaryPayload = {
      dimensions: DIMENSIONS.map((d) => ({
        name: d.label,
        today: scores[d.key],
        yesterday: baseline[d.key],
        delta: scores[d.key] - baseline[d.key],
      })),
      completedTasks: tasks.filter((t) => t.completed).map((t) => t.title),
      recentLogs: logs.slice(0, 5).map((l) => l.text),
    };

    const prompt = `你是「國中新手村」週報小幫手。根據國一學生本週微進步（只跟自己比，不提排名），輸出純 JSON（繁體中文）。
學生數據：${JSON.stringify(summaryPayload)}

JSON Schema：
{
  "studentLetter": {
    "title": "8~14字短標題",
    "badgeEmoji": "單一 emoji",
    "badgeName": "RPG徽章名（8字內）",
    "narrative": "3~4句、80~120字，像學長姐傳LINE，分段可用**粗體**",
    "conqueredChallenges": ["2~3條，每條15字內，前面可加emoji"],
    "nextWeekQuest": "1句短任務（20字內）"
  },
  "parentBridge": {
    "headline": "10~16字短標題",
    "effortTranslation": "2~3句、60~90字，溫暖好讀",
    "highlightPoints": ["3條，每條18字內"],
    "encouragementTemplates": [
      "非比較式鼓勵1（20字內，含引號）",
      "非比較式鼓勵2（20字內，含引號）",
      "非比較式鼓勵3（20字內，含引號）"
    ]
  }
}`;

    const result = await model.generateContent(prompt);
    const parsed = JSON.parse(result.response.text());

    const templates: [string, string, string] = [
      parsed.parentBridge.encouragementTemplates[0],
      parsed.parentBridge.encouragementTemplates[1],
      parsed.parentBridge.encouragementTemplates[2],
    ];

    const shareText = `【國中新手村｜本週成長溫暖翻譯機】
✨ 本週獲得徽章：${parsed.studentLetter.badgeEmoji} ${parsed.studentLetter.badgeName}

💬 AI 給爸媽的溫暖翻譯：
${parsed.parentBridge.effortTranslation}

📌 本週看得見的努力：
${parsed.parentBridge.highlightPoints.map((p: string) => `• ${p}`).join('\n')}

🌷 本週推薦給爸媽的 3 句非比較式鼓勵：
1. ${templates[0]}
2. ${templates[1]}
3. ${templates[2]}`;

    return {
      generatedAt: new Date().toLocaleTimeString('zh-TW', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      isLiveAI: true,
      studentLetter: parsed.studentLetter,
      parentBridge: {
        ...parsed.parentBridge,
        encouragementTemplates: templates,
        shareText,
      },
    };
  } catch (err) {
    console.warn('Gemini weekly report fallback to mock:', err);
    return mockReport;
  }
}
