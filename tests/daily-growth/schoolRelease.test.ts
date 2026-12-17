import test from 'node:test'
import assert from 'node:assert/strict'
import type {IncomingMessage,ServerResponse} from 'node:http'
import handler from '../../api/companion.ts'
import {researchDemo} from '../../src/release.ts'
import {readFileSync} from 'node:fs'

test('school build rejects research requests even with a stale enable flag',async t=>{
  assert.equal(researchDemo,false)
  const previous=process.env.COMPANION_ENABLED
  const send=t.mock.method(globalThis,'fetch',async()=>assert.fail())
  try {
    process.env.COMPANION_ENABLED='true'
    const req=new Proxy({},{get:()=>assert.fail('should not read request')}) as IncomingMessage
    let result=''
    const res={statusCode:0,setHeader(){},end(value:string){result=value}} as unknown as ServerResponse
    await handler(req,res)
    assert.equal(res.statusCode,503)
    assert.equal(JSON.parse(result).code,'external_ai_disabled')
    assert.equal(send.mock.callCount(),0)
  }finally{
    if(previous===undefined)delete process.env.COMPANION_ENABLED
    else process.env.COMPANION_ENABLED=previous
  }
})
test('school page restricts browser connections and loads no remote fonts',()=>{
  const html=readFileSync('index.html','utf8')
  assert.match(html,/connect-src 'self';/)
  assert.doesNotMatch(html,/https?:\/\//)
  assert.match(html,/國中新生村 V2.0/)
})

test('compiled school function starts without sibling modules or provider configuration', async t => {
  const {transform} = await import('esbuild')
  const {code} = await transform(readFileSync('api/companion.ts', 'utf8'), {loader:'ts', format:'esm'})
  // A data URL has no filesystem base for resolving relative imports.
  const send = t.mock.method(globalThis, 'fetch', async () => assert.fail())
  const isolated = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'))
  for (const method of ['OPTIONS','GET','POST','PATCH']) {
    const req = {method, get headers(){throw Error('no session lookup')}, get body(){throw Error('malformed payload')}}
    const headers = new Map<string,string>()
    let body = ''
    const res = {
      statusCode: 0,
      setHeader(k:string,v:string){headers.set(k.toLowerCase(),v)},
      end(value:string){body=value},
    }
    await isolated.default(req,res)
    assert.equal(res.statusCode,503)
    assert.equal(headers.get('cache-control'),'no-store')
    assert.equal(headers.get('content-type'),'application/json')
    assert.deepEqual(JSON.parse(body),{code:'external_ai_disabled'})
  }
  assert.equal(send.mock.callCount(),0)
})
