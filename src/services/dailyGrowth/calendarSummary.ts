import type { CalendarEvent, EmotionEntry, GrowthStoreV2 } from '../../types/dailyGrowth.ts'
import { monthCells, relativeDate } from './calendar.ts'

type Mood = EmotionEntry['emotionIds'][number]
export const moodLabels: Record<Mood, string> = {
  happy: '😊 開心', excited: '🤩 期待', relaxed: '😌 放鬆', calm: '🙂 平靜',
  confident: '😎 有自信', tired: '😴 疲倦', worried: '😟 擔心', nervous: '😰 緊張',
  sad: '😢 難過', angry: '😠 生氣', frustrated: '😣 挫折', lonely: '😶 孤單',
}

export const eventLabels: Record<CalendarEvent['type'], string> = {
  exam: '📝 考試評量', homework: '📚 作業截止', school: '🏫 校園活動',
  activity: '🎨 社團活動', personal: '⭐ 個人安排', other: '📌 其他事項',
}

function unique<T extends { id: string }>(rows: T[]) {
  return [...new Map(rows.map(row => [row.id, row])).values()]
}

export function daySummary(store: GrowthStoreV2, date: string, today: string) {
  const future = relativeDate(date, today) === 'future'
  const day = store.days[date]
  const actual = !future && day?.date === date ? day : undefined
  const events = unique(day?.date === date ? day.events : []).sort((a, b) =>
    (a.startTime ?? '').localeCompare(b.startTime ?? ''))
  const tasks = new Set(unique(actual?.actions ?? []).filter(a => a.completed).map(a => a.creditId ?? a.id)).size
  const grades = unique(actual?.grades ?? []).length
  const moods = [...new Set(unique(actual?.emotions ?? []).flatMap(row => row.emotionIds))]
  const progress = !!actual?.smallProgress.length
  // Only dated evidence is active. Revoked legacy IDs can have a later, real recheck.
  const milestones = unique(actual?.starterEvidence ?? []).length
  return { tasks, grades, moods, progress, milestones, events }
}

export type DaySummary = ReturnType<typeof daySummary>

export function markers(summary: DaySummary) {
  const { events, tasks, moods, grades, progress, milestones } = summary
  const tags: { icon: string; label: string; count?: number }[] = []
  if (events.length) tags.push({ icon: '📌', count: events.length, label: `行程 ${events.length} 筆` })
  if (tasks) tags.push({ icon: '✓', count: tasks, label: `完成任務 ${tasks} 項` })
  if (moods.length) tags.push({ icon: moodLabels[moods[0]].split(' ')[0], label: moods.map(m => moodLabels[m].split(' ')[1]).join('、') })
  if (grades) tags.push({ icon: '📚', count: grades, label: `成績 ${grades} 筆` })
  if (progress) tags.push({ icon: '★', label: '有小進步' })
  if (milestones) tags.push({ icon: '⚑', label: `新生里程碑 ${milestones} 項` })
  return tags
}

export function monthSummary(store: GrowthStoreV2, month: string, today: string) {
  return monthCells(month).map(date => date ? { date, tags: markers(daySummary(store, date, today)) } : null)
}
