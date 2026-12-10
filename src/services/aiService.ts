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

function buildMockSocraticReply(input: string): CompanionReplyResult {
  const text = input.toLowerCase();

  if (text.includes('數學') || text.includes('負數') || text.includes('方程') || text.includes('數線')) {
    return {
      hintTag: '蘇格拉底引導・Step 1 拆解意象',
      isLiveAI: false,
      content: `嗨冒險者！剛上國一遇到「正負數」真的很容易頭昏，你願意停下來搞懂它，這本身就是很棒的「觀念理解」微進步喔！✨

我們先不要背「負負得正」的口訣，來玩個小想像：
想像你站在百貨公司的電梯裡，地面 0 樓是大廳，地下室是負數（B1 = -1，B2 = -2）。

如果題目是 3 - (-2)，你可以想成「把阻擋電梯往下 2 層的阻力拿掉」。
👉 **我想先問你一個小小問題**：如果你本來在地下 2 樓（-2），現在按了「往上走 5 層（+5）」，你覺得電梯會停在地面上幾樓，還是地下幾樓呢？跟我說說你的想法，我們一步一步推過去！`,
    };
  }

  if (text.includes('英文') || text.includes('單字') || text.includes('文法') || text.includes('過去式')) {
    return {
      hintTag: '蘇格拉底引導・生活聯想法',
      isLiveAI: false,
      content: `英文動詞突然多出過去式、不規則變化，真的像進了迷宮一樣！先拍拍你，記不起來不是腦袋不好，只是大腦還沒幫它們找到「掛勾」。🌱

我們一次不背全部，先挑出你手邊最常錯的 **3 個動詞** 就好！
比如 ` + '`go -> went`' + `、` + '`eat -> ate`' + `、` + '`see -> saw`' + `。

👉 **小問題挑戰**：你今天早上或放學後做了哪一件事？試著用一句超級簡單的中文（例如「我吃了蛋餅」或「我去社團」）告訴我，我們一起把它變成只有你記得住的「專屬英文例句」！`,
    };
  }

  if (text.includes('生物') || text.includes('顯微鏡') || text.includes('自然') || text.includes('理化')) {
    return {
      hintTag: '蘇格拉底引導・圖像轉換法',
      isLiveAI: false,
      content: `顯微鏡題目最愛考「影像顛倒」跟「移動方向」，超多人第一次寫都會被騙到，卡關完全正常！🔬

教你新手村的小秘訣：**拿一張小便條紙，在上面寫一個「p」或畫一個偏向右上角的圓點**，然後把紙轉 ` + '`180 度`' + `。
你會發現，在顯微鏡裡看到的樣子，其實就是把原圖「旋轉 180 度（上下左右都顛倒）」！

👉 **試試看這個問題**：如果我在顯微鏡視野裡看到一隻小草履蟲往「左上方」游走了，為了把玻片追回來視野正中央，你的手應該把玻片往哪個方向推呢？（提示：視野裡看到的方位跟實際玻片移動是相反的喔！）`,
    };
  }

  if (text.includes('國文') || text.includes('文言文') || text.includes('修辭') || text.includes('背')) {
    return {
      hintTag: '蘇格拉底引導・關鍵字拆解',
      isLiveAI: false,
      content: `國一的文言文篇幅一下子拉長，很多字看起來像外星文對吧？沒關係，我們不需要每個字都背翻譯，先抓「主角是誰」跟「他做了什麼動作」就好！📜

👉 **我想邀請你試一個方法**：把你正在看的那一句文言文貼給我，或者告訴我裡面你唯一認得出的 **1～2 個字**。我們一起像玩偵探猜謎一樣，把整句的意思拼出來！`,
    };
  }

  return {
    hintTag: '蘇格拉底引導・切小塊策略',
    isLiveAI: false,
    content: `謝謝你把卡關的地方說出來！剛升上國中，科目變多、深度變深，遇到「看不懂」並不是你的問題，而是你正在挑戰比小學更難的新地圖。🧭

為了不讓題目把我們淹沒，我們先做一個動作：**把這題切成「我知道的部分」和「卡住的那一小步」**。

👉 **告訴小光**：這題裡面，題目要你求的最後答案是什麼？或是哪一個名詞／步驟是你一看到就皺眉頭的？我們從那個最小的地方開始拆解！`,
  };
}

function buildMockTreeholeReply(input: string): CompanionReplyResult {
  const text = input.toLowerCase();

  if (text.includes('社團') || text.includes('晚') || text.includes('累') || text.includes('熬夜') || text.includes('寫不完')) {
    return {
      hintTag: '樹洞接住你・能量回血中',
      isLiveAI: false,
      content: `辛苦了，剛從社團或補習回到家一定全身都快沒電了吧 🫂。
好多國一新生跟你一樣，白天上七、八節課，放學還要練社團、面對寫不完的功課，覺得時間完全不夠用，這真的不是你不夠努力，而是每天的任務量突然暴增了。

今天晚上我們先不當滿分超人！
1. 先喝口溫水、洗個澡讓身體降溫。
2. 看看待辦清單，只挑「明天一定要交」的那 1 項完成就好，剩下的明天早自習再處理。
3. 如果腦袋還在轉，點右邊（或下方）的 **「2 分鐘呼吸減壓引導」**，我們一起慢慢吐氣把今天的緊繃放下來 🌿。`,
    };
  }

  if (text.includes('爸媽') || text.includes('父母') || text.includes('期待') || text.includes('比較') || text.includes('95') || text.includes('排名')) {
    return {
      hintTag: '樹洞接住你・看見真正的自己',
      isLiveAI: false,
      content: `抱抱你，這種「怕讓爸媽失望」還有「看到別人考很好就突然好慌」的感覺，其實有超過一半的國一同學都在偷偷承受著 💙。

但小光想提醒你一件很重要的事：**一次小考或段考的紅字，只能代表「這幾個題型現在還沒熟」，絕對不能代表你這個人夠不夠好。**
你今天願意打開新手村記錄自己、也沒有放棄學習，這份「想把事情做好」的心意本身就已經很值得被肯定了。

等一下我們也可以去「溫暖週報」分頁，讓系統把你這週付出的努力翻譯成爸媽看得懂的語言，替你傳達「我其實很努力，只是需要一點鼓勵」的心聲喔！現在先陪小光做 2 分鐘深呼吸吧 🌬️。`,
    };
  }

  return {
    hintTag: '樹洞接住你・情緒安全屋',
    isLiveAI: false,
    content: `我在這裡聽你說，不用急著振作起來也沒關係 🕯️。
升上國一的這段適應期，科目變多、考試變頻繁，心裡感到好煩、好無奈，甚至想哭，都是非常真實而且正常的反應——你已經撐過好多個忙碌的白天了。

在這個壓力樹洞裡，沒有分數排名、也沒有人會責備你。
現在請把肩膀放下來一點點，試著按下旁邊的 **「開始 2 分鐘呼吸減壓」**，跟著光圈吸氣、慢慢吐氣。只要照顧好此刻的自己，今天就算完成一項超重要的勇者任務了！✨`,
  };
}

function buildMentorMockReply(
  mode: CompanionMode,
  input: string,
  mentorId: MentorId
): CompanionReplyResult {
  const reply =
    mode === 'socratic'
      ? buildMockSocraticReply(input)
      : buildMockTreeholeReply(input);
  const mentor = MENTORS[mentorId];
  const greetingByMentor: Record<MentorId, string> = {
    qing: '嗨，我是小晴。今天的心情和小進步，都可以放心說給我聽。',
    zhe: '我是阿哲，我們把卡關拆成條件、步驟，再一起確認。',
    mili: '米粒上線！先把一大團煩惱縮成一小口，不用跟待辦清單硬碰硬。',
  };

  return {
    ...reply,
    hintTag: `${mentor.name}・${reply.hintTag}`,
    content: `${greetingByMentor[mentorId]}\n\n${reply.content.replaceAll('小光', mentor.name)}`,
  };
}

export async function getCompanionReply(
  mode: CompanionMode,
  userMessage: string,
  history: ChatMessage[],
  apiKey?: string,
  mentorId: MentorId = DEFAULT_MENTOR_ID
): Promise<CompanionReplyResult> {
  const trimmedKey = apiKey?.trim();

  if (!trimmedKey) {
    // 模擬稍微自然的思考延遲
    await new Promise((resolve) => setTimeout(resolve, 450));
    return buildMentorMockReply(mode, userMessage, mentorId);
  }

  try {
    const genAI = new GoogleGenerativeAI(trimmedKey);
    const model = genAI.getGenerativeModel({ model: GEMINI_MODEL });
    const mentor = MENTORS[mentorId];

    const systemInstruction =
      mode === 'socratic'
        ? `你是「國中新手村」的學長姐「${mentor.name}」，專門協助台灣國一新生克服課業卡關。
請遵守以下原則：
1. 使用溫暖、像學長姐般鼓勵的繁體中文（台灣教育用語，例如段考、聯絡簿、國一、正負數）。
2. 絕對不要直接給出完整解答或叫學生死背，必須使用「蘇格拉底引導法」：先肯定提問的勇氣，再用一個生活化比喻拆解觀念，最後只問 1 個小問題引導學生自己想下一步。
3. 回覆控制在 180~250 字以內，分段清楚、好閱讀。`
        : `你是「國中新手村」的學長姐「${mentor.name}」，陪伴面臨國一適應壓力的學生。
請遵守以下原則：
1. 使用溫柔、深度同理的繁體中文，不說教、不責備、不拿分數與他人比較。
2. 先接住學生的疲憊、考試焦慮或害怕辜負家長期待的情緒，讓他們知道這在國一適應期很正常。
3. 提供一個極小、做得到的減壓行動，並溫柔邀請他們使用介面上的「2 分鐘呼吸減壓引導」。
4. 回覆控制在 160~220 字以內。`;
    const mentorInstruction = `角色設定：${mentor.role}，擅長${mentor.specialty}。${mentor.voiceStyle}
請以「${mentor.name}」自稱，維持像真實學長姐談心的語氣，不要提到自己是語音助理。`;

    const recentContext = history
      .slice(-4)
      .map((m) => `${m.role === 'user' ? '學生' : mentor.name}：${m.content}`)
      .join('\n');

    const prompt = `${systemInstruction}

${mentorInstruction}

近期對話：
${recentContext || '（新對話開始）'}

學生現在說：${userMessage}`;

    const result = await model.generateContent(prompt);
    const text = result.response.text();

    return {
      content: text.trim(),
      hintTag: `${mentor.name}・${mode === 'socratic' ? 'Gemini 蘇格拉底引導' : 'Gemini 樹洞溫暖陪伴'}`,
      isLiveAI: true,
    };
  } catch (err) {
    console.warn('Gemini API fallback to mock:', err);
    const fallback = buildMentorMockReply(mode, userMessage, mentorId);
    return {
      ...fallback,
      hintTag: `${fallback.hintTag}（API 連線異常，已自動切換離線演示）`,
    };
  }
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
