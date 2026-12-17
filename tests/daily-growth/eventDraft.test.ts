import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildSync } from 'esbuild'
import { today } from './fixtures.ts'

// Strip JSX in memory. Exercise the same workspace transitions used by App.
const code = buildSync({ entryPoints:['src/components/GrowthDraftNotice.tsx'], write:false,
  format:'esm', platform:'node' }).outputFiles[0].text
const { beginDraft, navigateTab, resolveDraft } = await import('data:text/javascript;base64,' +
  Buffer.from(code).toString('base64'))
const draft = { ...beginDraft({date:today}), title:'虛構安排', date:'2027-01-02' }
const workspace = { tab:'dashboard', draft }
const leaving = navigateTab(workspace,'report')

test('navigation requests a choice without losing form fields', () => {
  assert.equal(leaving.destination,'report')
  assert.deepEqual(resolveDraft(leaving,'continue'),workspace)
})
test('keep and return restores original ID and edited target', () => {
  const away = resolveDraft(leaving,'keep')
  assert.equal(away.tab,'report')
  assert.deepEqual(navigateTab(away,'dashboard'),workspace)
})
test('explicit discard clears form on return', () => {
  const away = resolveDraft(leaving,'drop')
  assert.equal(away.tab,'report')
  assert.equal(navigateTab(away,'dashboard').draft,undefined)
})
test('editing preserves original date, stable ID and time independently of target month', () => {
  const original = {id:'a',title:'模擬',type:'other',startTime:'12:00'}
  const form = beginDraft({date:today,original})
  const moved = {...form,date:'2027-01-01'}
  assert.deepEqual([moved.id,moved.source.date,moved.start,moved.allDay],['a',today,'12:00',false])
})
