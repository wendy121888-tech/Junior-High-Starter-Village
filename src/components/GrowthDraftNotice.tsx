import type { AppTab } from '../types/village'
import type { CalendarEvent, EventDraft } from '../services/dailyGrowth'

export function beginDraft(source: EventDraft) {
  const { original } = source
  return {
    source, id: original?.id ?? crypto.randomUUID(), title: original?.title ?? '',
    type: original?.type ?? 'exam' as CalendarEvent['type'], date: source.date,
    start: original?.startTime ?? '', end: original?.endTime ?? '', allDay: !original?.startTime,
  }
}
export type FormDraft = ReturnType<typeof beginDraft>
export type Workspace = { tab: AppTab; draft?: FormDraft; destination?: AppTab }

export function navigateTab(current: Workspace, next: AppTab): Workspace {
  if (current.tab === 'dashboard' && current.draft && next !== current.tab)
    return { ...current, destination: next }
  return { tab: next, draft: current.draft }
}

type Choice = 'continue' | 'keep' | 'drop'
export function resolveDraft(current: Workspace, choice: Choice): Workspace {
  return { tab: choice === 'continue' ? current.tab : current.destination ?? current.tab,
    draft: choice === 'drop' ? undefined : current.draft }
}

export function GrowthDraftNotice({ choose }: { choose: (choice: Choice) => void }) {
  return <section aria-label="未儲存的行程" className="rounded-2xl bg-orange-100 p-4">
    <p className="font-bold">行程尚未儲存。草稿只會留在這個分頁，重新整理或關閉就會消失。</p>
    <div className="mt-2 flex flex-wrap gap-3 text-sm font-bold [&>button]:rounded-xl [&>button]:p-3">
      <button autoFocus className="bg-emerald-900 text-white" onClick={()=>choose('continue')}>繼續編輯</button>
      <button className="bg-white" onClick={()=>choose('keep')}>保留草稿並離開</button>
      <button className="text-red-900" onClick={()=>choose('drop')}>放棄草稿並離開</button>
    </div>
  </section>
}
