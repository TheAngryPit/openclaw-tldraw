import {useState} from 'react'
import {useValue,type Editor} from 'tldraw'
import type {ControlUiHost} from 'openclaw/plugin-sdk/control-ui'
import {describe} from './editor'

function selection(editor:Editor){
 return [...editor.getShapeAndDescendantIds(editor.getSelectedShapeIds())].flatMap(id=>{
   const shape=editor.getShape(id)
   return shape&&shape.type!=='group'?[shape]:[]
 })
}
function plan(editor:Editor){
 const selected=selection(editor)
 const nodes=selected.filter(s=>s.type!=='arrow').map(s=>describe(editor,s,Infinity))
 const steps=new Map(nodes.map(node=>[node.id,{id:node.id,label:node.text.trim(),after:new Set<string>()}]))
 if(steps.size<2||nodes.some(n=>!n.text.trim()))throw Error('Select at least two labelled steps and their connecting arrows.')
 const connected=new Set<string>()
 for(const arrow of selected.filter(s=>s.type==='arrow')){
   const bindings=editor.getBindingsFromShape(arrow.id,'arrow')
   const from=bindings.find(b=>b.props.terminal==='start')?.toId
   const to=bindings.find(b=>b.props.terminal==='end')?.toId
   if(!from||!to||!steps.has(from)||!steps.has(to))throw Error('Include both ends of each arrow.')
   steps.get(to)!.after.add(from)
   connected.add(from)
   connected.add(to)
 }
 if(connected.size!==steps.size)throw Error('Connect every step and select the arrows too.')
 const order=new Map<string,number>()
 const result=[]
 while(steps.size){
   const next=[...steps.values()].find(s=>[...s.after].every(id=>order.has(id)))
   if(!next)throw Error('Remove the loop before running this workflow.')
   order.set(next.id,order.size+1)
   steps.delete(next.id)
   result.push({step:order.size,label:next.label,after:[...next.after].map(id=>order.get(id))})
 }
 return result
}

export function BoardActions({editor,host,sessionKey}:{editor:Editor,host:ControlUiHost,sessionKey:string}){
 const card=useValue('task card',()=>{
   const s=editor.getOnlySelectedShape()
   return s?.type==='geo'&&s.meta.template==='checklist'&&!editor.isShapeOrAncestorLocked(s)?s:undefined
 },[editor])
 const hasFrames=useValue('page screens',()=>editor.getCurrentPageShapes().some(s=>s.type==='frame'),[editor])
 const hasArrows=useValue('selected arrows',()=>selection(editor).some(s=>s.type==='arrow'),[editor])
 const [review,setReview]=useState<{key:string,steps:ReturnType<typeof plan>}>()
 const [busy,setBusy]=useState(false)
 const [status,setStatus]=useState('')
 function preview(){
   setStatus('')
   try{setReview({key:sessionKey,steps:plan(editor)})}
   catch(e){setStatus((e as Error).message)}
 }
 async function run(){
   if(!review||busy)return
   const steps=JSON.stringify(review.steps)
   try{
     if(review.key!==sessionKey||JSON.stringify(plan(editor))!==steps)throw Error()
   }catch{setReview(undefined);setStatus('Selection changed. Review the workflow again.');return}
   setBusy(true)
   try{
     await host.request('chat.send',{sessionKey,message:'Work through these reviewed steps in dependency order. Use only authorized tools. Ask before external side effects. Report results and blocked steps in this chat.\n'+steps,idempotencyKey:crypto.randomUUID()})
     setStatus('Workflow sent to chat.')
   }catch{setStatus('Send unconfirmed. Check chat before retrying.')}
   finally{setReview(undefined);setBusy(false)}
 }
 async function handoff(){
   const shapes=[...editor.getCurrentPageShapes()].map(s=>describe(editor,s,Infinity))
   const frames=new Set(shapes.filter(s=>s.type==='frame').map(s=>s.id))
   const screens=shapes.filter(s=>s.type==='frame'||frames.has(s.parent as typeof s.id))
   try{
     await navigator.clipboard.writeText(JSON.stringify({version:1,screens},null,2))
     setStatus('Copied all frames and their direct children as JSON.')
   }catch{setStatus('Allow clipboard access to copy the prototype.')}
 }
 return <>
   {card&&<button onClick={()=>{
     const done=card.meta.completed!==true
     editor.markHistoryStoppingPoint('toggle task')
     editor.updateShape({id:card.id,type:'geo',meta:{completed:done},props:{dash:done?'dashed':'draw',color:done?'green':'blue'}})
   }}>{card.meta.completed===true?'Reopen task':'Mark done'}</button>}
   {hasArrows&&<button onClick={preview} disabled={busy}>Review workflow</button>}
   {hasFrames&&<button onClick={handoff} title="Copy every frame and its direct children on this page as JSON">Copy screens</button>}
   {status&&<span role="status">{status}</span>}
   {review&&<aside className="oc-invite" aria-label="Workflow preview">
     <strong>Run in this conversation</strong>
     <p>These steps will be sent to the agent. Review edits made by collaborators.</p>
     <ol>{review.steps.map(s=><li key={s.step}>{s.label}{s.after.length>0&&<p>After {s.after.join(', ')}</p>}</li>)}</ol>
     <button disabled={busy} onClick={run}>Run workflow</button>
     <button disabled={busy} onClick={()=>setReview(undefined)}>Cancel</button>
   </aside>}
 </>
}
