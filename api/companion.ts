import type {IncomingMessage,ServerResponse} from 'node:http'
import { researchDemo } from '../src/release.ts'
import { serve } from '../server/coach.ts'

export default async function handler(req:IncomingMessage,res:ServerResponse){
  if(!researchDemo){
    res.setHeader('Cache-Control','no-store')
    res.setHeader('Content-Type','application/json')
    res.statusCode=503
    res.end(JSON.stringify({code:'external_ai_disabled'}))
    return
  }
  const controller=new AbortController()
  res.once('close',()=>controller.abort())
  const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(12000)])
  res.setHeader('Cache-Control','private, no-store')
  res.setHeader('Content-Type','application/json')
  const outcome=await Promise.race([serve(req,signal),new Promise<{status:number}>(resolve=>
    signal.addEventListener('abort',()=>resolve({status:504}),{once:true}))])
  if(!res.destroyed){res.statusCode=outcome.status;res.end(JSON.stringify(outcome))}
}
