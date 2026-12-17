import type { CustomAction, DailyAction, DailyItems, GrowthStoreV2 as Store } from '../../types/dailyGrowth.ts'
import { analyzeCompanionTurn } from '../transitionInsights/companionIntegration.ts'
import { conflictingCustomIds, listPresetActions, presetSnapshot } from './actionCatalog.ts'
import { checkCredits } from './compatibility.ts'
import { isFutureDate } from './dateUtils.ts'
import { updateDay, upsertCustomAction } from './operations.ts'

export type EntryKind = 'grades' | 'emotions' | 'smallProgress'
export type JournalChange = (store: Store, today: string) => Store

export class JournalError extends Error {}

function unchanged(current: unknown, original: unknown) {
  if (JSON.stringify(current) !== JSON.stringify(original))
    throw new JournalError('這筆資料已變動，請關閉編輯器後重新確認。')
}

function checkDate(date: string, today: string) {
  if (isFutureDate(date, today)) throw new JournalError('未來日期只能安排行程。')
}

function checkText(text: string) {
  if (!text.trim()) throw new JournalError('請填寫內容。')
  const result = analyzeCompanionTurn(text.trim(), 'socratic', 'text')
  if (result.mode === 'safety') throw new JournalError(result.safetyAlert.guidance)
}

export function saveDefinition(next: CustomAction, original?: CustomAction): JournalChange {
  return (store, today) => {
    unchanged(store.customActions.find(a => a.id === next.id), original)
    if (conflictingCustomIds([next]).length || (!original && Object.values(store.days)
      .some(day => day.actions.some(a => a.id === next.id || a.creditId === next.id))))
      throw new JournalError('行動識別碼衝突，原紀錄已保留。')
    if (!original || next.title !== original.title) checkText(next.title)
    return upsertCustomAction(store, today, { ...next, title: next.title.trim() })
  }
}

// Show the snapshot on recorded dates, even after renames, reclassification or archival.
export function actionChoices(store: Store, date: string) {
  const definitions = new Map(listPresetActions().map(p => [p.id, {
    id: p.id, title: p.title, dimension: p.dimension, description: p.description,
  }]))
  for (const a of store.customActions) {
    if (!a.archived && !conflictingCustomIds([a]).length)
      definitions.set(a.id, { ...a, description: '自訂行動' })
  }
  const choices = new Map([...definitions].map(([id, a]) => [id, { ...a, completed: false }]))
  for (const row of store.days[date]?.actions ?? []) {
    const definition = definitions.get(row.id)
    if (!definition && !row.completed) continue
    const same = definition?.title === row.titleSnapshot && definition.dimension === row.dimension
    choices.set(row.id, { id: row.id, title: row.titleSnapshot, dimension: row.dimension,
      completed: row.completed, description: same ? definition.description :
        row.source === 'breathing' ? '陪練呼吸紀錄' : '當日原始紀錄' })
  }
  return [...choices.values()]
}

export function toggleAction(date: string, id: string, original?: DailyAction): JournalChange {
  return (store, today) => {
    checkDate(date, today)
    unchanged(store.days[date]?.actions.find(a => a.id === id), original)
    const custom = store.customActions.find(a => a.id === id)
    const preset = presetSnapshot(id)
    if (!original?.completed && (custom && (custom.archived || conflictingCustomIds([custom]).length) ||
        !custom && !preset)) throw new JournalError('此行動已停用或識別碼衝突。')
    const item: DailyAction = original ? { ...original, completed: !original.completed } :
      preset ? { ...preset, completed: true } :
      { id, titleSnapshot: custom!.title, dimension: custom!.dimension, source: 'custom',
        completed: true, creditId: id, scoringVersion: 1 }
    const next = updateDay(store, today, date, 'actions', { op: 'put', item })
    checkCredits(next)
    return next
  }
}

export function changeEntry<K extends EntryKind>(date: string, kind: K,
  original: DailyItems[K] | undefined, item: DailyItems[K] | null): JournalChange {
  return (store, today) => {
    checkDate(date, today)
    const id = item?.id ?? original?.id
    if (!id || (original && original.id !== id)) throw new JournalError('請重新選取紀錄。')
    unchanged(store.days[date]?.[kind].find(row => row.id === id), original)
    if (original && 'legacyId' in original && original.legacyId)
      throw new JournalError('匯入的歷史紀錄僅供查閱。')
    if (!item) return updateDay(store, today, date, kind, { op: 'remove', id })
    if ('text' in item) {
      checkText(item.text)
      const priorLink = original && 'linkedActionId' in original ? original.linkedActionId : undefined
      if (priorLink && !item.linkedActionId)
        throw new JournalError('已關聯的反思不能改為獨立成果。')
      if (item.linkedActionId && item.linkedActionId !== priorLink &&
          !store.days[date]?.actions.some(a => a.id === item.linkedActionId && a.completed))
        throw new JournalError('關聯的行動已取消，請重新選擇。')
    }
    if ('note' in item && item.note?.trim()) checkText(item.note)
    return updateDay(store, today, date, kind, { op: 'put', item })
  }
}
