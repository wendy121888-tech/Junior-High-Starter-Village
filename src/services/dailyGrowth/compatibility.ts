import type { GrowthStoreV2 } from '../../types/dailyGrowth.ts'
import type { MicroTask, ProgressLogEntry, RadarDimensionKey } from '../../types/village.ts'
import { selectWeeklyActionRecords } from '../transitionInsights/actionEvidence.ts'
import { updateDay } from './operations.ts'
import { getDailyRecord } from './selectors.ts'
import { selectScorableActions } from './scoring.ts'

export const breathingId = 'task-3'

export function checkCredits(store: GrowthStoreV2) {
  for (const date of Object.keys(store.days)) selectScorableActions(store, date)
}

export function projectGrowth(store: GrowthStoreV2, date: string, definitions: MicroTask[], now: Date) {
  const day = getDailyRecord(store, date)
  const tasks = definitions.map(task => {
    const action = day?.actions.find(a => a.id === task.id)
    return { ...task, title: action?.titleSnapshot ?? task.title, dimension: action?.dimension ?? task.dimension,
      completed: action?.completed ?? false }
  })
  const checked = new Set(store.legacy?.checkedIds?.filter(id => !store.revokedLegacyIds?.includes(id)))
  const milestones: { itemId: string; occurredOn: string }[] = []
  const evidence: ProgressLogEntry[] = []
  const logs: ProgressLogEntry[] = []
  for (const record of Object.values(store.days)) {
    for (const item of record.starterEvidence) {
      checked.add(item.id)
      milestones.push({ itemId: item.id, occurredOn: record.date })
    }
    for (const item of record.smallProgress) {
      const row: ProgressLogEntry = { id: item.id, text: '', timestamp: record.date, occurredOn: record.date,
        dimension: item.dimension, points: 0, source: 'custom', evidenceOrigin: item.evidenceOrigin }
      if (!item.legacyId && !item.linkedActionId) evidence.push(row)
      if (record.date === date) logs.push({ ...row, text: item.text })
    }
  }
  for (const item of day?.actions ?? []) {
    if (item.completed) logs.push({ id: 'task:' + item.id, timestamp: date, text: item.titleSnapshot,
      dimension: item.dimension, points: 0, source: 'task' })
  }
  const legacy = store.legacy
  const demo = new Set(legacy?.demoIds)
  return { tasks, logs, checkedIds: [...checked], weekly: selectWeeklyActionRecords(evidence, milestones, now),
    archive: [
      ...(legacy?.tasks ?? []).filter(t => t.completed && !demo.has('tasks:' + t.id)).map(t => t.title),
      ...(legacy?.logs ?? []).filter(l => !demo.has('logs:' + l.id)).map(l => l.text),
    ] }
}

export function recordTask(store: GrowthStoreV2, today: string, date: string, task: MicroTask,
  completed: boolean, breathing = false) {
  const old = store.days[date]?.actions.find(item => item.id === task.id)
  if (old?.completed === completed) return store
  return updateDay(store, today, date, 'actions', { op: 'put', item: old ? { ...old, completed } : {
    id: task.id, titleSnapshot: task.title, dimension: task.dimension, completed,
    source: breathing ? 'breathing' : 'preset', creditId: task.id, scoringVersion: 1,
  } })
}

export function recordProgress(store: GrowthStoreV2, today: string, date: string,
  id: string, text: string, dimension: RadarDimensionKey) {
  return updateDay(store, today, date, 'smallProgress', { op: 'put', item: {
    id, text, dimension, scoringVersion: 1, evidenceOrigin: 'student_self_report',
  } })
}

export function recordMilestone(store: GrowthStoreV2, today: string, id: string, checked: boolean) {
  const prior = Object.values(store.days).find(day => day.starterEvidence.some(item => item.id === id))
  if (prior) return checked ? store : updateDay(store, today, prior.date, 'starterEvidence', { op: 'remove', id })
  const ids = store.legacy?.checkedIds
  if (ids?.includes(id) && !store.revokedLegacyIds?.includes(id)) {
    if (checked) return store
    // Keep the migration archive and its counts intact. Represent revocations outside real dates.
    return { ...store, revision: store.revision + 1, revokedLegacyIds: [...store.revokedLegacyIds ?? [], id] }
  }
  return checked ? updateDay(store, today, today, 'starterEvidence', {
    op: 'put', item: { id, source: 'starter_checklist' },
  }) : store
}
