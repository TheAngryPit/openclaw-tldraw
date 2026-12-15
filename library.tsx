import {createPortal} from 'react-dom'
import {useRef,useState,useLayoutEffect} from 'react'
import type {ControlUiHost} from 'openclaw/plugin-sdk/control-ui'

type Entry={id:string,name:string}
type Catalog={boards:Entry[],versions:(Entry&{created:number})[]}
export function Library({host,sessionKey,view,boardId,readOnly,choose}:{
 host:ControlUiHost,sessionKey:string,view:string,boardId:string,readOnly:boolean,choose:(id:string)=>void
}){
 const trigger=useRef<HTMLButtonElement>(null)
 const anchor=useRef<HTMLSpanElement>(null)
 const [content]=useState(()=>document.createElement('div'))
 const [open,setOpen]=useState(false)
 useLayoutEffect(()=>{
   if(!open)return
   const modal=host.components.mountDialog(anchor.current!,{
     label:'Board library',content,returnFocusTarget:trigger.current,
     onCancel:()=>{setOpen(false)}
   })
   return ()=>modal.dispose()
 },[open,host,content])
 const [data,setData]=useState<Catalog>()
 const [error,setError]=useState('')
 const [title,setTitle]=useState('')
 const [template,setTemplate]=useState('blank')
 const [busy,setBusy]=useState(false)
 async function run(action:string,version?:Entry){
   setBusy(true)
   setError('')
   try{
     const name=version?('Restored · '+version.name).slice(0,80):title.trim()
     const result=await host.request<Catalog|{id:string}>(readOnly?'tldraw.browse':'tldraw.library',{
       sessionKey,view,action,name,version:version?.id,template
     })
     if('id' in result){setOpen(false);choose(result.id)}
     else{setData(result);setTitle('')}
   }catch{setError('Could not access the library. Reopen this board and check your session permissions.')}
   finally{setBusy(false)}
 }
 return <>
  <span ref={anchor} style={{display:"contents"}}/><button ref={trigger} onClick={()=>{setOpen(true);setData(undefined);void run('list')}}>Library</button>
  {open&&createPortal(<div className="oc-library">
    <div><h2>Session boards</h2><button onClick={()=>setOpen(false)}>Close</button></div>
    {error&&<p role="alert">{error}</p>}
    {busy&&<p role="status">Working…</p>}
    {data&&<>
      <section>{data.boards.map(b=><button key={b.id} aria-current={b.id===boardId} disabled={busy||b.id===boardId} onClick={()=>choose(b.id)}>{b.name}{b.id===boardId?' · current':''}</button>)}</section>
      {!readOnly&&<fieldset disabled={busy}>
        <legend>New board or version</legend>
        <input aria-label="Title" maxLength={80} placeholder="Give it a name" value={title} onChange={e=>setTitle(e.target.value)}/>
        <div><select aria-label="Template" value={template} onChange={e=>setTemplate(e.target.value)}>
          <option value="blank">Blank</option><option value="flow">Decision flow</option><option value="retro">Retrospective</option>
        </select><button className="oc-primary" disabled={!title.trim()} onClick={()=>run('new')}>Create board</button></div>
        <div><button disabled={!title.trim()} onClick={()=>run('duplicate')}>Duplicate current</button>
        <button disabled={!title.trim()} onClick={()=>run('save')}>Save version</button></div>
      </fieldset>}
      <h3>Versions of this board</h3>
      <p>{!data.versions.length?'No saved versions yet.':readOnly?'Only editors can restore a version.':'Restore opens a new board. The original stays unchanged.'}</p>
      {data.versions.map(v=><div key={v.id}><div>{v.name}<small>{new Date(v.created).toLocaleString()}</small></div>
        {!readOnly&&<button disabled={busy} onClick={()=>run('restore',v)}>Restore copy</button>}</div>)}
    </>}
  </div>,content)}
 </>
}
