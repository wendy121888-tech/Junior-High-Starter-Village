import type { RadarDimensionKey, MicroTask, ProgressLogEntry } from './village.ts'

export const GROWTH_STORAGE_KEY = 'jh_village_growth_v2'
export type DateKey = string
export const emotionIds = [
  'happy', 'excited', 'relaxed', 'calm', 'confident', 'tired',
  'worried', 'nervous', 'sad', 'angry', 'frustrated', 'lonely',
] as const

interface Identified { id: string }
interface Scorable extends Identified {
  dimension: RadarDimensionKey
  scoringVersion: number
}

export interface CustomAction extends Identified {
  title: string
  dimension: RadarDimensionKey
  archived: boolean
}

export interface DailyAction extends Scorable {
  // Stable task ID, independent of the UI entry point and current catalog.
  titleSnapshot: string
  source: 'preset' | 'custom' | 'breathing'
  completed: boolean
  creditId?: string
}

export interface GradeEntry extends Identified {
  subject: string
  assessmentType: string
  score: number
  maxScore: number
  note?: string
}

export interface EmotionEntry extends Identified {
  emotionIds: (typeof emotionIds[number])[]
  note?: string
}

export interface SmallProgressEntry extends Scorable {
  text: string
  evidenceOrigin: 'student_self_report'
  linkedActionId?: string
  legacyId?: string
}

export interface CalendarEvent extends Identified {
  title: string
  type: 'exam' | 'homework' | 'school' | 'activity' | 'personal' | 'other'
  startTime?: string
  endTime?: string
  note?: string
}

export interface StarterEvidence extends Identified { source: 'starter_checklist' }

export interface DailyItems {
  actions: DailyAction
  grades: GradeEntry
  emotions: EmotionEntry
  smallProgress: SmallProgressEntry
  events: CalendarEvent
  starterEvidence: StarterEvidence
}
export type Collection = keyof DailyItems
export type DailyGrowthRecord = { date: DateKey } & {
  [K in Collection]: DailyItems[K][]
}

export interface GrowthStoreV2 {
  schemaVersion: 2
  revision: number
  days: Record<DateKey, DailyGrowthRecord>
  customActions: CustomAction[]
  formatVersion?: 1
  createdAt?: string
  updatedAt?: string
  revokedLegacyIds?: string[]
  legacy?: LegacyArchive
  migration?: MigrationManifest
}

export interface LegacyArchive {
  xp?: number
  tasks?: MicroTask[]
  logs?: ProgressLogEntry[]
  checkedIds?: string[]
  demoIds?: string[]
}

export interface MigrationManifest {
  version: 1
  sourceVersion: 1
  status: 'prepared'
  sourceCount: number
  archivedCount: number
  mappings: {
    source: 'logs' | 'evidence'
    sourceId: string
    targetId: string
    originalDate: DateKey
  }[]
}
