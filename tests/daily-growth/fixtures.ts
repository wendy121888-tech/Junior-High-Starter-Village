import type { GrowthStorage, LegacyInput } from '../../src/services/dailyGrowth/index.ts'

// Synthetic data only. No browser globals or default storage.
export const today = '2026-12-16'
export const past = '2026-12-14'
export const now = new Date('2026-12-16T04:00:00Z')
export const log = {
  id: 'example', text: '虛構練習', timestamp: '08:00', source: 'custom',
  dimension: 'time', points: 4, occurredOn: past, evidenceOrigin: 'student_self_report',
}
export const input: LegacyInput = {
  tasks: JSON.stringify([{ id: 't', title: '測試', description: '', category: 'test', dimension: 'social',
    completed: true, xp: 10, points: 2 }]),
  logs: JSON.stringify([log, { ...log, id: 'undated', occurredOn: undefined }]),
  checked: JSON.stringify(['a','b']),
  evidence: JSON.stringify([{ itemId: 'a', occurredOn: past }]),
}
export class Memory implements GrowthStorage {
  data = new Map<string,string>()
  reads: string[] = []
  writes: string[] = []
  getItem(key: string) {
    this.reads.push(key)
    return this.data.get(key) ?? null
  }
  setItem(key: string, value: string) {
    this.writes.push(key)
    this.data.set(key, value)
  }
}
