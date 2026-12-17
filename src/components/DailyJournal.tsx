import { useEffect, useState } from 'react'
import type { useGrowthStore } from '../hooks/useGrowthStore'
import type { GrowthStoreV2 } from '../types/dailyGrowth'
import { actionChoices, changeEntry, JournalError, saveDefinition, toggleAction, type JournalChange } from '../services/dailyGrowth/journal'
import { breathingId } from '../services/dailyGrowth/compatibility'
import { daySummary, moodLabels } from '../services/dailyGrowth/calendarSummary'
import { JournalEditor, groups, headings, type Editor } from './JournalEditor'
import { TransitionInsightsCard } from './TransitionInsightsCard'
import { journalStyles } from './journalStyles'

type Props = { store:GrowthStoreV2; date:string; today:string; controller:ReturnType<typeof useGrowthStore>['controller'] }
export default function DailyJournal({store,date,today,controller}:Props) {
  const [editor,setEditor] = useState<Editor>()
  const [message,setMessage] = useState('')
  const day = store.days[date]
  const actions = day?.actions ?? []
  const choices = actionChoices(store,date)
  const total = daySummary(store,date,today).tasks
  const labels = new Map(groups)
  const pending = !!controller.get().pending
  useEffect(()=>setMessage(''),[date])
  function save(change:JournalChange) {
    controller.tick()
    const state = controller.get()
    if (state.status!=='ready' || (state.confirmed && state.confirmed!==store) ||
        (!state.confirmed && store.revision!==0)) throw new JournalError('資料已更新，請重新確認。')
    // Validate before edit so a stale form never puts the controller in recovery mode.
    const next = change(store,state.todayDate)
    if (!controller.edit(()=>next)) throw new JournalError('暫時無法儲存，請檢查保存狀態。')
    const accepted = controller.get()
    setMessage(accepted.status==='ready' && accepted.confirmed ? '已儲存' : '')
    if (accepted.pending) requestAnimationFrame(()=>document.getElementById('storage-notice')?.focus())
  }
  function apply(change:JournalChange) {
    try { save(change) }
    catch(err){ setMessage(err instanceof JournalError ? err.message : '無法變更，請重新核對紀錄。') }
  }
  function remove(change:JournalChange) {
    if (window.confirm('確定刪除這筆紀錄？')) apply(change)
  }
  const hasBreath = actions.some(a=>a.completed && a.id===breathingId)
  const hasRegulation = actions.some(a=>a.completed && a.id!==breathingId && a.creditId===breathingId)
  return <div className="jg">
    <style>{journalStyles}</style>
    <div className="jg-line"><h2>{date} · 成長手帳</h2>
      <span role="status">{pending?'待保存，請至頁首處理':message}</span></div>
    <div className="jg-layout">
      <section className="jg-card">
        <h3>🌱 每日成長行動</h3>
        <p>{total ? '已記錄 '+total+' 項行動' : '選一件自己做過的事，從小地方開始。'}</p>
        {groups.map(([key,name])=>{
          const items = choices.filter(a=>a.dimension===key)
          const count = new Set(actions.filter(a=>a.dimension===key && a.completed).map(a=>a.creditId??a.id)).size
          return <details key={key}>
            <summary>{name}{count>0 && <span>✓ {count} 項</span>}</summary>
            {key==='resilience' && (hasBreath||hasRegulation) &&
              <p>呼吸與情緒調節練習共計一項。取消其中一筆會保留另一筆。</p>}
            {items.map(a=><button type="button" key={a.id} data-action={a.id}
              className="jg-choice" aria-pressed={a.completed}
              onClick={()=>apply(toggleAction(date,a.id,actions.find(row=>row.id===a.id)))}>
              <span aria-hidden>{a.completed?'✓':'○'}</span>
              <span>{a.title}<small>{a.description}</small></span>
            </button>)}
            <button onClick={()=>setEditor({kind:'custom',date,dimension:key})}>＋ 新增自訂行動</button>
          </details>
        })}
        <details>
          <summary>✎ 管理自訂行動</summary>
          <button onClick={()=>setEditor({kind:'custom',date})}>＋ 新增自訂行動</button>
          {store.customActions.map(row=><div className="jg-row" key={row.id}>
            <strong>{row.title}</strong><small>{labels.get(row.dimension)}{row.archived?' · 已封存':''}</small>
            <button onClick={()=>setEditor({kind:'custom',date,row})}>編輯</button>
            <button onClick={()=>apply(saveDefinition({...row,archived:!row.archived},row))}>
              {row.archived?'重新啟用':'封存'}</button>
          </div>)}
        </details>
      </section>
      <div className="jg-stack">
        {(['grades','emotions','smallProgress'] as const).map(kind=>
          <section className="jg-card" key={kind} data-section={kind}>
            <div className="jg-line"><h3>{{grades:'📚',emotions:'🌤️',smallProgress:'⭐'}[kind]} {headings[kind]}</h3>
              <button className="jg-primary" aria-label={'新增'+headings[kind]} onClick={()=>setEditor({kind,date})}>＋ 新增</button></div>
            {!day?.[kind].length && <p>{{grades:'留下測驗結果和想複習的地方。',emotions:'同一天可以有不同的心情。',smallProgress:'寫下你今天嘗試的一件小事。'}[kind]}</p>}
            {day?.[kind].map(row=>{
              const original:Editor = 'text' in row ? {kind:'smallProgress',date,row} :
                'score' in row ? {kind:'grades',date,row} : {kind:'emotions',date,row}
              const linked = 'linkedActionId' in row && row.linkedActionId
              const action = linked && actions.find(a=>a.id===linked)
              const imported = 'legacyId' in row && row.legacyId
              return <article key={row.id} className="jg-row">
                {'score' in row ? <div className="jg-line"><strong>{row.subject} · {row.assessmentType}</strong>
                  <b>{row.score} / {row.maxScore}</b></div> :
                  'emotionIds' in row ? <strong>{row.emotionIds.map(m=>moodLabels[m]).join('　')}</strong> :
                  <><strong>{row.text}</strong><small>{labels.get(row.dimension)}
                    {linked && (' · 關聯 '+(action ? action.titleSnapshot : '原行動')+(action && action.completed?'':'（已取消）'))}</small></>}
                {'note' in row && row.note && <p>{row.note}</p>}
                {imported ? <small>舊版紀錄 · 僅供查閱</small> : <>
                  <button aria-label={'編輯'+headings[kind]} onClick={()=>setEditor(original)}>編輯</button>
                  <button onClick={()=>remove(changeEntry(date,kind,row,null))}>刪除</button>
                </>}
              </article>
            })}
          </section>)}
      </div>
    </div>
    {editor && <JournalEditor editor={editor} actions={store.days[editor.date]?.actions??[]} save={save} close={()=>setEditor(undefined)}/>}
    <TransitionInsightsCard/>
  </div>
}
