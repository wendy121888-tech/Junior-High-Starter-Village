import { DEFAULT_MENTOR_ID, MENTORS, MentorId } from '../data/mentors';
import { ChatMessage, CompanionMode } from '../types/village';
import { CompanionReplyResult } from './aiService';

const REPEAT_USER_HINTS = [
  '我看到你又提到這件事，代表它真的讓你很在意。',
  '你連續問了類似的困惑，這很正常，我換個更好懂的方式陪你看。',
  '這題卡住你一陣子了，我們換一個小角度試試。',
];

const EMPATHY_OPENERS = [
  '聽起來你現在真的有點累，這種感覺很可以理解。',
  '我先接住你一下，遇到這種狀況會煩躁很正常。',
  '謝謝你願意說出來，先不用逼自己馬上沒事。',
  '我懂，這時候腦袋亂亂的、心裡卡卡的都很真實。',
];

const ACTION_STEPS = [
  '先做一個 **2 分鐘呼吸減壓**：吸氣 4 秒、停 2 秒、吐氣 6 秒。',
  '現在先做 **10 分鐘小任務**：只做最小的一步就好。',
  '先把事情拆成 **一小步**：只處理眼前這一題或這一件。',
  '先喝口水、伸展一下，再用 **5 分鐘** 試一次就好。',
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]/gu, '')
    .trim();
}

function includesAny(text: string, keywords: string[]): boolean {
  return keywords.some((k) => text.includes(k));
}

function pick<T>(items: T[], seed: number): T {
  return items[seed % items.length];
}

function hashSeed(text: string): number {
  let h = 0;
  for (let i = 0; i < text.length; i += 1) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  return h;
}

function detectEmotion(text: string): boolean {
  return includesAny(text, [
    '焦慮', '緊張', '害怕', '怕', '累', '好累', '煩', '崩潰', '哭', '難過',
    '沮喪', '壓力', '失眠', '熬夜', '擔心', '不安', '生氣', '挫折', '討厭', '想放棄',
  ]);
}

function detectConfusion(text: string): boolean {
  return includesAny(text, [
    '不懂', '看不懂', '不會', '怎麼', '為什麼', '什麼意思', '卡關', '搞混',
    '分不清', '不理解', '如何', '怎辦', '不清楚', '?', '？',
  ]);
}

function detectStudyTopic(text: string): 'math' | 'english' | 'science' | 'chinese' | 'time' | 'social' | 'general' {
  if (includesAny(text, ['數學', '負數', '方程式', '分數', '代數', '幾何', '計算'])) return 'math';
  if (includesAny(text, ['英文', 'english', '單字', '文法', '過去式', '閱讀'])) return 'english';
  if (includesAny(text, ['生物', '理化', '自然', '顯微鏡', '實驗', '科學'])) return 'science';
  if (includesAny(text, ['國文', '文言文', '閱讀測驗', '作文', '成語'])) return 'chinese';
  if (includesAny(text, ['時間', '拖延', '熬夜', '作息', '來不及', '安排', '計畫'])) return 'time';
  if (includesAny(text, ['同學', '朋友', '老師', '家長', '爸媽', '吵架', '社團', '相處'])) return 'social';
  return 'general';
}

function plainExplanation(topic: ReturnType<typeof detectStudyTopic>, userMessage: string): string {
  if (topic === 'math') {
    if (userMessage.includes('負數') || userMessage.includes('減負數')) {
      return '白話一點看：**減掉一個負數**，就像把「欠的」拿走，結果反而會變大，所以會變成加法。';
    }
    return '白話一點看：數學卡關常不是你不行，而是中間少了一個小步驟，我們把題目拆小就會清楚。';
  }
  if (topic === 'english') {
    return '白話一點看：英文不用一次背完，把它當成「看過幾次的熟人」比較有效，先抓一個小規則就好。';
  }
  if (topic === 'science') {
    return '白話一點看：理化/自然題可以先把「看到什麼」和「為什麼會這樣」分成兩步，不用急著背答案。';
  }
  if (topic === 'chinese') {
    return '白話一點看：文言文先抓關鍵字的意思，不用每個字都硬翻，先懂大意就贏一半。';
  }
  if (topic === 'time') {
    return '白話一點看：時間不夠時不是要更拼命，而是先選**最重要的一件**做完，完成感會把節奏拉回來。';
  }
  if (topic === 'social') {
    return '白話一點看：跟人相處卡住很常見，先把想說的話縮成一句短短的請求，壓力會小很多。';
  }
  return '白話一點看：卡關時先不用想整座山，我們只先走下一顆小石頭就好。';
}

function socraticQuestion(topic: ReturnType<typeof detectStudyTopic>): string {
  switch (topic) {
    case 'math':
      return '你願意告訴我，這題是從哪一步開始變亂的嗎？';
    case 'english':
      return '這個單字或文法，你是「看不懂意思」還是「記不起來用法」呢？';
    case 'science':
      return '你覺得題目裡最關鍵的那個詞是哪一個？';
    case 'chinese':
      return '這句裡哪一個字讓你最卡住，我們先從它開始？';
    case 'time':
      return '如果只選一件現在最值得先做的事，你會選哪個？';
    case 'social':
      return '你最希望對方理解你哪一點感受？';
    default:
      return '你現在最想先解決的是哪一小部分？';
  }
}

function treeholeQuestion(topic: ReturnType<typeof detectStudyTopic>): string {
  if (topic === 'time') return '如果現在只做 10 分鐘，你想先從哪件小事開始？';
  if (topic === 'social') return '你希望我先陪你吐吐苦水，還是一起想一句好開口的話？';
  return '你願意跟我說說，現在最讓你不舒服的是哪一點嗎？';
}

function isRepeatedUserMessage(userMessage: string, history: ChatMessage[]): boolean {
  const current = normalize(userMessage);
  if (!current) return false;
  const recentUser = [...history].reverse().find((m) => m.role === 'user');
  return Boolean(recentUser && normalize(recentUser.content) === current);
}

function isSameAsLastAi(reply: string, history: ChatMessage[]): boolean {
  const lastAi = [...history].reverse().find((m) => m.role === 'ai');
  return Boolean(lastAi && normalize(lastAi.content) === normalize(reply));
}

export function buildLocalCompanionReply(
  mode: CompanionMode,
  userMessage: string,
  history: ChatMessage[],
  mentorId: MentorId = DEFAULT_MENTOR_ID
): CompanionReplyResult {
  const mentor = MENTORS[mentorId] ?? MENTORS[DEFAULT_MENTOR_ID];
  const trimmed = userMessage.trim();
  const seed = hashSeed(`${mode}|${mentorId}|${trimmed}|${history.length}`);
  const topic = detectStudyTopic(trimmed);
  const emotional = detectEmotion(trimmed);
  const confused = detectConfusion(trimmed);
  const repeated = isRepeatedUserMessage(trimmed, history);

  const empathy = pick(EMPATHY_OPENERS, seed);
  const repeatHint = pick(REPEAT_USER_HINTS, seed + 1);
  const action = pick(ACTION_STEPS, seed + 2);

  let content: string;
  if (mode === 'treehole') {
    const opener = emotional ? empathy : '謝謝你跟我說這些，我有在認真聽。';
    const middle = repeated
      ? `${repeatHint}\n${plainExplanation(topic, trimmed)}`
      : confused
        ? plainExplanation(topic, trimmed)
        : '你不用一下子把全部做好，光是願意停下來照顧自己就很不容易。';
    const closing = `${action}\n${treeholeQuestion(topic)}`;
    content = `${mentor.name}在這裡陪你。\n${opener}\n${middle}\n${closing}`;
  } else {
    const opener = emotional
      ? `${empathy}`
      : `我看到你願意把問題說出來，這一步已經很棒。`;
    const explain = confused || repeated || topic !== 'general'
      ? plainExplanation(topic, trimmed)
      : '我們不用急著找完整答案，先把問題拆小，腦袋就會輕一點。';
    const loopLine = repeated ? `${repeatHint} ` : '';
    content = `${mentor.name}陪你一起拆解。\n${opener}\n${loopLine}${explain}\n${socraticQuestion(topic)}`;
  }

  if (isSameAsLastAi(content, history)) {
    content = `${content}\n換個小方式：${action}`;
  }

  return {
    content: content.trim(),
    hintTag: `${mentor.name}・${mode === 'treehole' ? '本機暖心陪伴' : '本機引導拆解'}（離線可用）`,
    isLiveAI: false,
  };
}
