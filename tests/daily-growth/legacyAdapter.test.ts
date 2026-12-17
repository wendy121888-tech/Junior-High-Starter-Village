import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../../src/services/dailyGrowth/index.ts'
import { Memory, input, log } from './fixtures.ts'

test('V1 reads exactly four allowlisted keys, without writes', () => {
  const db = new Memory()
  assert.equal(g.readLegacy(db).status, 'read')
  assert.deepEqual(db.reads, ['jh_village_tasks_v1','jh_village_logs_v1',
    'jh_starter_village_checklist_v1','jh_transition_checklist_evidence_v1'])
  assert.deepEqual(db.writes, [])
  db.getItem = () => { throw { name: 'SecurityError' } }
  assert.deepEqual(g.readLegacy(db), { status: 'security' })
})

test('missing keys are explicit and partial inputs work', () => {
  const result = g.parseLegacy({ logs: input.logs })
  assert.deepEqual(result.missing, ['tasks','checked','evidence'])
  assert.equal(result.rows.logs.length, 2)
})

test('duplicate source IDs, malformed shape and forbidden fields return redacted issues', () => {
  for (const logs of ['{}','[null]', JSON.stringify([log,log]), JSON.stringify([{ ...log, extra: 'x' }])]) {
    const { issues } = g.parseLegacy({ logs })
    assert.equal(issues.length, 1)
    assert.ok(!JSON.stringify(issues).includes(log.text))
  }
})
