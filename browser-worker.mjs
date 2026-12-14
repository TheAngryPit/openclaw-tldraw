import {createRequire} from 'node:module'
import {dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createTLSchema} from '@tldraw/tlschema'

const schema=createTLSchema()
const bundled=typeof __filename==='string'
const entry=bundled?__filename:fileURLToPath(import.meta.url)
const root=bundled?dirname(entry):join(dirname(entry),'release')

export function commitChanges(room,snapshot,records,removed,check){
  room.storage.transaction(tx=>{
    check()
    if(tx.getClock()!==snapshot.clock)throw Error('Board changed during editing. Inspect it again before retrying.')
    const updates=[]
    for(const [id,value] of Object.entries(records)){
      if(value.id!==id||!['shape','binding','page'].includes(value.typeName))throw Error('Unexpected document change.')
      updates.push(schema.types[value.typeName].validate(value))
    }
    if(removed.some(id=>!['shape','binding'].includes(snapshot.records[id].typeName)))throw Error('Cannot remove this record.')
    for(const id of removed)tx.delete(id)
    for(const value of updates)tx.set(value.id,value)
  })
}

export async function runWorker(view,source,ctx,steps,signal){
  const invite=view.invites.get(source)
  function check(){
    signal?.throwIfAborted()
    ctx.assertInvocationCurrent()
    view.grant.assertCurrent()
    invite.assertCurrent()
  }
  check()
  const snapshot=view.room.storage.transaction(tx=>({clock:tx.getClock(),records:Object.fromEntries(tx.entries())})).result
  const {chromium}=createRequire(entry)('playwright')
  const browser=await chromium.launch({channel:'chrome',chromiumSandbox:true})
  const abort=()=>void browser.close().catch(()=>{})
  view.grant.signal.addEventListener('abort',abort,{once:true})
  signal?.addEventListener('abort',abort,{once:true})
  try{
    check()
    const page=await browser.newPage({offline:true,serviceWorkers:'block',acceptDownloads:false})
    await page.route('**/*',route=>route.abort())
    await page.setContent('<!doctype html><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; font-src data:; img-src blob: data:"><main style="position:fixed;inset:0"></main>')
    await page.addStyleTag({path:join(root,'worker.css')})
    await page.addScriptTag({path:join(root,'worker.js')})
    const {result,changes,removed}=await page.evaluate(input=>window.perform(input),{records:snapshot.records,name:ctx.agentId,steps,participant:view.participant})
    check()
    if(!steps.every(s=>['inspect','snapshot','fit','point','pan','zoom','select','switchPage'].includes(s.op)))
      commitChanges(view.room,snapshot,changes,removed,check)
    const content=[{type:'text',text:JSON.stringify(result.items)}]
    if(result.png)content.push({type:'image',mimeType:'image/png',data:result.png})
    return {content,details:{count:steps.length}}
  }finally{
    signal?.removeEventListener('abort',abort)
    view.grant.signal.removeEventListener('abort',abort)
    await browser.close()
  }
}
