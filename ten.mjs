import {ask} from './terra-ask.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {spawn} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
const {request,plan,roles}=JSON.parse(readFileSync('proof/ten-plan.json'))
const log=(...a)=>console.log(new Date().toISOString(),...a)

const rounds=Array.from({length:5},()=>Promise.withResolvers())
const counts=Array(5).fill(0)
const drafts=[{},{}]
const ids=roles.map(()=>new Set())
async function design(role,stage){
 if(stage===0){
   const result=await ask(role,JSON.stringify({request,plan,role})+' You are '+role+'. Submit ONLY your assigned part in each scene. Return JSON {"boat":[["blue",[[x,y],[x,y],...]],...],"final":[["black",[[x,y],[x,y],...]],...]}. Each line will be executed as a whiteboard_draw call. Use absolute integer coordinates. Draw 2 to 5 strokes per scene; use more points for curves. Overlap endpoints. Use blue for hull/waves, orange sun, black lettering and x, red lobster, black eyes. During transformation, new strokes replace your previous ones in order. Only colors blue black red orange. No prose.')
   drafts[0][role]=result.boat
   drafts[1][role]=result.final
 }
 const lines=drafts[stage][role]
 assert.ok(lines.length>=1&&lines.length<=32)
 drafts[stage][role]=lines
 return lines.map(([color,pts])=>{
  assert.ok(['blue','red','orange','black'].includes(color)&&pts.length>=2&&pts.length<=500)
  return {op:'draw',color,size:'l',points:pts.map(([x,y])=>{assert.ok(x>=0&&x<750&&y>=0&&y<600);return {x,y}})}
 })
}
export async function run({a,b,plans,cli,env}){
 const board=a.locator('.oc-board:visible').first()
 await a.mouse.move(1,1)
 await b.mouse.move(1,1)
 await board.screenshot({path:'proof/ten-empty.png'})
 async function barrier(n){
  if(++counts[n]===roles.length)rounds[n].resolve()
  await rounds[n].promise
 }
 async function verify(stage){
  const expected=new Set(ids.flatMap(set=>[...set]))
  for(const page of [a,b]){
   const shapes=page.locator('.oc-board:visible .tl-shape[data-shape-type=draw]')
   await shapes.nth(expected.size-1).waitFor({state:'attached'})
   assert.deepEqual(new Set(await shapes.evaluateAll(ns=>ns.map(n=>n.dataset.shapeId))),expected)
  }
  log('verified',stage,expected.size)
  await board.screenshot({path:'proof/'+stage+'.png'})
 }
 await Promise.all(roles.map(async(role,i)=>{
  const marker=randomUUID()
  let interval,stage=0,queue,previous=[],last
  plans.set(marker,async body=>{
   assert.ok(body.tools.some(t=>t.function?.name==='whiteboard_draw'))
   if(last){
    const result=JSON.stringify(body.messages.filter(m=>m.role==='tool').at(-1))
    const found=result.match(/shape:[a-zA-Z0-9_-]+/g)??[]
    for(const id of last.remove){assert.ok(found.includes(id));ids[i].delete(id)}
    const added=found.filter(id=>!last.remove.includes(id))
    assert.equal(added.length,1)
    ids[i].add(added[0])
    log(role,'confirmed',stage,ids[i].size)
    if(!queue.length){
     await barrier(stage)
     if(!stage){
      if(!i){await wait(1800);await verify('ten-boat')}
      await barrier(2)
      previous=[...ids[i]]
      stage=1
      queue=null
     }else return null
    }
   }
   if(!queue){
    queue=await design(role,stage)
    interval=5600/queue.length
    log(role,'ready',stage,queue.length)
    await barrier(3+stage)
   }
   const remove=previous.splice(0,Math.ceil(previous.length/queue.length))
   last={remove}
   await wait(interval)
   log(role,'stroke',stage,queue.length)
   return {actions:[...(remove.length?[{op:'delete',ids:remove}]:[]),queue.shift()]}
  })
  const params={sessionKey:'agent:'+role+':main',message:request+' '+marker,idempotencyKey:randomUUID()}
  const p=spawn(process.execPath,[cli,'gateway','call','chat.send','--params',JSON.stringify(params)],{env,windowsHide:true,stdio:'ignore'})
  assert.equal(await new Promise(resolve=>p.once('exit',resolve)),0)
 }))
 await rounds[1].promise
 await wait(3000)
 await verify('ten-final')
 writeFileSync('proof/ten-actions.json',JSON.stringify(drafts))
 await wait(2000)
 await a.context().close()
 await a.video().saveAs('proof/ten-original.webm')
}
