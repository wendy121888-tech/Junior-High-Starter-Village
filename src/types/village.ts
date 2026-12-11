export type RadarDimensionKey =
  | 'time'
  | 'comprehension'
  | 'homework'
  | 'resilience'
  | 'social';

export type RadarScores = Record<RadarDimensionKey, number>;

export interface DimensionMeta {
  key: RadarDimensionKey;
  label: string;
  shortLabel: string;
  description: string;
  color: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
}

export interface MicroTask {
  id: string;
  title: string;
  description: string;
  category: string;
  dimension: RadarDimensionKey;
  points: number;
  xp: number;
  completed: boolean;
}

export interface ProgressLogEntry {
  id: string;
  timestamp: string;
  text: string;
  dimension: RadarDimensionKey;
  points: number;
  source: 'task' | 'custom' | 'ai';
  /** Local calendar date supplied by the student for a completed action. */
  occurredOn?: string;
  evidenceOrigin?: 'student_self_report';
}

export type CompanionMode = 'socratic' | 'treehole';

export interface ChatMessage {
  id: string;
  role: 'user' | 'ai';
  mode: CompanionMode;
  content: string;
  timestamp: string;
  hintTag?: string;
}

export interface WeeklyReportData {
  generatedAt: string;
  isLiveAI: boolean;
  studentLetter: {
    title: string;
    badgeEmoji: string;
    badgeName: string;
    narrative: string;
    conqueredChallenges: string[];
    nextWeekQuest: string;
  };
  parentBridge: {
    headline: string;
    effortTranslation: string;
    highlightPoints: string[];
    encouragementTemplates: [string, string, string];
    shareText: string;
  };
}

export type AppTab = 'dashboard' | 'companion' | 'report';
