import { beginDraft, type FormDraft } from './GrowthDraftNotice'
import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { eventLabels, type CalendarEvent, type EventDraft } from '../services/dailyGrowth'
import { EventEditor } from './EventEditor'

interface Props {
  date: string
  events: CalendarEvent[]
  draft?: FormDraft
  pending: boolean
  setDraft: (draft?: FormDraft) => void
  commit: (draft: EventDraft, date: string, event: CalendarEvent | null) => boolean
}

export function DailyEventList({ date, events, commit, draft, setDraft, pending }: Props) {
  const [issue, setIssue] = useState(false)
  function close() {
    setIssue(false)
    setDraft(undefined)
    requestAnimationFrame(() => {
      const original = draft?.source.original
      const edit = original && document.getElementById('edit-' + original.id)
      ;(edit || document.getElementById('add-event'))?.focus()
    })
  }
  function submit(source: EventDraft, target: string, item: CalendarEvent | null) {
    if (commit(source, target, item)) setIssue(false)
    else setIssue(true)
  }
  return <section aria-label="重要行程" className="mt-4 border-t border-stone-200 pt-4">
    <div className="flex items-center justify-between">
      <h3 className="font-bold">重要行程</h3>
      {!draft && <button id="add-event" type="button" className="flex items-center gap-1 rounded-full bg-[#2E6F5E] px-3 py-2 text-sm font-bold text-white"
        onClick={()=>setDraft(beginDraft({ date }))}><Plus size={16} aria-hidden="true"/>新增行程</button>}
    </div>
    {!events.length && !draft && <p className="mt-2 text-sm text-stone-600">這一天還沒有安排。</p>}
    {draft && <EventEditor draft={draft} pending={pending} update={setDraft} cancel={close}
      save={(target,item)=>submit(draft.source,target,item)}/>}
    {issue && <p role="alert">行程已變動或目標日期有相同紀錄，請重新確認。</p>}
    <ul>{events.map(item => <li key={item.id} className="mt-3 flex items-center gap-2 rounded-xl bg-stone-50 p-2 sm:px-4">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-stone-600">{eventLabels[item.type]} · {item.startTime ?? '全天'}{item.endTime && ' – ' + item.endTime}</p>
        <p className="mt-1 font-bold [overflow-wrap:anywhere]">{item.title}</p>
      </div>
      <button type="button" disabled={!!draft} className="rounded-full p-2 text-emerald-800 hover:bg-emerald-100 disabled:opacity-40"
        id={'edit-' + item.id} aria-label={'編輯行程：'+item.title} onClick={()=>setDraft(beginDraft({ date, original: item }))}><Pencil size={18}/></button>
      <button type="button" disabled={!!draft} className="rounded-full p-2 text-orange-800 hover:bg-orange-100 disabled:opacity-40"
        aria-label={'刪除行程：'+item.title} onClick={()=>{
          if (window.confirm('確定刪除這筆行程？')) submit({ date, original: item }, date, null)
        }}><Trash2 size={18}/></button>
    </li>)}</ul>
  </section>
}
