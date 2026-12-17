import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../../src/services/dailyGrowth/index.ts'
import { actionChoices, changeEntry, JournalError, saveDefinition, toggleAction } from '../../src/services/dailyGrowth/journal.ts'
import { Memory, past, today } from './fixtures.ts'

const empty = g.createEmptyGrowthStore()
const id = 'preset:time:plan'
const custom: g.CustomAction = {id:'custom:a',dimension:'time',title:'自己規劃',archived:false}
const grade = {id:'g',subject:'自訂科目',assessmentType:'段考',score:88.5,maxScore:100,note:'私人成績'}
const mood: g.EmotionEntry = {id:'m',emotionIds:['tired','happy'],note:'私人心情'}
const progress: g.SmallProgressEntry = {id:'p',dimension:'time',text:'規劃了放學後的行程',linkedActionId:id,
  scoringVersion:1,evidenceOrigin:'student_self_report'}
const now = new Date(2026,11,16)
test('catalog selection is opt-in, date-local, reversible and rejects stale toggles',()=>{
  assert.equal(actionChoices(empty,past).length,50)
  assert.deepEqual(empty.days,{})
  const first = toggleAction(past,id)(empty,today)
  const both = toggleAction(past,'preset:social:thanks')(first,today)
  assert.equal(g.daySummary(both,past,today).tasks,2)
  assert.equal(g.daySummary(both,today,today).tasks,0)
  assert.throws(()=>toggleAction(past,id)(both,today),JournalError)
  assert.equal(g.daySummary(toggleAction(past,id,both.days[past].actions[0])(both,today),past,today).tasks,1)
})
test('custom definitions have independent lifecycles and preserve per-day snapshots',()=>{
  const defined=saveDefinition(custom)(empty,today)
  assert.deepEqual(defined.days,{})
  const recorded=toggleAction(past,custom.id)(defined,today)
  const changed={...custom,title:'分享計畫',dimension:'social' as const}
  const renamed=saveDefinition(changed,custom)(recorded,today)
  const archived=saveDefinition({...changed,archived:true},changed)(renamed,today)
  assert.equal(actionChoices(archived,today).length,50)
  const old=actionChoices(archived,past).find(a=>a.id===custom.id)!
  assert.deepEqual([old.title,old.dimension,old.completed],[custom.title,'time',true])
  assert.throws(()=>toggleAction(today,custom.id)(archived,today))
  const active=saveDefinition(changed,archived.customActions[0])(archived,today)
  assert.equal(toggleAction(today,custom.id)(active,today).days[today].actions[0].titleSnapshot,changed.title)
  assert.deepEqual(active.days,recorded.days)
  assert.throws(()=>saveDefinition(custom)(active,today))
  assert.throws(()=>saveDefinition({...custom,id})(empty,today))
})
test('old tasks and breathing retain original records, one credit and one completion',()=>{
  const base=g.updateDay(empty,today,past,'actions',{op:'put',item:{id:'task-3',creditId:'task-3',
    titleSnapshot:'舊呼吸練習',completed:true,source:'breathing',dimension:'resilience',scoringVersion:1}})
  const both=toggleAction(past,'preset:resilience:regulate')(base,today)
  assert.equal(both.days[past].actions[1].creditId,'task-3')
  assert.equal(g.selectScorableActions(both,past)?.length,1)
  assert.equal(g.daySummary(both,past,today).tasks,1)
  assert.deepEqual(both.days[past].actions[0],base.days[past].actions[0])
})
test('multiple grades and moods can be corrected and removed without affecting credits or sharing',()=>{
  let store=changeEntry(past,'grades',undefined,grade)(empty,today)
  store=changeEntry(past,'grades',undefined,{...grade,id:'g2',score:0})(store,today)
  store=changeEntry(past,'emotions',undefined,mood)(store,today)
  store=changeEntry(past,'emotions',undefined,{id:'m2',emotionIds:['sad']})(store,today)
  assert.deepEqual(g.daySummary(store,past,today).moods,['tired','happy','sad'])
  assert.equal(g.daySummary(store,past,today).grades,2)
  store=changeEntry(past,'grades',grade,{...grade,score:100})(store,today)
  store=changeEntry(past,'emotions',mood,{...mood,emotionIds:['angry']})(store,today)
  assert.throws(()=>changeEntry(past,'grades',grade,null)(store,today),JournalError)
  assert.equal(g.projectGrowth(store,past,[],now).weekly,undefined)
  assert.equal(g.selectScorableActions(store,past),undefined)
  store=changeEntry(past,'grades',store.days[past].grades[0],null)(store,today)
  store=changeEntry(past,'emotions',store.days[past].emotions[0],null)(store,today)
  assert.equal(store.days[past].grades[0].score,0)
  assert.deepEqual(g.daySummary(store,past,today).moods,['sad'])
})
test('invalid score, duplicate emotion and future outcomes are rejected',()=>{
  for(const score of [NaN,Infinity,-1,101])
    assert.throws(()=>changeEntry(today,'grades',undefined,{...grade,score})(empty,today))
  assert.throws(()=>changeEntry(today,'emotions',undefined,{...mood,emotionIds:['sad','sad']})(empty,today))
  for (const change of [toggleAction(today,id),changeEntry(today,'grades',undefined,grade),
    changeEntry(today,'emotions',undefined,mood),changeEntry(today,'smallProgress',undefined,progress)])
    assert.throws(()=>change(empty,past),JournalError)
})
test('multiple linked reflections stay private and do not become new evidence after cancellation',()=>{
  const base=toggleAction(past,id)(empty,today)
  const one=changeEntry(past,'smallProgress',undefined,progress)(base,today)
  const two=changeEntry(past,'smallProgress',undefined,{...progress,id:'p2'})(one,today)
  assert.equal(g.selectScorableActions(two,past)?.length,1)
  const cancelled=toggleAction(past,id,base.days[past].actions[0])(two,today)
  assert.equal(g.selectScorableActions(cancelled,past),undefined)
  assert.equal(g.projectGrowth(cancelled,past,[],now).weekly,undefined)
  assert.equal(cancelled.days[past].smallProgress.length,2)
  assert.throws(()=>changeEntry(past,'smallProgress',undefined,progress)(empty,today))
  const independent={...progress};delete independent.linkedActionId
  assert.throws(()=>changeEntry(past,'smallProgress',progress,independent)(cancelled,today))
  const solo=changeEntry(past,'smallProgress',undefined,independent)(empty,today)
  assert.equal(g.projectGrowth(solo,past,[],now).weekly?.logs.length,1)
  assert.doesNotMatch(JSON.stringify(g.projectGrowth(solo,past,[],now).weekly),/放學/)
})
test('local safety guidance blocks unsafe submissions without echoing text',()=>{
  const text='我現在就要傷害自己。'
  for(const change of [changeEntry(past,'smallProgress',undefined,{...progress,text}),
    changeEntry(past,'emotions',undefined,{...mood,note:text}),saveDefinition({...custom,title:text})])
    assert.throws(()=>change(empty,today),e=>e instanceof JournalError && !e.message.includes(text))
})
test('pending grade retries once and another tab cannot overwrite the result',()=>{
  const db=new Memory()
  const c=g.createController(db,()=>now), other=g.createController(db,()=>now)
  c.initialize();other.initialize()
  const write=db.setItem.bind(db)
  db.setItem=()=>{throw {name:'QuotaExceededError'}}
  c.edit(changeEntry(past,'grades',undefined,grade))
  assert.equal(c.get().confirmed,undefined)
  assert.equal(c.get().pending?.days[past].grades.length,1)
  db.setItem=write
  c.retry()
  other.edit(changeEntry(past,'emotions',undefined,mood))
  assert.equal(other.get().status,'conflict')
  other.discard(true)
  assert.deepEqual(other.get().confirmed?.days[past].grades,[grade])
  assert.deepEqual(db.writes,[g.GROWTH_STORAGE_KEY])
})
