import {useEffect,useRef,useState} from 'react'
import {acceptable,describe,validCard,type Signal} from '../services/coach'
import {axes,type GrowthAnalysis} from '../services/dailyGrowth/growthAnalysis'

export function CoachSuggestion({signal,actions}:{signal:Signal;actions:GrowthAnalysis['actions']}) {
  const weekly=signal.mode==='weekly'
  const [open,show]=useState(false)
  const [include,allow]=useState(weekly)
  const [busy,loading]=useState(false)
  const [reply,set]=useState('')
  const active=useRef<AbortController|null>(null)
  useEffect(()=>()=>{active.current?.abort();active.current=null},[])
  const counts=axes.map(k=>actions[k])
  const card=include?{...signal,counts}:signal
  function cancel(){
    active.current?.abort();active.current=null;loading(false);allow(weekly);show(false);set('')
  }
  async function submit(){
    if(active.current||!validCard(card))return
    const c=new AbortController()
    active.current=c;loading(true);set('')
    const timer=setTimeout(()=>c.abort(),14000)
    try{
      const r=await fetch('/api/companion',{method:'POST',mode:'same-origin',redirect:'error',referrerPolicy:'no-referrer',signal:c.signal,
        headers:{'Content-Type':'application/json'},body:JSON.stringify(card)})
      if(!r.ok)throw Error()
      const result=await r.json()
      if(!acceptable(result.text)||!['mock','gemini'].includes(result.source))throw Error()
      if(active.current===c&&!c.signal.aborted)set((result.source==='mock'?'模擬回覆 · ':'Gemini 生成 · ')+result.text)
    }catch{
      if(active.current===c)set('雲端未啟用或暫時無法使用。可繼續參考本地回饋。')
    }finally{
      clearTimeout(timer)
      if(active.current===c){active.current=null;loading(false);show(false);allow(weekly)}
    }
  }
  return <section className="cf" aria-label="選用雲端建議">
    <style>{sheet}</style>
    {!open?<button onClick={()=>{show(true);set('')}}>{weekly?'預覽 AI 週報建議':'預覽 AI 延伸建議'}</button>:<>
      <strong>只授權這一次 · Gemini</strong>
      {!weekly&&counts.some(Boolean)&&<label><input type="checkbox" disabled={busy} checked={include} onChange={e=>allow(e.target.checked)}/> 附上近七日行動次數</label>}
      <p>{weekly?'所選期間 · ':''}{describe(card)}</p>
      <small>只送出上列資訊，不含對話原文與照片。送出後無法收回，停止只會中止等待。生成內容可能有誤。</small>
      <button disabled={busy||!validCard(card)} onClick={submit}>{busy?'生成中…':'確認送出一次'}</button>
      <button onClick={cancel}>{busy?'停止生成':'取消授權'}</button>
    </>}
    <p role="status">{reply}</p>
    {reply&&<button onClick={cancel}>清除建議</button>}
  </section>
}
export const sheet=`
.cf{color:#23483c;background:#fffdf5;padding:clamp(12px,3vw,28px);border-radius:22px;overflow-wrap:anywhere;line-height:1.7}
.cf .cf,.cf blockquote{background:#ebf2e7;padding:16px;border-radius:16px;margin:12px 0}
.cf button,.cf label,.cf small{display:inline-block;padding:9px;margin:3px 3px 3px 0;max-width:100%;font-size:.94rem}
.cf button{border-radius:14px;background:#fff;border:1px solid #95b19c;min-height:44px;cursor:pointer;font-weight:650}
.cf button[aria-pressed=true],.cf button.cf-go{background:#215440;color:white}
.cf button:disabled{opacity:.6;cursor:default}
.cf button img{display:block;width:clamp(40px,10vw,76px);aspect-ratio:1;object-fit:cover;border-radius:50%;margin:auto}
.cf h2{font-size:1.4rem;font-weight:800}.cf p{margin:8px 0;white-space:pre-wrap}
.cf textarea{display:block;width:100%;padding:12px;border:1px solid #65937d;border-radius:14px;background:white}
.cf summary{cursor:pointer;padding:12px 0;font-weight:bold}.cf details{margin:12px 0;border-top:1px solid #dadfcc}
.cf .cf-me{margin-left:12%;padding:10px 16px;border-radius:16px;background:#ffebce}
.cf input{max-width:100%}.cf input[type=checkbox]{width:20px;height:20px;vertical-align:middle}
.cf .cf-photo{max-height:180px;max-width:100%;border-radius:12px}
.cf .cf-row{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px}
`
