import {ComponentButtons} from './board-components'
import type {Editor,TLRecord} from 'tldraw'
import {BoardDialog,Picker} from './host-controls'
import {useRef,useState,useLayoutEffect} from 'react'
import type {ControlUiHost} from 'openclaw/plugin-sdk/control-ui'
import {examples} from './examples/mare/catalog.mjs'

type Entry={id:string,name:string,automatic?:boolean}
type Catalog={boards:Entry[],versions:(Entry&{created:number})[]}

export function Library({editor,host,sessionKey,view,boardId,readOnly,choose}:{
 editor:Editor,host:ControlUiHost,sessionKey:string,view:string,boardId:string,readOnly:boolean,choose:(id:string)=>void
}){
 const created=useRef(new Set<TLRecord['id']>())
 useLayoutEffect(()=>editor.store.listen(({changes})=>{
   for(const record of Object.values(changes.added))
     if(['shape','comment'].includes(record.typeName))created.current.add(record.id)
   for(const record of Object.values(changes.removed))created.current.delete(record.id)
 },{source:'user',scope:'document'}),[editor])
 const trigger=useRef<HTMLButtonElement>(null)
 const [open,setOpen]=useState(false)
 const [data,setData]=useState<Catalog>()
 const [error,setError]=useState('')
 const [title,setTitle]=useState('')
 useLayoutEffect(()=>{
   if(!editor.getCurrentPageShapes().some(shape=>shape.meta.mareExample))return
   let frame=0
   function fit(){
     cancelAnimationFrame(frame)
     frame=requestAnimationFrame(()=>{
       if(editor.isDisposed)return
       editor.updateViewportScreenBounds(editor.getContainer())
       const bounds=editor.getCurrentPageBounds()
       if(bounds)editor.zoomToBounds(bounds,{inset:Math.min(190,editor.getViewportScreenBounds().width*.35)})
     })
   }
   fit()
   document.addEventListener('fullscreenchange',fit)
   return ()=>{
     cancelAnimationFrame(frame)
     document.removeEventListener('fullscreenchange',fit)
   }
 },[editor])
 const [template,setTemplate]=useState('blank')
 const [busy,setBusy]=useState(false)
 async function run(action:string,version?:Entry,example?:{id:string,name:string}){
   setBusy(true)
   setError('')
   try{
     if(action==='list'&&!readOnly){
       while(created.current.size){
         const ids=[...created.current].filter(id=>editor.store.has(id)).slice(0,100)
         if(!ids.length){created.current.clear();break}
         let pending=true
         for(const delay of [0,100,300,900]){
           if(delay)await new Promise(resolve=>setTimeout(resolve,delay))
           const reply=await host.request<{pending?:boolean}>('tldraw.library',{view,sessionKey,action,created:ids})
           if(!reply.pending){pending=false;break}
         }
         if(pending){setError('New edits are still syncing. Close and reopen the library to retry.');return}
         for(const id of ids)created.current.delete(id)
       }
     }
     const name=version?('Restored · '+version.name).slice(0,80):example?.name??title.trim()
     const result=await host.request<Catalog|{id:string}>(readOnly?'tldraw.browse':'tldraw.library',{
       sessionKey,view,action,name,version:version?.id,template:example?.id??template
     })
     if('id' in result){setOpen(false);choose(result.id)}
     else{setData(result);setTitle('')}
   }catch{setError('Could not access the library. Reopen this board and check your session permissions.')}
   finally{setBusy(false)}
 }
 return <>
  <button ref={trigger} onClick={()=>{setOpen(true);setData(undefined);void run('list')}}>Library</button>
  {open&&<BoardDialog host={host} label="Board library" trigger={trigger.current} close={()=>setOpen(false)}><div className="oc-library">
    <div><h2>Session boards</h2><button onClick={()=>setOpen(false)}>Close</button></div>
    {error&&<p role="alert">{error}</p>}
    {busy&&<p role="status">Working…</p>}
    {data&&<>
      <section>{data.boards.map(b=><button key={b.id} aria-current={b.id===boardId} disabled={busy||b.id===boardId} onClick={()=>choose(b.id)}>{b.name}{b.id===boardId?' · current':''}</button>)}</section>
      {!readOnly&&!busy&&<ComponentButtons editor={editor} close={()=>setOpen(false)}/>}
      {!readOnly&&<details>
        <summary>Maré examples</summary>
        <section>{examples.map((example:{id:string,name:string})=><button key={example.id} disabled={busy} onClick={()=>run('new',undefined,example)}>{example.name}</button>)}</section>
      </details>}
      {!readOnly&&<fieldset disabled={busy}>
        <legend>New board or version</legend>
        <input aria-label="Title" maxLength={80} placeholder="Give it a name" value={title} onChange={e=>setTitle(e.target.value)}/>
        <div><Picker host={host} accessibleLabel="Template" value={template} disabled={busy} onSelect={setTemplate}
          options={[{value:'blank',label:'Blank'},{value:'checklist',label:'Project checklist'},{value:'flow',label:'Decision flow'},{value:'retro',label:'Retrospective'},{value:'research',label:'Research map'}]}/><button className="oc-primary" disabled={!title.trim()} onClick={()=>run('new')}>Create board</button></div>
        <div><button disabled={!title.trim()} onClick={()=>run('duplicate')}>Duplicate current</button>
        <button disabled={!title.trim()} onClick={()=>run('save')}>Save version</button></div>
      </fieldset>}
      <h3>Versions of this board</h3>
      <p>{!data.versions.length?'No saved versions yet.':readOnly?'Only editors can restore a version.':'Restore opens a new board. The original stays unchanged.'}</p>
      {data.versions.map(v=><div key={v.id}><div>{v.name}<small>{new Date(v.created).toLocaleString()}</small></div>
        {!readOnly&&<button disabled={busy} onClick={()=>run('restore',v)}>{v.automatic?'Recover copy':'Restore copy'}</button>}</div>)}
    </>}
  </div></BoardDialog>}
 </>
}
