import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { build } from 'esbuild'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import * as g from '../../src/services/dailyGrowth/index.ts'
import { input, Memory, past, today } from './fixtures.ts'

// Render the real app branches in memory with a synthetic controller, without a browser store.
const bundle = await build({
  entryPoints:['src/App.tsx'], write:false, platform:'node', bundle:true, packages:'external',
  loader:{'.jpg':'empty'}, format:'cjs', jsx:'automatic', define:{'import.meta.env.DEV':'true',
    'import.meta.env.VITE_GROWTH_SANDBOX':'"1"', 'location.origin':'"http://127.0.0.1:5273"'},
  plugins:[{name:'injected-growth', setup(builder) {
    builder.onLoad({filter:/useGrowthStore\.ts$/},()=>({
      contents:'export const useGrowthStore = () => ({controller, state: controller.get()})',
    }))
    builder.onLoad({filter:/[/\\]App\.tsx$/},async args=>{
      const { readFile } = await import('node:fs/promises')
      return {contents:await readFile(args.path,'utf8')+'\nexport { LegacyApp }', loader:'tsx'}
    })
  }}],
})
const load = new Function('require','module','controller',bundle.outputFiles[0].text+';return module.exports')
function render(store:g.GrowthStoreV2, selected=today, legacy=false) {
  const db = new Memory()
  const raw = JSON.stringify(store)
  db.data.set(g.GROWTH_STORAGE_KEY,raw)
  const c = g.createController(db,()=>new Date(2026,11,16))
  c.initialize()
  assert.equal(c.get().status,'ready')
  c.select(selected)
  const app = load(createRequire(import.meta.url),{exports:{}},c)
  const html = renderToStaticMarkup(createElement(legacy ? app.LegacyApp : app.App))
  assert.deepEqual(db.writes,[])
  assert.equal(db.data.get(g.GROWTH_STORAGE_KEY),raw)
  return html
}

const store = g.recordMilestone(g.createEmptyGrowthStore(),today,'bag-stationery',true)
const mixed = structuredClone(store)
const day = mixed.days[today]
day.actions.push({id:'t',source:'preset',titleSnapshot:'練習',dimension:'time',scoringVersion:1,completed:true})
day.grades.push({id:'g',subject:'數學',assessmentType:'小考',score:8,maxScore:10})
day.events.push({id:'v',type:'exam',title:'虛構行程'})
day.emotions.push({id:'e',emotionIds:['happy']})
day.smallProgress.push({id:'p',text:'虛構進步',dimension:'time',scoringVersion:1,evidenceOrigin:'student_self_report'})

test('V1 renders its checklist and controls',()=>{
  const html = render(store,today,true)
  assert.match(html,/國一開學準備清單/)
  assert.match(html,/國一新生微任務清單[\s\S]*type="checkbox"/)
})
test('V2 omits checklist controls, reset, legend and accessible milestone text',()=>{
  const html = render(mixed)
  assert.match(html,/我的成長旅程/)
  assert.doesNotMatch(html,/開學準備清單|新生微任務清單|重設清單|準備好書包|⚑|里程碑/)
})
test('five journal categories share accessible text and mobile +4 while core retains six',()=>{
  const html = render(mixed)
  const cell = html.match(/data-date="2026-12-16"[^]*?<\/button>/)?.[0] ?? ''
  assert.match(cell,/aria-label="[^"]*行程 1 筆，完成任務 1 項，開心，成績 1 筆，有小進步"/)
  assert.match(cell,/\+4/)
  assert.doesNotMatch(cell,/\+5/)
  const detail = html.split('aria-label="單日摘要"')[1].split('</section>')[0]
  for (const text of ['完成任務 1 項','開心','成績 1 筆','有小進步','虛構行程']) assert.ok(detail.includes(text))
  assert.equal(g.markers(g.daySummary(mixed,today,today)).length,6)
})
test('evidence-only day remains readable without invented results or credits',()=>{
  const html = render(store)
  assert.match(html,/還沒有成長紀錄/)
  assert.doesNotMatch(html,/里程碑|⚑|完成任務 1 項|成績 1 筆|😊 開心/)
  assert.equal(g.selectScorableActions(store,today),undefined)
  assert.equal(store.days[today].starterEvidence.length,1)
})
test('migration roundtrip preserves dated and undated evidence and archived XP without writes',()=>{
  const result = g.previewMigration(input,today,17)
  assert.equal(result.status,'ready')
  const restored = JSON.parse(JSON.stringify(result.store))
  g.assertGrowthStore(restored,today)
  assert.ok(restored.legacy)
  assert.deepEqual(restored.legacy.checkedIds,['b'])
  assert.equal(restored.days[past].starterEvidence[0].id,'a')
  assert.equal(restored.legacy.xp,17)
  assert.doesNotMatch(render(restored,past),/里程碑|⚑|國一新生微任務清單/)
  assert.deepEqual(restored,result.store)
})
test('visibility does not alter credits, weekly evidence or private event isolation',()=>{
  const before = structuredClone(mixed)
  const now = new Date(2026,11,16)
  const weekly = g.projectGrowth(mixed,today,[],now).weekly
  render(mixed)
  assert.deepEqual(mixed,before)
  assert.deepEqual(g.projectGrowth(mixed,today,[],now).weekly,weekly)
  assert.doesNotMatch(JSON.stringify(weekly) ?? '',/虛構行程/)
  const without = g.recordMilestone(mixed,today,'bag-stationery',false)
  assert.deepEqual(g.selectScorableActions(mixed,today),g.selectScorableActions(without,today))
})
