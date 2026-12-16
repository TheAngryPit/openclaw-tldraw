import {workflow,prototypeScreens,workboardDraft} from './toolkit.mjs'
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
export function BoardActions({editor,drafts,sessionKey}:{editor:Editor,drafts:Drafts,sessionKey:string}){
 const card=useValue('task card',()=>{
   const s=editor.getOnlySelectedShape()
   return s?.type==='geo'&&s.meta.template==='checklist'&&!editor.isShapeOrAncestorLocked(s)?s:undefined
 },[editor])
 const tasks=useValue('task selection',()=>selection(editor).filter(s=>s.type==='geo'&&s.meta.template==='checklist'),[editor])
 const hasFrames=useValue('page screens',()=>editor.getCurrentPageShapes().some(s=>s.type==='frame'),[editor])
 const hasArrows=useValue('selected arrows',()=>selection(editor).some(s=>s.type==='arrow'),[editor])
 const [busy,setBusy]=useState(false)
 const [status,setStatus]=useState('')
 async function propose(kind:'Workflow'|'Prototype'|'Workboard'){
   const composer=drafts.get(sessionKey)
   if(!composer){setStatus('Open this board alongside its conversation to attach context.');return}
   let context:string
   try{
     if(kind==='Workboard'){
       context=workboardDraft(tasks.map(s=>({
         text:describe(editor,s,Infinity).text,completed:s.meta.completed===true
       })))
     }else if(kind==='Workflow'){
       const steps=workflow(selection(editor).map(s=>describe(editor,s,Infinity)))
       context=steps.map(({step,label,after})=>
         step+'. '+JSON.stringify(label)+(after.length?' (after '+after.join(', ')+')':'')
       ).join('\n')
     }else{
       context=JSON.stringify(screens())
     }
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
   return prototypeScreens(shapes)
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
   {tasks.length>0&&<button disabled={busy} onClick={()=>propose('Workboard')}>Workboard to chat</button>}
   {hasArrows&&<button onClick={()=>propose('Workflow')} disabled={busy}>Workflow to chat</button>}
   {hasFrames&&<button disabled={busy} onClick={()=>propose('Prototype')} title="Attach all screens on this page to the conversation">Screens to chat</button>}
   {hasFrames&&<button onClick={handoff} title="Copy every frame and its direct children on this page as JSON">Copy screens</button>}
   {status&&<span role="status">{status}</span>}

 </>
}
