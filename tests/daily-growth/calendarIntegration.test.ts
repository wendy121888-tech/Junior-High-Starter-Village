import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../../src/services/dailyGrowth/index.ts'
import { Memory, today } from './fixtures.ts'

const item: g.CalendarEvent = {id:'x',title:'虛構私人行程',type:'personal',startTime:'10:30'}
const to = '2026-12-20'
const clock = () => new Date(2026,11,16,12)
function fixture() {
  const db = new Memory()
  const c = g.createController(db,clock)
  c.initialize()
  c.edit((s,t)=>g.changeEvent(s,t,{date:today},today,item))
  return {db,c}
}
const move = (s:g.GrowthStoreV2,t:string)=>g.changeEvent(s,t,{date:today,original:item},to,{...item,title:'已改期'})

test('one verified storage write for move plus edit', () => {
  const {db,c} = fixture()
  db.writes = []
  c.edit(move)
  assert.deepEqual(db.writes,[g.GROWTH_STORAGE_KEY])
  const reloaded = g.loadGrowthStore(db,today)
  assert.equal(reloaded.status,'ok')
  assert.equal(reloaded.store.days[today],undefined)
  assert.equal(reloaded.store.days[to].events[0].id,item.id)
})

test('failed move preserves persisted date and pending event until retry', () => {
  const {db,c} = fixture()
  const before = db.data.get(g.GROWTH_STORAGE_KEY)
  const write = db.setItem.bind(db)
  db.setItem = ()=>{ throw {name:'QuotaExceededError'} }
  c.edit(move)
  assert.equal(c.get().reason,'quota')
  assert.equal(db.data.get(g.GROWTH_STORAGE_KEY),before)
  assert.deepEqual(c.get().confirmed?.days[today].events,[item])
  assert.equal(c.get().pending?.days[to].events[0].title,'已改期')
  db.setItem = write
  c.retry()
  assert.equal(c.get().confirmed?.days[to].events.length,1)
})

test('two tabs retain pending changes on conflict', () => {
  const {db,c} = fixture()
  const b = g.createController(db,clock)
  b.initialize()
  c.edit((s,t)=>g.recordMilestone(s,t,'m',true))
  b.edit(move)
  b.external()
  assert.equal(b.get().status,'conflict')
  assert.equal(b.get().pending?.days[to].events[0].id,item.id)
  assert.deepEqual(c.get().confirmed?.days[today].events,[item])
})

test('draft dates survive navigation and midnight; event never enters report projection', () => {
  let day = 16
  const c = g.createController(new Memory(),()=>new Date(2026,11,day))
  c.initialize()
  const draft = {date:c.get().selectedDate}
  c.select(to)
  day++
  c.tick()
  c.edit((s,t)=>g.changeEvent(s,t,draft,draft.date,item))
  const saved = c.get().confirmed!
  assert.deepEqual(saved.days[today].events,[item])
  assert.equal(saved.days[to],undefined)
  const view = g.projectGrowth(saved,today,[],clock())
  assert.equal(view.weekly,undefined)
  assert.doesNotMatch(JSON.stringify(view),/私人行程|10:30/)
})
