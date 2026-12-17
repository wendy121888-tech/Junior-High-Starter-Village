import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildSync } from 'esbuild'
import { runInNewContext } from 'node:vm'
import { assertActionCatalog, conflictingCustomIds, findPresetAction, listPresetActions,
  presetCreditId, presetSnapshot } from '../../src/services/dailyGrowth/actionCatalog.ts'
import { breathingId, createEmptyGrowthStore, daySummary, recordMilestone, recordTask,
  selectScorableActions, updateDay, type CustomAction } from '../../src/services/dailyGrowth/index.ts'
import { today, past } from './fixtures.ts'

// Review title edits separately. Do not regenerate IDs when renaming or reordering.
const approved = [
  ['preset:time:wake', '準時起床'],
  ['preset:time:arrive', '準時到校'],
  ['preset:time:pack', '事先整理書包'],
  ['preset:time:plan', '規劃今日行程'],
  ['preset:time:review', '依照計畫複習'],
  ['preset:time:gaps', '善用零碎時間'],
  ['preset:time:start', '減少拖延'],
  ['preset:time:phone', '管理手機使用時間'],
  ['preset:time:finish', '準時完成預定事項'],
  ['preset:time:routine', '維持規律作息'],
  ['preset:comprehension:listen', '上課專心聽講'],
  ['preset:comprehension:ask', '主動詢問問題'],
  ['preset:comprehension:review', '複習課堂內容'],
  ['preset:comprehension:correct', '訂正錯誤題目'],
  ['preset:comprehension:notes', '整理學習筆記'],
  ['preset:comprehension:concept', '理解一個新觀念'],
  ['preset:comprehension:explain', '向同學解釋觀念'],
  ['preset:comprehension:alternative', '嘗試不同解題方法'],
  ['preset:comprehension:research', '查找額外學習資料'],
  ['preset:comprehension:reflect', '反思自己的學習方法'],
  ['preset:homework:submit', '準時繳交作業'],
  ['preset:homework:notebook', '確認聯絡簿'],
  ['preset:homework:complete', '完成回家作業'],
  ['preset:homework:late', '主動補交作業'],
  ['preset:homework:check', '檢查作業內容'],
  ['preset:homework:report', '提前完成報告'],
  ['preset:homework:supplies', '準備隔日學用品'],
  ['preset:homework:independent', '獨立完成作業'],
  ['preset:homework:group', '完成分組作業責任'],
  ['preset:homework:organize', '整理學習資料'],
  ['preset:resilience:identify', '辨認自己的情緒'],
  ['preset:resilience:retry', '遇到挫折後重新嘗試'],
  ['preset:resilience:rest', '感到疲累時適度休息'],
  ['preset:resilience:conflict', '冷靜處理衝突'],
  ['preset:resilience:feedback', '接受他人的建議'],
  ['preset:resilience:help', '主動尋求協助'],
  ['preset:resilience:self-talk', '練習正向自我對話'],
  ['preset:resilience:regulate', '完成情緒調節練習'],
  ['preset:resilience:express', '適當表達自己的感受'],
  ['preset:resilience:effort', '肯定自己的努力'],
  ['preset:social:greet', '主動向同學打招呼'],
  ['preset:social:meet', '認識新的同學'],
  ['preset:social:help', '主動協助他人'],
  ['preset:social:team', '參與小組合作'],
  ['preset:social:respect', '尊重不同意見'],
  ['preset:social:teacher', '主動與老師溝通'],
  ['preset:social:boundaries', '適當表達自己的界線'],
  ['preset:social:clarify', '化解人際誤會'],
  ['preset:social:listen', '耐心聆聽他人'],
  ['preset:social:thanks', '向他人表達感謝'],
] as const
const all = listPresetActions()
const regulation = 'preset:resilience:regulate'

test('approved stable ID/title pairs and initial display order',()=>{
  assert.deepEqual(all.map(a=>[a.id,a.title]),approved)
  assert.equal(new Set(all.map(a=>a.id)).size,50)
  assert.equal(new Set(all.map(a=>a.title)).size,50)
  for (const a of all) {
    assert.equal(findPresetAction(a.id),a)
    assert.ok(a.description.trim() && a.title.trim())
    assert.equal(a.source,'preset')
    assert.equal(presetCreditId(a.id),a.id===regulation ? breathingId : a.id)
  }
})

test('five dimensions have ten ordered definitions each',()=>{
  const dimensions = ['time','comprehension','homework','resilience','social'] as const
  assert.deepEqual(dimensions.flatMap(key=>{
    const group = listPresetActions(key)
    assert.deepEqual(group.map(a=>a.sortOrder),[1,2,3,4,5,6,7,8,9,10])
    assert.ok(group.every(a=>a.dimension===key))
    return group
  }),all)
})

test('reordering and renaming do not derive new IDs or mutate input',()=>{
  const copy = all.map(a=>({...a})).reverse()
  copy[0].title = '新顯示名稱'
  ;[copy[0].sortOrder,copy[1].sortOrder] = [copy[1].sortOrder,copy[0].sortOrder]
  const before = structuredClone(copy)
  assertActionCatalog(copy)
  assert.deepEqual(copy,before)
  assert.equal(copy[0].id,'preset:social:thanks')
  assert.equal(findPresetAction(copy[0].id)?.title,'向他人表達感謝')
})

test('invalid, duplicate, reserved and mismatched IDs fail validation',()=>{
  for (const id of ['__proto__','constructor','prototype','preset:time:constructor','preset:time:prototype',
    'preset:time:__proto__','custom:a','preset:social:test','preset:time:中文',' preset:time:x',all[1].id])
    assert.throws(()=>assertActionCatalog([{...all[0],id},...all.slice(1)]))
})

test('catalog rejects missing entries, invalid metadata and scoring or completion fields',()=>{
  assert.throws(()=>assertActionCatalog(all.slice(1)))
  for (const change of [{title:''},{title:all[1].title},{description:'  '},{dimension:'unknown'},
    {source:'custom'},{sortOrder:2},{sortOrder:0},{sortOrder:11},{sortOrder:1.2},{creditId:breathingId},
    {xp:1},{points:1},{completed:true},{level:1},{radar:1}])
    assert.throws(()=>assertActionCatalog([{...all[0],...change},...all.slice(1)]))
  assert.throws(()=>assertActionCatalog(all.map(a=>a.id===regulation ? {...a,creditId:'different'} : a)))
})

test('unknown lookup never falls back to a default action or credit',()=>{
  for (const id of ['','task-3','__proto__','constructor','toString','preset:time:missing']) {
    assert.equal(findPresetAction(id),undefined)
    assert.equal(presetCreditId(id),undefined)
    assert.equal(presetSnapshot(id),undefined)
  }
})

test('definitions and snapshots are immutable, without completion or rewards',()=>{
  assert.ok(Object.isFrozen(all) && Object.isFrozen(listPresetActions('time')))
  for (const a of all) {
    const snapshot = presetSnapshot(a.id)!
    assert.ok(Object.isFrozen(a) && Object.isFrozen(snapshot))
    assert.deepEqual(snapshot,{id:a.id,titleSnapshot:a.title,dimension:a.dimension,source:'preset',
      creditId:a.creditId ?? a.id,scoringVersion:1})
    assert.equal(Reflect.set(a,'title','改名'),false)
  }
})

test('custom ID conflicts include archived, reserved, legacy and duplicate IDs, never title matches',()=>{
  const ids = ['custom:a',all[0].id,'task-1',breathingId,'preset:old:retired','constructor','custom:b','custom:b']
  const custom: CustomAction[] = ids.map((id,i)=>({id,title:all[0].title,dimension:'social',archived:i===1}))
  const before = structuredClone(custom)
  assert.deepEqual(conflictingCustomIds(custom),ids.slice(1,-1))
  assert.deepEqual(custom,before)
})

test('historical snapshots, checklist, custom actions and legacy XP remain independent',()=>{
  const base = recordMilestone(createEmptyGrowthStore(),past,'old',true)
  const old = {...presetSnapshot(all[0].id)!,titleSnapshot:'原始名稱',dimension:'social' as const,
    scoringVersion:3,completed:true}
  const store = updateDay(base,today,past,'actions',{op:'put',item:old})
  store.legacy = {xp:25}
  store.customActions.push({id:'custom:a',title:all[0].title,dimension:'time',archived:false})
  const before = structuredClone(store)
  assert.equal(conflictingCustomIds(store.customActions).length,0)
  assert.notEqual(presetSnapshot(old.id)?.titleSnapshot,old.titleSnapshot)
  assert.deepEqual(store,before)
  assert.equal(daySummary(store,past,today).tasks,1)
  assert.equal(store.days[today],undefined)
})

const breath = {id:breathingId,title:'深呼吸 2 分鐘接住自己',dimension:'resilience' as const,
  description:'測試',category:'測試',points:0,xp:0,completed:false}
const definition = presetSnapshot(regulation)!
const put = (store: ReturnType<typeof createEmptyGrowthStore>,date:string,completed=true) =>
  updateDay(store,today,date,'actions',{op:'put',item:{...definition,completed}})

test('both entry orders share a single daily credit and task count with the current breathing callback',()=>{
  assert.equal(breathingId,'task-3')
  assert.notEqual(definition.id,breathingId)
  assert.equal(definition.creditId,breathingId)
  for (const first of [true,false]) {
    const base = createEmptyGrowthStore()
    const withBreath = recordTask(first ? base : put(base,today),today,today,breath,true,true)
    const store = first ? put(withBreath,today) : withBreath
    assert.equal(store.days[today].actions.length,2)
    assert.deepEqual(selectScorableActions(store,today),[
      {key:today+':action:task-3',dimension:'resilience',scoringVersion:1}])
    assert.equal(daySummary(store,today,today).tasks,1)
    const cancel = put(store,today,false)
    assert.equal(selectScorableActions(cancel,today)?.length,1)
    assert.equal(selectScorableActions(recordTask(cancel,today,today,breath,false),today),undefined)
  }
})

test('same credit on different dates is independent',()=>{
  const store = put(recordTask(createEmptyGrowthStore(),today,past,breath,true,true),today)
  assert.notEqual(selectScorableActions(store,past)?.[0].key,selectScorableActions(store,today)?.[0].key)
})

test('isolated module load and queries require no storage, network, React, date or randomness',()=>{
  const js = buildSync({entryPoints:['src/services/dailyGrowth/actionCatalog.ts'],bundle:true,
    write:false,format:'iife',globalName:'catalog',platform:'neutral'}).outputFiles[0].text
  const calls:string[] = []
  const globals = Object.create(null)
  for (const name of ['Date','localStorage','sessionStorage','fetch','XMLHttpRequest','WebSocket','crypto','window'])
    Object.defineProperty(globals,name,{get(){ calls.push(name); throw Error(name) }})
  const result = runInNewContext('Math.random=()=>{throw Error()};'+js+
    ';catalog.listPresetActions().map(a=>catalog.presetSnapshot(a.id))',globals)
  assert.deepEqual(calls,[])
  assert.equal(result.length,50)
  assert.ok(result.every((a:object)=>!('completed' in a) && !('date' in a)))
})
