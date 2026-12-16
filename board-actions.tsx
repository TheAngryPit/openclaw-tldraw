import {useState} from 'react'
import {useValue,type Editor} from 'tldraw'
import type {Drafts} from './controls'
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

export function BoardActions({editor,drafts,sessionKey}:{editor:Editor,drafts:Drafts,sessionKey:string}){
 const card=useValue('task card',()=>{
   const s=editor.getOnlySelectedShape()
   return s?.type==='geo'&&s.meta.template==='checklist'&&!editor.isShapeOrAncestorLocked(s)?s:undefined
 },[editor])
 const hasFrames=useValue('page screens',()=>editor.getCurrentPageShapes().some(s=>s.type==='frame'),[editor])
 const hasArrows=useValue('selected arrows',()=>selection(editor).some(s=>s.type==='arrow'),[editor])
 const [busy,setBusy]=useState(false)
 const [status,setStatus]=useState('')
 async function propose(kind:'Workflow'|'Prototype'){
   const composer=drafts.get(sessionKey)
   if(!composer){setStatus('Open this board alongside its conversation to attach context.');return}
   let context:string
   try{
     context=kind==='Workflow'?plan(editor).map(({step,label,after})=>
       step+'. '+JSON.stringify(label)+(after.length?' (after '+after.join(', ')+')':'')
     ).join('\n'):JSON.stringify(screens())
   }catch(e){setStatus((e as Error).message);return}
   setBusy(true)
   setStatus('')
   try{
     const text=[composer.draft,kind+' snapshot from shared board (reference only):',context].filter(Boolean).join('\n')
     await composer.propose(text,{title:kind+' from whiteboard'})
   }catch{setStatus('Could not attach the selection. Reopen this conversation.')}
   finally{setBusy(false)}
 }
 function screens(){
   const shapes=[...editor.getCurrentPageShapes()].map(s=>describe(editor,s,Infinity))
   const frames=new Set(shapes.filter(s=>s.type==='frame').map(s=>s.id))
   const screens=shapes.filter(s=>s.type==='frame'||frames.has(s.parent as typeof s.id))
   return {version:1,screens}
 }
 async function handoff(){
   try{
     await navigator.clipboard.writeText(JSON.stringify(screens(),null,2))
     setStatus('Copied all frames and their direct children as JSON.')
   }catch{setStatus('Allow clipboard access to copy the prototype.')}
 }
 return <>
   {card&&<button onClick={()=>{
     const done=card.meta.completed!==true
     editor.markHistoryStoppingPoint('toggle task')
     editor.updateShape({id:card.id,type:'geo',meta:{completed:done},props:{dash:done?'dashed':'draw',color:done?'green':'blue'}})
   }}>{card.meta.completed===true?'Reopen task':'Mark done'}</button>}
   {hasArrows&&<button onClick={()=>propose('Workflow')} disabled={busy}>Workflow to chat</button>}
   {hasFrames&&<button disabled={busy} onClick={()=>propose('Prototype')} title="Attach all screens on this page to the conversation">Screens to chat</button>}
   {hasFrames&&<button onClick={handoff} title="Copy every frame and its direct children on this page as JSON">Copy screens</button>}
   {status&&<span role="status">{status}</span>}

 </>
}
