import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as g from '../../src/services/dailyGrowth/index.ts'
import { analyzeGrowth, axes, dailyCredits, gradeSeries, lifetime, rangeFor } from '../../src/services/dailyGrowth/growthAnalysis.ts'
import { generateTransitionWeeklyReport, authorizedWeeklyShareText, weeklyShareGrant } from '../../src/services/transitionInsights/weeklyReportIntegration.ts'
import { today, past } from './fixtures.ts'

const range=rangeFor(today,'week')
function fixture(n=0) {
  const store=g.createEmptyGrowthStore()
  const day=g.createDailyGrowthRecord(today)
  store.days[today]=day
  for (const dimension of axes) for (let i=0;i<n;i++) day.actions.push({
    id:dimension+i,titleSnapshot:'私人行動',dimension,completed:true,source:'preset',scoringVersion:1,
  })
  return {store,day}
}
const step:g.SmallProgressEntry={id:'p',dimension:'time',scoringVersion:1,text:'私人反思',evidenceOrigin:'student_self_report'}
const grade:g.GradeEntry={id:'g',subject:'數學',assessmentType:'小考',score:18,maxScore:20,note:'私人成績'}

test('per-axis cap leaves the actual radar count untouched, independent progress adds at most ten',()=>{
  const {store,day}=fixture(4)
  day.smallProgress.push(step,{...step,id:'second'})
  g.assertGrowthStore(store,today)
  const before=structuredClone(store)
  const result=analyzeGrowth(store,today,range)
  assert.deepEqual([result.total,result.actions.time,result.actionXP,result.progressXP],[20,4,150,10])
  assert.deepEqual(lifetime(store,today),{xp:160,legacy:undefined,level:2,within:60,remaining:40})
  assert.deepEqual(store,before)
  day.actions=day.actions.filter(a=>a.dimension==='time')
  assert.equal(dailyCredits(store,today).actionXP,30)
})
test('re-reading cannot accumulate rewards and cancellation recalculates level thresholds',()=>{
  const {store,day}=fixture(2)
  for(let i=0;i<3;i++) assert.equal(lifetime(store,today).level,2)
  day.actions[0].completed=false
  assert.deepEqual(lifetime(store,today),{xp:90,legacy:undefined,level:1,within:90,remaining:10})
  day.actions[0].completed=true
  assert.equal(lifetime(store,today).within,0)
})
test('two breathing paths, linked and orphaned reflections never grant extra credit',()=>{
  const {store,day}=fixture()
  const task:g.DailyAction={id:'task-3',source:'breathing',dimension:'resilience',completed:true,
    creditId:'task-3',scoringVersion:1,titleSnapshot:'呼吸'}
  day.actions.push(task,{...task,id:'preset:resilience:regulate',source:'preset'})
  day.smallProgress.push({...step,linkedActionId:task.id},{...step,id:'orphan',linkedActionId:'missing'})
  const result=analyzeGrowth(store,today,range)
  assert.deepEqual([result.total,result.regulation,result.actionXP,result.progressXP],[1,1,10,0])
  assert.equal(result.records.logs.length,1)
  day.actions.forEach(a=>{a.completed=false})
  assert.equal(lifetime(store,today).xp,0)
  assert.equal(analyzeGrowth(store,today,range).progress.length,2)
})
test('different days have separate caps and period XP never changes lifetime XP',()=>{
  const {store,day}=fixture(5)
  store.days[past]={...structuredClone(day),date:past}
  assert.equal(analyzeGrowth(store,today,range).actionXP,300)
  assert.equal(analyzeGrowth(store,today,rangeFor(today,'today')).actionXP,150)
  assert.equal(lifetime(store,today).xp,300)
  assert.equal(analyzeGrowth(store,past,range).actionXP,150)
  assert.equal(lifetime(store,past).xp,150)
})
test('Monday to Sunday, year rollover, leap day and inclusive rolling windows',()=>{
  assert.deepEqual(rangeFor('2027-01-03','week'),{start:'2026-12-28',end:'2027-01-03'})
  assert.deepEqual(rangeFor('2027-01-04','previous'),{start:'2026-12-28',end:'2027-01-03'})
  assert.equal(rangeFor('2024-03-06','seven').start,'2024-02-29')
  assert.equal(rangeFor('2024-03-29','thirty').start,'2024-02-29')
  assert.throws(()=>analyzeGrowth(fixture().store,today,{start:today,end:past}))
  assert.throws(()=>analyzeGrowth(fixture().store,today,{start:'2025-02-29',end:today}))
})
test('missing data and historical checklist are not activity or new XP',()=>{
  const {store,day}=fixture()
  day.starterEvidence.push({id:'old',source:'starter_checklist'})
  day.events.push({id:'e',title:'私人行程',type:'other'})
  store.legacy={xp:1200,checkedIds:['other']}
  const result=analyzeGrowth(store,today,range)
  assert.equal(result.activeDays,0)
  assert.equal(result.total,0)
  assert.deepEqual(result.records.datedStarterItems,[{occurredOn:today}])
  assert.equal(lifetime(store,today).legacy,1200)
  assert.equal(lifetime(store,today).xp,0)
  assert.equal(lifetime(g.createEmptyGrowthStore(),today).legacy,undefined)
})
test('migrated progress stays readable but never grants new XP',()=>{
  const result=g.previewMigration({logs:JSON.stringify([{id:'old',timestamp:'12:00',text:'虛構',
    dimension:'time',source:'custom',occurredOn:past,evidenceOrigin:'student_self_report',points:4}])},today,0)
  assert.equal(result.status,'ready')
  assert.equal(analyzeGrowth(result.store,today,range).progress[0].legacy,true)
  assert.equal(lifetime(result.store,today).xp,0)
  assert.equal(lifetime(result.store,today).legacy,0)
})
test('grades preserve raw marks, group by both keys and retain same-day order',()=>{
  const {store,day}=fixture()
  day.grades.push(grade,{...grade,id:'g2',score:0,maxScore:100},{...grade,id:'g3',assessmentType:'段考'},
    {...grade,id:'g4',subject:'國文'})
  const {grades}=analyzeGrowth(store,today,range)
  assert.equal(gradeSeries(grades).length,3)
  assert.equal(gradeSeries(grades,'數學').length,2)
  assert.equal(gradeSeries(grades,'','小考').length,2)
  assert.deepEqual(gradeSeries(grades,'數學','小考')[0].map(r=>[r.score,r.maxScore,r.percent]),[[18,20,90],[0,100,0]])
  assert.equal(lifetime(store,today).xp,0)
})
test('multiple moods per entry and repeated entries stay separate from resilience actions',()=>{
  const {store,day}=fixture()
  day.emotions.push({id:'a',emotionIds:['sad','worried']},{id:'b',emotionIds:['sad']})
  const result=analyzeGrowth(store,today,range)
  assert.deepEqual([result.moodEntries,result.moods.get('sad'),result.moods.get('worried')],[2,2,1])
  assert.equal(result.regulation,0)
  assert.equal(lifetime(store,today).xp,0)
})
test('weekly evidence is scoped and excludes private fields even when authorized',()=>{
  const {store,day}=fixture(1)
  day.smallProgress.push(step)
  day.grades.push(grade)
  day.emotions.push({id:'a',emotionIds:['angry'],note:'私人心情'})
  day.events.push({id:'e',title:'私人行程',type:'other'})
  const records=analyzeGrowth(store,today,range).records
  assert.equal(records.logs.length,6)
  assert.doesNotMatch(JSON.stringify(records),/私人|數學|angry|小考/)
  assert.equal(analyzeGrowth(store,today,rangeFor(today,'previous')).records.logs.length,0)
  const report=generateTransitionWeeklyReport({records,period:records.period,scopeId:'a',reflection:'作業寫到半夜，睡不飽'})
  const grant=weeklyShareGrant(report,'time')
  assert.ok(grant)
  assert.doesNotMatch(authorizedWeeklyShareText(report,'time',grant)!,/私人|數學|angry|小考|半夜/)
  assert.equal(authorizedWeeklyShareText(report,'time',undefined),undefined)
})
