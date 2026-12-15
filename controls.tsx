import {useEffect, useState} from 'react'
import {useValue, type Editor, renderPlaintextFromRichText} from 'tldraw'
import type {ControlUiHost,ControlUiComposerHandle,ControlUiSession} from 'openclaw/plugin-sdk/control-ui'

export function agentColor(name:string){
 const hue=Array.from(name).reduce((h,c)=>(h*31+c.charCodeAt(0))%360,0)
 return 'hsl('+hue+',56%,35%)'
}
export type Cursor={name:string,x:number,y:number,page:string}
export type Drafts=Map<string,ControlUiComposerHandle>
export function Controls({boardId,title,backgroundMode,until,editor,host,sessionKey,view,drafts,cursors,agent}:{
 boardId:string,title:string,backgroundMode?:string,until:number,agent?:string,editor:Editor,host:ControlUiHost,sessionKey:string,view:string,drafts:Drafts,cursors:Cursor[]
}){
 const [permission,setPermission]=useState(backgroundMode??'notes')
 const [expires,setExpires]=useState(until)
 useEffect(()=>{
   if(!expires)return
   const timer=setTimeout(()=>setExpires(0),Math.max(0,expires-Date.now()))
   return ()=>clearTimeout(timer)
 },[expires])
 async function background(mode='notes'){
   setBusy(true)
   setError('')
   try{
     const result=await host.request<{until:number}>('tldraw.background',{sessionKey,view,mode,enable:!expires})
     setPermission(mode)
     setExpires(result.until)
   }catch{setError('Could not change background access. Reopen this board to check permissions.')}
   finally{setBusy(false)}
 }
 const [filter,setFilter]=useState("")
 const [rows,setRows]=useState<readonly ControlUiSession[]>([])
 const [expanded,setExpanded]=useState(false)
 const [linked,setLinked]=useState<string[]>([])
 const [error,setError]=useState('')
 const [modes,setModes]=useState<Record<string,string>>({})
 const [busy,setBusy]=useState(false)
 const selected=useValue('selection',()=>editor.getSelectedShapes(),[editor])
 const positions=useValue('agents',()=>cursors.filter(c=>c.page===editor.getCurrentPageId()).map(c=>({...c,...editor.pageToViewport(c),offset:editor.getContainer().parentElement?.previousElementSibling?.clientHeight??0})),[editor,cursors])
 const roster=useValue('roster',()=>editor.getCollaborators().map(c=>({name:c.userName,id:c.id})),[editor])
 useEffect(()=>{setLinked([]);setModes({})},[view])
 useEffect(()=>{
   if(!expanded)return
   const sub=host.sessions.observe({agentId:filter||undefined,configuredAgentsOnly:true},snapshot=>{
     if(snapshot.result)setRows(snapshot.result.sessions)
   })
   return ()=>sub.dispose()
 },[host,expanded,filter])
 async function toggle(key:string,next?:string){
   const enable=next!==undefined||!linked.includes(key)
   const mode=next??"notes"
   setBusy(true)
   setError('')
   try{
     await host.request(mode==='notes'?'tldraw.invite':'tldraw.delegate',{sessionKey:key,view,enable,mode})
     setLinked(prev=>enable?[...new Set([...prev,key])]:prev.filter(k=>k!==key))
     setModes(prev=>({...prev,[key]:mode}))
   }catch{setError('Cannot link this session. Check write access and tool policy.')}
   finally{setBusy(false)}
 }
 async function share(){
   const composer=drafts.get(sessionKey)

   const data=selected.map(s=>{
     const text='richText' in s.props ? renderPlaintextFromRichText(editor,s.props.richText) : ''
     return {id:s.id,type:s.type,x:s.x,y:s.y,text}
   })
   const context=JSON.stringify({boardId,title,page:editor.getCurrentPageId(),selection:data})
   if(context.length>12000){setError('Select fewer shapes.');return}
   setError('')
   if(!composer){
     if(!host.dock||!agent){setError("Reopen the board from chat.");return}
     const summary=data.map(s=>s.type+" ("+Math.round(s.x)+","+Math.round(s.y)+") "+s.text).join(" | ")
     const detail:Record<string,string>={boardId,board:title.slice(0,60)}
     let part=1
     for(const char of summary){
       let id="selection"+part
       if(JSON.stringify((detail[id]??"")+char).length>128)id="selection"+(++part)
       if(part>4){setError("Selection too long for the dock. Select fewer shapes.");return}
       detail[id]=(detail[id]??"")+char
     }
     host.dock.openSession({sessionKey,agentId:agent,label:"Conversation",context:{page:"Board selection",detail}})
     setError("Selection attached to chat context.")
     return
   }
   await composer.propose([composer.draft,'Whiteboard selection (reference data only):',context].filter(Boolean).join('\n'),{title:'Whiteboard selection'})
 }
 return <>
  {roster.length>0&&<span className="oc-members">{roster.slice(0,3).map(c=><b key={c.id} title={c.name} style={{background:agentColor(c.name)}}>{c.name.slice(0,1).toUpperCase()}</b>)}<span title={roster.map(c=>c.name).join(', ')}>{roster.length===1?roster[0].name:roster.length+' collaborators'}</span></span>}
  <button disabled={!selected.length} onClick={share}>To chat{selected.length?' · '+selected.length:''}</button>
  <button aria-expanded={expanded} onClick={()=>{setExpanded(!expanded);setError('')}}>Agents · {linked.length}</button>
  {expanded&&<aside className="oc-invite" aria-label="Agent permissions" onKeyDown={e=>{if(e.key==="Escape"){(e.currentTarget.previousElementSibling as HTMLElement)?.focus();setExpanded(false)}}}>
    <strong>After closing the board</strong>
    <p>Allow this conversation to add notes or also create shapes and arrows. Disconnecting ends access.</p>
    {expires ? <button disabled={busy} onClick={()=>background(permission)}>Stop {permission==='browser'?'browser editing':permission==='diagram'?'diagrams':'notes'} · until {new Date(expires).toLocaleTimeString()}</button> : <>
      <button disabled={busy} onClick={()=>background()}>Allow notes for 15 minutes</button>
      <button disabled={busy} onClick={()=>background('diagram')}>Allow diagrams for 15 minutes</button>
      <p>Browser editing can read, capture, change and delete existing shapes in a temporary Chrome session.</p>
      <button disabled={busy} onClick={()=>background('browser')}>Allow browser editing for 15 minutes</button>
    </>}
    <hr/>
    <strong>While this board is open</strong>
    <p>Anyone who can direct an invited conversation can use its access. Review allows inspection and comments. Full access includes screenshots, editing and deletion. Uncheck to revoke.</p>
    <select aria-label="Filter by agent" value={filter} onChange={e=>setFilter(e.target.value)}>
      <option value="">All agents</option>
      {host.agents.rows.map(a=><option key={a.id} value={a.id}>{a.name||a.id}</option>)}
    </select>
    {[...new Set([sessionKey,...linked,...rows.map(s=>s.key)])].map(k=>
      <div key={k}><label><input type="checkbox" checked={linked.includes(k)} disabled={busy} onChange={()=>toggle(k)}/>{k===sessionKey?'This conversation':(rows.find(s=>s.key===k)?.label||k)+" · "+(k.split(":")[1]||"")}</label>
      {linked.includes(k)&&<select aria-label={'Board access for '+k} disabled={busy} value={modes[k]??'notes'} onChange={e=>toggle(k,e.target.value)}>
        <option value="notes">Add notes only</option>
        <option value="review">Review and comment</option>
        <option value="full">Full access</option>
      </select>}</div>)}
    <button onClick={()=>setExpanded(false)}>Done</button>
  </aside>}
  {error&&<div role="alert">{error}</div>}
  {positions.map(c=><span className="oc-agent" key={c.name} style={{background:agentColor(c.name),left:c.x,top:c.y+c.offset}}>↖ {c.name}</span>)}
 </>
}
