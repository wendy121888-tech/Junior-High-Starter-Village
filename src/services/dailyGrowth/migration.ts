import type { LegacyArchive, MigrationManifest } from '../../types/dailyGrowth.ts'
import { isValidDateKey, requireDate } from './dateUtils.ts'
import { createDailyGrowthRecord, createEmptyGrowthStore } from './factory.ts'
import { parseLegacy, type LegacyInput } from './legacyAdapter.ts'
import { assertGrowthStore } from './validation.ts'
import { saveGrowthStore, type GrowthStorage } from './storage.ts'

// Optional XP must come from a separately verified snapshot, never from task totals.
export function previewMigration(input: LegacyInput, today: string, verifiedLegacyXp?: number) {
  requireDate(today)
  const { rows, issues, missing } = parseLegacy(input)
  if (issues.length) return { status: 'blocked' as const, issues, missing }
  const store = createEmptyGrowthStore()
  const archive: Required<Omit<LegacyArchive, 'xp'>> & Pick<LegacyArchive, 'xp'> = {
    tasks: rows.tasks, logs: [], checkedIds: [], demoIds: [],
  }
  if (verifiedLegacyXp !== undefined) archive.xp = verifiedLegacyXp
  const mappings: MigrationManifest['mappings'] = []
  const day = (date: string) => store.days[date] ??= createDailyGrowthRecord(date)
  const trusted = (date: unknown): date is string => isValidDateKey(date) && date <= today
  for (const task of rows.tasks) {
    if (task.id === 'task-1' && task.completed && task.title === '準時交齊今日作業') {
      archive.demoIds.push('tasks:' + task.id)
    }
  }
  rows.logs.forEach((log, index) => {
    const date = log.occurredOn
    if (log.id === 'log-1' || log.id === 'log-2') {
      archive.demoIds.push('logs:' + log.id)
      if (date !== undefined || log.evidenceOrigin !== undefined) issues.push({ source: 'logs', reason: 'unconfirmed', index })
      archive.logs.push(log)
    } else if (date === undefined) {
      archive.logs.push(log)
    } else if (!trusted(date) || log.source !== 'custom' || log.evidenceOrigin !== 'student_self_report') {
      issues.push({ source: 'logs', reason: trusted(date) ? 'unconfirmed' : 'date', index })
    } else {
      const targetId = 'v1:' + log.id
      day(date).smallProgress.push({
        id: targetId, legacyId: log.id, text: log.text, dimension: log.dimension,
        evidenceOrigin: 'student_self_report', scoringVersion: 1,
      })
      mappings.push({ source: 'logs', sourceId: log.id, targetId, originalDate: date })
    }
  })
  const checked = new Set(rows.checked)
  rows.evidence.forEach(({ itemId, occurredOn }, index) => {
    if (!trusted(occurredOn) || !checked.has(itemId)) {
      issues.push({ source: 'evidence', reason: trusted(occurredOn) ? 'unconfirmed' : 'date', index })
      return
    }
    checked.delete(itemId)
    day(occurredOn).starterEvidence.push({ id: itemId, source: 'starter_checklist' })
    mappings.push({ source: 'evidence', sourceId: itemId, targetId: itemId, originalDate: occurredOn })
  })
  if (issues.length) return { status: 'blocked' as const, issues, missing }
  archive.checkedIds = [...checked]
  // A checked ID and its paired evidence describe a single milestone.
  const sourceCount = rows.tasks.length + rows.logs.length + rows.checked.length
  const archivedCount = archive.tasks.length + archive.logs.length + archive.checkedIds.length
  if (!sourceCount && verifiedLegacyXp === undefined) return { status: 'empty' as const, missing }
  store.legacy = archive
  store.migration = { version: 1, sourceVersion: 1, status: 'prepared', mappings, sourceCount, archivedCount }
  try {
    assertGrowthStore(store, today)
  } catch {
    return { status: 'invalid' as const, missing }
  }
  return { status: 'ready' as const, store, missing, sourceCount, archivedCount, importedCount: mappings.length }
}

// Rebuild from the reviewed input. Create only, never merge or replace a V2 key.
export function migrateIfEmpty(storage: GrowthStorage, input: LegacyInput, today: string,
  now: Date, verifiedLegacyXp?: number) {
  const result = previewMigration(input, today, verifiedLegacyXp)
  if (result.status !== 'ready') return result
  return saveGrowthStore(storage, result.store, null, today, now)
}
