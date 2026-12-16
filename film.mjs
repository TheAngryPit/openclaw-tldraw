import {choose} from './picker-fixture.mjs'
import {ask} from './terra-ask.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {spawn} from 'node:child_process'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
const {request,plan}=JSON.parse(readFileSync('proof/film-plan.json'))
const log=(...a)=>console.log(new Date().toISOString(),...a)
const roles=['main','scout']
const rounds=Array.from({length:5},()=>Promise.withResolvers())
const counts=[0,0,0,0,0]
const drafts=[{},{}]
const ids=[new Set(),new Set()]
async function design(role,stage){
 const job=stage?'Now progressively replace your own boat-scene strokes with your assigned part of the final lockup. Draw each letter separately for tldraw if assigned. Use black for letters and x. Make the lobster cute and symmetrical with thick red contours and black eyes.':'Draw ONLY your boat scene assignment, no logo yet.'
 const context={request,plan,role,accepted:stage?drafts[0]:undefined}
 const result=await ask(role,JSON.stringify(context)+' '+job+' Output whiteboard_draw calls as JSON {"lines":[["blue",[[x,y],[x,y],...]],...]}. Each line will be sent as one freehand stroke in order. Absolute integers x100..700 y75..540, smooth curves with enough points. Use blue, orange, red, black only. 4-16 polylines. Each new stroke in phase two replaces one of your previous strokes until all old strokes are gone.')
 const lines=result.lines
 assert.ok(lines.length>=2&&lines.length<=32)
 drafts[stage][role]=lines
 return lines.map(([color,pts])=>{
  assert.ok(['blue','red','orange','black'].includes(color)&&pts.length>=2&&pts.length<=500)
  return {op:'draw',color,size:'l',points:pts.map(([x,y])=>{assert.ok(x>=0&&x<750&&y>=0&&y<600);return {x,y}})}
 })
}
export async function run({a,b,plans,cli,env}){
 const board=a.locator('.oc-board:visible').first()
 await board.getByText('Agents · 1',{exact:true}).click()
 await choose(a,'Board access for agent:main:main','Full access')
 await a.locator('.oc-invite').getByText('Done',{exact:true}).click()
 await a.mouse.move(1,1)
 await b.mouse.move(1,1)
 await board.screenshot({path:'proof/empty-film.png'})
 async function barrier(n){
  if(++counts[n]===2)rounds[n].resolve()
  await rounds[n].promise
 }
 async function verify(stage){
  const expected=new Set([...ids[0],...ids[1]])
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
      if(!i){await wait(700);await verify('sailboat')}
      await barrier(2)
      previous=[...ids[i]]
      stage=1
      queue=null
     }else return null
    }
   }
   if(!queue){
    queue=await design(role,stage)
    interval=6500/queue.length
    log(role,'ready',stage,queue.length)
    await barrier(3+stage)
   }
   const remove=previous.splice(0,Math.ceil(previous.length/queue.length))
   last={remove}
   await wait(interval)
   return {actions:[...(remove.length?[{op:'delete',ids:remove}]:[]),queue.shift()]}
  })
  const params={sessionKey:'agent:'+role+':main',message:request+' '+marker,idempotencyKey:randomUUID()}
  const p=spawn(process.execPath,[cli,'gateway','call','chat.send','--params',JSON.stringify(params)],{env,windowsHide:true,stdio:'ignore'})
  assert.equal(await new Promise(resolve=>p.once('exit',resolve)),0)
 }))
 await rounds[1].promise
 await wait(3000)
 await verify('lockup')
 writeFileSync('proof/film-actions.json',JSON.stringify(drafts))
 await wait(2000)
 await a.context().close()
 await a.video().saveAs('proof/swarm-original.webm')
}
