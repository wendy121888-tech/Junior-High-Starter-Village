import { analyzeCompanionTurn, checkCompanionVoiceDraft } from './transitionInsights/companionIntegration.ts'
import { assessTransitionSafety } from './transitionInsights/safetyGuard.ts'

export const topics = {
  time:['安排時間','挑一件能在五分鐘內開始的事','在紙上寫下開始和休息的時間','回想哪一段時間最容易專心'],
  comprehension:['理解觀念','圈出題目中第一個看不懂的詞','先用自己的話說一次題意','換個例子試著解釋給同學聽'],
  homework:['作業','只打開一份作業，標出第一小題','先列出已知的條件','檢查有沒有漏掉一個步驟'],
  resilience:['調節心情','把雙腳踩穩，慢慢吐氣','用一個詞形容現在的感受','想一個能陪你聊聊的人'],
  social:['同儕互動','想想你希望對方聽懂哪件事','試著用「我希望」開頭練習一句話','選一位信任的人陪你練習'],
  general:['找出下一步','用一句話說說最在意的事','把困難分成能改變和需要幫忙的部分','選出今天願意嘗試的一小步']
}
export const styles = {qing:'小晴・溫柔傾聽',zhe:'阿哲・引導思考',mili:'米粒・拆解時間'}
export const stages = {start:'開始探索',try:'嘗試一步',stuck:'換個方法',review:'回顧經驗'}
export const modes = {socratic:'陪練',treehole:'樹洞',weekly:'週報'}
type Topic = keyof typeof topics
export type Signal = {mentor:keyof typeof styles;mode:keyof typeof modes;topic:Topic;stage:keyof typeof stages}
export type RequestCard = Signal & {counts?:number[]}
export const labels=['時間掌控','觀念理解','作業穩定','情緒韌性','社交探索']
export function describe(c:RequestCard){
  return [styles[c.mentor],modes[c.mode],topics[c.topic][0],stages[c.stage],
    ...(c.counts?.map((n,i)=>labels[i]+' '+n+' 次')??[])].join(' ／ ')
}
export function validCard(x:unknown):x is RequestCard {
  if(!x || typeof x!=='object' || Array.isArray(x))return false
  const c=x as RequestCard
  return Object.keys(x).every(k=>['mentor','mode','topic','stage','counts'].includes(k)) &&
    [c.mentor,c.mode,c.stage,c.topic].every(v=>typeof v==='string') &&
    Object.hasOwn(styles,c.mentor)&&Object.hasOwn(modes,c.mode)&&Object.hasOwn(stages,c.stage)&&Object.hasOwn(topics,c.topic)&&
    (c.counts===undefined?c.mode!=='weekly':Array.isArray(c.counts)&&c.counts.length===5&&
      c.counts.every(n=>Number.isSafeInteger(n)&&n>=0&&n<=9999)&&c.counts.some(n=>n>0))
}
export function acceptable(text:unknown):text is string {
  return typeof text==='string' && text.length<=350 && /[一-鿿]{3}/u.test(text) &&
    !assessTransitionSafety(text,'') && !/[@<>%％\d]|https?|www\.|診斷|症|疾病|研究|藥|自殺|自殘|保密|聯絡方式|住址|電話|帳號|密碼|一定會|你已經|排名|私訊|加我|傷害|去死|笨蛋|分數|成績/u.test(text)
}
export type Turn={question:string;answer:string;signal?:Signal}
const clues: [RegExp,Topic][]=[[/同學|朋友|交友|社團/,'social'],[/焦慮|難過|擔心|心情|緊張|生氣|壓力/,'resilience'],[/時間|遲到|拖延|計畫/,'time'],[/不懂|理解|數學|課文|考試/,'comprehension'],[/作業|功課/,'homework']]
export function respond(question:string,mentor:Signal['mentor'],mode:'treehole'|'socratic',past:Turn[],voice=false):Turn{
  const f=analyzeCompanionTurn(question,mode,voice?'confirmed_voice':'text')
  const alert=f.mode==='safety'?f:checkCompanionVoiceDraft(question)
  if(alert)return {question,answer:[alert.safetyAlert.guidance,alert.forCompanion.adultHelpOpening].join(' ')}
  const normalized=question.normalize('NFKC').replace(/[\s\p{P}\p{Cf}]/gu,'')
  if(f.mode!=='education'||assessTransitionSafety(normalized,'')||/救命|救我|不安全|不想醒|自殺|死掉|消失|傷害|絕望|霸凌|想死|自殘|受不了|suicid|killmyself/i.test(normalized))
    return {question,answer:'你現在安全嗎？請先到安全的地方，找信任的大人陪你。如果有立即危險，請身旁的大人協助聯絡當地緊急服務。'}
  const prev=past.at(-1)?.signal
  const topic=clues.find(([re])=>re.test(question))?.[1]??prev?.topic??f.forRadarDashboard.focusDimensions[0]??'general'
  const stage=/試過|還是|不行|沒用|太難/.test(question)?'stuck':/好了|完成|成功|做完/.test(question)?'review':prev?'try':'start'
  const list=topics[topic]
  const intro=mode==='treehole'?'我在聽，你可以照自己的步調說。':f.forCompanion.empathyOpening
  const lead=stage==='stuck'?'卡住時，可以換個小一點的做法。':stage==='review'?'剛才哪一步對你有幫助？':prev?.topic===topic?'接著聊聊「'+list[0]+'」。':intro
  const step=list.slice(1).find(s=>!past.slice(-2).some(t=>t.answer.includes(s)))??list[1]
  const follow={qing:'做這一步時，哪一刻比較自在？',zhe:'你能用自己的例子驗證嗎？',mili:'你想先留幾分鐘給這一步？'}
  const ask=prev && past.at(-1)?.answer.endsWith(follow[mentor])===false ? follow[mentor] : mentor==='qing'?'你想先說說感受，還是一起試試？':mentor==='zhe'?'哪個地方讓你這樣想？':'你想在哪個空檔試兩分鐘？'
  const tip=f.forRadarDashboard.focusDimensions.includes(topic as typeof f.forRadarDashboard.focusDimensions[number])?f.forCompanion.supportStrategies[0]?.text:undefined
  return {question,signal:{mentor,mode,topic,stage},answer:[lead,mode==='treehole'?'等你準備好，可以'+step+'。':'試著'+step+'。',!prev&&mode==='socratic'?tip:'',ask].filter(Boolean).join(' ')}
}
