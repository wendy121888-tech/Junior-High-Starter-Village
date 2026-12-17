import { useEffect, useRef, useState, type FormEvent } from 'react'
import { emotionIds, type CustomAction, type DailyAction, type DailyItems } from '../types/dailyGrowth'
import type { RadarDimensionKey } from '../types/village'
import { moodLabels } from '../services/dailyGrowth/calendarSummary'
import { changeEntry, JournalError, saveDefinition, type EntryKind, type JournalChange } from '../services/dailyGrowth/journal'
import { isCompletedActionDate } from '../services/transitionInsights/actionEvidence'

export const groups = [
  ['time','⏰ 時間掌控'], ['comprehension','💡 觀念理解'], ['homework','📚 作業穩定'],
  ['resilience','🌱 情緒韌性'], ['social','🤝 社交探索'],
] as const
export const headings = { grades:'學習成績', emotions:'心情紀錄', smallProgress:'每日小進步', custom:'自訂行動' }
export type Editor = {date:string} & (
  {kind:'custom'; row?:CustomAction; dimension?:RadarDimensionKey} |
  { [K in EntryKind]: {kind:K; row?:DailyItems[K]} }[EntryKind])
const subjects = ['國文','英語','數學','自然','生物','理化','地球科學','社會','歷史','地理','公民','科技','資訊科技','藝術','音樂','視覺藝術','健康教育','體育','綜合活動','本土語文']
const assessments = ['小考','平時評量','段考','作業','其他']

function Dimension({value}:{value?:RadarDimensionKey}) {
  return <label>能力分類<select name="dimension" defaultValue={value}>
    {groups.map(([key,name])=><option key={key} value={key}>{name}</option>)}
  </select></label>
}

export function JournalEditor({editor, actions, save, close}:{
  editor:Editor; actions:DailyAction[]; save:(change:JournalChange)=>void; close:()=>void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [error,setError] = useState('')
  const [id] = useState(()=>editor.row?.id ?? (editor.kind==='custom'?'custom:':'')+crypto.randomUUID())
  const {date,kind,row} = editor
  const title = (row?'編輯':'新增')+headings[kind]
  // Keep the original choices stable while a storage event refreshes the day.
  // The command rechecks the selected link against the latest confirmed store.
  const [completed] = useState(()=>actions.filter(a=>a.completed))
  const link = editor.kind==='smallProgress' ? editor.row?.linkedActionId : undefined
  useEffect(()=>{
    const node = dialog.current!
    node.showModal()
    function warn(e:BeforeUnloadEvent){e.preventDefault();e.returnValue=true}
    window.addEventListener('beforeunload',warn)
    return ()=>{node.close();window.removeEventListener('beforeunload',warn)}
  },[])
  function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const read = (key:string)=>String(data.get(key)??'').trim()
    const note = read('note') ? {note:read('note')} : {}
    const dimension = read('dimension') as RadarDimensionKey
    try {
      if (!isCompletedActionDate(date)) throw new JournalError('請確認裝置日期後再試。')
      switch(editor.kind){
        case 'custom':
          save(saveDefinition({id,dimension,title:read('title'),archived:editor.row?.archived??false},editor.row))
          break
        case 'grades': {
          const score=Number(read('score')), maxScore=Number(read('maxScore'))
          if (!read('subject')) throw new JournalError('請填寫科目。')
          if (!Number.isFinite(score) || !(maxScore>0 && maxScore<=Number.MAX_SAFE_INTEGER) || score<0 || score>maxScore)
            throw new JournalError('滿分須大於零，得分請填 0 到滿分之間的數字。')
          save(changeEntry(date,'grades',editor.row,{id,subject:read('subject'),assessmentType:read('assessmentType'),score,maxScore,...note}))
          break
        }
        case 'emotions': {
          const selected = emotionIds.filter(m=>data.getAll('mood').includes(m))
          if (!selected.length) throw new JournalError('請至少選一種心情。')
          save(changeEntry(date,'emotions',editor.row,{id,emotionIds:selected,...note}))
          break
        }
        case 'smallProgress': {
          if (!data.has('confirmed')) throw new JournalError('請確認這是已完成的行動。')
          const linkedActionId = String(data.get('link')??'')
          save(changeEntry(date,'smallProgress',editor.row,{id,dimension,text:read('reflection'),
            evidenceOrigin:'student_self_report',scoringVersion:editor.row?.scoringVersion??1,
            ...(linkedActionId ? {linkedActionId} : {})}))
        }
      }
      close()
    } catch (err) {
      setError(err instanceof JournalError ? err.message : '請確認欄位及日期，原紀錄未變更。')
    }
  }
  return <dialog ref={dialog} aria-labelledby="journal-title" onCancel={e=>{e.preventDefault();close()}}>
    <form onSubmit={submit} onChange={event=>{
      setError('')
      const field = event.target
      if (field.name==='reflection') {
        const box = event.currentTarget.querySelector<HTMLInputElement>('[name=confirmed]')
        if (box) box.checked=false
      }
    }}>
      <h3 id="journal-title">{title}</h3>
      <p>{kind==='custom'?'變更會套用到行動清單，已記錄的內容保持原樣。':date}</p>
      {editor.kind==='custom' && <>
        <label>行動名稱<input name="title" required defaultValue={editor.row?.title} placeholder="例：睡前讀兩頁書"/></label>
        <Dimension value={editor.row?.dimension??editor.dimension}/>
        <small>儲存後，可在對應的分類勾選完成。</small>
      </>}
      {editor.kind==='grades' && <>
        <label>科目<input required name="subject" list="journal-subjects" defaultValue={editor.row?.subject} placeholder="選擇或輸入科目"/></label>
        <datalist id="journal-subjects">{subjects.map(s=><option key={s} value={s}/>)}</datalist>
        <label>評量類型<select name="assessmentType" defaultValue={editor.row?.assessmentType}>
          {[...new Set([...assessments,...(editor.row?[editor.row.assessmentType]:[])])].map(a=><option key={a}>{a}</option>)}
        </select></label>
        <div className="jg-pair">
          <label>得分<input required type="number" step="any" min="0" name="score" defaultValue={editor.row?.score}/></label>
          <label>滿分<input required type="number" step="any" min="0" name="maxScore" defaultValue={editor.row?.maxScore??100}/></label>
        </div>
      </>}
      {editor.kind==='emotions' && <fieldset><legend>這一刻的心情（可複選）</legend>
        <div className="jg-moods">{emotionIds.map(m=><label key={m}>
          <input type="checkbox" name="mood" value={m} defaultChecked={editor.row?.emotionIds.includes(m)}/>
          <span aria-hidden>{moodLabels[m].split(' ')[0]}</span>{moodLabels[m].split(' ')[1]}
        </label>)}</div>
      </fieldset>}
      {(editor.kind==='grades'||editor.kind==='emotions') &&
        <label>{kind==='grades'?'備註':'心情筆記'}（選填）<textarea name="note" defaultValue={editor.row?.note}/></label>}
      {editor.kind==='smallProgress' && <>
        <label>我做到的一小步<textarea name="reflection" required defaultValue={editor.row?.text} placeholder="今天，我試著……"/></label>
        <Dimension value={editor.row?.dimension}/>
        <label>關聯當日已完成行動<select name="link" defaultValue={link??''}>
          {!link && <option value="">獨立的小進步</option>}
          {link && !completed.some(a=>a.id===link) && <option value={link}>保留原關聯（行動已取消）</option>}
          {completed.map(a=><option key={a.id} value={a.id}>{a.titleSnapshot}</option>)}
        </select></label>
        <small>關聯後只記一次成果。即使取消行動，反思仍會保留。</small>
        <label><input type="checkbox" name="confirmed" required/> 我確認自己已完成這項行動</label>
      </>}
      {error && <p role="alert">{error}</p>}
      <div className="jg-line"><button type="button" onClick={close}>取消</button>
        <button className="jg-primary" type="submit">儲存{headings[kind]}</button></div>
    </form>
  </dialog>
}
