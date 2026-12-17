import type { FormDraft } from './GrowthDraftNotice'
import { useState, type FormEvent } from 'react'
import { eventLabels, isValidDateKey, type CalendarEvent } from '../services/dailyGrowth'

interface Props {
  draft: FormDraft
  update: (draft: FormDraft) => void
  pending: boolean
  save: (date: string, item: CalendarEvent) => void
  cancel: () => void
}

export function EventEditor({ draft, update, pending, save, cancel }: Props) {
  const { source: { original }, id, title, type, date, allDay, start, end } = draft
  const [error, setError] = useState<{ field: string; text: string }>()
  function patch(change: Partial<FormDraft>) {
    setError(undefined)
    update({ ...draft, ...change })
  }
  function invalid(field: string, text: string) {
    setError({ field, text })
    document.getElementById('event-' + field)?.focus()
  }
  function accessible(name: string) {
    return { id: 'event-' + name, 'aria-invalid': error?.field === name,
      'aria-describedby': error?.field === name ? 'event-error' : undefined }
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    if (!title.trim()) return invalid('title', '請填寫行程名稱。')
    if (!isValidDateKey(date)) return invalid('date', '請選擇有效日期。')
    if (!allDay && (!start || (end && end <= start))) return invalid(start ? 'end' : 'start', '請選擇開始時間，結束時間須晚於開始時間。')
    const item: CalendarEvent = { id, title: title.trim(), type }
    if (original?.note !== undefined) item.note = original.note
    if (!allDay) {
      item.startTime = start
      if (end) item.endTime = end
    }
    setError(undefined)
    save(date, item)
  }
  const field = 'mt-1 block min-w-0 w-full rounded-xl border border-stone-500 bg-white px-3 py-2 text-base'
  return <form id="pending-event" tabIndex={-1} noValidate onSubmit={submit} aria-label="編輯重要行程" className="mt-4 rounded-2xl bg-orange-50 p-3 text-sm sm:p-5">
    <h4 className="font-bold">{original ? '編輯行程' : '新增行程'} · {pending ? '待保存，請至頁首處理' : '未保存草稿'}</h4>
    <div className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2">
      <label className="min-w-0">行程名稱<input required autoFocus className={field} {...accessible('title')} value={title} onChange={e=>patch({ title: e.target.value })} /></label>
      <label className="min-w-0">類型<select className={field} value={type} onChange={e=>patch({ type: e.target.value as CalendarEvent['type'] })}>
        {Object.entries(eventLabels).map(([key,label]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <label className="min-w-0">行程日期<input required type="date" className={field} {...accessible('date')} value={date} onChange={e=>patch({ date: e.target.value })}/></label>
      <label className="flex items-center gap-2"><input type="checkbox" checked={allDay} onChange={e=>patch({ allDay: e.target.checked })}/>全天行程</label>
      {!allDay && <>
        <label className="min-w-0">開始時間<input required type="time" className={field} {...accessible('start')} value={start} onChange={e=>patch({ start: e.target.value })}/></label>
        <label className="min-w-0">結束時間（選填）<input type="time" className={field} {...accessible('end')} value={end} onChange={e=>patch({ end: e.target.value })}/></label>
      </>}
    </div>
    {error && <p id="event-error" role="alert" className="mt-3 text-red-800">{error.text}</p>}
    <div className="mt-4 flex flex-wrap justify-end gap-4">
      <button type="button" onClick={cancel}>取消編輯</button>
      <button className="rounded-xl bg-[#2E6F5E] px-4 py-2 font-bold text-white" type="submit">儲存行程</button>
    </div>
  </form>
}
