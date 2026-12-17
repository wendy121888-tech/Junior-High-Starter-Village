import { dailyGrowthActions, type PresetGrowthAction } from '../../data/dailyGrowthActions.ts'
import type { CustomAction, DailyAction } from '../../types/dailyGrowth.ts'
import type { RadarDimensionKey } from '../../types/village.ts'
import { breathingId } from './compatibility.ts'
import { assertJsonData, exactFields, validId } from './validation.ts'

export type { PresetGrowthAction }
const dimensions: readonly RadarDimensionKey[] = [
  'time', 'comprehension', 'homework', 'resilience', 'social',
]
const regulationId = 'preset:resilience:regulate'
const nonblank = (s: unknown) => typeof s === 'string' && s.trim() === s && s.length > 0

export function assertActionCatalog(value: unknown): asserts value is readonly PresetGrowthAction[] {
  assertJsonData(value)
  if (!Array.isArray(value) || value.length !== dimensions.length * 10)
    throw new TypeError('Invalid catalog size')
  const ids = new Set<string>()
  const titles = new Set<string>()
  const slots = new Set<string>()
  for (const row of value) {
    if (!row || typeof row !== 'object' || Array.isArray(row) ||
        !exactFields(row, 'id dimension title description source creditId sortOrder'))
      throw new TypeError('Invalid preset fields')
    const { id, dimension, title, description, source, creditId, sortOrder } = row
    const slot = dimension + ':' + sortOrder
    if (!validId(id) || !/^preset:[a-z]+:[a-z]+(-[a-z]+)*$/.test(id) ||
        !dimensions.includes(dimension) || id.split(':')[1] !== dimension ||
        !validId(id.split(':')[2]) || ids.has(id) || source !== 'preset' ||
        !nonblank(title) || titles.has(title) || !nonblank(description) ||
        !Number.isInteger(sortOrder) || sortOrder < 1 || sortOrder > 10 || slots.has(slot) ||
        creditId !== (id === regulationId ? breathingId : undefined))
      throw new TypeError('Invalid preset definition')
    ids.add(id)
    slots.add(slot)
    titles.add(title)
  }
  if (!ids.has(regulationId)) throw new TypeError('Missing regulation preset')
}

assertActionCatalog(dailyGrowthActions)
const ordered = Object.freeze([...dailyGrowthActions].sort((a,b) =>
  dimensions.indexOf(a.dimension) - dimensions.indexOf(b.dimension) || a.sortOrder - b.sortOrder))
const byId = new Map(ordered.map(action => [action.id, action]))

export function listPresetActions(dimension?: RadarDimensionKey): readonly PresetGrowthAction[] {
  return dimension === undefined ? ordered : Object.freeze(ordered.filter(a => a.dimension === dimension))
}

export function findPresetAction(id: string) {
  return byId.get(id)
}

export function presetCreditId(id: string) {
  const action = findPresetAction(id)
  return action?.creditId ?? action?.id
}

// Reserve preset IDs even for archived custom definitions. Never rewrite existing IDs.
export function conflictingCustomIds(custom: readonly Pick<CustomAction, 'id'>[]): readonly string[] {
  const seen = new Set<string>()
  const conflicts = new Set<string>()
  for (const { id } of custom) {
    if (!validId(id) || id.startsWith('preset:') || id === breathingId || /^task-[0-9]+$/.test(id) || seen.has(id))
      conflicts.add(id)
    seen.add(id)
  }
  return Object.freeze([...conflicts])
}

// Only for a new action. Existing rows keep their own snapshot and scoring version.
type PresetSnapshot = Readonly<Omit<DailyAction, 'completed' | 'source'> & { source: 'preset' }>
export function presetSnapshot(id: string): PresetSnapshot | undefined {
  const action = findPresetAction(id)
  if (!action) return undefined
  return Object.freeze({ id: action.id, titleSnapshot: action.title, dimension: action.dimension,
    source: action.source, creditId: presetCreditId(id), scoringVersion: 1 })
}
