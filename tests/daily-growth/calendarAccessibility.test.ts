import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { buildSync } from 'esbuild'
import { renderToStaticMarkup } from 'react-dom/server'
import { markers } from '../../src/services/dailyGrowth/index.ts'
import { today } from './fixtures.ts'

const js = buildSync({entryPoints:['src/components/CalendarDayCell.tsx'],write:false,
  platform:'node',bundle:true,format:'cjs',packages:'external',jsx:'automatic'}).outputFiles[0].text
const { CalendarDayCell } = new Function('require','module',js+';return module.exports')(
  createRequire(import.meta.url),{exports:{}})
const tags = markers({tasks:40,grades:12,progress:true,milestones:2,moods:['happy','sad'],
  events:[{id:'a',title:'私人名稱',type:'exam'}]})
const html = renderToStaticMarkup(CalendarDayCell({today,date:today,selected:true,active:true,tags}))
test('six types share marker names and compact overflow count', () => {
  for (const tag of tags) assert.ok(html.includes(tag.label) && html.includes(tag.icon))
  assert.match(html,/\+5/)
  assert.doesNotMatch(html,/私人名稱/)
})
test('current and selected states remain separate from keyboard cursor', () => {
  assert.match(html,/aria-current="date"/)
  assert.match(html,/aria-pressed="true"/)
  assert.match(html,/tabindex="0"/i)
  const future = renderToStaticMarkup(CalendarDayCell({today,date:'2027-01-01',active:false,selected:false,tags:[]}))
  assert.match(future,/未來/)
  assert.match(future,/tabindex="-1"/i)
  assert.doesNotMatch(future,/aria-current|開心/)
})
