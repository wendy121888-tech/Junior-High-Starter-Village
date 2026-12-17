import { isStoredProgressLog, isStoredTask } from '../transitionInsights/progressStorage.ts'
import { emotionIds, type Collection, type GrowthStoreV2 } from '../../types/dailyGrowth.ts'
import { isFutureDate, requireDate } from './dateUtils.ts'

export const collections = ['actions', 'grades', 'emotions', 'smallProgress', 'events', 'starterEvidence'] as const
const text = (v: unknown) => typeof v === 'string' && v.trim().length > 0 && v.trim() === v
const dimension = (v: unknown) => ['time', 'comprehension', 'homework', 'resilience', 'social'].some(d => d === v)
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype

function check(ok: unknown, field: string): asserts ok {
  if (!ok) throw new TypeError('Invalid growth data: ' + field)
}

function validateRow(kind: Collection, row: Record<string, unknown>) {
  check(row.note === undefined || typeof row.note === 'string', 'note')
  if (kind === 'actions' || kind === 'smallProgress') {
    check(dimension(row.dimension) && Number.isSafeInteger(row.scoringVersion) &&
      Number(row.scoringVersion) > 0, 'scoring metadata')
  }
  switch (kind) {
    case 'actions':
      check(text(row.titleSnapshot) && typeof row.completed === 'boolean' &&
        ['preset', 'custom', 'breathing'].some(s => s === row.source) &&
        (row.creditId === undefined || validId(row.creditId)), kind)
      break
    case 'grades': {
      const { score, maxScore } = row
      check(text(row.subject) && text(row.assessmentType) &&
        typeof maxScore === 'number' && maxScore > 0 && maxScore <= Number.MAX_SAFE_INTEGER &&
        typeof score === 'number' && Number.isFinite(score) && score >= 0 && score <= maxScore, kind)
      break
    }
    case 'emotions': {
      const ids = row.emotionIds
      check(Array.isArray(ids) && ids.length && new Set(ids).size === ids.length &&
        Array.from(ids).every(id => emotionIds.includes(id)), kind)
      break
    }
    case 'events': {
      const { startTime, endTime } = row
      const time = (v: unknown): v is string => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v)
      check(text(row.title) && ['exam', 'homework', 'school', 'activity', 'personal', 'other'].some(t => t === row.type) &&
        (startTime === undefined || time(startTime)) &&
        (endTime === undefined || (time(startTime) && time(endTime) && startTime < endTime)), kind)
      break
    }
    case 'smallProgress':
      check(text(row.text) && row.evidenceOrigin === 'student_self_report' &&
        (row.linkedActionId === undefined || validId(row.linkedActionId)) &&
        (row.legacyId === undefined || validId(row.legacyId)), kind)
      break
    case 'starterEvidence':
      check(row.source === 'starter_checklist', kind)
  }
}

export function assertGrowthStore(value: unknown, today: string): asserts value is GrowthStoreV2 {
  requireDate(today)
  assertJsonData(value)
  check(object(value) && value.schemaVersion === 2 && Number.isSafeInteger(value.revision) &&
    Number(value.revision) >= 0 && object(value.days) && Array.isArray(value.customActions), 'store')
  check(exactFields(value, 'schemaVersion revision days customActions formatVersion createdAt updatedAt legacy migration revokedLegacyIds'), 'store fields')
  check(value.formatVersion === undefined || value.formatVersion === 1, 'format')
  if (value.createdAt !== undefined || value.updatedAt !== undefined) {
    check(stamp(value.createdAt) && stamp(value.updatedAt) && value.createdAt <= value.updatedAt, 'timestamps')
  }
  if (value.legacy !== undefined) {
    validateArchive(value.legacy)
    check(object(value.legacy) && (value.legacy.xp === undefined ||
      (Number.isSafeInteger(value.legacy.xp) && Number(value.legacy.xp) >= 0)), 'legacy')
  }
  if (value.revokedLegacyIds !== undefined) {
    const archived = object(value.legacy) ? value.legacy.checkedIds : undefined
    const revoked = value.revokedLegacyIds
    check(Array.isArray(archived) && Array.isArray(revoked) && new Set(revoked).size === revoked.length &&
      revoked.every(id => archived.includes(id)), 'revoked milestones')
  }
  const imported = value.migration === undefined ? new Map<string, string>() :
    validateManifest(value.migration, value.legacy, today)
  const custom = new Set()
  for (const task of value.customActions) {
    check(object(task) && exactFields(task, 'id title dimension archived') && validId(task.id) && !custom.has(task.id) && text(task.title) &&
      dimension(task.dimension) && typeof task.archived === 'boolean', 'custom action')
    custom.add(task.id)
  }
  const milestones = new Set()
  for (const [date, day] of Object.entries(value.days)) {
    const future = isFutureDate(date, today)
    check(object(day) && exactFields(day, 'date ' + collections.join(' ')) && day.date === date, 'date mismatch')
    for (const kind of collections) {
      const rows = day[kind]
      check(Array.isArray(rows) && (!future || kind === 'events' || !rows.length), kind)
      const seen = kind === 'starterEvidence' ? milestones : new Set()
      for (const row of rows) {
        check(object(row) && exactFields(row, fields[kind]) && validId(row.id) && !seen.has(row.id), kind + ' ID')
        seen.add(row.id)
        validateRow(kind, row)
        if (kind === 'smallProgress') {
          const source = imported.get(String(row.id))
          check(source === row.legacyId, 'legacy source')
        }
      }
    }
  }
}

const fields: Record<Collection, string> = {
  actions: 'id source dimension completed titleSnapshot creditId scoringVersion',
  grades: 'id subject assessmentType score maxScore note',
  emotions: 'id emotionIds note',
  events: 'id title type startTime endTime note',
  smallProgress: 'id text dimension evidenceOrigin scoringVersion legacyId linkedActionId',
  starterEvidence: 'id source',
}

const reserved = new Set(['__proto__', 'prototype', 'constructor'])
export function validId(id: unknown): id is string {
  return typeof id === 'string' && text(id) && !reserved.has(id)
}

export function exactFields(row: object, names: string) {
  const allowed = names.split(' ')
  return Object.keys(row).every(key => allowed.includes(key))
}

// Reject lossy JSON conversions, getters, sparse arrays and prototype keys.
export function assertJsonData(value: unknown, depth = 0): void {
  check(depth < 24, 'nesting')
  if (value === null || typeof value === 'string' || typeof value === 'boolean') return
  if (typeof value === 'number') {
    check(Number.isFinite(value), 'number')
    return
  }
  check(object(value) || Array.isArray(value), 'JSON value')
  const array = Array.isArray(value)
  const keys = Reflect.ownKeys(value)
  if (array) check(keys.length === value.length + 1, 'array')
  for (const key of keys) {
    if (array && key === 'length') continue
    check(typeof key === 'string' && !reserved.has(key), 'key')
    if (array) check(/^(0|[1-9]\d*)$/.test(key) && Number(key) < value.length, 'index')
    const prop = Object.getOwnPropertyDescriptor(value, key)
    check(prop?.enumerable && 'value' in prop, 'property')
    assertJsonData(prop.value, depth + 1)
  }
}

function stamp(v: unknown): v is string {
  return typeof v === 'string' && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v
}

function validateArchive(a: unknown) {
  check(object(a) && exactFields(a, 'xp tasks logs checkedIds demoIds'), 'archive')
  for (const field of ['checkedIds', 'demoIds']) {
    const list = a[field]
    if (list !== undefined) check(Array.isArray(list) && list.every(validId) && new Set(list).size === list.length, field)
  }
  for (const field of ['tasks', 'logs']) {
    const list = a[field]
    if (list === undefined) continue
    check(Array.isArray(list), field)
    const seen = new Set()
    for (const item of list) {
      check(object(item) && validId(item.id) && !seen.has(item.id) &&
        Number.isSafeInteger(item.points) && Number(item.points) >= 0, 'archive item')
      seen.add(item.id)
      if (field === 'tasks') {
        check(isStoredTask(item) && exactFields(item, 'id title description category dimension points xp completed') &&
          Number.isSafeInteger(item.xp) && item.xp >= 0, field)
      } else {
        check(isStoredProgressLog(item) && exactFields(item, 'id timestamp text dimension points source occurredOn evidenceOrigin') &&
          (item.occurredOn === undefined || typeof item.occurredOn === 'string') &&
          (item.evidenceOrigin === undefined || item.evidenceOrigin === 'student_self_report'), field)
      }
    }
  }
}

function validateManifest(m: unknown, archive: unknown, today: string) {
  check(object(archive) && object(m) && exactFields(m, 'version sourceVersion status sourceCount archivedCount mappings') &&
    m.version === 1 && m.sourceVersion === 1 && m.status === 'prepared' &&
    Number.isSafeInteger(m.sourceCount) && Number.isSafeInteger(m.archivedCount) && Number(m.archivedCount) >= 0 &&
    Array.isArray(m.mappings) && m.sourceCount === Number(m.archivedCount) + m.mappings.length, 'manifest')
  const archived = [archive.tasks, archive.logs, archive.checkedIds]
    .reduce<number>((count, items) => count + (Array.isArray(items) ? items.length : 0), 0)
  check(archived === m.archivedCount, 'archive count')
  const imported = new Map<string, string>()
  const seen = new Set()
  for (const entry of m.mappings) {
    check(object(entry) && exactFields(entry, 'source sourceId targetId originalDate') &&
      (entry.source === 'logs' || entry.source === 'evidence') &&
      validId(entry.sourceId) && validId(entry.targetId) && typeof entry.originalDate === 'string' &&
      !isFutureDate(entry.originalDate, today), 'mapping')
    if (entry.source === 'logs') {
      check(entry.targetId === 'v1:' + entry.sourceId, 'log mapping')
      imported.set(entry.targetId, entry.sourceId)
    } else check(entry.targetId === entry.sourceId, 'milestone mapping')
    const id = entry.source + ':' + entry.sourceId
    check(!seen.has(id), 'duplicate mapping')
    seen.add(id)
  }
  return imported
}
