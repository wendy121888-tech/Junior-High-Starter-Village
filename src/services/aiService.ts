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

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(
      errorBody?.error ?? `AI 學長姐暫時無法回覆（HTTP ${response.status}）`
    );
  }

  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      '找不到 /api/chat 服務，請確認已使用 Vercel 或支援 Serverless Functions 的環境執行。'
    );
  }

  const data = (await response.json()) as Partial<CompanionReplyResult>;
  if (typeof data.content !== 'string' || !data.content.trim()) {
    throw new Error('AI 回覆格式不正確，請再送出一次。');
  }

  return {
    content: data.content.trim(),
    hintTag:
      data.hintTag ??
      `${MENTORS[mentorId].name}・${
        mode === 'socratic' ? 'Gemini 蘇格拉底引導' : 'Gemini 樹洞溫暖陪伴'
      }`,
    isLiveAI: true,
  };
}

function buildVisionMockReply(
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
    const prompt = `你是「國中新手村」的國三學長姐「${mentor.name}」。請解析七年級新生提供的課表、考卷、聯絡簿、通知單或校園環境照片。

輸出純 JSON，Schema 必須嚴格符合：
{
  "summary": "一句話照片情境摘要，列出重要時間、科目、數字或重點。",
  "caution": "國一新生最容易忽略或搞錯的細節。",
  "actions": ["1～3個簡單可做的準備步驟"]
}

規則：
1. 使用繁體中文與台灣國中用語。
2. 只根據可確認的畫面資訊，不確定就寫「無法確認」。
3. 語氣溫暖直接，像國三學長姐。
4. 行動清單最多 3 個，每項都能立刻做。
情境提示：${example === 'schedule' ? '課表' : example === 'exam' ? '考卷' : '聯絡簿／通知單'}。`;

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
    ...completedTasks.slice(0, 3).map((t) => `完成「${t.title}」，讓「${DIMENSION_MAP[t.dimension].label}」提升 +${t.points} 分`),
    ...logs
      .filter((l) => l.source !== 'task')
      .slice(0, 2)
      .map((l) => `自主紀錄亮點：${l.text}`),
  ];

  if (conqueredChallenges.length === 0) {
    conqueredChallenges.push('踏入新手村並開始覺察自己的學習節奏，這就是改變的第一步！');
  }

  const badgeByDim: Record<string, { emoji: string; name: string }> = {
    time: { emoji: '⏳', name: '時間節奏調音師徽章' },
    comprehension: { emoji: '🔍', name: '觀念破霧探索者徽章' },
    homework: { emoji: '📘', name: '穩定守備小騎士徽章' },
    resilience: { emoji: '🌿', name: '心靈回血療癒師徽章' },
    social: { emoji: '🤝', name: '新手村結盟夥伴徽章' },
  };

  const badge = badgeByDim[topDim.meta.key] ?? { emoji: '✨', name: '新手村勇氣旅人徽章' };

  const highlightPoints = [
    `本週五維度自我成長總計前進了 +${totalDelta} 點（只與昨天的自己比較，不跟他人排名）。`,
    `最亮眼的突破是「${topDim.meta.label}」（${topDim.score} 分，較昨日基準 +${Math.max(0, topDim.delta)}），其次是「${secondDim.meta.label}」（+${Math.max(0, secondDim.delta)}）。`,
    completedTasks.length > 0
      ? `孩子主動勾選並完成了 ${completedTasks.length} 項日常微任務，展現正在練習為自己的學習節奏負責。`
      : `孩子願意在忙碌的國一課業中打開工具、誠實檢視自己的身心狀態。`,
  ];

  const encouragementTemplates: [string, string, string] = [
    `「這週我看見你在『${topDim.meta.label}』比之前更穩了！上國中科目突然變多真的很辛苦，謝謝你沒有放棄，每天都有一點點自己的小進步。」`,
    `「這次考完我們先不看名次，你最希望我幫你慶祝哪一個『你自己覺得有弄懂或有撐過去』的小地方？」`,
    `「我看週報知道你這週很努力在調適作息，今晚早點休息沒關係，不管分數如何，爸媽都很在乎你有沒有好好照顧自己。」`,
  ];

  const shareText = `【國中新手村｜本週成長溫暖翻譯機】
親愛的爸媽，這是我這週在新手村累積的微進步紀錄（只跟昨天的自己比喔 🌱）：

✨ 本週亮點：
• 獲得徽章：${badge.emoji} ${badge.name}
• 最明顯的進步：「${topDim.meta.label}」提升至 ${topDim.score} 分（+${Math.max(0, topDim.delta)}）
• 本週完成：${completedTasks.map((t) => t.title).join('、') || '開始建立每天的小目標紀錄'}

💬 AI 小光給爸媽的溫暖翻譯：
升上國一科目變多、考試節奏變快，其實孩子非常在意你們的期待。這週他不是用熬夜硬撐，而是練習用一個個「微任務」穩住自己！

🌷 本週推薦給爸媽的鼓勵句：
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
      title: '給正在努力適應國中的你：一份專屬冒險捷報',
      badgeEmoji: badge.emoji,
      badgeName: badge.name,
      narrative: `親愛的冒險者，這週辛苦了！從小學跨進「國中新手村」，科目變多、考卷變厚、連社團和補習都擠在一起，能夠每天好好坐下來面對這些變化，其實需要很大的勇氣。這週你的個人雷達圖總共向上推進了 +${totalDelta} 點，特別是在「${topDim.meta.label}」展現了很穩定的成長——不需要一次考一百分，每一次比昨天的自己多前進一小步，都算破關成功！`,
      conqueredChallenges,
      nextWeekQuest: `下週小任務：試著在覺得快被考試追著跑時，先打開「${secondDim.meta.label}」的小練習，每天只給自己 15 分鐘專注就夠了。`,
    },
    parentBridge: {
      headline: '孩子這週沒說出口的努力，我們幫您翻譯出來了',
      effortTranslation: `很多國一新生面臨課業難度跳躍時，心裡最害怕的往往是「辜負爸媽的期待」或「被拿去跟同學排名比較」。從這週的微進步紀錄來看，孩子其實一直在暗暗調整自己的節奏——他選擇把壓力拆成小目標（例如${completedTasks[0]?.title ?? '整理作業與調適情緒'}），這正是建立長期自律與自信最珍貴的起點。`,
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

    const prompt = `你是「國中新手村」的溫暖教育翻譯官。請根據以下國一學生的本週微進步數據（強調只與自己比較、絕不提班級排名），輸出純 JSON 物件（繁體中文、台灣教育情境）。
學生數據：${JSON.stringify(summaryPayload)}

JSON Schema 必須嚴格符合：
{
  "studentLetter": {
    "title": "字串，給學生的信標題",
    "badgeEmoji": "單一 emoji",
    "badgeName": "RPG風格徽章名稱",
    "narrative": "120~160字給學生的溫暖肯定信",
    "conqueredChallenges": ["2~3條本週克服的關卡"],
    "nextWeekQuest": "1句下週溫柔小任務"
  },
  "parentBridge": {
    "headline": "給家長的標題",
    "effortTranslation": "100~140字，將數據翻譯為家長看得見的努力過程",
    "highlightPoints": ["3條具體觀察亮點"],
    "encouragementTemplates": [
      "非比較式鼓勵對話範本1（用引號包起來）",
      "非比較式鼓勵對話範本2（用引號包起來）",
      "非比較式鼓勵對話範本3（用引號包起來）"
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
