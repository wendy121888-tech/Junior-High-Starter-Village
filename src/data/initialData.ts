import {
  DimensionMeta,
  MicroTask,
  ProgressLogEntry,
  RadarDimensionKey,
  RadarScores,
} from '../types/village';

export const DIMENSIONS: DimensionMeta[] = [
  {
    key: 'time',
    label: '時間掌控力',
    shortLabel: '時間掌控',
    description: '放學與社團後安排作息、分段完成任務不熬夜',
    color: '#D97706',
    bgClass: 'bg-amber-50',
    textClass: 'text-amber-700',
    borderClass: 'border-amber-200',
  },
  {
    key: 'comprehension',
    label: '觀念理解度',
    shortLabel: '觀念理解',
    description: '把不會的題目拆解弄懂，而不是死背答案',
    color: '#0D9488',
    bgClass: 'bg-teal-50',
    textClass: 'text-teal-700',
    borderClass: 'border-teal-200',
  },
  {
    key: 'homework',
    label: '作業穩定度',
    shortLabel: '作業穩定',
    description: '按時繳交各項科目作業與整理聯絡簿',
    color: '#4F46E5',
    bgClass: 'bg-indigo-50',
    textClass: 'text-indigo-700',
    borderClass: 'border-indigo-200',
  },
  {
    key: 'resilience',
    label: '情緒韌性',
    shortLabel: '情緒韌性',
    description: '面對小考失常或壓力時能接住自己、深呼吸調適',
    color: '#E11D48',
    bgClass: 'bg-rose-50',
    textClass: 'text-rose-700',
    borderClass: 'border-rose-200',
  },
  {
    key: 'social',
    label: '社交探索力',
    shortLabel: '社交探索',
    description: '在新班級、社團中練習互動與主動求助',
    color: '#059669',
    bgClass: 'bg-emerald-50',
    textClass: 'text-emerald-700',
    borderClass: 'border-emerald-200',
  },
];

export const DIMENSION_MAP: Record<RadarDimensionKey, DimensionMeta> = DIMENSIONS.reduce(
  (acc, item) => {
    acc[item.key] = item;
    return acc;
  },
  {} as Record<RadarDimensionKey, DimensionMeta>
);

export const YESTERDAY_BASELINE_SCORES: RadarScores = {
  time: 54,
  comprehension: 56,
  homework: 60,
  resilience: 52,
  social: 58,
};

export const INITIAL_MICRO_TASKS: MicroTask[] = [
  {
    id: 'task-1',
    title: '準時交齊今日作業',
    description: '把國文習作與數學講義放進書包前袋，一早到校就順利交出',
    category: '日常守備',
    dimension: 'homework',
    points: 6,
    xp: 35,
    completed: true,
  },
  {
    id: 'task-2',
    title: '搞懂一題卡關的數學題',
    description: '不直接抄詳解，弄清楚正負數或一元一次方程式卡在哪一步',
    category: '知識破關',
    dimension: 'comprehension',
    points: 7,
    xp: 45,
    completed: false,
  },
  {
    id: 'task-3',
    title: '深呼吸 2 分鐘接住自己',
    description: '覺得段考或小考好多、腦袋好脹的時候，先停下來呼吸放空 2 分鐘',
    category: '心靈補血',
    dimension: 'resilience',
    points: 6,
    xp: 30,
    completed: false,
  },
  {
    id: 'task-4',
    title: '社團後妥善安排 30 分鐘作息',
    description: '社團回家很累時先吃飯休息，再專心完成最重要的一項功課',
    category: '時間魔法',
    dimension: 'time',
    points: 7,
    xp: 40,
    completed: false,
  },
  {
    id: 'task-5',
    title: '主動問同學或老師一個小問題',
    description: '練習開口借一次筆記或確認明天要考的範圍，不自己一個人硬撐',
    category: '夥伴結盟',
    dimension: 'social',
    points: 5,
    xp: 30,
    completed: false,
  },
];

export const INITIAL_PROGRESS_LOGS: ProgressLogEntry[] = [
  {
    id: 'log-1',
    timestamp: '今天 07:45',
    text: '準時交齊今日作業（比昨天早 10 分鐘整理好書包）',
    dimension: 'homework',
    points: 6,
    source: 'task',
  },
  {
    id: 'log-2',
    timestamp: '昨天 20:30',
    text: '沒有因為英文小考錯 3 題就熬夜硬背，改用字根拆了 5 個單字',
    dimension: 'comprehension',
    points: 4,
    source: 'custom',
  },
];

export const SOCRATIC_PROMPTS = [
  '國一數學「負數減負數」一直搞混怎麼辦？',
  '英文過去式不規則變化好多，背完就忘…',
  '生物課的顯微鏡倍率跟視野方向題目看不懂',
  '國文文言文好多字詞都猜不到意思',
];

export const TREEHOLE_PROMPTS = [
  '今天連續考了三科，覺得自己好笨好累…',
  '社團練完回家都七點半了，作業寫不完好想哭',
  '好怕這次段考退步，回家不知道怎麼面對爸媽',
  '看到隔壁同學都考 95 分，我突然覺得好焦慮',
];

export const RESEARCH_INSIGHTS = [
  {
    stat: '2.86 / 5',
    label: '課業與時間適應度最低',
    detail: '國一科目突然變多且變難，學生最常卡在時間分配與課業跟不上。',
    tone: 'amber',
  },
  {
    stat: '55%',
    label: '陷入高壓與無奈情緒',
    detail: '頻繁小考加上晚間補習或社團，超過半數新生感到身心疲憊。',
    tone: 'rose',
  },
  {
    stat: '50.0%',
    label: '害怕辜負師長與家長期待',
    detail: '45.5% 同時伴隨成績排名不安，越想達標反而越容易失眠熬夜。',
    tone: 'indigo',
  },
  {
    stat: '45.5%',
    label: '最渴望鼓勵而非比較與責備',
    detail: '孩子不是不努力，而是希望父母看見「努力的過程」而不是只問名次。',
    tone: 'emerald',
  },
] as const;
