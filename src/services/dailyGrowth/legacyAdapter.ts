import type { MicroTask, ProgressLogEntry } from '../../types/village.ts'
import { isStoredProgressLog, isStoredTask } from '../transitionInsights/progressStorage.ts'
import { CHECKLIST_EVIDENCE_KEY, CHECKLIST_STATUS_KEY, type ChecklistEvidence } from '../transitionInsights/actionEvidence.ts'
import { storageFault, type GrowthStorage } from './storage.ts'
import { assertJsonData, exactFields, validId } from './validation.ts'

export const legacyKeys = Object.freeze({
  tasks: 'jh_village_tasks_v1',
  logs: 'jh_village_logs_v1',
  checked: CHECKLIST_STATUS_KEY,
  evidence: CHECKLIST_EVIDENCE_KEY,
})
type Source = keyof typeof legacyKeys
export type LegacyInput = Partial<Record<Source, string | null>>
export interface LegacyRows {
  tasks: MicroTask[]
  logs: ProgressLogEntry[]
  checked: string[]
  evidence: ChecklistEvidence[]
}
export type LegacyIssue = { source: Source; reason: 'malformed' | 'invalid' | 'duplicate' | 'date' | 'unconfirmed'; index?: number }

export function readLegacy(storage: Pick<GrowthStorage, 'getItem'>) {
  const input: LegacyInput = {}
  try {
    for (const name of Object.keys(legacyKeys) as Source[]) input[name] = storage.getItem(legacyKeys[name])
    return { status: 'read' as const, input }
  } catch (error) {
    return { status: storageFault(error) }
  }
}

export function parseLegacy(input: LegacyInput) {
  const rows: LegacyRows = { tasks: [], logs: [], checked: [], evidence: [] }
  const issues: LegacyIssue[] = []
  const missing: Source[] = []
  for (const source of Object.keys(legacyKeys) as Source[]) {
    const raw = input[source]
    if (raw == null) { missing.push(source); continue }
    let data: unknown
    try {
      data = JSON.parse(raw)
      assertJsonData(data)
      if (!Array.isArray(data)) throw new TypeError()
    } catch {
      issues.push({ source, reason: 'malformed' })
      continue
    }
    const seen = new Set<string>()
    data.forEach((row: unknown, index: number) => {
      let id: string
      if (source === 'tasks' && isStoredTask(row) && exactFields(row, 'id title description category dimension points xp completed') &&
          Number.isSafeInteger(row.xp) && row.xp >= 0 && Number.isSafeInteger(row.points) && row.points >= 0) {
        rows.tasks.push(row)
        id = row.id
      } else if (source === 'logs' && isStoredProgressLog(row) &&
          exactFields(row, 'id timestamp text dimension points source occurredOn evidenceOrigin') &&
          Number.isSafeInteger(row.points) && row.points >= 0 && row.text.trim() &&
          (row.evidenceOrigin === undefined || row.evidenceOrigin === 'student_self_report')) {
        rows.logs.push(row)
        id = row.id
      } else if (source === 'checked' && typeof row === 'string') {
        rows.checked.push(row)
        id = row
      } else if (source === 'evidence' && row && typeof row === 'object' &&
          exactFields(row, 'itemId occurredOn') && 'itemId' in row && validId(row.itemId) &&
          'occurredOn' in row && typeof row.occurredOn === 'string') {
        rows.evidence.push({ itemId: row.itemId, occurredOn: row.occurredOn })
        id = row.itemId
      } else {
        issues.push({ source, reason: 'invalid', index })
        return
      }
      if (!validId(id)) issues.push({ source, reason: 'invalid', index })
      else if (seen.has(id)) issues.push({ source, reason: 'duplicate', index })
      seen.add(id)
    })
  }
  return { rows, issues, missing }
}
